// /components/editor/context/TeamContext.tsx
"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  JSX,
} from "react";
import { useUserAccount } from "./account";
import { userPreferencesManager } from "@/utils/preferencesManager";
import Image from "next/image";
import { User, UserSquare2, Loader2 } from "lucide-react";
import { draftStorage } from "@/utils/localStorage";

interface Team {
  id: string;
  name: string;
  role: string;
  subscriptionType: string;
}

interface TeamContextType {
  teams: Team[];
  selectedTeamId: string | null;
  setSelectedTeamId: (teamId: string | null) => void;
  isTeamAdmin: (teamId: string) => boolean;
  isLoadingSelectedTeam: boolean;
  getTeamAvatar: (teamId?: string | null) => JSX.Element;
  getTeamHandle: (teamId?: string | null) => string;
  getTeamName: (teamId?: string | null) => string;
  getTeamProfileImageUrl: (teamId?: string | null) => string | null;
  getCurrentSubscriptionType: () => string;
  getCurrentVerificationType: () => string | null;
  isPersonalTeam: (teamId: string) => boolean;
}

const TeamContext = createContext<TeamContextType | undefined>(undefined);

export function TeamProvider({ children }: { children: React.ReactNode }) {
  const {
    id: userId,
    teamMemberships,
    socialAccountTeamMemberships,
    socialAccounts,
    getAvatar,
    handle,
    name,
    subscriptionType: userSubscriptionType,
    verifiedType: userVerifiedType,
    getCurrentDisplayName,
    getCurrentHandle,
    getCurrentVerificationType,
    getCurrentSubscriptionType,
    getCurrentSocialAccount,
    currentTeamId,
    switchSocialAccount,
    currentSocialAccountId,
  } = useUserAccount();
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [isLoadingSelectedTeam, setIsLoadingSelectedTeam] = useState(true);

  // Loading avatar component
  const LoadingAvatar = () => (
    <div className="w-12 h-12 rounded-full bg-gray-800 flex items-center justify-center animate-pulse">
      <Loader2 className="w-6 h-6 text-gray-600 animate-spin" />
    </div>
  );

  // Default avatar component
  const DefaultAvatar = () => (
    <div className="w-12 h-12 rounded-full bg-gray-800/50 border-2 border-gray-700 flex items-center justify-center">
      <User className="w-6 h-6 text-gray-600" />
    </div>
  );

  // Helper function to check if a team is the user's personal team
  const isPersonalTeam = useCallback(
    (teamId: string): boolean => {
      if (!socialAccountTeamMemberships || !socialAccounts) return false;

      // Get the user's social account IDs (excluding Google)
      const userSocialAccountIds = socialAccounts
        .filter((account) => account.provider !== "google")
        .map((account) => account.id);

      if (userSocialAccountIds.length === 0) return false;

      // Check if this team is owned by one of the user's social accounts
      for (const membership of socialAccountTeamMemberships) {
        const team = membership.teams.find((t) => t.id === teamId);
        if (team && team.ownerSocialAccount) {
          // Check if the team owner's social account belongs to this user
          return userSocialAccountIds.includes(team.ownerSocialAccount.id);
        }
      }

      return false;
    },
    [socialAccountTeamMemberships, socialAccounts]
  );

  // Helper function to get social account data for a team (prioritizes new system)
  const getTeamSocialAccount = useCallback(
    (teamId: string) => {
      // Check if it's a personal team - if so, return current social account
      if (isPersonalTeam(teamId)) {
        return getCurrentSocialAccount?.();
      }

      // Try to get from new social account team memberships first
      if (socialAccountTeamMemberships) {
        for (const membership of socialAccountTeamMemberships) {
          const team = membership.teams.find((t) => t.id === teamId);
          if (team) {
            return membership.socialAccount;
          }
        }
      }

      return null;
    },
    [isPersonalTeam, getCurrentSocialAccount, socialAccountTeamMemberships]
  );

  // Function to get team avatar (prioritizes social account data)
  const getTeamAvatar = useCallback(
    (teamId?: string | null): JSX.Element => {
      const targetTeamId = teamId || selectedTeamId;

      // If it's the user's personal team, use current social account avatar
      if (!targetTeamId || isPersonalTeam(targetTeamId)) {
        return getAvatar(); // This already prioritizes social account avatar
      }

      // Try to get from social account data first
      const teamSocialAccount = getTeamSocialAccount(targetTeamId);
      if (teamSocialAccount?.profileImageUrl) {
        return (
          <Image
            src={teamSocialAccount.profileImageUrl}
            alt={
              teamSocialAccount.displayName ||
              teamSocialAccount.username ||
              "Team avatar"
            }
            width={48}
            height={48}
            className="w-12 h-12 rounded-full border-2 border-gray-700 hover:border-blue-500 transition-colors duration-200"
          />
        );
      }

      // Fallback to legacy team membership data
      const teamMembership = teamMemberships.find(
        (membership) => membership.team.id === targetTeamId
      );

      if (!teamMembership) {
        return <DefaultAvatar />;
      }

      // Find the team creator/admin (the team owner should be the creator)
      // The team ID is the creator's user ID, so we look for a member with that userId
      const teamCreator = teamMembership.team.members?.find(
        (member) => member && member.userId === targetTeamId
      );

      if (!teamCreator?.user.profileImageUrl) {
        return <DefaultAvatar />;
      }

      return (
        <Image
          src={teamCreator.user.profileImageUrl}
          alt={teamCreator.user.name}
          width={48}
          height={48}
          className="w-12 h-12 rounded-full border-2 border-gray-700 hover:border-blue-500 transition-colors duration-200"
        />
      );
    },
    [
      selectedTeamId,
      isPersonalTeam,
      getAvatar,
      getTeamSocialAccount,
      teamMemberships,
    ]
  );

  // Function to get team handle (prioritizes social account data)
  const getTeamHandle = useCallback(
    (teamId?: string | null): string => {
      const targetTeamId = teamId || selectedTeamId;

      // If it's the user's personal team, use current social account handle
      if (!targetTeamId || isPersonalTeam(targetTeamId)) {
        return getCurrentHandle?.() || handle;
      }

      // Try to get from social account data first
      const teamSocialAccount = getTeamSocialAccount(targetTeamId);
      if (teamSocialAccount?.username) {
        return `@${teamSocialAccount.username}`;
      }

      // Fallback to legacy team membership data
      const teamMembership = teamMemberships.find(
        (membership) => membership.team.id === targetTeamId
      );

      if (!teamMembership) {
        return handle; // Fallback to user's handle
      }

      // Find the team creator/admin
      const teamCreator = teamMembership.team.members?.find(
        (member) => member && member.userId === targetTeamId
      );

      return teamCreator?.user.username
        ? `@${teamCreator.user.username}`
        : handle;
    },
    [
      selectedTeamId,
      isPersonalTeam,
      getCurrentHandle,
      handle,
      getTeamSocialAccount,
      teamMemberships,
    ]
  );

  // Function to get team name (prioritizes social account data)
  const getTeamName = useCallback(
    (teamId?: string | null): string => {
      const targetTeamId = teamId || selectedTeamId;

      // If it's the user's personal team, use current social account name
      if (!targetTeamId || isPersonalTeam(targetTeamId)) {
        return getCurrentDisplayName?.() || name;
      }

      // Try to get from social account data first
      const teamSocialAccount = getTeamSocialAccount(targetTeamId);
      if (teamSocialAccount) {
        return (
          teamSocialAccount.displayName || teamSocialAccount.username || name
        );
      }

      // Fallback to legacy team membership data
      const teamMembership = teamMemberships.find(
        (membership) => membership.team.id === targetTeamId
      );

      if (!teamMembership) {
        return name; // Fallback to user's name
      }

      // Find the team creator/admin
      const teamCreator = teamMembership.team.members?.find(
        (member) => member && member.userId === targetTeamId
      );

      return teamCreator?.user.name || name;
    },
    [
      selectedTeamId,
      isPersonalTeam,
      getCurrentDisplayName,
      name,
      getTeamSocialAccount,
      teamMemberships,
    ]
  );

  // Function to get team profile image URL (for tweet previews)
  const getTeamProfileImageUrl = useCallback(
    (teamId?: string | null): string | null => {
      const targetTeamId = teamId || selectedTeamId;

      // If it's the user's personal team, get current social account profile image
      if (!targetTeamId || isPersonalTeam(targetTeamId)) {
        return getCurrentSocialAccount?.()?.profileImageUrl || null;
      }

      // Try to get from social account data first
      const teamSocialAccount = getTeamSocialAccount(targetTeamId);
      if (teamSocialAccount?.profileImageUrl) {
        return teamSocialAccount.profileImageUrl;
      }

      // Fallback to legacy team membership data
      const teamMembership = teamMemberships.find(
        (membership) => membership.team.id === targetTeamId
      );

      if (!teamMembership) {
        return null;
      }

      // Find the team creator/admin
      const teamCreator = teamMembership.team.members?.find(
        (member) => member && member.userId === targetTeamId
      );

      return teamCreator?.user.profileImageUrl || null;
    },
    [
      selectedTeamId,
      isPersonalTeam,
      getCurrentSocialAccount,
      getTeamSocialAccount,
      teamMemberships,
    ]
  );

  // Load initial selected team from preferences
  useEffect(() => {
    const loadSelectedTeam = async () => {
      if (typeof window === "undefined") {
        setIsLoadingSelectedTeam(false);
        return;
      }

      try {
        const savedTeamId = await userPreferencesManager.getSelectedTeam();
        setSelectedTeamId(savedTeamId);
      } catch (error) {
        console.error("Failed to load selected team:", error);
        // If loading fails, we'll fall back to default behavior
      } finally {
        setIsLoadingSelectedTeam(false);
      }
    };

    loadSelectedTeam();
  }, []);

  const setSelectedTeamIdWithStorage = async (teamId: string | null) => {
    setSelectedTeamId(teamId);

    if (teamId && typeof window !== "undefined") {
      try {
        await userPreferencesManager.setSelectedTeam(teamId);
      } catch (error) {
        console.error("Failed to save selected team:", error);
        // The UI state is already updated, so we don't revert it
        // But you might want to show a toast notification here
      }
    }
  };

  // Sync with UserAccount context currentTeamId
  useEffect(() => {
    if (currentTeamId && currentTeamId !== selectedTeamId) {
      console.log(
        "🔄 TeamContext syncing with UserAccount currentTeamId:",
        currentTeamId
      );
      setSelectedTeamId(currentTeamId);
    }
  }, [currentTeamId, selectedTeamId]);

  // Custom setSelectedTeamId that syncs with UserAccount context
  const setSelectedTeamIdSynced = useCallback(
    (teamId: string | null) => {
      setSelectedTeamId(teamId);
      // Update the UserAccount context when team changes in editor
      if (teamId && currentSocialAccountId && switchSocialAccount) {
        switchSocialAccount(currentSocialAccountId, teamId);
      }
    },
    [currentSocialAccountId, switchSocialAccount]
  );

  // Build teams list from team memberships
  useEffect(() => {
    const buildTeamsList = () => {
      const allTeams: Team[] = [];

      // Add teams from both legacy and new system
      if (teamMemberships && teamMemberships.length > 0) {
        teamMemberships.forEach((membership) => {
          if (membership?.team) {
            allTeams.push({
              id: membership.team.id,
              name: membership.team.name,
              role: membership.role,
              subscriptionType:
                membership.team.owner?.subscriptionType || "None",
            });
          }
        });
      }

      // Also add teams from social account team memberships
      if (
        socialAccountTeamMemberships &&
        socialAccountTeamMemberships.length > 0
      ) {
        socialAccountTeamMemberships.forEach((membership) => {
          membership.teams.forEach((team) => {
            if (!allTeams.find((t) => t.id === team.id)) {
              allTeams.push({
                id: team.id,
                name: team.name,
                role: team.role,
                subscriptionType:
                  team.ownerSocialAccount?.metadata?.subscriptionType || "None",
              });
            }
          });
        });
      }

      // console.log("🏢 Built teams list:", allTeams);
      setTeams(allTeams);
    };

    buildTeamsList();
  }, [teamMemberships, socialAccountTeamMemberships]);

  // Function to transfer in-memory drafts to a team
  const transferMemoryDraftsToTeam = async (teamId: string) => {
    try {
      console.log("🔄 Transferring memory drafts to team:", teamId);

      // Get all current content that doesn't have a teamId set (memory drafts)
      const contents = await draftStorage.getContents();

      // Find content without team assignment (stored in memory/personal)
      const memoryContents = contents.filter((content) => !content.teamId);

      if (memoryContents.length === 0) {
        console.log("No memory drafts to transfer");
        return;
      }

      console.log(`Found ${memoryContents.length} content items to transfer`);

      // Update content to belong to the new team
      for (const content of memoryContents) {
        const updatedContent = { ...content, teamId };
        await draftStorage.saveContent(updatedContent, true); // immediate save
      }

      console.log("✅ Successfully transferred drafts to team");
    } catch (error) {
      console.error("❌ Failed to transfer memory drafts to team:", error);
    }
  };

  // Function to check if user has leadership role on a team
  const isTeamAdmin = (teamId: string): boolean => {
    if (isPersonalTeam(teamId)) return true; // User is always admin of personal team

    const team = teamMemberships?.find(
      (t) => t && t.team && t.team.id === teamId
    );
    return team?.role
      ? ["owner", "manager", "admin"].includes(team.role)
      : false;
  };

  // Function to get current subscription type (personal or team)
  const getTeamSubscriptionType = useCallback((): string => {
    // If no team selected or personal team selected, use current social account subscription
    if (!selectedTeamId || isPersonalTeam(selectedTeamId)) {
      return getCurrentSubscriptionType?.() || userSubscriptionType || "None";
    }

    // Try to get from team owner's social account data first
    const teamSocialAccount = getTeamSocialAccount(selectedTeamId);
    console.log(
      `🔍 Getting subscription for team ${selectedTeamId}:`,
      teamSocialAccount?.metadata
    );

    if (teamSocialAccount?.metadata?.subscriptionType) {
      return teamSocialAccount.metadata.subscriptionType;
    }

    // Also try the 'subscription_type' field
    if (teamSocialAccount?.metadata?.subscription_type) {
      return teamSocialAccount.metadata.subscription_type;
    }

    // Find the selected team's subscription type (fallback)
    const selectedTeam = teams.find((team) => team.id === selectedTeamId);

    return selectedTeam?.subscriptionType || "None";
  }, [
    selectedTeamId,
    isPersonalTeam,
    getCurrentSubscriptionType,
    userSubscriptionType,
    teams,
    getTeamSocialAccount,
  ]);

  // Function to get current verification type (for badge display)
  const getTeamVerificationType = useCallback((): string | null => {
    // If no team selected or personal team selected, use current social account verification
    if (!selectedTeamId || isPersonalTeam(selectedTeamId)) {
      return getCurrentVerificationType?.() || userVerifiedType;
    }

    // Try to get from social account data first
    const teamSocialAccount = getTeamSocialAccount(selectedTeamId);
    console.log(
      `🔍 Getting verification for team ${selectedTeamId}:`,
      teamSocialAccount?.metadata
    );

    if (teamSocialAccount?.metadata?.verifiedType) {
      return teamSocialAccount.metadata.verifiedType;
    }

    // Also try the 'verified_type' field
    if (teamSocialAccount?.metadata?.verified_type) {
      return teamSocialAccount.metadata.verified_type;
    }

    // Fallback to legacy team membership data
    const teamMembership = teamMemberships.find(
      (membership) => membership.team.id === selectedTeamId
    );

    if (!teamMembership) {
      return getCurrentVerificationType?.() || userVerifiedType; // Fallback to current social account verification
    }

    // Return team owner's verification type, fallback to current social account if not found
    return (
      teamMembership.team.owner?.verifiedType ||
      getCurrentVerificationType?.() ||
      userVerifiedType
    );
  }, [
    selectedTeamId,
    isPersonalTeam,
    getTeamSocialAccount,
    teamMemberships,
    getCurrentVerificationType,
    userVerifiedType,
  ]);

  // Handle team auto-switching and default selection
  useEffect(() => {
    const autoSwitchToNewTeam = async () => {
      try {
        // Check URL parameters for social account connection success
        const urlParams = new URLSearchParams(window.location.search);
        const twitterConnected = urlParams.get("twitter_connected") === "true";
        const linkedinConnected =
          urlParams.get("linkedin_connected") === "true";
        const socialAccountConnected = twitterConnected || linkedinConnected;

        if (socialAccountConnected) {
          const provider = twitterConnected ? "Twitter" : "LinkedIn";
          console.log(
            `🔍 Detected ${provider} connection, checking for new team...`
          );

          // Find a team where the user is the owner (auto-created team)
          const ownedTeam = teams.find(
            (team) => team.role === "owner" && !isPersonalTeam(team.id)
          );

          if (
            ownedTeam &&
            (!selectedTeamId || isPersonalTeam(selectedTeamId))
          ) {
            console.log(
              "✅ Auto-switching to newly created team:",
              ownedTeam.name
            );

            // Transfer any in-memory drafts to the new team before switching
            await transferMemoryDraftsToTeam(ownedTeam.id);

            // Switch to the new team
            setSelectedTeamId(ownedTeam.id);
            await userPreferencesManager.setSelectedTeam(ownedTeam.id);

            // Clean up URL parameters
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.delete("twitter_connected");
            newUrl.searchParams.delete("linkedin_connected");
            window.history.replaceState({}, "", newUrl.toString());

            console.log(
              "🎉 Successfully switched to team and transferred drafts"
            );
            return; // Exit early, we've handled the auto-switch
          }
        }
      } catch (error) {
        console.error("Failed to auto-switch to new team:", error);
      }
    };

    if (teams.length > 0) {
      autoSwitchToNewTeam();
    }
  }, [teams, selectedTeamId, isPersonalTeam]);

  return (
    <TeamContext.Provider
      value={{
        teams,
        selectedTeamId,
        setSelectedTeamId: setSelectedTeamIdSynced,
        isTeamAdmin,
        isLoadingSelectedTeam,
        getTeamAvatar,
        getTeamHandle,
        getTeamName,
        getTeamProfileImageUrl,
        getCurrentSubscriptionType: getTeamSubscriptionType,
        getCurrentVerificationType: getTeamVerificationType,
        isPersonalTeam,
      }}
    >
      {children}
    </TeamContext.Provider>
  );
}

export function useTeam() {
  const context = useContext(TeamContext);
  if (context === undefined) {
    throw new Error("useTeam must be used within a TeamProvider");
  }
  return context;
}
