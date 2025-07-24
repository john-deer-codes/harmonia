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
import { draftStorage } from "@/utils/localStorage";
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

  const [darkMode, setDarkMode] = useState<boolean>(true);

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
        const selectedAccountId = localStorage.getItem(
          "selectedSocialAccountId"
        );
        const accountExists = cachedDetails.socialAccounts?.find(
          (account: any) =>
            account.id === selectedAccountId && account.provider !== "google"
        );

        // If user has a selected account that doesn't exist in cache, refresh from API
        if (selectedAccountId && !accountExists) {
          console.log(
            "Detected stale cache - selected account not found, refreshing from API"
          );
          // Skip cache and fetch fresh data
        } else {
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
              localStorage.getItem("selectedSocialAccountId") ||
              cachedDetails.socialAccounts?.find(
                (account) => account.provider !== "google"
              )?.id,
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

      setUserAccount({
        ...userDetails,
        handle: `@${userDetails.handle}`,
        socialAccountTeamMemberships,
        currentSocialAccountId:
          localStorage.getItem("selectedSocialAccountId") ||
          userDetails.socialAccounts.find(
            (account: any) => account.provider !== "google"
          )?.id,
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

      setUserAccount({
        ...userDetails,
        handle: `@${userDetails.handle}`,
        socialAccountTeamMemberships,
        currentSocialAccountId:
          localStorage.getItem("selectedSocialAccountId") ||
          userDetails.socialAccounts.find(
            (account: any) => account.provider !== "google"
          )?.id,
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

  const contextValue: UserAccountType = {
    ...userAccount,
    darkMode,
    setDarkMode,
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
