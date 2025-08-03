// /components/editor/context/account.tsx
"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  JSX,
  useCallback,
} from "react";
import { User, UserSquare2, Loader2 } from "lucide-react";
import { draftStorage } from "@/utils/draftStorage";
import { recordLogoutForSync } from "@/utils/sync";
import { configStorage } from "@/utils/configStorage";
import Image from "next/image";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Legacy interface - kept for backward compatibility
export interface TeamMembership {
  team: {
    id: string;
    name: string;
    owner: {
      subscriptionType: string;
      verifiedType: string | null;
    };
    members: {
      role: string;
      userId: string;
      user: {
        name: string;
        username: string;
        profileImageUrl: string | null;
      };
    }[];
  };
  role: string;
}

// New interfaces for social account-based teams
export interface SocialAccount {
  id: string;
  provider: string;
  username: string | null;
  displayName: string | null;
  profileImageUrl: string | null;
  isDefault: boolean;
  alias: string | null;
  metadata: any;
}

export interface Team {
  id: string;
  name: string;
  role: string;
  subscriptionType: string;
}

export interface SocialAccountTeamMembership {
  socialAccount: SocialAccount;
  teams: {
    id: string;
    name: string;
    role: string;
    joinedAt: string;
    slotConfig?: any;
    ownerSocialAccount?: {
      id: string;
      provider: string;
      username: string | null;
      displayName: string | null;
      profileImageUrl: string | null;
      metadata: any;
    };
  }[];
}

export interface UserAccountType {
  id: string;
  name: string;
  handle: string;
  profileImageUrl: string;
  verified: boolean;
  verifiedType: string | null;
  subscriptionType?: string;
  email?: string;
  bio?: string;
  emailVerified?: boolean;
  walletAddress?: string;
  timezone?: string;
  contentPreferences?: any;
  // Legacy team memberships - deprecated
  teamMemberships: TeamMembership[];
  // New social account system
  socialAccounts: SocialAccount[];
  socialAccountTeamMemberships?: SocialAccountTeamMembership[];
  // Current active social account and team
  currentSocialAccountId?: string;
  currentTeamId?: string;
  // Stats
  followerCount: number;
  engagementRate: number;
  isLoading: boolean;
  error?: string;
  reloadUserData?: () => void;
  getAvatar: () => JSX.Element;
  logout: () => Promise<void>;
  // New methods for social account management
  switchSocialAccount?: (socialAccountId: string, teamId?: string) => void;
  getCurrentSocialAccount?: () => SocialAccount | null;
  getCurrentTeam?: () => {
    id: string;
    name: string;
    role: string;
    slotConfig?: any;
  } | null;
  // Methods for editor display (prioritizes social account)
  getCurrentDisplayName?: () => string;
  getCurrentHandle?: () => string;
  getCurrentVerificationType?: () => string | null;
  getCurrentSubscriptionType?: () => string;
  darkMode: boolean;
  setDarkMode: (value: boolean) => void;
  // ================== TEAM CONTEXT MERGE START ==================
  // Team type
  teams: Team[];
  selectedTeamId: string | null;
  setSelectedTeamId: (teamId: string | null) => void;
  isLoadingSelectedTeam: boolean;
  // Helper: isPersonalTeam
  isPersonalTeam: (teamId: string) => boolean;
  // Helper: getTeamSocialAccount
  getTeamSocialAccount: (teamId: string) => SocialAccount | null;
  // Helper: getTeamAvatar
  getTeamAvatar: (teamId?: string | null) => JSX.Element;
  // Helper: getTeamHandle
  getTeamHandle: (teamId?: string | null) => string;
  // Helper: getTeamName
  getTeamName: (teamId?: string | null) => string;
  // Helper: getTeamProfileImageUrl
  getTeamProfileImageUrl: (teamId?: string | null) => string | null;
  // Helper: isTeamAdmin
  isTeamAdmin: (teamId: string) => boolean;
  // Helper: getTeamSubscriptionType
  getTeamSubscriptionType: () => string;
  // Helper: getTeamVerificationType
  getTeamVerificationType: () => string | null;
  // Load initial selected team from preferences
  // Sync with UserAccount context currentTeamId
  // Custom setSelectedTeamId that syncs with UserAccount context
  // Build teams list from team memberships
  // ================== TEAM CONTEXT MERGE END ==================
}

