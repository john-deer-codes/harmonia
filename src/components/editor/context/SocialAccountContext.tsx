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
import {
  SocialAccountTeamProvider,
  useSocialAccountTeam,
  useCurrentSocialAccount,
  useCurrentTeam,
  useTeamPermissions,
} from "@/hooks/useSocialAccountTeamContext";
import {
  TwitterMetadata,
  GoogleMetadata,
  getUserContentPreferences,
} from "@/types/social-accounts";
import {
  IconBrandInstagram,
  IconBrandLinkedin,
  IconBrandTiktok,
  IconBrandTwitter,
} from "@tabler/icons-react";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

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

export interface UserWithSocialAccounts {
  id: string;
  name: string;
  email: string;
  profileImageUrl: string | null;
  emailVerified: boolean;
  walletAddress: string | null;
  timezone: string;
  contentPreferences: any;
  socialAccounts: SocialAccount[];
  isLoading: boolean;
  error?: string;
  reloadUserData?: () => void;
  getAvatar: () => JSX.Element;
  logout: () => Promise<void>;
}

// Define a separate type for state without the functions
interface UserWithSocialAccountsState {
  id: string;
  name: string;
  email: string;
  profileImageUrl: string | null;
  emailVerified: boolean;
  walletAddress: string | null;
  timezone: string;
  contentPreferences: any;
  socialAccounts: SocialAccount[];
  isLoading: boolean;
  error?: string;
}

const SocialAccountContext = createContext<UserWithSocialAccounts | undefined>(
  undefined
);

// Provider component that wraps both social account data and team functionality
export function SocialAccountProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SocialAccountTeamProvider>
      <SocialAccountDataProvider>{children}</SocialAccountDataProvider>
    </SocialAccountTeamProvider>
  );
}

