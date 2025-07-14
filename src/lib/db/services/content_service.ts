import { PrismaClient, Prisma, DraftStatus } from "@prisma/client";
import { PaginatedResponse, PaginationOptions } from "./common";
import { Content } from "@/types/drafts";

// Content types for different platforms
export interface ContentPost {
  id: string;
  content: string;
  media?: {
    mediaIds?: string[];
    urls?: string[];
    descriptions?: { [mediaId: string]: string };
    taggedUsers?: { [mediaId: string]: any[] };
  };
  metadata?: any; // Platform-specific metadata
}

export interface ContentWithAuthor extends Content {
  author?: {
    socialAccount: {
      id: string;
      provider: string;
      username: string | null;
      displayName: string | null;
      profileImageUrl: string | null;
      alias: string | null;
    };
    user: {
      name: string;
    };
  };
}

export interface ContentFilters {
  socialAccountId?: string;
  socialAccountIds?: string[];
  userId?: string;
  teamId?: string;
  status?: DraftStatus | DraftStatus[];
  slotId?: string;
  campaignId?: string;
  viewerUserId: string;
  isTeamAdmin?: boolean;
  personalOnly?: boolean;
  campaignsOnly?: boolean;
  auctionsOnly?: boolean;
  campaignContentOnly?: boolean;
  auctionContentOnly?: boolean;
  updatedSince?: Date;
  excludeSocialAccountId?: string[];
}

