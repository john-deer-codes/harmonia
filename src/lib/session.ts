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
  const cookieStore = await cookies();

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
  const cookieStore = await cookies();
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
  const cookieStore = await cookies();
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
 * Clear user session (logout)
 */
export async function clearUserSession() {
  const cookieStore = await cookies();
  cookieStore.delete("user_session");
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

  const cookieStore = await cookies();
  cookieStore.set("user_session", JSON.stringify(updatedSession), {
    httpOnly: true,
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  return updatedSession;
}

/**
 * Refresh user session with updated tokens from database
 * This is useful after token refresh operations
 */
export async function refreshUserSessionWithTokens(
  userId: string,
  tokenData: {
    accessToken: string;
    refreshToken?: string;
    expiresIn: number;
  }
) {
  const user = await prismaDb.users.findUnique({
    where: { id: userId },
  });

  if (!user) return null;

  // Use provided token data
  const expiresAt = new Date(Date.now() + tokenData.expiresIn * 1000);
  const tokens = {
    accessToken: tokenData.accessToken,
    refreshToken: tokenData.refreshToken,
    expiresAt: expiresAt.toISOString(),
  };

  const updatedSession: UserSession = {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      profileImageUrl: user.profileImageUrl ?? undefined,
      emailVerified: user.emailVerified,
      onboardingCompleted: user.onboardingCompleted,
    },
    tokens,
    provider: "google",
  };

  const cookieStore = await cookies();
  cookieStore.set("user_session", JSON.stringify(updatedSession), {
    httpOnly: true,
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  return updatedSession;
}