// Internal provider for social account data
function SocialAccountDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [userAccount, setUserAccount] = useState<UserWithSocialAccountsState>({
    id: "",
    name: "",
    email: "",
    profileImageUrl: null,
    emailVerified: false,
    walletAddress: null,
    timezone: "UTC",
    contentPreferences: null,
    socialAccounts: [],
    isLoading: true,
  });

  const { refreshContexts } = useSocialAccountTeam();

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

  const fetchUserData = useCallback(async () => {
    try {
      // First check localStorage
      const cachedDetails = await draftStorage.getUserDetails();

      if (
        cachedDetails &&
        cachedDetails.cachedAt &&
        Date.now() - cachedDetails.cachedAt < ONE_DAY_MS
      ) {
        const contentPrefs = getUserContentPreferences(
          cachedDetails.contentPreferences
        );

        setUserAccount({
          id: cachedDetails.id,
          name: cachedDetails.name,
          email: cachedDetails.email || "",
          profileImageUrl: cachedDetails.profileImageUrl,
          emailVerified: cachedDetails.emailVerified || false,
          walletAddress: cachedDetails.walletAddress ?? null,
          timezone: contentPrefs?.timezone || "UTC",
          contentPreferences: cachedDetails.contentPreferences,
          socialAccounts: cachedDetails.socialAccounts || [],
          isLoading: false,
        });
        if (cachedDetails?.id) {
          await configStorage.setCurrentUserId(cachedDetails.id);
        }
        return;
      } else {
        console.log("Cache expired or not found, making request");
        const response = await fetch("/api/users/profile");

        if (!response.ok) {
          if (response.status === 404 || response.status === 401) {
            window.location.href = "/auth/signin";
            return;
          }
          throw new Error("Failed to get user profile data");
        }

        const profileData = await response.json();

        // Get primary Twitter account for legacy fields
        const primaryTwitter = profileData.socialAccounts?.find(
          (account: any) => account.provider === "twitter" && account.isDefault
        );

        const userDetails = {
          id: profileData.id,
          name: profileData.name,
          email: profileData.email,
          profileImageUrl: profileData.profileImageUrl,
          emailVerified: profileData.emailVerified,
          walletAddress: profileData.walletAddress,
          timezone: profileData.timezone || "UTC",
          contentPreferences: profileData.contentPreferences,
          socialAccounts: profileData.socialAccounts || [],
          // Legacy fields for backward compatibility
          handle: profileData.username || profileData.email.split("@")[0],
          verified: profileData.verified || false,
          verifiedType: profileData.verifiedType,
          subscriptionType: profileData.subscriptionType || "None",
          followerCount: profileData.followerCount || 0,
          followingCount: profileData.followingCount || 0,
          engagementRate: profileData.currentEngagementRate || 0,
        };

        // Save to localStorage
        await draftStorage.saveUserDetails({
          ...userDetails,
          cachedAt: Date.now(),
        });

        // Refresh team contexts after user data is loaded
        await refreshContexts();
        if (profileData?.id) {
          await configStorage.setCurrentUserId(profileData.id);
        }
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
  }, [refreshContexts]);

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

      const userDetails = {
        id: profileData.id,
        name: profileData.name,
        email: profileData.email,
        profileImageUrl: profileData.profileImageUrl,
        emailVerified: profileData.emailVerified,
        walletAddress: profileData.walletAddress,
        timezone: profileData.timezone || "UTC",
        contentPreferences: profileData.contentPreferences,
        socialAccounts: profileData.socialAccounts || [],
        // Legacy fields
        handle: profileData.username || profileData.email.split("@")[0],
        verified: profileData.verified || false,
        verifiedType: profileData.verifiedType,
        subscriptionType: profileData.subscriptionType || "None",
        followerCount: profileData.followerCount || 0,
        followingCount: profileData.followingCount || 0,
        engagementRate: profileData.currentEngagementRate || 0,
      };

      // Update localStorage with fresh data
      await draftStorage.saveUserDetails({
        ...userDetails,
        cachedAt: Date.now(),
      });

      // Refresh team contexts
      await refreshContexts();
      if (profileData?.id) {
        await configStorage.setCurrentUserId(profileData.id);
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
  }, [refreshContexts]);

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
        email: "",
        profileImageUrl: null,
        emailVerified: false,
        walletAddress: null,
        timezone: "UTC",
        contentPreferences: null,
        socialAccounts: [],
        isLoading: false,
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

  const getAvatar = () => {
    if (userAccount.isLoading) return <LoadingAvatar />;
    if (userAccount.error) return <ErrorAvatar />;

    // Try to get current social account avatar first
    const currentSocialAccount = userAccount.socialAccounts.find(
      (account) => account.isDefault
    );
    const avatarUrl =
      currentSocialAccount?.profileImageUrl || userAccount.profileImageUrl;

    if (!avatarUrl) return <DefaultAvatar />;

    return (
      <Image
        src={avatarUrl}
        alt={userAccount.name}
        width={48}
        height={48}
        className="w-12 h-12 rounded-full border-2 border-gray-700 hover:border-blue-500 transition-colors duration-200"
      />
    );
  };

  const contextValue: UserWithSocialAccounts = {
    ...userAccount,
    reloadUserData: forceReloadUserData,
    getAvatar,
    logout,
  };

  return (
    <SocialAccountContext.Provider value={contextValue}>
      {children}
    </SocialAccountContext.Provider>
  );
}

// Hook to use the social account context
export function useSocialAccount() {
  const context = useContext(SocialAccountContext);
  if (context === undefined) {
    throw new Error(
      "useSocialAccount must be used within a SocialAccountProvider"
    );
  }
  return context;
}

// Enhanced hook that combines user data with current social account context
export function useCurrentSocialAccountWithUser() {
  const user = useSocialAccount();
  const currentSocialAccount = useCurrentSocialAccount();
  const currentTeam = useCurrentTeam();
  const permissions = useTeamPermissions();

  return {
    user,
    currentSocialAccount,
    currentTeam,
    permissions,
    // Helper to get provider-specific data
    getProviderIcon: (provider: string) => {
      switch (provider) {
        case "twitter":
          return <IconBrandTwitter className="w-4 h-4" />;
        case "linkedIn":
          return <IconBrandLinkedin className="w-4 h-4" />;
        case "instagram":
          return <IconBrandInstagram className="w-4 h-4" />;
        case "tiktok":
          return <IconBrandTiktok className="w-4 h-4" />;
        default:
          return <User className="w-4 h-4" />;
      }
    },
    // Get display name for social account
    getDisplayName: (account: SocialAccount) => {
      return (
        account.alias ||
        account.displayName ||
        account.username ||
        `${account.provider} account`
      );
    },
  };
}

// Legacy compatibility - maps old useUserAccount to new system
export function useUserAccount() {
  console.warn("useUserAccount is deprecated. Use useSocialAccount instead.");
  return useSocialAccount();
}
