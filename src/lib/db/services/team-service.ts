import { prismaDb } from "../prisma_service";
import { TeamRole } from "@prisma/client";
import { nanoid } from "nanoid";

export interface CreateTeamParams {
  userId: string;
  teamName?: string;
  ownerSocialAccountId: string; // Required - must specify which social account owns the team
}

export interface TeamWithOwnership {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  ownerSocialAccount: {
    id: string;
    provider: string;
    username: string | null;
    displayName: string | null;
    alias: string | null;
    user: {
      email: string;
      name: string;
    };
  };
  members: {
    id: string;
    role: TeamRole;
    joinedAt: string;
    socialAccount: {
      id: string;
      provider: string;
      username: string | null;
      displayName: string | null;
      alias: string | null;
    };
  }[];
}

export class TeamService {
  /**
   * Create a new team with proper social account ownership
   */
  static async createTeam({
    userId,
    teamName,
    ownerSocialAccountId,
  }: CreateTeamParams): Promise<TeamWithOwnership> {
    // Get the specified owner social account (content account only)
    const ownerAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: ownerSocialAccountId,
        userId,
        provider: { not: "google" }, // Only content accounts
        isActive: true,
      },
      include: {
        user: {
          select: { email: true, name: true },
        },
      },
    });

    if (!ownerAccount) {
      throw new Error(
        "Invalid social account. Please provide a valid Twitter, LinkedIn, or TikTok account ID that belongs to you."
      );
    }

    const teamId = nanoid();
    const now = new Date().toISOString();

    const finalTeamName =
      teamName ||
      `${ownerAccount.displayName || ownerAccount.username || "User"}'s Team`;

    // Create team with social account ownership
    const team = await prismaDb.teams.create({
      data: {
        id: teamId,
        name: finalTeamName,
        createdAt: now,
        updatedAt: now,
        ownerSocialAccountId: ownerAccount.id,
        members: {
          create: {
            id: nanoid(),
            newUserId: userId,
            socialAccountId: ownerAccount.id,
            role: TeamRole.owner,
            joinedAt: now,
          },
        },
      },
      include: {
        ownerSocialAccount: {
          include: {
            user: {
              select: { email: true, name: true },
            },
          },
        },
        members: {
          where: {
            socialAccountId: { not: null },
          },
          include: {
            socialAccount: {
              select: {
                id: true,
                provider: true,
                username: true,
                displayName: true,
                alias: true,
              },
            },
          },
          orderBy: [{ role: "desc" }, { joinedAt: "asc" }],
        },
      },
    });

    return {
      id: team.id,
      name: team.name,
      createdAt: team.createdAt,
      updatedAt: team.updatedAt,
      ownerSocialAccount: {
        id: team.ownerSocialAccount!.id,
        provider: team.ownerSocialAccount!.provider,
        username: team.ownerSocialAccount!.username,
        displayName: team.ownerSocialAccount!.displayName,
        alias: team.ownerSocialAccount!.alias,
        user: team.ownerSocialAccount!.user,
      },
      members: team.members
        .filter((member) => member.socialAccount)
        .map((member) => ({
          id: member.id,
          role: member.role,
          joinedAt: member.joinedAt,
          socialAccount: {
            id: member.socialAccount!.id,
            provider: member.socialAccount!.provider,
            username: member.socialAccount!.username,
            displayName: member.socialAccount!.displayName,
            alias: member.socialAccount!.alias,
          },
        })),
    };
  }

  /**
   * Get team by ID with ownership details
   */
  static async getTeamById(teamId: string): Promise<TeamWithOwnership | null> {
    const team = await prismaDb.teams.findUnique({
      where: { id: teamId },
      include: {
        ownerSocialAccount: {
          where: { provider: { not: "google" } }, // Filter out Google owners
          include: {
            user: {
              select: { email: true, name: true },
            },
          },
        },
        members: {
          where: {
            socialAccountId: { not: null },
          },
          include: {
            socialAccount: {
              select: {
                id: true,
                provider: true,
                username: true,
                displayName: true,
                alias: true,
              },
            },
          },
          orderBy: [{ role: "desc" }, { joinedAt: "asc" }],
        },
      },
    });

    if (!team || !team.ownerSocialAccount) {
      return null;
    }

    return {
      id: team.id,
      name: team.name,
      createdAt: team.createdAt,
      updatedAt: team.updatedAt,
      ownerSocialAccount: {
        id: team.ownerSocialAccount.id,
        provider: team.ownerSocialAccount.provider,
        username: team.ownerSocialAccount.username,
        displayName: team.ownerSocialAccount.displayName,
        alias: team.ownerSocialAccount.alias,
        user: team.ownerSocialAccount.user,
      },
      members: team.members
        .filter((member) => member.socialAccount)
        .map((member) => ({
          id: member.id,
          role: member.role,
          joinedAt: member.joinedAt,
          socialAccount: {
            id: member.socialAccount!.id,
            provider: member.socialAccount!.provider,
            username: member.socialAccount!.username,
            displayName: member.socialAccount!.displayName,
            alias: member.socialAccount!.alias,
          },
        })),
    };
  }

  /**
   * Get user's content account for team operations
   */
  static async getUserContentAccount(userId: string) {
    return prismaDb.social_accounts.findFirst({
      where: {
        userId,
        provider: { not: "google" }, // Only content accounts
        isActive: true,
        isDefault: true,
      },
    });
  }

  /**
   * Check if user has a valid content account for team operations
   */
  static async canUserManageTeams(userId: string): Promise<boolean> {
    const contentAccount = await this.getUserContentAccount(userId);
    return !!contentAccount;
  }
}
