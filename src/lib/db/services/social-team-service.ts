import { prismaDb } from "../prisma_service";
import { TeamRole, TeamInviteStatus } from "@prisma/client";

export interface SocialAccountTeam {
  socialAccount: {
    id: string;
    provider: string;
    username: string | null;
    displayName: string | null;
    alias: string | null;
    isDefault: boolean;
  };
  teams: {
    id: string;
    name: string;
    role: TeamRole;
    joinedAt: string;
  }[];
  activeTeam?: {
    id: string;
    name: string;
    role: TeamRole;
  };
}

export interface TeamMemberWithSocialAccount {
  id: string;
  teamId: string;
  role: TeamRole;
  joinedAt: string;
  socialAccount: {
    id: string;
    provider: string;
    username: string | null;
    displayName: string | null;
    alias: string | null;
    profileImageUrl: string | null;
    user: {
      email: string;
      name: string;
    };
  };
}

export class SocialAccountTeamService {
  /**
   * Get all social account contexts for a user
   * Returns social accounts with their team memberships
   */
  static async getUserSocialAccountContexts(
    userId: string
  ): Promise<SocialAccountTeam[]> {
    const socialAccounts = await prismaDb.social_accounts.findMany({
      where: {
        userId,
        isActive: true,
      },
      include: {
        team_memberships: {
          include: {
            team: true,
          },
        },
      },
      orderBy: [
        { isDefault: "desc" }, // Default accounts first
        { provider: "asc" },
        { username: "asc" },
      ],
    });

    return socialAccounts.map((account) => ({
      socialAccount: {
        id: account.id,
        provider: account.provider,
        username: account.username,
        displayName: account.displayName,
        alias: account.alias,
        isDefault: account.isDefault,
      },
      teams: account.team_memberships.map((membership) => ({
        id: membership.team.id,
        name: membership.team.name,
        role: membership.role,
        joinedAt: membership.joinedAt.toISOString(),
      })),
    }));
  }

  /**
   * Check if a social account has permission for a specific team action
   */
  static async checkSocialAccountTeamPermission(
    socialAccountId: string,
    teamId: string,
    requiredRole: TeamRole = TeamRole.viewer
  ): Promise<boolean> {
    const membership = await prismaDb.team_members.findFirst({
      where: {
        socialAccountId,
        teamId,
      },
    });

    if (!membership) return false;

    // Role hierarchy: owner > manager > admin > editor > reviewer > creator > viewer
    const roleHierarchy = {
      [TeamRole.owner]: 7,
      [TeamRole.manager]: 6,
      [TeamRole.admin]: 5,
      [TeamRole.editor]: 4,
      [TeamRole.reviewer]: 3,
      [TeamRole.creator]: 2,
      [TeamRole.viewer]: 1,
    };

    return roleHierarchy[membership.role] >= roleHierarchy[requiredRole];
  }

  /**
   * Check if a user has permission for a specific team action
   * Checks all of the user's social accounts for team membership
   */
  static async userHasTeamPermission(
    userId: string,
    teamId: string,
    requiredRole: TeamRole = TeamRole.viewer
  ): Promise<boolean> {
    // Get all social accounts for the user
    const socialAccounts = await prismaDb.social_accounts.findMany({
      where: {
        userId,
        isActive: true,
      },
      select: { id: true },
    });

    if (socialAccounts.length === 0) return false;

    // Check if any social account has the required permission
    for (const account of socialAccounts) {
      const hasPermission = await this.checkSocialAccountTeamPermission(
        account.id,
        teamId,
        requiredRole
      );
      if (hasPermission) return true;
    }

    return false;
  }

  /**
   * Get team members with their social account information
   */
  static async getTeamMembersWithSocialAccounts(
    teamId: string
  ): Promise<TeamMemberWithSocialAccount[]> {
    const members = await prismaDb.team_members.findMany({
      where: {
        teamId,
      },
      include: {
        socialAccount: {
          include: {
            user: {
              select: {
                email: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: [
        { role: "desc" }, // Owners first, then admins, then members
        { joinedAt: "asc" },
      ],
    });

    return members
      .filter((member) => member.socialAccount) // TypeScript safety
      .map((member) => ({
        id: member.id,
        teamId: member.teamId,
        role: member.role,
        joinedAt: member.joinedAt.toISOString(),
        socialAccount: {
          id: member.socialAccount!.id,
          provider: member.socialAccount!.provider,
          username: member.socialAccount!.username,
          displayName: member.socialAccount!.displayName,
          alias: member.socialAccount!.alias,
          profileImageUrl: member.socialAccount!.profileImageUrl,
          user: member.socialAccount!.user,
        },
      }));
  }

  /**
   * Invite a specific social account to a team
   */
  static async inviteSocialAccountToTeam({
    teamId,
    socialAccountId,
    email,
    role,
    createdByUserId,
    provider,
    providerUsername,
  }: {
    teamId: string;
    socialAccountId?: string;
    email: string;
    role: TeamRole;
    createdByUserId: string;
    provider?: string;
    providerUsername?: string;
  }) {
    const token = this.generateInviteToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    return prismaDb.team_invites.create({
      data: {
        teamId,
        targetEmail: email,
        role,
        token,
        status: TeamInviteStatus.pending,
        createdAt: new Date().toISOString(),
        expiresAt: expiresAt.toISOString(),
        createdBySocialAccountId: createdByUserId,
        targetSocialAccountId: socialAccountId,
        targetProvider: provider,
        targetUsername: providerUsername,
      },
    });
  }

  /**
   * Accept a team invitation for a specific social account
   */
  static async acceptTeamInvitation(
    token: string,
    acceptingUserId: string,
    socialAccountId: string
  ) {
    // Find the invitation
    const invite = await prismaDb.team_invites.findUnique({
      where: { token },
      include: { team: true },
    });

    if (!invite) {
      throw new Error("Invalid invitation token");
    }

    if (invite.status !== TeamInviteStatus.pending) {
      throw new Error("Invitation is no longer valid");
    }

    if (new Date() > new Date(invite.expiresAt)) {
      throw new Error("Invitation has expired");
    }

    // Verify the social account belongs to the accepting user
    const socialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: socialAccountId,
        userId: acceptingUserId,
      },
    });

    if (!socialAccount) {
      throw new Error("Social account not found or does not belong to user");
    }

    // If invitation is for a specific social account, verify it matches
    if (
      invite.targetSocialAccountId &&
      invite.targetSocialAccountId !== socialAccountId
    ) {
      throw new Error("Invitation is for a different social account");
    }

    // If invitation is for a specific provider/username, verify it matches
    if (
      invite.targetProvider &&
      invite.targetProvider !== socialAccount.provider
    ) {
      throw new Error("Invitation is for a different platform");
    }

    if (
      invite.targetUsername &&
      invite.targetUsername !== socialAccount.username
    ) {
      throw new Error("Invitation is for a different username");
    }

    // Check if already a member
    const existingMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId: invite.teamId,
        socialAccountId,
      },
    });

