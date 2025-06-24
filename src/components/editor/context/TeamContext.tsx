// /components/editor/context/TeamContext.tsx
"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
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
}

const TeamContext = createContext<TeamContextType | undefined>(undefined);

export function TeamProvider({ children }: { children: React.ReactNode }) {
  const {
    id: userId,
    teamMemberships,
    socialAccountTeamMemberships,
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

  // Helper function to get social account data for a team (prioritizes new system)
  const getTeamSocialAccount = useCallback(
    (teamId: string) => {
      // If it's the user's personal team, return current social account
      if (teamId === userId) {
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
    [userId, getCurrentSocialAccount, socialAccountTeamMemberships]
  );

  // Function to get team avatar (prioritizes social account data)
  const getTeamAvatar = useCallback(
    (teamId?: string | null): JSX.Element => {
      const targetTeamId = teamId || selectedTeamId;

      // If it's the user's personal team, use current social account avatar
      if (!targetTeamId || targetTeamId === userId) {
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
    [selectedTeamId, userId, getAvatar, getTeamSocialAccount, teamMemberships]
  );

  // Function to get team handle (prioritizes social account data)
  const getTeamHandle = useCallback(
    (teamId?: string | null): string => {
      const targetTeamId = teamId || selectedTeamId;

      // If it's the user's personal team, use current social account handle
      if (!targetTeamId || targetTeamId === userId) {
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
      userId,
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
      if (!targetTeamId || targetTeamId === userId) {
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
      userId,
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
      if (!targetTeamId || targetTeamId === userId) {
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
      userId,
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

  // Transform teamMemberships to teams array
  useEffect(() => {
    console.log("TeamContext - teamMemberships data:", {
      userId,
      teamMemberships,
    });

    if (userId && teamMemberships && Array.isArray(teamMemberships)) {
      // Deduplicate teams by team ID to prevent duplicate entries
      const uniqueTeamMemberships = teamMemberships.reduce(
        (acc: any[], membership) => {
          if (!membership || !membership.team) return acc;

          const existingTeam = acc.find(
            (m) => m.team.id === membership.team.id
          );
          if (!existingTeam) {
            acc.push(membership);
          }
          return acc;
        },
        []
      );

      // Map team memberships to team format with proper null checking
      const memberTeams = uniqueTeamMemberships
        .filter((membership) => membership && membership.team) // Filter out any invalid entries
        .map((membership) => {
          console.log("TeamContext - processing membership:", membership);
          try {
            return {
              id: membership.team.id,
              name:
                membership.team.id == userId
                  ? "Personal"
                  : membership.team.name || "Unknown Team",
              role: membership.role || "member",
              subscriptionType:
                membership.team.owner?.subscriptionType ?? "None",
            };
          } catch (error) {
            console.error(
              "Error processing team membership:",
              error,
              membership
            );
            return {
              id: membership.team?.id || "unknown",
              name: "Error Team",
              role: "member",
              subscriptionType: "None",
            };
          }
        });

      setTeams([...memberTeams]);

      // Auto-detect newly created team for users who just connected a social account
      const autoSwitchToNewTeam = async () => {
        try {
          // Check URL parameters for social account connection success
          const urlParams = new URLSearchParams(window.location.search);
          const twitterConnected =
            urlParams.get("twitter_connected") === "true";
          const linkedinConnected =
            urlParams.get("linkedin_connected") === "true";
          const socialAccountConnected = twitterConnected || linkedinConnected;

          if (socialAccountConnected) {
            const provider = twitterConnected ? "Twitter" : "LinkedIn";
            console.log(
              `🔍 Detected ${provider} connection, checking for new team...`
            );

            // Find a team where the user is the owner (auto-created team)
            const ownedTeam = memberTeams.find(
              (team) => team.role === "owner" && team.id !== userId
            );

            if (ownedTeam && (!selectedTeamId || selectedTeamId === userId)) {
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

        // Default behavior: use personal team if no team is selected and we're done loading
        if (!selectedTeamId && !isLoadingSelectedTeam) {
          setSelectedTeamId(userId);
        }
      };

      autoSwitchToNewTeam();
    }
  }, [userId, teamMemberships, selectedTeamId, isLoadingSelectedTeam]);

  // Function to transfer in-memory drafts to a team
  const transferMemoryDraftsToTeam = async (teamId: string) => {
    try {
      console.log("🔄 Transferring memory drafts to team:", teamId);

      // Get all current drafts that don't have a teamId set (memory drafts)
      const [tweets, threads] = await Promise.all([
        draftStorage.getTweets(),
        draftStorage.getThreads(),
      ]);

      // Find drafts without team assignment (stored in memory/personal)
      const memoryTweets = tweets.filter((tweet) => !tweet);
      const memoryThreads = threads.filter((thread) => !thread.teamId);

      if (memoryTweets.length === 0 && memoryThreads.length === 0) {
        console.log("No memory drafts to transfer");
        return;
      }

      console.log(
        `Found ${memoryTweets.length} tweets and ${memoryThreads.length} threads to transfer`
      );

      // Update tweets to belong to the new team
      for (const tweet of memoryTweets) {
        const updatedTweet = { ...tweet, teamId };
        await draftStorage.saveTweet(updatedTweet, true); // immediate save
      }

      // Update threads to belong to the new team
      for (const thread of memoryThreads) {
        const threadTweets = tweets.filter((t) => t.threadId === thread.id);
        const updatedThread = { ...thread, teamId };
        const updatedTweets = threadTweets.map((t) => ({ ...t, teamId }));
        await draftStorage.saveThread(updatedThread, updatedTweets, true); // immediate save
      }

      console.log("✅ Successfully transferred drafts to team");
    } catch (error) {
      console.error("❌ Failed to transfer memory drafts to team:", error);
    }
  };

  // Function to check if user has leadership role on a team
  const isTeamAdmin = (teamId: string): boolean => {
    if (teamId === userId) return true; // User is always admin of personal team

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
    if (!selectedTeamId || selectedTeamId === userId) {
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
    userId,
    getCurrentSubscriptionType,
    userSubscriptionType,
    teams,
    getTeamSocialAccount,
  ]);

  // Function to get current verification type (for badge display)
  const getTeamVerificationType = useCallback((): string | null => {
    // If no team selected or personal team selected, use current social account verification
    if (!selectedTeamId || selectedTeamId === userId) {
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
    userId,
    getTeamSocialAccount,
    teamMemberships,
    getCurrentVerificationType,
    userVerifiedType,
  ]);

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
