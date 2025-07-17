import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prismaDb } from "../db/prisma_service";
import { getSession } from "../session";

interface GoogleTokens {
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
  idToken: string;
}

interface GoogleUserInfo {
  id: string;
  email: string;
  name: string;
  picture?: string;
  verified_email: boolean;
}

export async function initiateGoogleAuth(redirectUrl?: string) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
    const clientId = process.env.GOOGLE_CLIENT_ID;

    if (!clientId) {
      throw new Error("Google Client ID not configured");
    }

    // Store redirect URL in session
    if (redirectUrl) {
      const cookieStore = await cookies();
      cookieStore.set("returnUrl", redirectUrl, {
        path: "/",
        httpOnly: false,
        sameSite: "lax",
        maxAge: 3600, // 1 hour
      });
    }

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: `${baseUrl}/api/auth/google/callback`,
      response_type: "code",
      scope: "openid email profile https://www.googleapis.com/auth/calendar",
      access_type: "offline",
      prompt: "consent",
    });

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

    return NextResponse.json({ url: authUrl });
  } catch (error) {
    console.error("Error initiating Google auth:", error);
    return NextResponse.json(
      { error: "Failed to initiate Google authentication" },
      { status: 500 }
    );
  }
}

export async function handleGoogleCallback(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get("code");
    const error = searchParams.get("error");

    if (error) {
      throw new Error(`Google auth error: ${error}`);
    }

    if (!code) {
      throw new Error("No authorization code received from Google");
    }

    // Exchange code for tokens
    const tokenData = await exchangeCodeForTokens(code);

    // Get user info from Google
    const userInfo = await getGoogleUserInfo(tokenData.accessToken);

    console.log(" user info details", userInfo);

    // Create or update user in database
    const user = await createOrUpdateUser(userInfo, tokenData);

    // Create session
    await createUserSession(user, request);

    // Redirect to return URL or content page
    const returnUrl = request.cookies.get("returnUrl")?.value || "/content";

    // Clean up return URL cookie
    const response = NextResponse.redirect(new URL(returnUrl, request.url));
    response.cookies.delete("returnUrl");

    return response;
  } catch (error: any) {
    console.error("Error handling Google callback:", error);
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_BASE_URL}/auth/error?error=GoogleAuthFailed&message=${
        error.message || "Unknown error"
      }`
    );
  }
}

async function exchangeCodeForTokens(code: string): Promise<GoogleTokens> {
  const tokenEndpoint = "https://oauth2.googleapis.com/token";
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;

  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth credentials not configured");
  }

  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code,
    grant_type: "authorization_code",
    redirect_uri: `${baseUrl}/api/auth/google/callback`,
  });

  const response = await fetch(tokenEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const errorData = await response.text();
    throw new Error(`Token exchange failed: ${errorData}`);
  }

  const tokenData = await response.json();

  return {
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token,
    expiresIn: tokenData.expires_in,
    idToken: tokenData.id_token,
  };
}

async function getGoogleUserInfo(accessToken: string): Promise<GoogleUserInfo> {
  const response = await fetch(
    "https://www.googleapis.com/oauth2/v2/userinfo",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error("Failed to fetch user info from Google");
  }

  return response.json();
}

async function createOrUpdateUser(
  userInfo: GoogleUserInfo,
  tokenData: GoogleTokens
) {
  const expiresAt = new Date(Date.now() + tokenData.expiresIn * 1000);

  // Create or update user in the new users table
  const user = await prismaDb.users.upsert({
    where: {
      email: userInfo.email,
    },
    update: {
      name: userInfo.name,
      profileImageUrl: userInfo.picture,
      emailVerified: userInfo.verified_email,
      onboardingCompleted: true, // Skip onboarding for existing users too
      updatedAt: new Date(),
    },
    create: {
      email: userInfo.email,
      name: userInfo.name,
      profileImageUrl: userInfo.picture,
      emailVerified: userInfo.verified_email,
      onboardingCompleted: true, // Skip onboarding for now - redirect to content
    },
  });

  // Create or update Google social account entry
  await prismaDb.social_accounts.upsert({
    where: {
      provider_providerUserId: {
        provider: "google",
        providerUserId: userInfo.id,
      },
    },
    update: {
      username: userInfo.email.split("@")[0],
      displayName: userInfo.name,
      profileImageUrl: userInfo.picture,
      accessToken: tokenData.accessToken,
      refreshToken: tokenData.refreshToken,
      expiresAt,
      isActive: true,
      updatedAt: new Date(),
    },
    create: {
      userId: user.id,
      provider: "google",
      providerUserId: userInfo.id,
      username: userInfo.email.split("@")[0],
      displayName: userInfo.name,
      profileImageUrl: userInfo.picture,
      accessToken: tokenData.accessToken,
      refreshToken: tokenData.refreshToken,
      expiresAt,
      isDefault: true, // Google is the primary auth method
      isActive: true,
      alias: "Google Account",
      metadata: {
        email: userInfo.email,
        verified_email: userInfo.verified_email,
      },
    },
  });

  return user;
}

async function createUserSession(user: any, request: NextRequest) {
  const session = await getSession(request);
  const cookieStore = await cookies();

  // Get the Google social account for token information
  const googleAccount = await prismaDb.social_accounts.findFirst({
    where: {
      userId: user.id,
      provider: "google",
      isActive: true,
    },
  });

  const sessionData = {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      profileImageUrl: user.profileImageUrl,
      emailVerified: user.emailVerified,
      onboardingCompleted: user.onboardingCompleted,
    },
    tokens: googleAccount
      ? {
          accessToken: googleAccount.accessToken,
          refreshToken: googleAccount.refreshToken,
          expiresAt: googleAccount.expiresAt?.toISOString(),
        }
      : null,
    provider: "google",
  };

  // Set session cookie
  cookieStore.set("user_session", JSON.stringify(sessionData), {
    httpOnly: true,
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  // Set onboarding completion cookie if user has completed onboarding
  if (user.onboardingCompleted) {
    cookieStore.set("onboarding_complete", "true", {
      path: "/",
      httpOnly: false,
      sameSite: "lax",
      expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    });
  }

  await session.update("user_session", JSON.stringify(sessionData));
}

export async function refreshGoogleToken(refreshToken: string) {
  const tokenEndpoint = "https://oauth2.googleapis.com/token";
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth credentials not configured");
  }

  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });

  const response = await fetch(tokenEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error("Failed to refresh Google token");
  }

  const tokenData = await response.json();

  return {
    accessToken: tokenData.access_token,
    expiresIn: tokenData.expires_in,
  };
}

/**
 * Create a Google Calendar event for the authenticated user
 * @param accessToken - The user's Google access token
 * @param calendarId - The calendar ID (usually 'primary' for main calendar)
 * @param event - The event object (see Google Calendar API docs)
 */
export async function createGoogleCalendarEvent(
  accessToken: string,
  calendarId: string,
  event: any
) {
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(event),
    }
  );
  if (!response.ok) {
    const errorData = await response.text();
    throw new Error(`Failed to create calendar event: ${errorData}`);
  }
  return response.json();
}

/**
 * Get Google Calendar events for the next 30 days from now
 * @param accessToken - The user's Google access token
 * @param calendarId - The calendar ID (usually 'primary')
 */
export async function getGoogleCalendarEventsNext30Days(
  accessToken: string,
  calendarId: string
) {
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const timeMin = now.toISOString();
  const timeMax = in30Days.toISOString();

  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: "true",
    orderBy: "startTime",
  });

  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!response.ok) {
    const errorData = await response.text();
    throw new Error(`Failed to fetch calendar events: ${errorData}`);
  }
  return response.json();
}

/**
 * Update a Google Calendar event by eventId
 * @param accessToken - The user's Google access token
 * @param calendarId - The calendar ID (usually 'primary')
 * @param eventId - The Google Calendar event ID
 * @param event - The event object (see Google Calendar API docs)
 */
export async function updateGoogleCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  event: any
) {
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(event),
    }
  );
  if (!response.ok) {
    const errorData = await response.text();
    throw new Error(`Failed to update calendar event: ${errorData}`);
  }
  return response.json();
}

/**
 * Delete a Google Calendar event by eventId
 * @param accessToken - The user's Google access token
 * @param calendarId - The calendar ID (usually 'primary')
 * @param eventId - The Google Calendar event ID
 */
export async function deleteGoogleCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string
) {
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!response.ok && response.status !== 410 && response.status !== 404) {
    // 410 Gone and 404 Not Found are considered successful for deletes
    const errorData = await response.text();
    throw new Error(`Failed to delete calendar event: ${errorData}`);
  }
  return true;
}

/**
 * Helper function to get user by ID from the new users table
 */
export async function getUserById(userId: string) {
  return await prismaDb.users.findUnique({
    where: { id: userId },
    include: {
      socialAccounts: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
}

/**
 * Helper function to get user's social accounts by provider
 */
export async function getUserSocialAccounts(userId: string, provider?: string) {
  return await prismaDb.social_accounts.findMany({
    where: {
      userId,
      isActive: true,
      ...(provider && { provider }),
    },
    orderBy: { createdAt: "asc" },
  });
}

/**
 * Helper function to check if user has completed onboarding
 */
export async function checkUserOnboarding(userId: string) {
  const user = await prismaDb.users.findUnique({
    where: { id: userId },
    select: { onboardingCompleted: true },
  });

  return user?.onboardingCompleted || false;
}
