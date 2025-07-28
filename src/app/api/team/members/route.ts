// /app/api/team/members/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { nanoid } from "nanoid";

// Get team members
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const socialAccountId = searchParams.get("socialAccountId");
    const teamId = searchParams.get("teamId");

    if (!socialAccountId) {
      return NextResponse.json(
        { error: "Social account ID is required" },
        { status: 400 }
      );
    }

    // Team ID is now required
    if (!teamId) {
      return NextResponse.json(
        { error: "Team ID is required" },
        { status: 400 }
      );
    }

    // Verify the social account belongs to the current user
    const contentAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: socialAccountId,
        userId: session.user.id,
        isActive: true,
      },
    });

    if (!contentAccount) {
      return NextResponse.json(
        { error: "Social account not found or access denied" },
        { status: 403 }
      );
    }

    // Fetch the specified team and verify membership
    let team = await prismaDb.teams.findUnique({
      where: { id: teamId },
    });

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId,
        socialAccountId: contentAccount.id,
      },
      include: { team: true },
    });

    if (!teamMembership) {
      return NextResponse.json(
        { error: "You are not a member of this team" },
        { status: 403 }
      );
    }

    // Get all team members with social account and user details
    const members = await prismaDb.team_members.findMany({
      where: {
        teamId: team.id,
      },
      include: {
        socialAccount: {
          include: {
            user: {
              select: {
                name: true,
                walletAddress: true,
                email: true,
                profileImageUrl: true,
              },
            },
          },
        },
      },
      orderBy: {
        joinedAt: "asc",
      },
    });

    return NextResponse.json({
      members,
      team,
      userRole: teamMembership?.role || "creator",
    });
  } catch (error) {
    console.error("Error fetching team members:", error);
    return NextResponse.json(
      { error: "Failed to fetch team members" },
      { status: 500 }
    );
  }
}

// Add member to team
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const socialAccountId = searchParams.get("socialAccountId");
    const teamId = searchParams.get("teamId");

    if (!socialAccountId) {
      return NextResponse.json(
        { error: "Social account ID is required" },
        { status: 400 }
      );
    }

    // Team ID is now required
    if (!teamId) {
      return NextResponse.json(
        { error: "Team ID is required" },
        { status: 400 }
      );
    }

    // Verify the social account belongs to the current user
    const contentAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: socialAccountId,
        userId: session.user.id,
        isActive: true,
      },
    });

    if (!contentAccount) {
      return NextResponse.json(
        { error: "Social account not found or access denied" },
        { status: 403 }
      );
    }

    // Fetch the specified team and verify membership
    let team = await prismaDb.teams.findUnique({
      where: { id: teamId },
    });

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId,
        socialAccountId: contentAccount.id,
      },
      include: { team: true },
    });

    if (!teamMembership) {
      return NextResponse.json(
        { error: "You are not a member of this team" },
        { status: 403 }
      );
    }

    // Verify current user has permission to add members
    // Based on schema: owner, manager, and admin can add members
    const canAddMembers = ["owner", "manager", "admin"].includes(
      teamMembership.role
    );
    if (!canAddMembers) {
      return NextResponse.json(
        { error: "Only team owners, managers, and admins can add members" },
        { status: 403 }
      );
    }

    const { targetSocialAccountId, role } = await req.json();

    // Check if the target social account exists
    const targetAccount = await prismaDb.social_accounts.findUnique({
      where: { id: targetSocialAccountId },
      include: {
        user: {
          select: {
            name: true,
            profileImageUrl: true,
          },
        },
      },
    });

    if (!targetAccount) {
      return NextResponse.json(
        { error: "Social account not found" },
        { status: 404 }
      );
    }

    // Check if member is already in the team
    const existingMember = await prismaDb.team_members.findFirst({
      where: {
        teamId: team.id,
        socialAccountId: targetSocialAccountId,
      },
    });

    if (existingMember) {
      return NextResponse.json(
        { error: "User is already a member of this team" },
        { status: 400 }
      );
    }

    // Add member to team
    const newMember = await prismaDb.team_members.create({
      data: {
        id: nanoid(),
        teamId: team.id,
        socialAccountId: targetSocialAccountId,
        role,
      },
      include: {
        socialAccount: {
          include: {
            user: {
              select: {
                name: true,
                profileImageUrl: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      member: newMember,
      team: {
        id: team.id,
        name: teamMembership.team.name,
      },
    });
  } catch (error) {
    console.error("Error adding team member:", error);
    return NextResponse.json(
      { error: "Failed to add team member" },
      { status: 500 }
    );
  }
}
