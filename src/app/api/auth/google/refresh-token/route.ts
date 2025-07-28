// app/api/auth/google/refresh-token/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { refreshGoogleToken, updateGoogleTokens } from "@/lib/auth/google";
import { prismaDb } from "@/lib/db/prisma_service";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Get the Google social account for this user
    const googleAccount = await prismaDb.social_accounts.findFirst({
      where: {
        userId: user.user.id,
        provider: "google",
        isActive: true,
      },
    });

    if (!googleAccount) {
      return NextResponse.json(
        { error: "No Google account found" },
        { status: 404 }
      );
    }

    if (!googleAccount.refreshToken) {
      return NextResponse.json(
        { error: "No refresh token available" },
        { status: 400 }
      );
    }

    // Refresh the token using Google API
    const { accessToken, expiresIn } = await refreshGoogleToken(
      googleAccount.refreshToken
    );

    // Update the social account with new tokens
    await prismaDb.social_accounts.update({
      where: { id: googleAccount.id },
      data: {
        accessToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Google token refreshed successfully",
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    });
  } catch (error) {
    console.error("Error refreshing Google token:", error);
    return NextResponse.json(
      { error: "Failed to refresh Google token" },
      { status: 500 }
    );
  }
}
