// /app/api/team/members/[memberId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { teamInvitesService } from "@/lib/db/services";
import { prismaDb } from "@/lib/db/prisma_service";

// Update member role
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ memberId: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { memberId } = await params;
    const { role, teamId } = await req.json();

    // Get user's social account for this team context
    const userSocialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        userId: session.user.id,
        isActive: true,
      },
    });

    if (!userSocialAccount) {
      return NextResponse.json(
        { error: "No active social account found" },
        { status: 403 }
      );
    }

    // Verify that the user making the request is authorized
    const isAuthorized = await teamInvitesService.isAuthorized(
      teamId,
      userSocialAccount.id
    );
    if (!isAuthorized) {
      return NextResponse.json(
        {
          error:
            "Only team owners, managers, and admins can update member roles",
        },
        { status: 403 }
      );
    }

    await teamInvitesService.updateMemberRole(memberId, role);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating member role:", error);
    return NextResponse.json(
      { error: "Failed to update member role" },
      { status: 500 }
    );
  }
}

// Remove member from team
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ memberId: string }> }
) {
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

    const { memberId } = await params;

    // First, find the member record to get its teamId
    const memberRecord = await prismaDb.team_members.findUnique({
      where: { id: memberId },
      select: { teamId: true, socialAccountId: true },
    });

    if (!memberRecord) {
      return NextResponse.json(
        { error: "Team member not found" },
        { status: 404 }
      );
    }

    // Verify the provided teamId matches the member's team
    if (memberRecord.teamId !== teamId) {
      return NextResponse.json(
        { error: "Member does not belong to the specified team" },
        { status: 400 }
      );
    }

    // Verify that the user making the request has permission to remove members
    // Based on schema: owner, manager, and admin can remove members
    const userMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId: memberRecord.teamId,
        socialAccountId: contentAccount.id,
      },
    });

    const canRemoveMembers =
      userMembership &&
      ["owner", "manager", "admin"].includes(userMembership.role);

    if (!canRemoveMembers) {
      return NextResponse.json(
        { error: "Only team owners, managers, and admins can remove members" },
        { status: 403 }
      );
    }

    // Prevent removing yourself if you're the last person with leadership role
    if (memberRecord.socialAccountId === contentAccount.id) {
      // Check if you're the only person with leadership role (owner, manager, admin)
      const leadershipCount = await prismaDb.team_members.count({
        where: {
          teamId: memberRecord.teamId,
          role: {
            in: ["owner", "manager", "admin"],
          },
        },
      });

      if (leadershipCount <= 1) {
        return NextResponse.json(
          {
            error:
              "Cannot remove yourself as the last person with leadership role",
          },
          { status: 400 }
        );
      }
    }

    // Remove the member
    await prismaDb.team_members.delete({
      where: { id: memberId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error removing team member:", error);
    return NextResponse.json(
      { error: "Failed to remove team member" },
      { status: 500 }
    );
  }
}
