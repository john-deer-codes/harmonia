// /app/api/team/initialize/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { nanoid } from "nanoid";

export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Use the user's Twitter ID as the team ID
    const teamId = userData.userId;

    // Check if team already exists
    const existingTeam = await prismaDb.teams.findUnique({
      where: { id: teamId },
    });

    // If team already exists, return it
    if (existingTeam) {
      const membership = await prismaDb.team_members.findFirst({
        where: {
          teamId,
          userId: userData.userId,
        },
      });

      // If user is not a member of their own team, add them
      if (!membership) {
        await prismaDb.team_members.create({
          data: {
            id: nanoid(),
            teamId,
            userId: userData.userId,
            role: "admin",
            joinedAt: new Date().toISOString(),
          },
        });
      }

      return NextResponse.json({
        success: true,
        team: existingTeam,
        message: "Team already exists",
      });
    }

    // Create team with user as admin
    const now = new Date().toISOString();
    const team = await prismaDb.teams.create({
      data: {
        id: teamId,
        name: `${userData.userData.username}'s Team`,
        createdAt: now,
        updatedAt: now,
        members: {
          create: {
            id: nanoid(),
            userId: userData.userId,
            role: "admin",
            joinedAt: now,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      team,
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
