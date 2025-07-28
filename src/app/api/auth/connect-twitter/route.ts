import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { connectSocialAccount } from "@/lib/social-accounts";

interface TwitterUserData {
  id: string;
  username: string;
  name: string;
  profile_image_url: string;
  verified: boolean;
  verified_type?: string;
  followers_count: number;
  following_count: number;
}

export async function POST(request: NextRequest) {
  try {
    // Check if user is authenticated with Google
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "User not authenticated" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      twitterTokens,
      twitterUserData,
      alias,
      setAsDefault = false,
    }: {
      twitterTokens: {
        accessToken: string;
        refreshToken: string;
        expiresAt?: string;
      };
      twitterUserData: TwitterUserData;
      alias?: string;
      setAsDefault?: boolean;
    } = body;

    if (!twitterTokens || !twitterUserData) {
      return NextResponse.json(
        { error: "Missing Twitter tokens or user data" },
        { status: 400 }
      );
    }

    // Connect Twitter account to the user
    const socialAccount = await connectSocialAccount({
      userId: currentUser.user.id,
      provider: "twitter",
      providerUserId: twitterUserData.id,
      username: twitterUserData.username,
      displayName: twitterUserData.name,
      profileImageUrl: twitterUserData.profile_image_url,
      accessToken: twitterTokens.accessToken,
      refreshToken: twitterTokens.refreshToken,
      expiresAt: twitterTokens.expiresAt
        ? new Date(twitterTokens.expiresAt)
        : undefined,
      alias: alias || `${twitterUserData.name} (@${twitterUserData.username})`,
      setAsDefault,
      metadata: {
        verified: twitterUserData.verified,
        verified_type: twitterUserData.verified_type,
        followers_count: twitterUserData.followers_count,
        following_count: twitterUserData.following_count,
      },
    });

    return NextResponse.json({
      success: true,
      socialAccount: {
        id: socialAccount.id,
        provider: socialAccount.provider,
        username: socialAccount.username,
        displayName: socialAccount.displayName,
        alias: socialAccount.alias,
        isDefault: socialAccount.isDefault,
      },
    });
  } catch (error: any) {
    console.error("Error connecting Twitter account:", error);
    return NextResponse.json(
      { error: error.message || "Failed to connect Twitter account" },
      { status: 500 }
    );
  }
}

// For OAuth redirect handling
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");

    if (error) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL}/settings?error=twitter_auth_failed`
      );
    }

    if (!code) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL}/settings?error=no_auth_code`
      );
    }

    // Check if user is authenticated
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_BASE_URL}/auth/signin?error=not_authenticated`
      );
    }

    // Here you would typically:
    // 1. Exchange the code for Twitter tokens
    // 2. Get Twitter user data
    // 3. Connect the account using the POST handler logic above

    // For now, redirect to settings page where user can complete the connection
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_BASE_URL}/settings/link-with-helm?code=${code}&state=${state}`
    );
  } catch (error) {
    console.error("Error handling Twitter OAuth callback:", error);
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_BASE_URL}/settings?error=twitter_connection_failed`
    );
  }
}
