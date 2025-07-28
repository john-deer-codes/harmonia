// /app/api/team/invite/route.ts
import { NextRequest, NextResponse } from "next/server";
import { generateInviteToken } from "@/utils/jwt";
import { teamInvitesService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";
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

    // Read the request body ONCE
    const body = await req.json();
    const { email, role, handle } = body;

    // Fetch team and verify membership
    const team = await prismaDb.teams.findUnique({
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

    const targetTeamId = teamId;

    // Verify current user has permission to send invites
    // Based on schema: owner, manager, and admin can send invites
    const canSendInvites = ["owner", "manager", "admin"].includes(
      teamMembership.role
    );
    if (!canSendInvites) {
      return NextResponse.json(
        {
          error: "Only team owners, managers, and admins can send invites",
        },
        { status: 403 }
      );
    }

    // Prevent users from inviting themselves
    // Check if the email matches the current user's email
    if (email.toLowerCase() === session.user.email.toLowerCase()) {
      return NextResponse.json(
        { error: "You cannot invite yourself to the team" },
        { status: 400 }
      );
    }

    // Check if the handle matches the current user's social account handle
    if (handle === contentAccount.username) {
      return NextResponse.json(
        { error: "You cannot invite your own social account handle" },
        { status: 400 }
      );
    }

    // Check if they're already a team member with this email or handle
    const existingMemberByEmail = await prismaDb.team_members.findFirst({
      where: {
        teamId: targetTeamId,
        socialAccount: {
          user: {
            email: email.toLowerCase(),
          },
        },
      },
      include: {
        socialAccount: {
          include: {
            user: true,
          },
        },
      },
    });

    if (existingMemberByEmail) {
      return NextResponse.json(
        { error: "A user with this email is already a team member" },
        { status: 400 }
      );
    }

    // Normalize handle by removing @ symbol for comparison
    const normalizedHandle = handle.replace(/^@/, "").toLowerCase().trim();

    const existingMemberByHandle = await prismaDb.team_members.findFirst({
      where: {
        teamId: targetTeamId,
        socialAccount: {
          username: {
            equals: normalizedHandle,
            mode: "insensitive",
          },
        },
      },
      include: {
        socialAccount: true,
      },
    });

    if (existingMemberByHandle) {
      return NextResponse.json(
        { error: "A user with this handle is already a team member" },
        { status: 400 }
      );
    }

    // Check if there's already a pending invite for this email or handle
    const existingInviteByEmail = await prismaDb.team_invites.findFirst({
      where: {
        teamId: targetTeamId,
        targetEmail: email.toLowerCase(),
        status: "pending",
      },
    });

    if (existingInviteByEmail) {
      return NextResponse.json(
        {
          error: "An invitation has already been sent to this email",
          existingInvite: {
            id: existingInviteByEmail.id,
            email: existingInviteByEmail.targetEmail,
            role: existingInviteByEmail.role,
            handle: existingInviteByEmail.targetUsername,
            createdAt: existingInviteByEmail.createdAt,
            token: existingInviteByEmail.token,
          },
          suggestion:
            "Please revoke the existing invitation first, then create a new one with the correct role.",
        },
        { status: 409 } // 409 Conflict status for existing resource
      );
    }

    const existingInviteByHandle = await prismaDb.team_invites.findFirst({
      where: {
        teamId: targetTeamId,
        targetUsername: normalizedHandle,
        status: "pending",
      },
    });

    if (existingInviteByHandle) {
      return NextResponse.json(
        {
          error: "An invitation has already been sent to this handle",
          existingInvite: {
            id: existingInviteByHandle.id,
            email: existingInviteByHandle.targetEmail,
            role: existingInviteByHandle.role,
            handle: existingInviteByHandle.targetUsername,
            createdAt: existingInviteByHandle.createdAt,
            token: existingInviteByHandle.token,
          },
          suggestion:
            "Please revoke the existing invitation first, then create a new one with the correct role.",
        },
        { status: 409 } // 409 Conflict status for existing resource
      );
    }

    // Generate token for the invite
    const token = generateInviteToken({
      email,
      handle,
      role,
      teamId: targetTeamId,
      inviteId: nanoid(),
    });

    // Calculate expiry date (48 hours from now)
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 48);

    // Create invite record
    await teamInvitesService.createInvite({
      teamId: targetTeamId,
      email,
      role,
      token,
      createdBy: contentAccount.id,
      expiresAt: expiresAt.toISOString(),
      handle: normalizedHandle, // Store normalized handle in database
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
    console.dir(error, { depth: null });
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

    const targetTeamId = teamId;

    // Verify the team exists and the user is a member
    const team = await prismaDb.teams.findUnique({
      where: { id: targetTeamId },
    });

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId: targetTeamId,
        socialAccountId: contentAccount.id,
      },
    });

    if (!teamMembership) {
      return NextResponse.json(
        { error: "You are not a member of this team" },
        { status: 403 }
      );
    }

    // Fetch pending invites for the team
    const rawInvites =
      await teamInvitesService.getTeamPendingInvites(targetTeamId);

    // Transform invites to match frontend expectations
    const invites = rawInvites.map((invite: any) => ({
      id: invite.id,
      email: invite.targetEmail,
      role: invite.role,
      teamId: invite.teamId,
      status: invite.status,
      token: invite.token,
      createdAt: invite.createdAt,
      expiresAt: invite.expiresAt,
      acceptedAt: invite.acceptedAt,
      createdBy: invite.createdBySocialAccountId,
      handle: invite.targetUsername,
    }));

    return NextResponse.json({ invites });
  } catch (error) {
    console.error("Error fetching invites:", error);
    return NextResponse.json(
      { error: "Failed to fetch invites" },
      { status: 500 }
    );
  }
}

// Revoke/delete pending invite
export async function DELETE(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const socialAccountId = searchParams.get("socialAccountId");
    const teamId = searchParams.get("teamId");
    const inviteToken = searchParams.get("token");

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

    if (!inviteToken) {
      return NextResponse.json(
        { error: "Invite token is required" },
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

    const targetTeamId = teamId;

    // Verify the team exists and the user is a member
    const team = await prismaDb.teams.findUnique({
      where: { id: targetTeamId },
    });

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }

    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId: targetTeamId,
        socialAccountId: contentAccount.id,
      },
    });

    if (!teamMembership) {
      return NextResponse.json(
        { error: "You are not a member of this team" },
        { status: 403 }
      );
    }

    // Verify current user has permission to revoke invites
    const canRevokeInvites = ["owner", "manager", "admin"].includes(
      teamMembership.role
    );
    if (!canRevokeInvites) {
      return NextResponse.json(
        {
          error: "Only team owners, managers, and admins can revoke invites",
        },
        { status: 403 }
      );
    }

    // Verify the invite belongs to this team
    const invite = await teamInvitesService.getInviteByToken(inviteToken);
    if (!invite || invite.teamId !== targetTeamId) {
      return NextResponse.json(
        { error: "Invite not found or access denied" },
        { status: 404 }
      );
    }

    if (invite.status !== "pending") {
      return NextResponse.json(
        { error: "Can only revoke pending invites" },
        { status: 400 }
      );
    }

    // Revoke the invite
    await teamInvitesService.revokeInvite(inviteToken);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error revoking invite:", error);
    return NextResponse.json(
      { error: "Failed to revoke invite" },
      { status: 500 }
    );
  }
}
