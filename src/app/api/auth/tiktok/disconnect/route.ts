export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getSession, getCurrentUser } from "@/lib/session";
import { disconnectTikTokAccount } from "@/lib/auth/tiktok";
import { prismaDb } from "@/lib/db/prisma_service";

export async function POST(request: NextRequest) {
  try {
    const { socialAccountId } = await request.json();

    if (!socialAccountId) {
      return NextResponse.json(
        { error: "Social account ID is required" },
        { status: 400 }
      );
    }

    // Get current user
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { error: "User not authenticated" },
        { status: 401 }
      );
    }

    // Get the social account to verify ownership and get access token
    const socialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: socialAccountId,
        userId: currentUser.user.id,
        provider: "tiktok",
        isActive: true,
      },
    });

    if (!socialAccount) {
      return NextResponse.json(
        { error: "TikTok account not found or doesn't belong to user" },
        { status: 404 }
      );
    }

    let revokeAttempted = false;
    let revokeSuccess = false;

    // Attempt to revoke the access token (TikTok doesn't have a revoke endpoint)
    try {
      await disconnectTikTokAccount(socialAccount.accessToken);
      revokeAttempted = true;
      revokeSuccess = true;
    } catch (revokeError) {
      revokeAttempted = true;
      console.warn(
        "TikTok token revocation completed (no API endpoint):",
        revokeError
      );
      revokeSuccess = true; // TikTok doesn't have a revoke endpoint, so this is expected
    }

    // Deactivate the social account in our database
    await prismaDb.social_accounts.update({
      where: {
        id: socialAccountId,
      },
      data: {
        isActive: false,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json(
      {
        message: "TikTok account disconnected successfully",
        revokeAttempted,
        revokeSuccess,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error disconnecting TikTok account:", {
      error,
      errorMessage: error instanceof Error ? error.message : "Unknown error",
      errorStack: error instanceof Error ? error.stack : "No stack trace",
    });

    return NextResponse.json(
      {
        error: "Failed to disconnect TikTok account",
        details:
          error instanceof Error ? error.message : "Unexpected error occurred",
        errorType: error instanceof Error ? error.name : "Unknown error type",
      },
      { status: 500 }
    );
  }
}
