import { getSession, getCurrentUser } from "../session";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prismaDb } from "../db/prisma_service";
import { connectSocialAccount } from "../social-accounts";
import { TikTokMetadata } from "@/types/social-accounts";

interface TikTokOAuthState {
  state: string;
  codeVerifier: string;
  returnUrl?: string;
}

// TikTok OAuth scopes for Display API and Content Posting
export const TIKTOK_SCOPES = [
  "user.info.basic",
  "user.info.profile",
  "user.info.stats",
  "video.publish",
  "video.upload",
];

// Helper function to safely parse JSON
function safeJSONParse(str: string) {
  try {
    return JSON.parse(str);
  } catch (e) {
    console.error("JSON Parse Error:", e);
    console.error("Attempted to parse:", str);
    return null;
  }
}

// Generate a random string for state and code verifier
function generateRandomString(length: number): string {
  const possible =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
  let text = "";
  for (let i = 0; i < length; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}

// Generate PKCE code challenge
async function generateCodeChallenge(codeVerifier: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(codeVerifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

async function setAuthStateCookie(stateData: TikTokOAuthState) {
  try {
    const cookieStore = await cookies();
    const serializedData = JSON.stringify(stateData);

    cookieStore.set("tiktok_auth_state", serializedData, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 3600, // 1 hour
    });
  } catch (e) {
    console.error("Error setting TikTok auth state cookie:", e);
    throw e;
  }
}

export async function initiateTikTokAuth(request: NextRequest) {
  try {
    const returnUrl =
      request.nextUrl.searchParams.get("returnUrl") || "/settings";

    // Generate state and code verifier for PKCE
    const state = generateRandomString(32);
    const codeVerifier = generateRandomString(128);
    const codeChallenge = await generateCodeChallenge(codeVerifier);

    // Create state data
    const stateData: TikTokOAuthState = {
      state,
      codeVerifier,
      returnUrl,
    };

    await setAuthStateCookie(stateData);

    // Build TikTok OAuth URL
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL!;
    const redirectUri = baseUrl.includes("localhost")
      ? `https://redirectmeto.com/${baseUrl}/api/auth/tiktok/callback`
      : `${baseUrl}/api/auth/tiktok/callback`;

    const params = new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY!,
      scope: TIKTOK_SCOPES.join(","),
      response_type: "code",
      redirect_uri: redirectUri,
      state: state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });

    const authUrl = `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`;

    return NextResponse.json({
      url: authUrl,
    });
  } catch (error) {
    console.error("Error initiating TikTok auth:", error);
    return NextResponse.json(
      { error: "Failed to initiate TikTok authentication" },
      { status: 500 }
    );
  }
}

export async function handleTikTokCallback(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");

    if (error) {
      throw new Error(`TikTok OAuth error: ${error}`);
    }

    if (!code || !state) {
      throw new Error("Missing authorization code or state");
    }

    // Retrieve state from cookie
    const cookieStore = await cookies();
    const stateCookie = cookieStore.get("tiktok_auth_state");

    if (!stateCookie?.value) {
      throw new Error("No state data found");
    }

    const stateData = safeJSONParse(stateCookie.value);
    if (!stateData || stateData.state !== state) {
      throw new Error("Invalid state parameter");
    }

    // Exchange code for access token
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL!;
    const tokenResponse = await fetch(
      "https://open.tiktokapis.com/v2/oauth/token/",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Cache-Control": "no-cache",
        },
        body: new URLSearchParams({
          client_key: process.env.TIKTOK_CLIENT_KEY!,
          client_secret: process.env.TIKTOK_CLIENT_SECRET!,
          code: code,
          grant_type: "authorization_code",
          redirect_uri: baseUrl.includes("localhost")
            ? `https://redirectmeto.com/${baseUrl}/api/auth/tiktok/callback`
            : `${baseUrl}/api/auth/tiktok/callback`,
          code_verifier: stateData.codeVerifier,
        }),
      }
    );

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      throw new Error(`Token exchange failed: ${errorData}`);
    }

    const tokenData = await tokenResponse.json();

    // Fetch user profile data using Display API
    const fields = [
      "open_id",
      "union_id",
      "avatar_url",
      "display_name",
      "bio_description",
      "profile_deep_link",
      "is_verified",
      "follower_count",
      "following_count",
      "likes_count",
      "video_count",
    ].join(",");

    const userResponse = await fetch(
      `https://open.tiktokapis.com/v2/user/info/?fields=${fields}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!userResponse.ok) {
      const errorData = await userResponse.text();
      throw new Error(`User info fetch failed: ${errorData}`);
    }

    const userData = await userResponse.json();

    // Handle TikTok API response structure
    const userInfo = userData.data?.user || userData.data || userData;

    // Get current user
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      throw new Error("User not authenticated");
    }

    // Prepare metadata
    const metadata: TikTokMetadata = {
      verified: userInfo.is_verified || false,
      follower_count: userInfo.follower_count || 0,
      following_count: userInfo.following_count || 0,
      likes_count: userInfo.likes_count || 0,
      video_count: userInfo.video_count || 0,
      bio_description: userInfo.bio_description || "",
      avatar_url: userInfo.avatar_url || "",
    };

    // Connect the social account
    const socialAccount = await connectSocialAccount({
      userId: currentUser.user.id,
      provider: "tiktok",
      providerUserId: userInfo.open_id,
      username: userInfo.display_name,
      displayName: userInfo.display_name,
      profileImageUrl: userInfo.avatar_url,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresAt: tokenData.expires_in
        ? new Date(Date.now() + tokenData.expires_in * 1000)
        : undefined,
      metadata,
      setAsDefault: false,
    });

    // Clear auth state cookie
    cookieStore.delete("tiktok_auth_state");

    // Redirect to success page
    const returnUrl = stateData.returnUrl || "/settings";
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_BASE_URL}${returnUrl}?success=tiktok_connected`
    );
  } catch (error) {
    console.error("Error handling TikTok OAuth callback:", error);
    const returnUrl = "/settings";
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_BASE_URL}${returnUrl}?error=tiktok_connection_failed&message=${
        error instanceof Error
          ? encodeURIComponent(error.message)
          : "Unknown error"
      }`
    );
  }
}

export async function refreshTikTokToken(refreshToken: string) {
  try {
    const response = await fetch(
      "https://open.tiktokapis.com/v2/oauth/token/",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          client_key: process.env.TIKTOK_CLIENT_KEY!,
          client_secret: process.env.TIKTOK_CLIENT_SECRET!,
          grant_type: "refresh_token",
          refresh_token: refreshToken,
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Token refresh failed: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Error refreshing TikTok token:", error);
    throw error;
  }
}

export async function disconnectTikTokAccount(accessToken: string) {
  try {
    // TikTok doesn't have a revoke endpoint, so we just clear our stored tokens
    // The tokens will naturally expire
    return { success: true };
  } catch (error) {
    console.error("Error disconnecting TikTok account:", error);
    throw error;
  }
}
