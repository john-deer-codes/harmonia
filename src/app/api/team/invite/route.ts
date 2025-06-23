// /app/api/team/invite/route.ts
import { NextRequest, NextResponse } from "next/server";
import { generateInviteToken } from "@/utils/jwt";
import { teamInvitesService } from "@/lib/db/services";
import { getUserData, getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { nanoid } from "nanoid";
import { EmailService } from "@/lib/email/emailService";

export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const socialAccountId = searchParams.get("socialAccountId");

    if (!socialAccountId) {
      return NextResponse.json(
        { error: "Social account ID is required" },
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

    // Read the request body ONCE
    const body = await req.json();
    const { email, role } = body;

    // Find team where this social account is a member
    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        socialAccountId: contentAccount.id,
      },
      include: {
        team: true,
      },
    });

    if (!teamMembership) {
      return NextResponse.json(
        { error: "You are not a member of any team" },
        { status: 403 }
      );
    }

    const teamId = teamMembership.teamId;

    // Verify current user is an admin
    if (teamMembership.role !== "admin") {
      return NextResponse.json(
        {
          error: "Only team admins can send invites",
        },
        { status: 403 }
      );
    }

    const team = teamMembership.team;

    // Generate token for the invite
    const token = generateInviteToken({
      email,
      role,
      teamId,
      inviteId: nanoid(),
    });

    // Calculate expiry date (48 hours from now)
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 48);

    // Create invite record
    await teamInvitesService.createInvite({
      teamId,
      email,
      role,
      token,
      createdBy: contentAccount.id,
      expiresAt: expiresAt.toISOString(),
    });

    // Generate invite URL
    const inviteUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/team/join?token=${token}`;

    console.log(" printing inviteurl", inviteUrl);

    // Send invite email
    await EmailService.sendTeamInvite({
      email,
      inviterName:
        contentAccount.displayName ||
        contentAccount.username ||
        session.user.name,
      teamName: team.name,
      role,
      inviteUrl,
      expiresIn: "48 hours",
    });

    return NextResponse.json({
      success: true,
      invite: {
        teamId: team.id,
        teamName: team.name,
        email,
        role,
        expiresAt,
        token: token,
      },
    });
  } catch (error) {
    console.error("Error creating team invite:", error);
    return NextResponse.json(
      {
        error: "Failed to create invite",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

// Get pending invites for a team
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const socialAccountId = searchParams.get("socialAccountId");

    if (!socialAccountId) {
      return NextResponse.json(
        { error: "Social account ID is required" },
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

    // Find team where this social account is a member
    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        socialAccountId: contentAccount.id,
      },
      include: {
        team: true,
      },
    });

    if (!teamMembership) {
      return NextResponse.json(
        { error: "You are not a member of this team" },
        { status: 403 }
      );
    }

    // Fetch pending invites for the team
    const invites = await teamInvitesService.getTeamPendingInvites(
      teamMembership.teamId
    );

    return NextResponse.json({ invites });
  } catch (error) {
    console.error("Error fetching invites:", error);
    return NextResponse.json(
      { error: "Failed to fetch invites" },
      { status: 500 }
    );
  }
}