export class PrismaContentService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Adapter method to convert Prisma draft to Content (new posts model, ignore legacy)
  private adaptContent(draft: any): Content {
    // If draft.content is already an object (ContentProvider), use as-is; else fallback to empty object
    const posts =
      draft.content &&
      typeof draft.content === "object" &&
      !Array.isArray(draft.content)
        ? draft.content
        : {};

    return {
      id: draft.id,
      socialAccountId: draft.socialAccountId,
      posts,
      status: draft.status,
      slotId: draft.slotId || undefined,
      teamSlotId: draft.teamSlotId || undefined,
      groupId: draft.groupId || undefined,
      tags: Array.isArray(draft.tags) ? draft.tags : [],
      campaignId: draft.campaignId || undefined,
      teamId: draft.teamId || undefined,
      scheduledFor: draft.scheduledFor || undefined,
      requiresApproval: draft.requiresApproval,
      checklist: draft.checklist || undefined,
      metadata: draft.metadata || undefined,
      createdAt: draft.createdAt,
      updatedAt: draft.updatedAt,
    };
  }

  // Adapter method with author information
  private adaptContentWithAuthor(draft: any): ContentWithAuthor {
    const content = this.adaptContent(draft);
    return {
      ...content,
      author: draft.socialAccount
        ? {
            socialAccount: {
              id: draft.socialAccount.id,
              provider: draft.socialAccount.provider,
              username: draft.socialAccount.username,
              displayName: draft.socialAccount.displayName,
              profileImageUrl: draft.socialAccount.profileImageUrl,
              alias: draft.socialAccount.alias,
            },
            user: {
              name: draft.socialAccount.user?.name || "Unknown User",
            },
          }
        : undefined,
    };
  }

  // Save content
  async saveContent(content: Content): Promise<any> {
    const data: any = {
      socialAccountId: content.socialAccountId,
      content: content.posts as unknown as Prisma.JsonValue,
      status: content.status,
      slotId: content.slotId || null,
      groupId: content.groupId || null,
      teamSlotId: content.teamSlotId || null,
      scheduledAt: content.scheduledAt || null,
      tags: content.tags || [],
      campaignId: content.campaignId || null,
      teamId: content.teamId || null,
      scheduledFor: content.scheduledFor || null,
      requiresApproval: content.requiresApproval,
      checklist: content.checklist as unknown as Prisma.JsonValue,
      metadata: content.metadata as unknown as Prisma.JsonValue,
      updatedAt: new Date(),
    };

    const updatedDraft = await this.prisma.drafts.upsert({
      where: { id: content.id },
      update: data,
      create: {
        id: content.id,
        ...data,
        createdAt: content.createdAt,
      },
    });

    // console.log("updatedDraft", updatedDraft);
    return updatedDraft;
  }

  // Get content by ID
  async getContent(
    id: string,
    viewerUserId: string
  ): Promise<ContentWithAuthor | null> {
    const draft = await this.prisma.drafts.findUnique({
      where: { id },
      include: {
        socialAccount: {
          include: {
            user: {
              select: { name: true },
            },
          },
        },
      },
    });

    if (!draft) return null;

    // Check permissions
    const hasAccess = await this.canAccessContent(draft, viewerUserId);
    if (!hasAccess) return null;

    return this.adaptContentWithAuthor(draft);
  }

  // Get paginated content for a user
  async getPaginatedContent(
    filters: ContentFilters,
    options: PaginationOptions = {}
  ): Promise<PaginatedResponse<ContentWithAuthor>> {
    const page = options.page || 1;
    const limit = Math.min(options.limit || 10, 100);
    const skip = (page - 1) * limit;
    const orderBy = options.orderBy || "updatedAt";
    const orderDirection = options.orderDirection || "desc";

    const where = await this.buildWhereClause(filters);

    const [drafts, total] = await Promise.all([
      this.prisma.drafts.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
        include: {
          socialAccount: {
            include: {
              user: {
                select: { name: true },
              },
            },
          },
        },
      }),
      this.prisma.drafts.count({ where }),
    ]);

    const contentWithAuthors = drafts.map((draft) =>
      this.adaptContentWithAuthor(draft)
    );

    const totalPages = Math.ceil(total / limit);

    return {
      data: contentWithAuthors,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  // Build where clause for content filtering
  private async buildWhereClause(filters: ContentFilters): Promise<any> {
    const where: any = {};

    // Handle campaigns scope - show all content from teams where user is admin (original behavior)
    if (filters.campaignsOnly) {
      // Use specific team if provided, otherwise use all admin teams
      const targetTeamIds = filters.teamId
        ? [filters.teamId]
        : await this.getUserAdminTeamIds(filters.viewerUserId);

      if (targetTeamIds.length === 0) {
        // User is not admin of any teams, return no results
        where.id = { in: [] };
      } else {
        where.campaignId = { not: null };
        where.teamId = { in: targetTeamIds };
      }
    }
    // Handle campaign content scope - show content created by OTHER teams for campaigns owned by user's teams
    else if (filters.campaignContentOnly) {
      // Use specific team if provided, otherwise use all admin teams
      const targetTeamIds = filters.teamId
        ? [filters.teamId]
        : await this.getUserAdminTeamIds(filters.viewerUserId);
      const userSocialAccounts = await this.getUserSocialAccountIds(
        filters.viewerUserId
      );

      if (targetTeamIds.length === 0) {
        // User is not admin of any teams, return no results
        where.id = { in: [] };
      } else {
        // Get campaigns owned by the target teams
        const ownedCampaigns = await this.prisma.campaigns.findMany({
          where: { ownerTeamId: { in: targetTeamIds } },
          select: { id: true },
        });

        const campaignIds = ownedCampaigns.map((campaign) => campaign.id);

        if (campaignIds.length === 0) {
          // No owned campaigns found, return no results
          where.id = { in: [] };
        } else {
          where.campaignId = { in: campaignIds };
          // Exclude content created by user's own social accounts - we want to see what others created
          where.socialAccountId = { notIn: userSocialAccounts };
        }
      }
    }
    // Handle auctions scope - show all content from teams where user is admin (original behavior)
    else if (filters.auctionsOnly) {
      // Use specific team if provided, otherwise use all admin teams
      const targetTeamIds = filters.teamId
        ? [filters.teamId]
        : await this.getUserAdminTeamIds(filters.viewerUserId);

      if (targetTeamIds.length === 0) {
        // User is not admin of any teams, return no results
        where.id = { in: [] };
      } else {
        // Show content that has a slotId (indicating it's for an auction) and belongs to target teams
        where.slotId = { not: null };
        where.teamId = { in: targetTeamIds };
      }
    }
    // Handle auction content scope - show content created by OTHER teams for auctions owned by user's teams
    else if (filters.auctionContentOnly) {
      // Use specific team if provided, otherwise use all admin teams
      const targetTeamIds = filters.teamId
        ? [filters.teamId]
        : await this.getUserAdminTeamIds(filters.viewerUserId);
      const userSocialAccounts = await this.getUserSocialAccountIds(
        filters.viewerUserId
      );

      if (targetTeamIds.length === 0) {
        // User is not admin of any teams, return no results
        where.id = { in: [] };
      } else {
        // Get slots owned by the target teams
        const ownedSlots = await this.prisma.slots.findMany({
          where: { teamId: { in: targetTeamIds } },
          select: { id: true },
        });

        const slotIds = ownedSlots.map((slot) => slot.id);

        if (slotIds.length === 0) {
          // No owned slots found, return no results
          where.id = { in: [] };
        } else {
          where.slotId = { in: slotIds };
          // Exclude content created by user's own social accounts - we want to see what others created
          where.socialAccountId = { notIn: userSocialAccounts };
        }
      }
    }
    // Handle content visibility based on context
    else if (filters.personalOnly) {
      // Personal content - get user's social accounts
      const userSocialAccounts = await this.getUserSocialAccountIds(
        filters.viewerUserId
      );
      where.socialAccountId = { in: userSocialAccounts };
      where.teamId = null;
    } else if (filters.teamId) {
      // Team content
      where.teamId = filters.teamId;
      if (!filters.isTeamAdmin) {
        // Regular team member - only show their content
        const userSocialAccounts = await this.getUserSocialAccountIds(
          filters.viewerUserId
        );
        where.socialAccountId = { in: userSocialAccounts };
      }
      // Team admin - show all team content (no socialAccount filter)
    } else {
      // All content - show personal content + team content based on roles
      const [userSocialAccounts, adminTeamIds, memberTeamIds] =
        await Promise.all([
          this.getUserSocialAccountIds(filters.viewerUserId),
          this.getUserAdminTeamIds(filters.viewerUserId),
          this.getUserMemberTeamIds(filters.viewerUserId),
        ]);

      const conditions: any[] = [
        { socialAccountId: { in: userSocialAccounts }, teamId: null }, // Personal content
      ];

      if (memberTeamIds.length > 0) {
        conditions.push({
          AND: [
            { teamId: { in: memberTeamIds } },
            { socialAccountId: { in: userSocialAccounts } },
          ],
        });
      }

      if (adminTeamIds.length > 0) {
        conditions.push({ teamId: { in: adminTeamIds } });
      }

      where.OR = conditions;
    }

    // Add this block for excludeSocialAccountId
    if (
      filters.excludeSocialAccountId &&
      filters.excludeSocialAccountId.length > 0
    ) {
      if (filters.excludeSocialAccountId.length === 1) {
        where.socialAccountId = { not: filters.excludeSocialAccountId[0] };
      } else {
        where.socialAccountId = { notIn: filters.excludeSocialAccountId };
      }
    } else {
      if (filters.socialAccountId) {
        where.socialAccountId = filters.socialAccountId;
      }
      if (filters.socialAccountIds) {
        where.socialAccountId = { in: filters.socialAccountIds };
      }
    }

    if (filters.slotId) {
      where.slotId = filters.slotId;
    }

    if (filters.campaignId) {
      where.campaignId = filters.campaignId;
    }

    if (filters.status) {
      if (Array.isArray(filters.status)) {
        where.status = { in: filters.status };
      } else {
        where.status = filters.status;
      }
    }

    if (filters.updatedSince) {
      where.updatedAt = { gte: filters.updatedSince };
    }

    return where;
  }

  // Check if user can access content
  private async canAccessContent(
    content: any,
    viewerUserId: string
  ): Promise<boolean> {
    // Get viewer's social accounts
    const userSocialAccounts = await this.getUserSocialAccountIds(viewerUserId);

    // Can access if content belongs to user's social account
    if (userSocialAccounts.includes(content.socialAccountId)) {
      return true;
    }

    // Can access team content if user is team member/admin
    if (content.teamId) {
      const isTeamMember = await this.isUserTeamMember(
        viewerUserId,
        content.teamId
      );
      if (isTeamMember) {
        return true;
      }
    }

    return false;
  }

  // Helper methods for user/team relationships
  private async getUserSocialAccountIds(userId: string): Promise<string[]> {
    const accounts = await this.prisma.social_accounts.findMany({
      where: { userId, isActive: true },
      select: { id: true },
    });
    return accounts.map((account) => account.id);
  }

  private async getUserAdminTeamIds(userId: string): Promise<string[]> {
    const userSocialAccounts = await this.getUserSocialAccountIds(userId);

    const teamMembers = await this.prisma.team_members.findMany({
      where: {
        socialAccountId: { in: userSocialAccounts },
        role: { in: ["owner", "admin", "manager", "editor"] },
      },
      select: { teamId: true },
    });

    return teamMembers.map((member) => member.teamId);
  }

  private async getUserMemberTeamIds(userId: string): Promise<string[]> {
    const userSocialAccounts = await this.getUserSocialAccountIds(userId);

    const teamMembers = await this.prisma.team_members.findMany({
      where: {
        socialAccountId: { in: userSocialAccounts },
        role: { notIn: ["owner", "admin"] },
      },
      select: { teamId: true },
    });

    return teamMembers.map((member) => member.teamId);
  }

  private async isUserTeamMember(
    userId: string,
    teamId: string
  ): Promise<boolean> {
    const userSocialAccounts = await this.getUserSocialAccountIds(userId);

    const membership = await this.prisma.team_members.findFirst({
      where: {
        teamId,
        socialAccountId: { in: userSocialAccounts },
      },
    });

    return !!membership;
  }

  // Delete content
  async deleteContent(id: string, viewerUserId: string): Promise<void> {
    const content = await this.getContent(id, viewerUserId);
    if (!content) {
      throw new Error("Content not found or access denied");
    }

    await this.prisma.drafts.update({
      where: { id },
      data: {
        status: DraftStatus.deleted,
        updatedAt: new Date(),
      },
    });
  }

  // Update content status (for approval workflow)
  async updateContentStatus(
    id: string,
    status: DraftStatus,
    viewerUserId: string,
    rejectionReason?: string
  ): Promise<void> {
    const content = await this.getContent(id, viewerUserId);
    if (!content) {
      throw new Error("Content not found or access denied");
    }

    // Update the draft status
    await this.prisma.drafts.update({
      where: { id },
      data: {
        status,
        updatedAt: new Date(),
      },
    });

    // If this is an approval/rejection, handle it through the content_approvals table
    if (status === "approved" || status === "rejected") {
      const approvalData: any = {
        socialAccountId: content.socialAccountId,
        contentId: id,
        contentType: "draft",
        teamId: content.teamId!,
        status,
        updatedAt: new Date(),
      };

      if (status === "approved") {
        approvalData.approvedAt = new Date();
        approvalData.currentApprovals = 1;
      } else if (status === "rejected") {
        approvalData.rejectedAt = new Date();
        approvalData.rejectionReason = rejectionReason;
      }

      // Upsert the content approval record
      await this.prisma.content_approvals.upsert({
        where: {
          contentId_contentType: {
            contentId: id,
            contentType: "draft",
          },
        },
        update: approvalData,
        create: {
          id: `approval-${id}`,
          ...approvalData,
        },
      });
    }
  }
}

// Helper function to create the service
export function createContentService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaContentService(client);
}
