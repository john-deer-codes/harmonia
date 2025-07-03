import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "../session";
import { connectSocialAccount } from "../social-accounts";
import { InstagramMetadata } from "@/types/social-accounts";

interface InstagramOAuthState {
  state: string;
  returnUrl?: string;
}

function generateState(length: number = 32) {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

async function setStateCookie(stateData: InstagramOAuthState) {
  const cookieStore = await cookies();
  cookieStore.set("instagram_auth_state", JSON.stringify(stateData), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 3600, // 1 hour
  });
}

export async function initiateInstagramAuth(request: NextRequest) {
  try {
    const returnUrl =
      request.nextUrl.searchParams.get("returnUrl") || "/settings";

    const state = generateState();
    await setStateCookie({ state, returnUrl });

    const params = new URLSearchParams({
      client_id: process.env.INSTAGRAM_CLIENT_ID || "",
      redirect_uri: `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/instagram/callback`,
      scope: "user_profile,user_media",
      response_type: "code",
      state,
    });

    const authUrl = `https://api.instagram.com/oauth/authorize?${params.toString()}`;

    return NextResponse.json({ url: authUrl });
  } catch (error) {
    console.error("Error initiating Instagram auth:", error);
    return NextResponse.json(
      { error: "Failed to initiate Instagram authentication" },
      { status: 500 }
    );
  }
}

export async function handleInstagramCallback(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const errorParam =
      searchParams.get("error_reason") || searchParams.get("error");

    if (errorParam) {
      throw new Error(`instagram_auth_failed`);
    }

    if (!code || !state) {
      throw new Error("no_auth_code");
    }

    // Verify state from cookie
    const cookieStore = await cookies();
    const stateCookie = cookieStore.get("instagram_auth_state");
    if (!stateCookie?.value) {
      throw new Error("No state cookie found");
    }

    let stateData: InstagramOAuthState;
    try {
      stateData = JSON.parse(stateCookie.value);
    } catch (e) {
      throw new Error("Failed to parse state cookie");
    }

    if (stateData.state !== state) {
      throw new Error("Invalid state parameter");
    }

    // Exchange code for short-lived access token
    const tokenRes = await fetch(
      "https://api.instagram.com/oauth/access_token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          client_id: process.env.INSTAGRAM_CLIENT_ID || "",
          client_secret: process.env.INSTAGRAM_CLIENT_SECRET || "",
          grant_type: "authorization_code",
          redirect_uri: `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/instagram/callback`,
          code,
        }).toString(),
      }
    );

    if (!tokenRes.ok) {
      const body = await tokenRes.text();
      throw new Error(`instagram_connection_failed`);
    }

    const tokenData: any = await tokenRes.json();

    let accessToken: string = tokenData.access_token;
    const userId = `${tokenData.user_id}`;

    // Exchange for long-lived token (optional but recommended)
    try {
      const longRes = await fetch(
        `https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${process.env.INSTAGRAM_CLIENT_SECRET}&access_token=${accessToken}`
      );
      if (longRes.ok) {
        const longData = await longRes.json();
        accessToken = longData.access_token || accessToken;
      }
    } catch (longErr) {
      console.warn("Failed to get long-lived token for Instagram:", longErr);
    }

    // Fetch user info
    const userRes = await fetch(
      `https://graph.instagram.com/${userId}?fields=id,username,account_type,media_count&access_token=${accessToken}`
    );

    if (!userRes.ok) {
      const txt = await userRes.text();
      console.warn("Failed to fetch Instagram user info:", txt);
    }

    const userInfo = (await userRes.json()) || {};

    const currentUser = await getCurrentUser();
    if (!currentUser) {
      throw new Error("not_authenticated");
    }

    const metadata: InstagramMetadata = {
      account_type: userInfo.account_type,
      media_count: userInfo.media_count,
      verified: false,
    } as InstagramMetadata;

    await connectSocialAccount({
      userId: currentUser.user.id,
      provider: "instagram",
      providerUserId: userInfo.id || userId,
      username: userInfo.username || userId,
      displayName: userInfo.username || "Instagram User",
      profileImageUrl: undefined, // Not provided by Basic Display API
      accessToken,
      refreshToken: undefined, // Instagram Basic Display tokens can be refreshed separately
      expiresAt: undefined,
      metadata,
      setAsDefault: false,
    });

    // remove state cookie
    cookieStore.delete("instagram_auth_state");

    const returnUrl = stateData.returnUrl || "/settings";
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_BASE_URL}${returnUrl}?success=instagram_connected`
    );
  } catch (err: any) {
    console.error("Error handling Instagram callback:", err);
    const message = err.message || "instagram_connection_failed";
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_BASE_URL}/settings?error=${message}`
    );
  }
}

export async function refreshInstagramToken(longLivedToken: string) {
  const response = await fetch(
    `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${longLivedToken}`
  );

  if (!response.ok) {
    throw new Error("Failed to refresh Instagram token");
  }
  return response.json();
}
