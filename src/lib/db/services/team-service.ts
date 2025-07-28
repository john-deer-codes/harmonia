import { prismaDb } from "../prisma_service";
import { TeamRole } from "@prisma/client";
import { nanoid } from "nanoid";
import { PrismaClient } from "@prisma/client";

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

export class PrismaTeamService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Automatically create a team for a newly connected social account
   * REQUIRED: Every content social account MUST have a team where they are the owner
   * Only creates if no team exists for that social account and it's not a Google account
   */
  async ensureTeamForSocialAccount(socialAccountId: string): Promise<void> {
    const socialAccount = await this.prisma.social_accounts.findUnique({
      where: { id: socialAccountId },
      include: {
        user: {
          select: { id: true, email: true, name: true },
        },
      },
    });

    if (!socialAccount) {
      throw new Error(`Social account ${socialAccountId} not found`);
    }

    // Skip Google accounts (used only for auth, not content)
    if (socialAccount.provider === "google") {
      console.log(
        `Skipping team creation for Google account ${socialAccountId} (auth only)`
      );
      return;
    }

    // Check if a team already exists for this social account
    const existingTeam = await this.prisma.teams.findFirst({
      where: {
        ownerSocialAccountId: socialAccount.id,
      },
    });

    // If team already exists, we're good
    if (existingTeam) {
      console.log(
        `✅ Team already exists for social account ${socialAccount.id}: "${existingTeam.name}"`
      );
      return;
    }

    // Create team name from display name
    const teamName = `${socialAccount.displayName || socialAccount.username || "User"} Team`;

    // Create the team - this MUST succeed
    try {
      const team = await this.createTeam({
        userId: socialAccount.userId,
        teamName,
        ownerSocialAccountId: socialAccount.id,
      });

      console.log(
        `✅ Auto-created REQUIRED team "${team.name}" for social account ${socialAccount.id}`
      );
    } catch (error) {
      console.error(
        `❌ FAILED to create required team for social account ${socialAccount.id}:`,
        error
      );
      throw new Error(
        `Failed to create required team for ${socialAccount.provider} account ${socialAccount.username || socialAccount.id}. Team creation is mandatory for all content accounts. Error: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  /**
   * Create a new team with proper social account ownership
   */
  async createTeam({
    userId,
    teamName,
    ownerSocialAccountId,
  }: CreateTeamParams): Promise<TeamWithOwnership> {
    // Get the specified owner social account (content account only)
    const ownerAccount = await this.prisma.social_accounts.findFirst({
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
    const team = await this.prisma.teams.create({
      data: {
        id: teamId,
        name: finalTeamName,
        createdAt: now,
        updatedAt: now,
        ownerSocialAccountId: ownerAccount.id,
        members: {
          create: {
            id: nanoid(),
            socialAccountId: ownerAccount.id,
            role: TeamRole.owner,
            joinedAt: now,
            // Set all permissions for owner role
            canViewAnalytics: true,
            canApproveContent: true,
            canManageBilling: true,
            canInviteMembers: true,
            canManageCampaigns: true,
            canScheduleContent: true,
            canPublishDirectly: true,
          },
        },
      },
      include: {
        owner: {
          include: {
            user: {
              select: { email: true, name: true },
            },
          },
        },
        members: {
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
      createdAt: team.createdAt.toISOString(),
      updatedAt: team.updatedAt.toISOString(),
      ownerSocialAccount: {
        id: team.owner!.id,
        provider: team.owner!.provider,
        username: team.owner!.username,
        displayName: team.owner!.displayName,
        alias: team.owner!.alias,
        user: team.owner!.user,
      },
      members: team.members
        .filter((member) => member.socialAccount)
        .map((member) => ({
          id: member.id,
          role: member.role,
          joinedAt: member.joinedAt.toISOString(),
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
  async getTeamById(teamId: string): Promise<TeamWithOwnership | null> {
    const team = await this.prisma.teams.findUnique({
      where: { id: teamId },
      include: {
        owner: {
          include: {
            user: {
              select: { email: true, name: true },
            },
          },
        },
        members: {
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

    if (!team || !team.owner || team.owner.provider === "google") {
      return null;
    }

    return {
      id: team.id,
      name: team.name,
      createdAt: team.createdAt.toISOString(),
      updatedAt: team.updatedAt.toISOString(),
      ownerSocialAccount: {
        id: team.owner.id,
        provider: team.owner.provider,
        username: team.owner.username,
        displayName: team.owner.displayName,
        alias: team.owner.alias,
        user: team.owner.user,
      },
      members: team.members
        .filter((member) => member.socialAccount)
        .map((member) => ({
          id: member.id,
          role: member.role,
          joinedAt: member.joinedAt.toISOString(),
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
  async getUserContentAccount(userId: string) {
    return this.prisma.social_accounts.findFirst({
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
  async canUserManageTeams(userId: string): Promise<boolean> {
    const contentAccount = await this.getUserContentAccount(userId);
    return !!contentAccount;
  }
}

// Factory function to create team service instance
export function createTeamService(
  prismaClient?: PrismaClient
): PrismaTeamService {
  return new PrismaTeamService(prismaClient || prismaDb);
}
