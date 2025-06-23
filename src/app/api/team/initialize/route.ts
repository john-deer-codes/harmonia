// /app/api/team/initialize/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { nanoid } from "nanoid";

export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();
    const { socialAccountId, teamName } = body;

    // Validate required parameters
    if (!socialAccountId) {
      return NextResponse.json(
        { error: "socialAccountId is required" },
        { status: 400 }
      );
    }

    // Verify the social account belongs to the user and is a content account
    const ownerSocialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: socialAccountId,
        userId,
        provider: { not: "google" }, // Only content accounts can own teams
        isActive: true,
      },
    });

    if (!ownerSocialAccount) {
      return NextResponse.json(
        {
          error:
            "Invalid social account. Please provide a valid Twitter, LinkedIn, or TikTok account ID that belongs to you.",
        },
        { status: 400 }
      );
    }

    // Use the social account ID as the team ID
    const teamId = ownerSocialAccount.id;

    // Check if team already exists
    const existingTeam = await prismaDb.teams.findUnique({
      where: { id: teamId },
    });

    // If team already exists, return it
    if (existingTeam) {
      const membership = await prismaDb.team_members.findFirst({
        where: {
          teamId,
          newUserId: userId,
        },
      });

      // If user is not a member of their own team, add them
      if (!membership) {
        await prismaDb.team_members.create({
          data: {
            id: nanoid(),
            teamId,
            newUserId: userId,
            socialAccountId: ownerSocialAccount.id,
            role: "admin",
            joinedAt: new Date().toISOString(),
          },
        });
      }

      return NextResponse.json({
        success: true,
        team: existingTeam,
        ownerSocialAccount: {
          id: ownerSocialAccount.id,
          provider: ownerSocialAccount.provider,
          username: ownerSocialAccount.username,
          displayName: ownerSocialAccount.displayName,
          alias: ownerSocialAccount.alias,
        },
        message: "Team already exists",
      });
    }

    // Create team with social account as owner and user as admin member
    const now = new Date().toISOString();
    const team = await prismaDb.teams.create({
      data: {
        id: teamId,
        name:
          teamName ||
          `${ownerSocialAccount.displayName || ownerSocialAccount.username}'s Team`,
        createdAt: now,
        updatedAt: now,
        ownerSocialAccountId: ownerSocialAccount.id, // Set the social account as owner
        members: {
          create: {
            id: nanoid(),
            newUserId: userId,
            socialAccountId: ownerSocialAccount.id,
            role: "admin",
            joinedAt: now,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      team,
      ownerSocialAccount: {
        id: ownerSocialAccount.id,
        provider: ownerSocialAccount.provider,
        username: ownerSocialAccount.username,
        displayName: ownerSocialAccount.displayName,
        alias: ownerSocialAccount.alias,
      },
      message: "Team initialized successfully",
    });
  } catch (error) {
    console.error("Error initializing team:", error);
    return NextResponse.json(
      { error: "Failed to initialize team" },
      { status: 500 }
    );
  }
}
