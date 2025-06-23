// lib/session.ts
import { TwitterSessionData, TwitterUserData } from "@/types/twitter";
import { cookies } from "next/headers";
import { type NextRequest } from "next/server";
import { prismaDb } from "./db/prisma_service";

// New user session type for the updated schema
export interface UserSession {
  user: {
    id: string;
    email: string;
    name: string;
    profileImageUrl?: string;
    emailVerified: boolean;
    onboardingCompleted: boolean;
  };
  tokens: {
    accessToken: string;
    refreshToken?: string;
    expiresAt?: string;
  } | null;
  provider: string;
}

export async function getSession(request: NextRequest) {
  const cookieStore = cookies();

  return {
    get: (key: string) => {
      return cookieStore.get(key)?.value;
    },
    set: (key: string, value: string) => {
      cookieStore.set(key, value, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      });
    },
    update: async (key: string, value: string) => {
      // Remove existing cookie first
      cookieStore.delete(key);

      // Set new value
      cookieStore.set(key, value, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      });
    },
  };
}

/**
 * Get current user from the new session format (Google-based auth)
 */
export async function getCurrentUser(): Promise<UserSession | null> {
  const cookieStore = cookies();
  const sessionCookie = cookieStore.get("user_session");

  if (!sessionCookie?.value) return null;

  try {
    const sessionData = JSON.parse(sessionCookie.value) as UserSession;
    return sessionData;
  } catch {
    return null;
  }
}

/**
 * Migration helper: Get user from either old or new session format
 * This function helps during the transition period
 */
export async function getCurrentUserOrLegacy(): Promise<{
  userId: string;
  email?: string;
  name?: string;
  profileImageUrl?: string;
  isLegacy: boolean;
} | null> {
  // Try new session first
  const newSession = await getCurrentUser();
  if (newSession) {
    return {
      userId: newSession.user.id,
      email: newSession.user.email,
      name: newSession.user.name,
      profileImageUrl: newSession.user.profileImageUrl,
      isLegacy: false,
    };
  }

  // Fallback to legacy session
  const cookieStore = cookies();
  const legacySession = cookieStore.get("twitter_session");

  if (!legacySession?.value) return null;

  try {
    const sessionData = JSON.parse(legacySession.value) as TwitterSessionData;
    return {
      userId: sessionData.userData.id,
      email: undefined, // Twitter session doesn't have email
      name: sessionData.userData.name,
      profileImageUrl: sessionData.userData.profile_image_url,
      isLegacy: true,
    };
  } catch {
    return null;
  }
}

/**
 * Get current user with social accounts
 */
export async function getCurrentUserWithSocialAccounts() {
  const session = await getCurrentUser();
  if (!session) return null;

  const user = await prismaDb.users.findUnique({
    where: { id: session.user.id },
    include: {
      socialAccounts: {
        where: { isActive: true },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      },
    },
  });

  return user;
}

/**
 * Check if user is authenticated
 */
export async function isAuthenticated(): Promise<boolean> {
  const session = await getCurrentUser();
  return session !== null;
}

/**
 * Get user's default social account for a specific provider
 */
export async function getUserDefaultSocialAccount(provider: string) {
  const session = await getCurrentUser();
  if (!session) return null;

  return await prismaDb.social_accounts.findFirst({
    where: {
      userId: session.user.id,
      provider,
      isDefault: true,
      isActive: true,
    },
  });
}

/**
 * Legacy function - get user from Twitter session (for backward compatibility)
 * @deprecated Use getCurrentUser() instead
 */
export async function getUserFromSession(): Promise<TwitterUserData | null> {
  const cookieStore = cookies();
  const sessionCookie = cookieStore.get("twitter_session");

  if (!sessionCookie?.value) return null;

  try {
    const sessionData = JSON.parse(sessionCookie.value) as TwitterSessionData;
    return sessionData.userData;
  } catch {
    return null;
  }
}

/**
 * Legacy function - get user data from Twitter session (for backward compatibility)
 * @deprecated Use getCurrentUser() instead
 */
export async function getUserData(request: NextRequest): Promise<{
  userId: string;
  tokens: {
    accessToken: string;
    refreshToken: string;
    expiresAt: string;
  };
  userData: {
    id: string;
    name: string;
    username: string;
    profile_image_url: string;
    verified: boolean;
    verified_type: string;
    followerCount: number;
    averageEngagement: number;
  };
} | null> {
  const session = await getSession(request);
  const twitterSession = session.get("twitter_session");

  if (!twitterSession) return null;

  try {
    const sessionData = JSON.parse(twitterSession);

    if (!sessionData.userData?.id || !sessionData.tokens) return null;

    return {
      userId: sessionData.userData.id,
      tokens: sessionData.tokens,
      userData: sessionData.userData,
    };
  } catch (error) {
    console.error("Error parsing session:", error);
    return null;
  }
}

/**
 * Clear user session (logout)
 */
export async function clearUserSession() {
  const cookieStore = cookies();
  cookieStore.delete("user_session");
  cookieStore.delete("twitter_session"); // Clear legacy session too
}

/**
 * Refresh user session data from database
 */
export async function refreshUserSession() {
  const currentSession = await getCurrentUser();
  if (!currentSession) return null;

  const user = await prismaDb.users.findUnique({
    where: { id: currentSession.user.id },
  });

  if (!user) return null;

  const googleAccount = await prismaDb.social_accounts.findFirst({
    where: {
      userId: user.id,
      provider: "google",
      isActive: true,
    },
  });

  const updatedSession: UserSession = {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      profileImageUrl: user.profileImageUrl ?? undefined,
      emailVerified: user.emailVerified,
      onboardingCompleted: user.onboardingCompleted,
    },
    tokens: googleAccount
      ? {
          accessToken: googleAccount.accessToken ?? undefined,
          refreshToken: googleAccount.refreshToken ?? undefined,
          expiresAt: googleAccount.expiresAt?.toISOString(),
        }
      : null,
    provider: "google",
  };

  const cookieStore = cookies();
  cookieStore.set("user_session", JSON.stringify(updatedSession), {
    httpOnly: true,
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  return updatedSession;
}
