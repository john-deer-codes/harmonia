// /lib/db/services/team_invite.ts
import { PrismaClient, TeamRole } from "@prisma/client";
import { nanoid } from "nanoid";

export class PrismaTeamInvitesService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Check if social account is already a member of the team
  private async isExistingMember(
    teamId: string,
    socialAccountId: string
  ): Promise<boolean> {
    const membership = await this.prisma.team_members.findFirst({
      where: {
        teamId,
        socialAccountId,
      },
    });
    return !!membership;
  }

  // Create new invite
  async createInvite(invite: {
    teamId: string;
    email: string;
    role: TeamRole;
    token: string;
    createdBy: string;
    expiresAt: string;
    handle?: string;
  }): Promise<void> {
    await this.prisma.team_invites.create({
      data: {
        id: nanoid(),
        teamId: invite.teamId,
        targetEmail: invite.email,
        targetUsername: invite.handle,
        role: invite.role,
        token: invite.token,
        status: "pending",
        createdAt: new Date().toISOString(),
        expiresAt: invite.expiresAt,
        createdBySocialAccountId: invite.createdBy,
      },
    });
  }

  // Accept invite by email and handle (for new or existing users)
  async acceptInviteByEmail(
    token: string,
    userEmail: string
  ): Promise<{ requiresAccountSetup: boolean; socialAccountId?: string }> {
    return await this.prisma.$transaction(async (tx) => {
      const invite = await tx.team_invites.findUnique({
        where: { token },
        include: {
          team: true,
        },
      });

      if (!invite || invite.status !== "pending") {
        throw new Error("Invalid or expired invite");
      }

      if (!invite.targetEmail || invite.targetEmail !== userEmail) {
        throw new Error("Email does not match invite");
      }

      // Verify the invite token contains the expected handle
      const { verifyInviteToken } = await import("@/utils/jwt");
      const tokenPayload = verifyInviteToken(token);
      if (!tokenPayload || !tokenPayload.handle) {
        throw new Error("Invalid invite token");
      }

      const requiredHandle = tokenPayload.handle;

      // Check if user exists with this email
      const existingUser = await tx.users.findUnique({
        where: { email: userEmail },
        include: {
          socialAccounts: {
            where: { isActive: true },
          },
        },
      });

      if (!existingUser) {
        // User doesn't exist - they need to sign up first
        // Don't accept the invite yet, return info for signup flow
        return { requiresAccountSetup: true };
      }

      // User exists - find social account with the required handle (case-insensitive)
      const targetSocialAccount = existingUser.socialAccounts.find((acc) => {
        // Normalize handles by removing @ symbol and trimming whitespace
        const normalizeHandle = (handle: string) =>
          handle.replace(/^@/, "").toLowerCase().trim();

        const normalizedRequiredHandle = normalizeHandle(requiredHandle);
        const normalizedAccountHandle = normalizeHandle(acc.username || "");

        return normalizedAccountHandle === normalizedRequiredHandle;
      });

      if (!targetSocialAccount) {
        throw new Error(
          `You must have a social account with handle "${requiredHandle}" to accept this invite`
        );
      }

      // Check if already a member
      const isExisting = await this.isExistingMember(
        invite.teamId,
        targetSocialAccount.id
      );
      if (isExisting) {
        throw new Error("Already a member of this team");
      }

      // Update invite status
      await tx.team_invites.update({
        where: { token },
        data: {
          status: "accepted",
          acceptedAt: new Date().toISOString(),
          targetSocialAccountId: targetSocialAccount.id,
        },
      });

      // Create new team membership
      await tx.team_members.create({
        data: {
          id: nanoid(),
          teamId: invite.teamId,
          socialAccountId: targetSocialAccount.id,
          role: invite.role,
          joinedAt: new Date().toISOString(),
        },
      });

      return {
        requiresAccountSetup: false,
        socialAccountId: targetSocialAccount.id,
      };
    });
  }

  // Accept invite with specific social account (for existing users with multiple accounts)
  async acceptInviteWithSocialAccount(
    token: string,
    socialAccountId: string
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const invite = await tx.team_invites.findUnique({
        where: { token },
        include: {
          team: true,
        },
      });

      if (!invite || invite.status !== "pending") {
        throw new Error("Invalid or expired invite");
      }

      // Verify the invite token contains the expected handle
      const { verifyInviteToken } = await import("@/utils/jwt");
      const tokenPayload = verifyInviteToken(token);
      if (!tokenPayload || !tokenPayload.handle) {
        throw new Error("Invalid invite token");
      }

      const requiredHandle = tokenPayload.handle;

      // Get the social account and verify user owns it
      const acceptingSocialAccount = await tx.social_accounts.findUnique({
        where: { id: socialAccountId },
        include: { user: true },
      });

      if (!acceptingSocialAccount) {
        throw new Error("Social account not found");
      }

      // Verify email matches if specified
      if (
        invite.targetEmail &&
        acceptingSocialAccount.user.email !== invite.targetEmail
      ) {
        throw new Error("Email does not match invite");
      }

      // Verify the social account has the required handle (case-insensitive)
      const normalizeHandle = (handle: string) =>
        handle.replace(/^@/, "").toLowerCase().trim();

      const normalizedRequiredHandle = normalizeHandle(requiredHandle);
      const normalizedAccountHandle = normalizeHandle(
        acceptingSocialAccount.username || ""
      );

      if (normalizedAccountHandle !== normalizedRequiredHandle) {
        throw new Error(
          `Social account handle "${acceptingSocialAccount.username}" does not match the invited handle "${requiredHandle}"`
        );
      }

      // Check if already a member
      const isExisting = await this.isExistingMember(
        invite.teamId,
        socialAccountId
      );
      if (isExisting) {
        throw new Error("Already a member of this team");
      }

      // Update invite status
      await tx.team_invites.update({
        where: { token },
        data: {
          status: "accepted",
          acceptedAt: new Date().toISOString(),
          targetSocialAccountId: socialAccountId,
        },
      });

      // Create new team membership
      await tx.team_members.create({
        data: {
          id: nanoid(),
          teamId: invite.teamId,
          socialAccountId: socialAccountId,
          role: invite.role,
          joinedAt: new Date().toISOString(),
        },
      });
    });
  }
  // Get all pending invites for a team
  async getTeamPendingInvites(teamId: string) {
    return this.prisma.team_invites.findMany({
      where: {
        teamId,
        status: "pending",
      },
      include: {
        createdBy: {
          select: {
            username: true,
            displayName: true,
            profileImageUrl: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  // Get pending invites by email
  async getPendingInvitesByEmail(email: string) {
    return this.prisma.team_invites.findMany({
      where: {
        targetEmail: email,
        status: "pending",
      },
      include: {
        team: true,
        createdBy: {
          select: {
            username: true,
            displayName: true,
            profileImageUrl: true,
          },
        },
      },
    });
  }

  // Get invite by token with team details and user info
  async getInviteByToken(token: string) {
    return this.prisma.team_invites.findUnique({
      where: { token },
      include: {
        team: true,
        createdBy: {
          select: {
            username: true,
            displayName: true,
            profileImageUrl: true,
          },
        },
        targetSocialAccount: {
          select: {
            id: true,
            username: true,
            displayName: true,
            profileImageUrl: true,
            user: {
              select: {
                email: true,
                name: true,
              },
            },
          },
        },
      },
    });
  }

  // Check if a user with email exists and get their social accounts
  async getUserByEmail(email: string) {
    return this.prisma.users.findUnique({
      where: { email },
      include: {
        socialAccounts: {
          where: { isActive: true },
          select: {
            id: true,
            provider: true,
            username: true,
            displayName: true,
            profileImageUrl: true,
            isDefault: true,
          },
        },
      },
    });
  }

  // Revoke an invite
  async revokeInvite(token: string): Promise<void> {
    await this.prisma.team_invites.update({
      where: { token },
      data: {
        status: "revoked",
      },
    });
  }

  // Cleanup expired invites
  async cleanupExpiredInvites(): Promise<number> {
    const now = new Date().toISOString();
    const result = await this.prisma.team_invites.updateMany({
      where: {
        status: "pending",
        expiresAt: {
          lt: now,
        },
      },
      data: {
        status: "expired",
      },
    });

    return result.count;
  }

  // Get all teams a social account is a member of
  async getSocialAccountTeams(socialAccountId: string) {
    return this.prisma.team_members.findMany({
      where: { socialAccountId },
      include: {
        team: true,
      },
    });
  }

  // Get all members of a team
  async getTeamMembers(teamId: string) {
    return this.prisma.team_members.findMany({
      where: { teamId },
      include: {
        socialAccount: {
          select: {
            username: true,
            displayName: true,
            profileImageUrl: true,
          },
        },
      },
    });
  }

  // Check if social account is authorized to perform team management actions
  async isAuthorized(
    teamId: string,
    socialAccountId: string
  ): Promise<boolean> {
    const member = await this.prisma.team_members.findFirst({
      where: {
        teamId,
        socialAccountId,
        role: {
          in: ["owner", "manager", "admin"],
        },
      },
    });
    return !!member;
  }

  // Update member role
  async updateMemberRole(memberId: string, role: TeamRole): Promise<void> {
    await this.prisma.team_members.update({
      where: { id: memberId },
      data: { role },
    });
  }

  // Remove member from team
  async removeMember(memberId: string): Promise<void> {
    await this.prisma.team_members.delete({
      where: { id: memberId },
    });
  }

  // Get member by ID
  async getMemberById(memberId: string) {
    return this.prisma.team_members.findUnique({
      where: { id: memberId },
      include: {
        socialAccount: {
          select: {
            username: true,
            displayName: true,
            profileImageUrl: true,
          },
        },
      },
    });
  }
}

// Helper function to create the service
export function createTeamInvitesService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaTeamInvitesService(client);
}
