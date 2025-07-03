export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { refreshTikTokToken } from "@/lib/auth/tiktok";

export async function POST(request: NextRequest) {
  try {
    const { socialAccountId } = await request.json();

    if (!socialAccountId) {
      return NextResponse.json(
        { error: "Social account ID is required" },
        { status: 400 }
      );
    }

    // Get the social account
    const socialAccount = await prismaDb.social_accounts.findUnique({
      where: {
        id: socialAccountId,
        provider: "tiktok",
        isActive: true,
      },
    });

    if (!socialAccount) {
      return NextResponse.json(
        { error: "TikTok account not found" },
        { status: 404 }
      );
    }

    if (!socialAccount.refreshToken) {
      return NextResponse.json(
        { error: "No refresh token available" },
        { status: 400 }
      );
    }

    // Refresh the token using TikTok API
    const tokenData = await refreshTikTokToken(socialAccount.refreshToken);

    // Update the social account with new tokens
    await prismaDb.social_accounts.update({
      where: {
        id: socialAccountId,
      },
      data: {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: tokenData.expires_in
          ? new Date(Date.now() + tokenData.expires_in * 1000)
          : undefined,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: "TikTok token refreshed successfully",
      expiresAt: tokenData.expires_in
        ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
        : null,
    });
  } catch (error) {
    console.error("Error refreshing TikTok token:", error);
    return NextResponse.json(
      {
        error: "Failed to refresh TikTok token",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
