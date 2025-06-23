import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

/**
 * Get available social accounts that can be used for team creation
 * Only returns content accounts (non-Google) that are active
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Get all content social accounts for the user
    const availableAccounts = await prismaDb.social_accounts.findMany({
      where: {
        userId,
        provider: { not: "google" }, // Only content accounts can own teams
        isActive: true,
      },
      select: {
        id: true,
        provider: true,
        username: true,
        displayName: true,
        profileImageUrl: true,
        alias: true,
        isDefault: true,
        metadata: true,
      },
      orderBy: [
        { isDefault: "desc" }, // Default accounts first
        { provider: "asc" },
        { username: "asc" },
      ],
    });

    if (availableAccounts.length === 0) {
      return NextResponse.json({
        accounts: [],
        message:
          "No content social accounts found. Please connect a Twitter, LinkedIn, or TikTok account to create teams.",
      });
    }

    return NextResponse.json({
      accounts: availableAccounts,
      message: `Found ${availableAccounts.length} available account(s) for team creation`,
    });
  } catch (error) {
    console.error("Error fetching available accounts:", error);
    return NextResponse.json(
      { error: "Failed to fetch available accounts" },
      { status: 500 }
    );
  }
}