// Define a separate type for state without the getAvatar function
interface UserAccountState {
  id: string;
  name: string;
  handle: string;
  profileImageUrl: string;
  verified: boolean;
  verifiedType: string | null;
  subscriptionType?: string;
  email?: string;
  emailVerified?: boolean;
  walletAddress?: string;
  timezone?: string;
  contentPreferences?: any;
  // Legacy team memberships
  teamMemberships: TeamMembership[];
  // New social account system
  socialAccounts: SocialAccount[];
  socialAccountTeamMemberships?: SocialAccountTeamMembership[];
  currentSocialAccountId?: string;
  currentTeamId?: string;
  // Stats
  followerCount: number;
  engagementRate: number;
  isLoading: boolean;
  error?: string;
  // Add darkMode here for local state
  darkMode: boolean;
}

const UserAccountContext = createContext<UserAccountType | undefined>(
  undefined
);

export function UserAccountProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [count, setCount] = useState(0);
  // Loading avatar component
  const LoadingAvatar = () => (
    <div className="w-12 h-12 rounded-full bg-gray-800 flex items-center justify-center animate-pulse">
      <Loader2 className="w-6 h-6 text-gray-600 animate-spin" />
    </div>
  );

  // Error avatar component
  const ErrorAvatar = () => (
    <div className="w-12 h-12 rounded-full bg-red-900/20 border-2 border-red-500/20 flex items-center justify-center">
      <UserSquare2 className="w-6 h-6 text-red-500/50" />
    </div>
  );

  // Default avatar component
  const DefaultAvatar = () => (
    <div className="w-12 h-12 rounded-full bg-gray-800/50 border-2 border-gray-700 flex items-center justify-center">
      <User className="w-6 h-6 text-gray-600" />
    </div>
  );

  // Initialize darkMode from localStorage or system preference
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("darkMode");
      if (saved !== null) {
        return saved === "true";
      }
      // Fallback to system preference
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return true; // Default to dark mode for SSR
  });

  // Use the state type in useState
  const [userAccount, setUserAccount] = useState<UserAccountState>({
    id: "",
    name: "",
    handle: "",
    profileImageUrl: "",
    verified: false,
    verifiedType: null,
    subscriptionType: undefined,
    isLoading: true,
    teamMemberships: [],
    socialAccounts: [],
    socialAccountTeamMemberships: [],
    currentSocialAccountId: undefined,
    currentTeamId: undefined,
    followerCount: 0,
    engagementRate: 0,
    darkMode,
  });

  // Watch for darkMode changes and update <html> class
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (darkMode) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
  }, [darkMode]);

  const fetchUserData = useCallback(async () => {
    try {
      // Check if we have cached details
      const cachedDetails = await draftStorage.getUserDetails();

      if (
        cachedDetails &&
        cachedDetails.cachedAt &&
        Date.now() - cachedDetails.cachedAt < ONE_DAY_MS
      ) {
        // Check if there's a mismatch in selected social account that might indicate stale cache
        let selectedAccountId = localStorage.getItem("selectedSocialAccountId");
        const accountExists = cachedDetails.socialAccounts?.find(
          (account: any) =>
            account.id === selectedAccountId && account.provider !== "google"
        );
        // If user has a selected account that doesn't exist or is a Google account, pick the first non-Google account
        if (!accountExists) {
          const firstContentAccount = cachedDetails.socialAccounts?.find(
            (account: any) => account.provider !== "google"
          );
          if (firstContentAccount) {
            selectedAccountId = firstContentAccount.id;
            if (typeof selectedAccountId === "string") {
              localStorage.setItem(
                "selectedSocialAccountId",
                selectedAccountId
              );
            }
          } else {
            selectedAccountId = null;
            localStorage.removeItem("selectedSocialAccountId");
          }
        }

        // Transform team memberships to social account format for new system
        // For now, assign teams only to the first content account to avoid duplication
        // Also deduplicate teams by team ID to prevent duplicate entries
        const firstContentAccount = cachedDetails.socialAccounts?.find(
          (account: any) => account.provider !== "google"
        );

        // Deduplicate teams by team ID
        const uniqueTeams =
          cachedDetails.teamMemberships?.reduce(
            (acc: any[], membership: any) => {
              const existingTeam = acc.find(
                (team: any) => team.id === membership.team.id
              );
              if (!existingTeam) {
                acc.push({
                  id: membership.team.id,
                  name: membership.team.name,
                  role: membership.role,
                  joinedAt: new Date().toISOString(),
                });
              }
              return acc;
            },
            []
          ) || [];

        const socialAccountTeamMemberships = firstContentAccount
          ? [
              {
                socialAccount: firstContentAccount,
                teams: uniqueTeams,
              },
            ]
          : [];

        setUserAccount({
          id: cachedDetails.id,
          name: cachedDetails.name,
          handle: `@${cachedDetails.handle}`,
          profileImageUrl: cachedDetails.profileImageUrl,
          verified: cachedDetails.verified,
          verifiedType: cachedDetails.verifiedType,
          email: cachedDetails.email,
          emailVerified: cachedDetails.emailVerified,
          walletAddress: cachedDetails.walletAddress,
          timezone: cachedDetails.timezone,
          contentPreferences: cachedDetails.contentPreferences,
          teamMemberships: cachedDetails.teamMemberships || [],
          socialAccounts: cachedDetails.socialAccounts || [],
          socialAccountTeamMemberships,
          currentSocialAccountId:
            typeof selectedAccountId === "string"
              ? selectedAccountId
              : undefined,
          currentTeamId: localStorage.getItem("selectedTeamId") ?? undefined,
          followerCount: cachedDetails.followerCount,
          engagementRate: cachedDetails.engagementRate,
          subscriptionType: cachedDetails.subscriptionType,
          isLoading: false,
          darkMode,
        });
        if (cachedDetails?.id) {
          await configStorage.setCurrentUserId(cachedDetails.id);
        }
        return;
      }

      // Cache expired, not found, or detected stale data - fetch from API
      console.log("Cache expired or stale, making request");
      const response = await fetch("/api/users/profile");
      setCount((prev) => prev + 1);
      if (!response.ok) {
        if (response.status === 404 || response.status === 401) {
          window.location.href = "/auth/signin";
          return;
        }
        throw new Error("Failed to get user profile data");
      }

      const profileData = await response.json();

      // console.log("profile data received:", profileData);

      const userDetails = {
        id: profileData.userId,
        name: profileData.name,
        handle: profileData.username,
        profileImageUrl: profileData.profileImageUrl,
        verified: profileData.verified || false,
        verifiedType: profileData.verifiedType || null,
        subscriptionType: profileData.subscriptionType,
        email: profileData.email,
        emailVerified: profileData.emailVerified,
        walletAddress: profileData.walletAddress,
        timezone: profileData.timezone || "UTC",
        contentPreferences: profileData.contentPreferences,
        teamMemberships: profileData.teamMemberships || [],
        socialAccounts: profileData.socialAccounts || [],
        followerCount: profileData.followersCount,
        engagementRate: profileData.currentEngagementRate,
        darkMode: profileData.darkMode || false,
      };

      // Save to localStorage
      await draftStorage.saveUserDetails(userDetails);

      // Use the properly structured social account team memberships from API
      const socialAccountTeamMemberships =
        profileData.socialAccountTeamMemberships || [];

      // console.log(
      //   "🔄 Context setting socialAccountTeamMemberships:",
      //   socialAccountTeamMemberships
      // );

      // Auto-select first available team if none is currently selected
      const storedTeamId = localStorage.getItem("selectedTeamId");
      let currentTeamId = storedTeamId;

      // If no team is stored and user has team memberships, auto-select the first team
      if (!storedTeamId && socialAccountTeamMemberships.length > 0) {
        const firstTeam = socialAccountTeamMemberships[0].teams[0];
        if (firstTeam) {
          currentTeamId = firstTeam.id;
          localStorage.setItem("selectedTeamId", firstTeam.id);
          console.log("🎯 Auto-selected team:", firstTeam.name, firstTeam.id);
        }
      }

      let selectedAccountId = localStorage.getItem("selectedSocialAccountId");
      const accountExists = userDetails.socialAccounts?.find(
        (account: any) =>
          account.id === selectedAccountId && account.provider !== "google"
      );
      if (!accountExists) {
        const firstContentAccount = userDetails.socialAccounts?.find(
          (account: any) => account.provider !== "google"
        );
        if (firstContentAccount) {
          selectedAccountId = firstContentAccount.id;
          if (typeof selectedAccountId === "string") {
            localStorage.setItem("selectedSocialAccountId", selectedAccountId);
          }
        } else {
          selectedAccountId = null;
          localStorage.removeItem("selectedSocialAccountId");
        }
      }

      setUserAccount({
        ...userDetails,
        handle: `@${userDetails.handle}`,
        socialAccountTeamMemberships,
        currentSocialAccountId:
          typeof selectedAccountId === "string" ? selectedAccountId : undefined,
        currentTeamId: currentTeamId ?? undefined,
        isLoading: false,
        darkMode,
      });
      if (profileData?.userId) {
        await configStorage.setCurrentUserId(profileData.userId);
      }
    } catch (error) {
      setUserAccount((prevState) => ({
        ...prevState,
        isLoading: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to load user profile data",
      }));
    }
  }, []);

  const forceReloadUserData = useCallback(async () => {
    try {
      setUserAccount((prev) => ({ ...prev, isLoading: true }));

      // Skip cache check and fetch directly from API
      const response = await fetch("/api/users/profile?forceRefresh=true");

      if (!response.ok) {
        if (response.status === 404 || response.status === 401) {
          window.location.href = "/auth/signin";
          return;
        }
        throw new Error("Failed to get user profile data");
      }

      const profileData = await response.json();

      console.log("📱 Context received API data:", profileData);
      console.log(
        "🏢 socialAccountTeamMemberships in API response:",
        profileData.socialAccountTeamMemberships
      );

      const userDetails = {
        id: profileData.userId,
        name: profileData.name,
        handle: profileData.username,
        profileImageUrl: profileData.profileImageUrl,
        verified: profileData.verified || false,
        verifiedType: profileData.verifiedType || null,
        subscriptionType: profileData.subscriptionType,
        email: profileData.email,
        emailVerified: profileData.emailVerified,
        walletAddress: profileData.walletAddress,
        timezone: profileData.timezone || "UTC",
        contentPreferences: profileData.contentPreferences,
        teamMemberships: profileData.teamMemberships || [],
        socialAccounts: profileData.socialAccounts || [],
        followerCount: profileData.followerCount,
        engagementRate: profileData.currentEngagementRate,
        darkMode: profileData.darkMode || false,
      };

      // Update localStorage with fresh data
      await draftStorage.saveUserDetails(userDetails);

      // Use the properly structured social account team memberships from API
      const socialAccountTeamMemberships =
        profileData.socialAccountTeamMemberships || [];

      // Auto-select first available team if none is currently selected
      const storedTeamId = localStorage.getItem("selectedTeamId");
      let currentTeamId = storedTeamId;

      // If no team is stored and user has team memberships, auto-select the first team
      if (!storedTeamId && socialAccountTeamMemberships.length > 0) {
        const firstTeam = socialAccountTeamMemberships[0].teams[0];
        if (firstTeam) {
          currentTeamId = firstTeam.id;
          localStorage.setItem("selectedTeamId", firstTeam.id);
          console.log(
            "🎯 Auto-selected team in force reload:",
            firstTeam.name,
            firstTeam.id
          );
        }
      }

      let selectedAccountId = localStorage.getItem("selectedSocialAccountId");
      const accountExists = userDetails.socialAccounts?.find(
        (account: any) =>
          account.id === selectedAccountId && account.provider !== "google"
      );
      if (!accountExists) {
        const firstContentAccount = userDetails.socialAccounts?.find(
          (account: any) => account.provider !== "google"
        );
        if (firstContentAccount) {
          selectedAccountId = firstContentAccount.id;
          if (typeof selectedAccountId === "string") {
            localStorage.setItem("selectedSocialAccountId", selectedAccountId);
          }
        } else {
          selectedAccountId = null;
          localStorage.removeItem("selectedSocialAccountId");
        }
      }

      setUserAccount({
        ...userDetails,
        handle: `@${userDetails.handle}`,
        socialAccountTeamMemberships,
        currentSocialAccountId:
          typeof selectedAccountId === "string" ? selectedAccountId : undefined,
        currentTeamId: currentTeamId ?? undefined,
        isLoading: false,
        darkMode,
      });
      if (profileData?.userId) {
        await configStorage.setCurrentUserId(profileData.userId);
      }
    } catch (error) {
      setUserAccount((prevState) => ({
        ...prevState,
        isLoading: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to load user profile data",
      }));
    }
  }, []);

  // In the logout function, replace the localStorage clearing with:
  const logout = useCallback(async () => {
    try {
      // Call the logout endpoint
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("Logout failed");
      }

      // Record logout time for sync tracking
      await recordLogoutForSync();

      // Clear IndexedDB data and localStorage auth data
      const userId = await draftStorage.getCurrentUserId();

      if (userId) {
        await draftStorage.logout();
      }

      // Reset user account state
      setUserAccount({
        id: "",
        name: "",
        handle: "",
        profileImageUrl: "",
        verified: false,
        verifiedType: null,
        subscriptionType: undefined,
        isLoading: false,
        teamMemberships: [],
        socialAccounts: [],
        socialAccountTeamMemberships: [],
        currentSocialAccountId: undefined,
        currentTeamId: undefined,
        followerCount: 0,
        engagementRate: 0,
        darkMode,
      });

      // Navigate to homepage
      window.location.href = "/";
    } catch (error) {
      console.error("Error logging out:", error);
      throw error;
    }
  }, []);

  useEffect(() => {
    fetchUserData();
  }, [fetchUserData]);

  // Social account management methods
  const switchSocialAccount = useCallback(
    (socialAccountId: string, teamId?: string) => {
      setUserAccount((prev) => ({
        ...prev,
        currentSocialAccountId: socialAccountId,
        currentTeamId: teamId || prev.currentTeamId,
      }));

      // Store in localStorage for persistence
      localStorage.setItem("selectedSocialAccountId", socialAccountId);
      if (teamId) {
        localStorage.setItem("selectedTeamId", teamId);
      }

      // If no teamId provided, we'll let the team building effect handle auto-selection
      // This ensures we get the correct teams for the new social account first
    },
    []
  );

  const getCurrentSocialAccount = useCallback((): SocialAccount | null => {
    if (!userAccount.currentSocialAccountId) return null;
    // Only return non-Google accounts (content publishing accounts)
    return (
      userAccount.socialAccounts.find(
        (account) =>
          account.id === userAccount.currentSocialAccountId &&
          account.provider !== "google"
      ) || null
    );
  }, [userAccount.currentSocialAccountId, userAccount.socialAccounts]);

  const getCurrentTeam = useCallback(() => {
    if (!userAccount.currentTeamId || !userAccount.socialAccountTeamMemberships)
      return null;

    for (const membership of userAccount.socialAccountTeamMemberships) {
      const team = membership.teams.find(
        (t) => t.id === userAccount.currentTeamId
      );
      if (team) return team;
    }
    return null;
  }, [userAccount.currentTeamId, userAccount.socialAccountTeamMemberships]);

  // Get current display name for editors (prioritizes social account)
  const getCurrentDisplayName = useCallback(() => {
    const currentSocialAccount = getCurrentSocialAccount();
    if (currentSocialAccount) {
      return (
        currentSocialAccount.displayName ||
        currentSocialAccount.username ||
        userAccount.name
      );
    }
    // Fallback to user name or email for users without Twitter
    return userAccount.name || userAccount.email?.split("@")[0] || "User";
  }, [getCurrentSocialAccount, userAccount.name, userAccount.email]);

  // Get current handle for editors (prioritizes social account)
  const getCurrentHandle = useCallback(() => {
    const currentSocialAccount = getCurrentSocialAccount();
    if (currentSocialAccount && currentSocialAccount.username) {
      return `@${currentSocialAccount.username}`;
    }
    // Fallback for users without Twitter - use their email username or generic handle
    if (userAccount.email) {
      return `@${userAccount.email.split("@")[0]}`;
    }
    return userAccount.handle || "@user";
  }, [getCurrentSocialAccount, userAccount.handle, userAccount.email]);

  // Get current verification type for editors (prioritizes social account)
  const getCurrentVerificationType = useCallback(() => {
    const currentSocialAccount = getCurrentSocialAccount();
    if (currentSocialAccount && currentSocialAccount.metadata) {
      // For Twitter accounts, check verification in metadata
      if (
        currentSocialAccount.provider === "twitter" &&
        currentSocialAccount.metadata.verified_type
      ) {
        return currentSocialAccount.metadata.verified_type;
      }
      // Add other providers as needed
    }
    // Fallback to user's verification type
    return userAccount.verifiedType;
  }, [getCurrentSocialAccount, userAccount.verifiedType]);

  // Get current subscription type for editors (prioritizes user's subscription)
  const getCurrentSubscriptionType = useCallback(() => {
    // For now, subscription is user-level, not social account level
    // In the future, this might be extended to support per-social-account subscriptions
    return userAccount.subscriptionType || "None";
  }, [userAccount.subscriptionType]);

  const getAvatar = () => {
    if (userAccount.isLoading) return <LoadingAvatar />;
    if (userAccount.error) return <ErrorAvatar />;

    // Try to get current social account avatar first
    const currentSocialAccount = getCurrentSocialAccount();
    const avatarUrl =
      currentSocialAccount?.profileImageUrl || userAccount.profileImageUrl;

    if (!avatarUrl) return <DefaultAvatar />;

    return (
      <Image
        src={avatarUrl}
        alt={userAccount.name}
        width={10}
        height={10}
        className="w-10 h-10 rounded-full border-2 border-gray-700 hover:border-blue-500 transition-colors duration-200"
      />
    );
  };

  // ================== TEAM CONTEXT MERGE START ==================
  // Team type
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [isLoadingSelectedTeam, setIsLoadingSelectedTeam] = useState(true);

  // Helper: isPersonalTeam
  const isPersonalTeam = useCallback(
    (teamId: string): boolean => {
      if (
        !userAccount.socialAccountTeamMemberships ||
        !userAccount.socialAccounts
      ) {
        return false;
      }

      // A team is "personal" only if it's the user's own personal team
      // This should be determined by checking if the team represents the user's own account
      // rather than just checking if they own one of the social accounts

      // For now, let's be more conservative and only consider it personal if:
      // 1. The team has no ownerSocialAccount (indicating it's a personal team)
      // 2. OR if we have a specific way to identify personal teams

      for (const membership of userAccount.socialAccountTeamMemberships) {
        const team = membership.teams.find((t) => t.id === teamId);
        if (team) {
          // If the team has no ownerSocialAccount, it's likely a personal team
          if (!team.ownerSocialAccount) {
            return true;
          }

          // For now, let's be conservative and not treat teams with ownerSocialAccount as personal
          // This prevents the issue where any team where the user owns a social account is treated as personal
          return false;
        }
      }

      return false;
    },
    [userAccount.socialAccountTeamMemberships, userAccount.socialAccounts]
  );

  // Helper: getTeamSocialAccount
  const getTeamSocialAccount = useCallback(
    (teamId: string) => {
      if (isPersonalTeam(teamId)) {
        const currentSocialAccount = getCurrentSocialAccount?.();
        return currentSocialAccount;
      }
      if (userAccount.socialAccountTeamMemberships) {
        for (const membership of userAccount.socialAccountTeamMemberships) {
          const team = membership.teams.find((t) => t.id === teamId);
          if (team) {
            return membership.socialAccount;
          }
        }
      }
      return null;
    },
    [
      isPersonalTeam,
      getCurrentSocialAccount,
      userAccount.socialAccountTeamMemberships,
    ]
  );

  // Helper: getTeamAvatar
  const getTeamAvatar = useCallback(
    (teamId?: string | null): JSX.Element => {
      const targetTeamId = teamId || selectedTeamId;
      if (!targetTeamId || isPersonalTeam(targetTeamId)) {
        return getAvatar();
      }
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
      const teamMembership = userAccount.teamMemberships.find(
        (membership) => membership.team.id === targetTeamId
      );
      if (!teamMembership) {
        return <DefaultAvatar />;
      }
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
      userAccount.teamMemberships,
    ]
  );

  // Helper: getTeamHandle
  const getTeamHandle = useCallback(
    (teamId?: string | null): string => {
      const targetTeamId = teamId || selectedTeamId;
      if (!targetTeamId || isPersonalTeam(targetTeamId)) {
        return getCurrentHandle?.() || userAccount.handle;
      }
      const teamSocialAccount = getTeamSocialAccount(targetTeamId);
      if (teamSocialAccount?.username) {
        return `@${teamSocialAccount.username}`;
      }
      const teamMembership = userAccount.teamMemberships.find(
        (membership) => membership.team.id === targetTeamId
      );
      if (!teamMembership) {
        return userAccount.handle;
      }
      const teamCreator = teamMembership.team.members?.find(
        (member) => member && member.userId === targetTeamId
      );
      return teamCreator?.user.username
        ? `@${teamCreator.user.username}`
        : userAccount.handle;
    },
    [
      selectedTeamId,
      isPersonalTeam,
      getCurrentHandle,
      userAccount.handle,
      getTeamSocialAccount,
      userAccount.teamMemberships,
    ]
  );

  // Helper: getTeamName
  const getTeamName = useCallback(
    (teamId?: string | null): string => {
      const targetTeamId = teamId || selectedTeamId;
      if (!targetTeamId || isPersonalTeam(targetTeamId)) {
        return getCurrentDisplayName?.() || userAccount.name;
      }
      const teamSocialAccount = getTeamSocialAccount(targetTeamId);
      if (teamSocialAccount) {
        return (
          teamSocialAccount.displayName ||
          teamSocialAccount.username ||
          userAccount.name
        );
      }
      const teamMembership = userAccount.teamMemberships.find(
        (membership) => membership.team.id === targetTeamId
      );
      if (!teamMembership) {
        return userAccount.name;
      }
      const teamCreator = teamMembership.team.members?.find(
        (member) => member && member.userId === targetTeamId
      );
      return teamCreator?.user.name || userAccount.name;
    },
    [
      selectedTeamId,
      isPersonalTeam,
      getCurrentDisplayName,
      userAccount.name,
      getTeamSocialAccount,
      userAccount.teamMemberships,
    ]
  );

  // Helper: getTeamProfileImageUrl
  const getTeamProfileImageUrl = useCallback(
    (teamId?: string | null): string | null => {
      const targetTeamId = teamId || selectedTeamId;
      if (!targetTeamId || isPersonalTeam(targetTeamId)) {
        return getCurrentSocialAccount?.()?.profileImageUrl || null;
      }
      const teamSocialAccount = getTeamSocialAccount(targetTeamId);
      if (teamSocialAccount?.profileImageUrl) {
        return teamSocialAccount.profileImageUrl;
      }
      const teamMembership = userAccount.teamMemberships.find(
        (membership) => membership.team.id === targetTeamId
      );
      if (!teamMembership) {
        return null;
      }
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
      userAccount.teamMemberships,
    ]
  );

  // Helper: isTeamAdmin
  const isTeamAdmin = (teamId: string): boolean => {
    if (isPersonalTeam(teamId)) return true;
    const team = userAccount.teamMemberships?.find(
      (t) => t && t.team && t.team.id === teamId
    );
    return team?.role
      ? ["owner", "manager", "admin"].includes(team.role)
      : false;
  };

  // Helper: getTeamSubscriptionType
  const getTeamSubscriptionType = useCallback((): string => {
    if (!selectedTeamId || isPersonalTeam(selectedTeamId)) {
      return (
        getCurrentSubscriptionType?.() || userAccount.subscriptionType || "None"
      );
    }
    const teamSocialAccount = getTeamSocialAccount(selectedTeamId);
    if (teamSocialAccount?.metadata?.subscriptionType) {
      return teamSocialAccount.metadata.subscriptionType;
    }
    if (teamSocialAccount?.metadata?.subscription_type) {
      return teamSocialAccount.metadata.subscription_type;
    }
    const selectedTeam = teams.find((team) => team.id === selectedTeamId);
    return selectedTeam?.subscriptionType || "None";
  }, [
    selectedTeamId,
    isPersonalTeam,
    getCurrentSubscriptionType,
    userAccount.subscriptionType,
    teams,
    getTeamSocialAccount,
  ]);

  // Helper: getTeamVerificationType
  const getTeamVerificationType = useCallback((): string | null => {
    if (!selectedTeamId || isPersonalTeam(selectedTeamId)) {
      return getCurrentVerificationType?.() || userAccount.verifiedType;
    }
    const teamSocialAccount = getTeamSocialAccount(selectedTeamId);
    if (teamSocialAccount?.metadata?.verifiedType) {
      return teamSocialAccount.metadata.verifiedType;
    }
    if (teamSocialAccount?.metadata?.verified_type) {
      return teamSocialAccount.metadata.verified_type;
    }
    const teamMembership = userAccount.teamMemberships.find(
      (membership) => membership.team.id === selectedTeamId
    );
    if (!teamMembership) {
      return getCurrentVerificationType?.() || userAccount.verifiedType;
    }
    return (
      teamMembership.team.owner?.verifiedType ||
      getCurrentVerificationType?.() ||
      userAccount.verifiedType
    );
  }, [
    selectedTeamId,
    isPersonalTeam,
    getTeamSocialAccount,
    userAccount.teamMemberships,
    getCurrentVerificationType,
    userAccount.verifiedType,
  ]);

  // Load initial selected team from preferences
  useEffect(() => {
    const loadSelectedTeam = async () => {
      if (typeof window === "undefined") {
        setIsLoadingSelectedTeam(false);
        return;
      }
      try {
        const savedTeamId = await import("@/utils/preferencesManager").then(
          (m) => m.userPreferencesManager.getSelectedTeam()
        );
        setSelectedTeamId(savedTeamId);
      } catch (error) {
        setIsLoadingSelectedTeam(false);
      } finally {
        setIsLoadingSelectedTeam(false);
      }
    };
    loadSelectedTeam();
  }, []);

  // Sync with UserAccount context currentTeamId
  useEffect(() => {
    if (
      userAccount.currentTeamId &&
      userAccount.currentTeamId !== selectedTeamId
    ) {
      setSelectedTeamId(userAccount.currentTeamId);
    }
  }, [userAccount.currentTeamId, selectedTeamId]);

  // Custom setSelectedTeamId that syncs with UserAccount context
  const setSelectedTeamIdSynced = useCallback(
    (teamId: string | null) => {
      setSelectedTeamId(teamId);
      if (teamId && userAccount.currentSocialAccountId && switchSocialAccount) {
        switchSocialAccount(userAccount.currentSocialAccountId, teamId);
      }
    },
    [userAccount.currentSocialAccountId, switchSocialAccount]
  );

  // Build teams list from team memberships
  useEffect(() => {
    const buildTeamsList = () => {
      const allTeams: Team[] = [];

      // Get current social account
      const currentSocialAccount = getCurrentSocialAccount?.();

      if (
        userAccount.socialAccountTeamMemberships &&
        userAccount.socialAccountTeamMemberships.length > 0
      ) {
        // If we have a current social account, only show teams for that account
        if (currentSocialAccount) {
          const membership = userAccount.socialAccountTeamMemberships.find(
            (membership) =>
              membership.socialAccount.id === currentSocialAccount.id
          );
          if (membership) {
            membership.teams.forEach((team) => {
              allTeams.push({
                id: team.id,
                name: team.name,
                role: team.role,
                subscriptionType:
                  team.ownerSocialAccount?.metadata?.subscriptionType || "None",
              });
            });
          }
        } else {
          // If no current social account, show all teams (fallback)
          userAccount.socialAccountTeamMemberships.forEach((membership) => {
            membership.teams.forEach((team) => {
              if (!allTeams.find((t) => t.id === team.id)) {
                allTeams.push({
                  id: team.id,
                  name: team.name,
                  role: team.role,
                  subscriptionType:
                    team.ownerSocialAccount?.metadata?.subscriptionType ||
                    "None",
                });
              }
            });
          });
        }
      }

      // Fallback to legacy team memberships if no social account teams
      if (
        allTeams.length === 0 &&
        userAccount.teamMemberships &&
        userAccount.teamMemberships.length > 0
      ) {
        userAccount.teamMemberships.forEach((membership) => {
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

      setTeams(allTeams);

      // Auto-select first team if no team is selected and we have teams
      // Also auto-select if current team is not in the new team list
      if (allTeams.length > 0) {
        const currentTeamExists =
          selectedTeamId && allTeams.find((t) => t.id === selectedTeamId);
        if (!selectedTeamId || !currentTeamExists) {
          const firstTeam = allTeams[0];
          setSelectedTeamId(firstTeam.id);
          localStorage.setItem("selectedTeamId", firstTeam.id);

          // Also update the user account context
          setUserAccount((prev) => ({
            ...prev,
            currentTeamId: firstTeam.id,
          }));
        }
      }
    };
    buildTeamsList();
  }, [
    userAccount.teamMemberships,
    userAccount.socialAccountTeamMemberships,
    getCurrentSocialAccount,
    selectedTeamId,
  ]);
  // ================== TEAM CONTEXT MERGE END ==================

  // Enhanced setDarkMode that persists to localStorage
  const setDarkModePersistent = (value: boolean) => {
    setDarkMode(value);
    if (typeof window !== "undefined") {
      localStorage.setItem("darkMode", value.toString());
    }
  };

  const contextValue: UserAccountType = {
    ...userAccount,
    darkMode,
    setDarkMode: setDarkModePersistent,
    reloadUserData: forceReloadUserData,
    getAvatar,
    logout,
    switchSocialAccount,
    getCurrentSocialAccount,
    getCurrentTeam,
    getCurrentDisplayName,
    getCurrentHandle,
    getCurrentVerificationType,
    getCurrentSubscriptionType,
    // ================== TEAM CONTEXT MERGE START ==================
    teams,
    selectedTeamId,
    setSelectedTeamId: setSelectedTeamIdSynced,
    isLoadingSelectedTeam,
    isPersonalTeam,
    getTeamSocialAccount,
    getTeamAvatar,
    getTeamHandle,
    getTeamName,
    getTeamProfileImageUrl,
    isTeamAdmin,
    getTeamSubscriptionType,
    getTeamVerificationType,
    // ================== TEAM CONTEXT MERGE END ==================
  };

  return (
    <UserAccountContext.Provider value={contextValue}>
      {children}
    </UserAccountContext.Provider>
  );
}

export function useUserAccount() {
  const context = useContext(UserAccountContext);
  if (context === undefined) {
    throw new Error("useUserAccount must be used within a UserAccountProvider");
  }
  return context;
}
