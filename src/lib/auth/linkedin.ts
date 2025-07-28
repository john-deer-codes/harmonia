import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "../session";
import { connectSocialAccount } from "../social-accounts";

interface LinkedInOAuthState {
  state: string;
  returnUrl?: string;
}

interface LinkedInTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string; // only if offline_access scope granted
}

// LinkedIn OAuth scopes - w_member_social is required for posting content
export const LINKEDIN_SCOPES = [
  "openid", // indicates OIDC flow
  "profile", // basic profile info
  "email", // primary email address
  "w_member_social", // Required for posting content to LinkedIn
];

function generateState(length: number = 32) {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

async function setStateCookie(stateData: LinkedInOAuthState) {
  const cookieStore = await cookies();
  cookieStore.set("linkedin_auth_state", JSON.stringify(stateData), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 3600, // 1 hour
  });
}

export async function initiateLinkedInAuth(request: NextRequest) {
  try {
    const returnUrl =
      request.nextUrl.searchParams.get("returnUrl") || "/settings";

    const state = generateState();
    await setStateCookie({ state, returnUrl });

    const params = new URLSearchParams({
      response_type: "code",
      client_id: process.env.LINKEDIN_CLIENT_ID || "",
      redirect_uri: `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/linkedin/callback`,
      state,
      scope: LINKEDIN_SCOPES.join(" "),
    });

    const authUrl = `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;

    return NextResponse.json({ url: authUrl });
  } catch (error) {
    console.error("Error initiating LinkedIn auth:", error);
    return NextResponse.json(
      { error: "Failed to initiate LinkedIn authentication" },
      { status: 500 }
    );
  }
}

export async function handleLinkedInCallback(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");

    if (error) {
      throw new Error(`LinkedIn auth error: ${error}`);
    }

    if (!code || !state) {
      throw new Error("Missing authorization code or state");
    }

    // Verify state from cookie
    const cookieStore = await cookies();
    const stateCookie = cookieStore.get("linkedin_auth_state");
    if (!stateCookie?.value) {
      throw new Error("No state cookie found");
    }
    let stateData: LinkedInOAuthState;
    try {
      stateData = JSON.parse(stateCookie.value);
    } catch (e) {
      throw new Error("Failed to parse state cookie");
    }
    if (stateData.state !== state) {
      throw new Error("Invalid state parameter");
    }

    // Exchange code for tokens
    const tokenRes = await fetch(
      "https://www.linkedin.com/oauth/v2/accessToken",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: `${process.env.NEXT_PUBLIC_BASE_URL}/api/auth/linkedin/callback`,
          client_id: process.env.LINKEDIN_CLIENT_ID || "",
          client_secret: process.env.LINKEDIN_CLIENT_SECRET || "",
        }).toString(),
      }
    );
    if (!tokenRes.ok) {
      const body = await tokenRes.text();
      throw new Error(`Token exchange failed: ${body}`);
    }
    const tokenData: LinkedInTokenResponse = await tokenRes.json();

    // Fetch user info via OIDC userinfo endpoint (returns name, picture, email etc.)
    const userinfoRes = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });
    if (!userinfoRes.ok) {
      const txt = await userinfoRes.text();
      throw new Error(`Failed to fetch LinkedIn userinfo: ${txt}`);
    }
    const userinfo = await userinfoRes.json();

    const profileId = userinfo.sub as string;
    const displayName = (userinfo.name as string) || "LinkedIn User";
    const email = userinfo.email as string | undefined;
    const picture = userinfo.picture as string | undefined;

    // LinkedIn URN format: urn:li:person:{profileId}
    // We'll construct it from the OIDC sub (which is the LinkedIn person ID)
    const authorUrn = `urn:li:person:${profileId}`;

    // Ensure user is authenticated
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      throw new Error("not_authenticated");
    }

    // Prepare metadata with LinkedIn URN
    const metadata = {
      email,
      authorUrn, // Store the LinkedIn URN for publishing
    };

    await connectSocialAccount({
      userId: currentUser.user.id,
      provider: "linkedIn",
      providerUserId: profileId,
      username: email || profileId,
      displayName,
      profileImageUrl: picture,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresAt: tokenData.expires_in
        ? new Date(Date.now() + tokenData.expires_in * 1000)
        : undefined,
      metadata,
      setAsDefault: false,
    });

    // remove state cookie
    cookieStore.delete("linkedin_auth_state");

    // Redirect to returnUrl
    const returnUrl = stateData.returnUrl || "/settings";
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_BASE_URL}${returnUrl}?success=linkedin_connected`
    );
  } catch (err: any) {
    console.error("Error handling LinkedIn callback:", err);
    const message = err.message || "linkedin_connection_failed";
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_BASE_URL}/settings?error=${message}`
    );
  }
}

export async function refreshLinkedInToken(refreshToken: string) {
  const response = await fetch(
    "https://www.linkedin.com/oauth/v2/accessToken",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: process.env.LINKEDIN_CLIENT_ID || "",
        client_secret: process.env.LINKEDIN_CLIENT_SECRET || "",
      }).toString(),
    }
  );

  if (!response.ok) {
    throw new Error("Failed to refresh LinkedIn token");
  }
  const data = await response.json();
  return {
    accessToken: data.access_token,
    expiresIn: data.expires_in,
  };
}
