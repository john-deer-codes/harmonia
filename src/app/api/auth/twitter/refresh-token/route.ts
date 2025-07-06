// app/api/twitter/refresh-token/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { TwitterApi } from "twitter-api-v2";
import {
  updateSocialAccountTokens,
  getDefaultSocialAccount,
} from "@/lib/social-accounts";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    const sessionData = session.get("twitter_session");

    if (!sessionData) {
      return NextResponse.json(
        { error: "Not authenticated with Twitter" },
        { status: 401 }
      );
    }

    const { tokens, userData } = JSON.parse(sessionData);

    if (!tokens.refreshToken) {
      return NextResponse.json(
        { error: "No refresh token available" },
        { status: 400 }
      );
    }

    // Use Twitter API to refresh the token
    const client = new TwitterApi({
      clientId: process.env.TWITTER_CLIENT_ID!,
      clientSecret: process.env.TWITTER_CLIENT_SECRET!,
    });

    const { accessToken, refreshToken, expiresIn } =
      await client.refreshOAuth2Token(tokens.refreshToken);

    // Update session
    const updatedSessionData = {
      ...JSON.parse(sessionData),
      tokens: {
        ...tokens,
        accessToken,
        refreshToken,
        expiresAt: Date.now() + expiresIn * 1000,
      },
    };

    await session.update("twitter_session", JSON.stringify(updatedSessionData));

    if (!refreshToken) {
      throw Error("Error: Twitter Refresh token is undefined");
    }

    // Update database - get the Twitter social account
    const twitterAccount = await getDefaultSocialAccount(
      userData.id,
      "twitter"
    );
    if (twitterAccount) {
      await updateSocialAccountTokens(twitterAccount.id, {
        accessToken,
        refreshToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
      });
    }

    return NextResponse.json({
      success: true,
      message: "Token refreshed successfully",
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    });
  } catch (error) {
    console.error("Error refreshing Twitter token:", error);
    return NextResponse.json(
      { error: "Failed to refresh Twitter token" },
      { status: 500 }
    );
  }
}