    if (existingMembership) {
      throw new Error("Social account is already a member of this team");
    }

    // Create the team membership and update invitation
    const [membership] = await prismaDb.$transaction([
      prismaDb.team_members.create({
        data: {
          id: `member_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          teamId: invite.teamId,
          socialAccountId,
          role: invite.role,
          joinedAt: new Date().toISOString(),
        },
      }),
      prismaDb.team_invites.update({
        where: { id: invite.id },
        data: {
          status: TeamInviteStatus.accepted,
          acceptedAt: new Date().toISOString(),
        },
      }),
    ]);

    return membership;
  }

  /**
   * Remove a social account from a team
   */
  static async removeSocialAccountFromTeam(
    teamId: string,
    socialAccountId: string,
    removedByUserId: string
  ) {
    // Verify the removing user has permission
    const removerSocialAccounts = await prismaDb.social_accounts.findMany({
      where: { userId: removedByUserId },
      select: { id: true },
    });

    const hasPermission = await Promise.all(
      removerSocialAccounts.map((account) =>
        this.checkSocialAccountTeamPermission(
          account.id,
          teamId,
          TeamRole.admin
        )
      )
    );

    if (!hasPermission.some(Boolean)) {
      throw new Error("Insufficient permissions to remove team member");
    }

    return prismaDb.team_members.deleteMany({
      where: {
        teamId,
        socialAccountId,
      },
    });
  }

  /**
   * Update social account team role
   */
  static async updateSocialAccountTeamRole(
    teamId: string,
    socialAccountId: string,
    newRole: TeamRole,
    updatedByUserId: string
  ) {
    // Verify the updating user has permission (must be admin or owner)
    const updaterSocialAccounts = await prismaDb.social_accounts.findMany({
      where: { userId: updatedByUserId },
      select: { id: true },
    });

    const hasPermission = await Promise.all(
      updaterSocialAccounts.map((account) =>
        this.checkSocialAccountTeamPermission(
          account.id,
          teamId,
          TeamRole.admin
        )
      )
    );

    if (!hasPermission.some(Boolean)) {
      throw new Error("Insufficient permissions to update team member role");
    }

    return prismaDb.team_members.updateMany({
      where: {
        teamId,
        socialAccountId,
      },
      data: {
        role: newRole,
      },
    });
  }

  /**
   * Get social accounts that can be invited to a team
   * (accounts belonging to users with the given email)
   */
  static async getSocialAccountsForEmail(email: string) {
    const user = await prismaDb.users.findUnique({
      where: { email },
      include: {
        socialAccounts: {
          where: { isActive: true },
          select: {
            id: true,
            provider: true,
            username: true,
            displayName: true,
            alias: true,
            profileImageUrl: true,
          },
        },
      },
    });

    return user?.socialAccounts || [];
  }

  /**
   * Generate a secure invitation token
   */
  private static generateInviteToken(): string {
    return `invite_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`;
  }

  /**
   * Migrate existing user-level team membership to social account-level
   * This is used during the migration period
   */
  static async migrateUserTeamMembershipToSocialAccount(
    userId: string,
    teamId: string
  ) {
    // Find existing user-level membership
    const existingMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId,
        // newUserId: userId, // Remove, not in schema
        // socialAccountId: null, // Remove, not in schema
      },
    });

    if (!existingMembership) {
      throw new Error("No existing membership found to migrate");
    }

    // Get user's default social account
    const defaultSocialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        userId,
        isDefault: true,
        isActive: true,
      },
    });

    if (!defaultSocialAccount) {
      throw new Error("No default social account found for migration");
    }

    // Create new social account-based membership
    const newMembership = await prismaDb.team_members.create({
      data: {
        id: `migrated_${existingMembership.id}`,
        teamId,
        socialAccountId: defaultSocialAccount.id,
        role: existingMembership.role,
        joinedAt: existingMembership.joinedAt.toISOString(),
      },
    });

    return { existingMembership, newMembership };
  }
}

export default SocialAccountTeamService;
