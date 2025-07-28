// app/api/users/teams/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;

    // Get user's social accounts
    const socialAccounts = await prismaDb.social_accounts.findMany({
      where: {
        userId,
        isActive: true,
      },
    });

    if (socialAccounts.length === 0) {
      return NextResponse.json([]);
    }

    const socialAccountIds = socialAccounts.map((account) => account.id);

    // Get user's teams with member counts and recent activity
    const teams = await prismaDb.team_members.findMany({
      where: {
        socialAccountId: { in: socialAccountIds },
      },
      select: {
        team: {
          select: {
            id: true,
            name: true,
            createdAt: true,
            updatedAt: true,
            _count: {
              select: {
                members: true,
              },
            },
            members: {
              take: 5, // Get 5 most recent members
              orderBy: {
                joinedAt: "desc",
              },
              select: {
                role: true,
                socialAccount: {
                  select: {
                    username: true,
                    displayName: true,
                    profileImageUrl: true,
                    user: {
                      select: {
                        name: true,
                        profileImageUrl: true,
                      },
                    },
                  },
                },
              },
            },
            invites: {
              where: {
                status: "pending",
              },
              select: {
                id: true,
                targetEmail: true,
                role: true,
                createdAt: true,
              },
            },
          },
        },
        role: true,
      },
    });

    // Transform the data to include invites only for teams where user is admin
    const teamsWithFilteredData = teams.map((membership) => ({
      ...membership.team,
      role: membership.role,
      memberCount: membership.team._count.members,
      recentMembers: membership.team.members,
      pendingInvites:
        membership.role === "admin" ? membership.team.invites : [],
    }));

    return NextResponse.json(teamsWithFilteredData);
  } catch (error) {
    console.error("Error fetching user teams:", error);
    return NextResponse.json(
      { error: "Failed to fetch user teams" },
      { status: 500 }
    );
  }
}

// Leave a team
export async function DELETE(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;

    const { searchParams } = new URL(req.url);
    const teamId = searchParams.get("teamId");

    if (!teamId) {
      return NextResponse.json(
        { error: "Team ID is required" },
        { status: 400 }
      );
    }

    // Get user's social accounts
    const socialAccounts = await prismaDb.social_accounts.findMany({
      where: {
        userId,
        isActive: true,
      },
    });

    const socialAccountIds = socialAccounts.map((account) => account.id);

    // Check if user is the only person with leadership role
    const teamLeaders = await prismaDb.team_members.count({
      where: {
        teamId,
        role: {
          in: ["owner", "manager", "admin"],
        },
      },
    });

    const userRole = await prismaDb.team_members.findFirst({
      where: {
        teamId,
        socialAccountId: { in: socialAccountIds },
      },
      select: {
        role: true,
      },
    });

    const hasLeadershipRole =
      userRole?.role && ["owner", "manager", "admin"].includes(userRole.role);

    if (teamLeaders === 1 && hasLeadershipRole) {
      return NextResponse.json(
        {
          error:
            "Cannot leave team: you are the only person with leadership role",
        },
        { status: 400 }
      );
    }

    // Find the member record first
    const memberRecord = await prismaDb.team_members.findFirst({
      where: {
        teamId,
        socialAccountId: { in: socialAccountIds },
      },
    });

    if (!memberRecord) {
      return NextResponse.json(
        { error: "Team membership not found" },
        { status: 404 }
      );
    }

    // Remove user from team using the id
    await prismaDb.team_members.delete({
      where: {
        id: memberRecord.id,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error leaving team:", error);
    return NextResponse.json(
      { error: "Failed to leave team" },
      { status: 500 }
    );
  }
}
