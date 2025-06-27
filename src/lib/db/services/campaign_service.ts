import {
  Campaign,
  CreateCampaignData,
} from "@/hooks/helm/campaign-management-data-access";
import { sharedDraftsService } from "@/lib/db/services";
import {
  CampaignType,
  CampaignStatus,
  CampaignApplicationStatus,
} from "@prisma/client";
import { PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";
import { PaginatedResponse, PaginationOptions } from "./common";

export interface CampaignFilters {
  // Owner filters - using team-based ownership
  ownerTeamId?: string;

  // Status filters
  status?: CampaignStatus | CampaignStatus[];
  campaignType?: CampaignType | CampaignType[];

  // Date filters
  startDateAfter?: string;
  startDateBefore?: string;
  endDateAfter?: string;
  endDateBefore?: string;
  activeOnly?: boolean;

  // Creator requirement filters
  minFollowers?: number;
  maxMinFollowers?: number;
  verifiedOnly?: boolean;

  // Payment filters
  minBaseFee?: number;
  maxBaseFee?: number;
  minBudget?: number;
  maxBudget?: number;

  // Search
  searchTerm?: string;

  // Team filters
  excludeApplied?: string; // Exclude campaigns this team has applied to
  excludeOwned?: string; // Exclude campaigns owned by this team
}

export interface ApplicationData {
  campaignId: string;
  teamId: string;
  pitch?: string;
  portfolioLinks?: string[];
  engagementStats?: any;
}

export interface ReviewApplicationData {
  applicationId: string;
  status: "approved" | "rejected";
  reviewedBy: string;
  rejectionReason?: string;
}

export class PrismaCampaignService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Create a new campaign
   */
  async createCampaign(data: CreateCampaignData): Promise<string> {
    try {
      const now = new Date();

      // Validate team exists
      const team = await this.prisma.teams.findUnique({
        where: { id: data.ownerId }, // Interface uses ownerId but it's actually teamId
        select: { id: true, name: true },
      });

      if (!team) {
        throw new Error("Team not found");
      }

      // Validate dates
      if (
        !this.validateCampaignDates(
          data.applicationStartDate,
          data.applicationEndDate,
          data.startDate,
          data.endDate
        )
      ) {
        throw new Error("Invalid date configuration");
      }

      // Build metadata for complex fields
      const metadata: any = {};
      if (data.tags) metadata.tags = data.tags;
      if (data.creatorCategories)
        metadata.creatorCategories = data.creatorCategories;
      if (data.allowedContentTypes)
        metadata.allowedContentTypes = data.allowedContentTypes;
      if (data.preferredTimezone)
        metadata.preferredTimezone = data.preferredTimezone;
      if (data.audienceType) metadata.audienceType = data.audienceType;

      // Create campaign
      const campaign = await this.prisma.campaigns.create({
        data: {
          id: data.campaignId,
          ownerTeamId: data.ownerId, // Maps to ownerTeamId in schema
          name: data.name,
          description: data.description,
          contentGuidelines: data.contentGuidelines,
          budget: data.budget,
          startDate: new Date(data.startDate),
          endDate: new Date(data.endDate),
          applicationStartDate: new Date(data.applicationStartDate),
          applicationEndDate: new Date(data.applicationEndDate),
          campaignType: data.campaignType,
          maxCreators: data.maxCreators,
          maxSubmissions: data.maxSubmissions,
          baseFee: data.baseFee,
          enablePerformanceBonus: data.enablePerformanceBonus,
          minFollowers: data.minFollowers,
          verifiedOnly: data.verifiedOnly,
          contentApproval: data.contentApproval,
          maxRevisions: data.maxRevisions,
          exclusivityDays: data.exclusivityDays,
          restrictContentTypes: data.restrictContentTypes
            ? Array.isArray(data.allowedContentTypes)
              ? data.allowedContentTypes
              : []
            : [],
          metadata: metadata,
          prizes: data.prizes,
          configHash: data.configHash,
          blockchainCampaignId: data.blockchainCampaignId,
          status: "accepting_apps",
          createdAt: now,
          updatedAt: now,
        },
      });

      // TODO: Add notification service call
      console.log(`Campaign ${campaign.id} created successfully`);

      return campaign.id;
    } catch (error) {
      console.error("Error creating campaign:", error);
      throw error;
    }
  }

  /**
   * Get campaigns with filtering and pagination
   */
  async getCampaigns(
    filters: CampaignFilters = {},
    pagination: PaginationOptions = {}
  ): Promise<PaginatedResponse<Campaign>> {
    try {
      const {
        page = 1,
        limit = 20,
        orderBy = "createdAt",
        orderDirection = "desc",
      } = pagination;

      const skip = (page - 1) * limit;
      const now = new Date();

      // Build where clause
      const where: any = {};

      if (filters.ownerTeamId) {
        where.ownerTeamId = filters.ownerTeamId;
      }

      if (filters.status) {
        where.status = Array.isArray(filters.status)
          ? { in: filters.status }
          : filters.status;
      }

      if (filters.campaignType) {
        where.campaignType = Array.isArray(filters.campaignType)
          ? { in: filters.campaignType }
          : filters.campaignType;
      }

      // Date filters
      if (filters.activeOnly) {
        where.status = "active";
        where.startDate = { lte: now };
        where.endDate = { gte: now };
      }

      if (filters.minFollowers !== undefined) {
        where.minFollowers = { gte: filters.minFollowers };
      }

      if (filters.verifiedOnly !== undefined) {
        where.verifiedOnly = filters.verifiedOnly;
      }

      // Payment filters
      if (filters.minBaseFee !== undefined) {
        where.baseFee = { gte: filters.minBaseFee };
      }
      if (filters.maxBaseFee !== undefined) {
        where.baseFee = { ...where.baseFee, lte: filters.maxBaseFee };
      }

      // Search
      if (filters.searchTerm) {
        where.OR = [
          { name: { contains: filters.searchTerm, mode: "insensitive" } },
          {
            description: { contains: filters.searchTerm, mode: "insensitive" },
          },
        ];
      }

      // Exclude owned campaigns
      if (filters.excludeOwned) {
        where.ownerTeamId = { not: filters.excludeOwned };
      }

      // Get total count
      const total = await this.prisma.campaigns.count({ where });

      // Get campaigns with team owner info
      const campaigns = await this.prisma.campaigns.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              owner: {
                select: {
                  profileImageUrl: true,
                  metadata: true,
                },
              },
            },
          },
        },
      });

      // Transform campaigns
      const transformedCampaigns = await Promise.all(
        campaigns.map((campaign) => this.transformCampaign(campaign))
      );

      // Apply complex filters
      const filteredCampaigns = transformedCampaigns.filter((campaign) => {
        // Check if team has already applied
        if (filters.excludeApplied) {
          // We'll need to check this async, for now skip this filter in the transform
          return true;
        }
        return true;
      });

      const totalPages = Math.ceil(total / limit);

      return {
        data: filteredCampaigns,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      };
    } catch (error) {
      console.error("Error fetching campaigns:", error);
      throw error;
    }
  }

  /**
   * Get single campaign by ID
   */
  async getCampaignById(campaignId: string): Promise<Campaign | null> {
    try {
      const campaign = await this.prisma.campaigns.findUnique({
        where: { id: campaignId },
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              owner: {
                select: {
                  profileImageUrl: true,
                  metadata: true,
                },
              },
            },
          },
        },
      });

      if (!campaign) {
        return null;
      }

      return await this.transformCampaign(campaign);
    } catch (error) {
      console.error("Error fetching campaign:", error);
      throw error;
    }
  }

  /**
   * Apply to a campaign (team-based)
   */
  async applyToCampaign(data: ApplicationData): Promise<string> {
    try {
      const now = new Date();

      // Check if team already applied
      const existingApplication =
        await this.prisma.campaign_applications.findFirst({
          where: {
            campaignId: data.campaignId,
            teamId: data.teamId,
          },
        });

      if (existingApplication) {
        throw new Error("Team has already applied to this campaign");
      }

      // Get campaign details
      const campaign = await this.prisma.campaigns.findUnique({
        where: { id: data.campaignId },
        include: {
          owner: {
            select: {
              name: true,
              id: true,
            },
          },
        },
      });

      if (!campaign) {
        throw new Error("Campaign not found");
      }

      // Check application period
      const appStart = new Date(campaign.applicationStartDate);
      const appEnd = new Date(campaign.applicationEndDate);

      if (now < appStart) {
        throw new Error("Application period has not started yet");
      }

      if (now > appEnd) {
        throw new Error("Application period has ended");
      }

      // Get team info
      const team = await this.prisma.teams.findUnique({
        where: { id: data.teamId },
        select: {
          name: true,
          owner: {
            select: {
              username: true,
              profileImageUrl: true,
            },
          },
        },
      });

      if (!team) {
        throw new Error("Team not found");
      }

      // Create application
      const application = await this.prisma.campaign_applications.create({
        data: {
          id: uuidv4(),
          campaignId: data.campaignId,
          teamId: data.teamId,
          status: "pending",
          pitch: data.pitch,
          portfolioLinks: data.portfolioLinks || undefined,
          engagementStats: data.engagementStats || undefined,
          createdAt: now,
        },
      });

      // TODO: Add notification
      console.log(`Team ${team.name} applied to campaign ${campaign.name}`);

      return application.id;
    } catch (error) {
      console.error("Error applying to campaign:", error);
      throw error;
    }
  }

  /**
   * Review campaign application
   */
  async reviewApplication(data: ReviewApplicationData): Promise<void> {
    try {
      const now = new Date();

      // Get application
      const application = await this.prisma.campaign_applications.findUnique({
        where: { id: data.applicationId },
        include: {
          socialAccount: {
            select: {
              name: true,
              owner: {
                select: {
                  username: true,
                  profileImageUrl: true,
                },
              },
            },
          },
          campaign: {
            select: {
              name: true,
              maxRevisions: true,
              ownerTeamId: true,
            },
          },
        },
      });

      if (!application) {
        throw new Error("Application not found");
      }

      // Update application
      await this.prisma.campaign_applications.update({
        where: { id: data.applicationId },
        data: {
          status: data.status,
          reviewedAt: now,
          rejectionReason: data.rejectionReason,
        },
      });

      // If approved, create participant record
      if (data.status === "approved") {
        await this.prisma.campaign_participants.create({
          data: {
            id: uuidv4(),
            campaignId: application.campaignId,
            teamId: application.teamId,
            status: "active",
            agreedBaseFee: 0, // TODO: Get base fee from campaign budget calculation
            createdAt: now,
          },
        });

        // TODO: Create shared draft for collaboration
        // TODO: Add notifications
      }

      console.log(
        `Application ${data.applicationId} ${data.status} for team ${application.socialAccount.name}`
      );
    } catch (error) {
      console.error("Error reviewing application:", error);
      throw error;
    }
  }

  /**
   * Unified application listing for all use cases (by campaign, by team, by owner)
   */
  async listApplications(
    filters: {
      campaignId?: string;
      teamId?: string;
      ownerTeamId?: string;
      status?: string;
      searchTerm?: string;
      minFollowers?: number;
      maxFollowers?: number;
      verifiedOnly?: boolean;
    } = {},
    pagination: PaginationOptions = {}
  ): Promise<PaginatedResponse<any>> {
    try {
      const {
        page = 1,
        limit = 20,
        orderBy = "createdAt",
        orderDirection = "desc",
      } = pagination;
      const skip = (page - 1) * limit;

      // Build where clause
      const where: any = {};
      if (filters.campaignId) where.campaignId = filters.campaignId;
      if (filters.teamId) where.teamId = filters.teamId;
      if (filters.ownerTeamId) {
        where.campaign = { ownerTeamId: filters.ownerTeamId };
      }
      if (filters.status) where.status = filters.status;
      if (filters.searchTerm)
        where.OR = [
          { pitch: { contains: filters.searchTerm, mode: "insensitive" } },
        ];
      if (filters.minFollowers)
        where.minFollowers = { gte: filters.minFollowers };
      if (filters.maxFollowers)
        where.maxFollowers = { lte: filters.maxFollowers };
      if (filters.verifiedOnly !== undefined)
        where.verifiedOnly = filters.verifiedOnly;

      const total = await this.prisma.campaign_applications.count({ where });
      const applications = await this.prisma.campaign_applications.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
        include: {
          campaign: {
            select: {
              id: true,
              name: true,
              ownerTeamId: true,
              startDate: true,
              endDate: true,
              status: true,
              campaignType: true,
              metadata: true,
            },
          },
          socialAccount: {
            select: {
              id: true,
              name: true,
              owner: {
                select: {
                  username: true,
                  profileImageUrl: true,
                },
              },
            },
          },
        },
      });
      const totalPages = Math.ceil(total / limit);
      return {
        data: applications,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      };
    } catch (error) {
      console.error("Error listing applications:", error);
      throw error;
    }
  }

  /**
   * Transform campaign data for UI
   */
  private async transformCampaign(campaign: any): Promise<Campaign> {
    const now = new Date();

    // Parse metadata
    const metadata = campaign.metadata || {};
    const tags = metadata.tags || [];
    const creatorCategories = metadata.creatorCategories || [];
    const allowedContentTypes = metadata.allowedContentTypes || [];

    // Parse engagement metrics from prizes field (where they're actually stored)
    const prizes = campaign.prizes || {};
    const engagementMetrics = prizes.engagementMetrics || [];

    // Get counts
    const [applicationCount, approvedCreatorCount] = await Promise.all([
      this.prisma.campaign_applications.count({
        where: { campaignId: campaign.id },
      }),
      this.prisma.campaign_participants.count({
        where: { campaignId: campaign.id, status: "active" },
      }),
    ]);

    // Calculate computed fields
    const isActive =
      campaign.status === "active" &&
      new Date(campaign.startDate) <= now &&
      new Date(campaign.endDate) >= now;

    const endDate = new Date(campaign.endDate);
    const daysRemaining = Math.max(
      0,
      Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    );

    const availableSlots = campaign.maxCreators
      ? Math.max(0, campaign.maxCreators - approvedCreatorCount)
      : undefined;

    return {
      ...campaign,
      startDate: campaign.startDate.toISOString(),
      endDate: campaign.endDate.toISOString(),
      applicationStartDate: campaign.applicationStartDate.toISOString(),
      applicationEndDate: campaign.applicationEndDate.toISOString(),
      createdAt: campaign.createdAt.toISOString(),
      updatedAt: campaign.updatedAt.toISOString(),
      ownerId: campaign.ownerTeamId, // Map back to interface expectation
      tags,
      engagementMetrics,
      creatorCategories,
      allowedContentTypes:
        campaign.restrictContentTypes.length > 0
          ? allowedContentTypes
          : undefined,
      prizes:
        campaign.campaignType === "bounty"
          ? Array.isArray(prizes.prizes)
            ? prizes.prizes
            : Array.isArray(campaign.prizes)
              ? campaign.prizes
              : campaign.prizes
                ? [campaign.prizes]
                : []
          : undefined,
      applicationCount,
      approvedCreatorCount,
      contentCount: 0, // TODO: Implement content counting
      isActive,
      daysRemaining,
      availableSlots,
      brandLogo: campaign.owner?.owner?.profileImageUrl,
      brandName: campaign.owner?.name,
      brandVerified: false, // TODO: Extract from metadata
    };
  }

  /**
   * Validate campaign dates
   */
  private validateCampaignDates(
    applicationStartDate: string,
    applicationEndDate: string,
    campaignStartDate: string,
    campaignEndDate: string
  ): boolean {
    const appStart = new Date(applicationStartDate);
    const appEnd = new Date(applicationEndDate);
    const campStart = new Date(campaignStartDate);
    const campEnd = new Date(campaignEndDate);

    // Basic validations
    if (appStart >= appEnd) return false;
    if (campStart >= campEnd) return false;
    if (appEnd > campStart) return false;

    return true;
  }

  /**
   * Unified update campaign method (team-based)
   */
  async updateCampaign(
    campaignId: string,
    teamId: string,
    updates: Partial<Campaign> & {
      status?: CampaignStatus;
      blockchainCampaignId?: string;
      applicationStartDate?: string;
      applicationEndDate?: string;
    }
  ): Promise<void> {
    // Validate campaign exists and ownership
    const campaign = await this.prisma.campaigns.findUnique({
      where: { id: campaignId },
    });
    if (!campaign) {
      throw new Error("Campaign not found");
    }
    if (campaign.ownerTeamId !== teamId) {
      throw new Error("Unauthorized");
    }
    const data: any = {};
    // Details fields
    const allowedFields = [
      "name",
      "description",
      "contentGuidelines",
      "endDate",
      "tags",
      "maxCreators",
      "baseFee",
      "enablePerformanceBonus",
      "engagementMetrics",
      "audienceType",
      "preferredTimezone",
      "creatorCategories",
      "exclusivityDays",
      "maxRevisions",
      "allowedContentTypes",
    ];
    for (const key of allowedFields) {
      if (updates[key as keyof Campaign] !== undefined) {
        data[key] = updates[key as keyof Campaign];
      }
    }
    // Status
    if (updates.status) {
      data.status = updates.status;
    }
    // Blockchain ID
    if (updates.blockchainCampaignId) {
      data.blockchainCampaignId = updates.blockchainCampaignId;
    }
    // Application period
    if (updates.applicationStartDate || updates.applicationEndDate) {
      const newAppStart = updates.applicationStartDate
        ? new Date(updates.applicationStartDate)
        : campaign.applicationStartDate;
      const newAppEnd = updates.applicationEndDate
        ? new Date(updates.applicationEndDate)
        : campaign.applicationEndDate;
      if (newAppStart >= newAppEnd) {
        throw new Error("Invalid application period: start must be before end");
      }
      if (updates.applicationStartDate) {
        data.applicationStartDate = new Date(updates.applicationStartDate);
      }
      if (updates.applicationEndDate) {
        data.applicationEndDate = new Date(updates.applicationEndDate);
      }
    }
    if (Object.keys(data).length === 0) {
      throw new Error("No valid updates provided");
    }
    // Always update updatedAt
    data.updatedAt = new Date();
    await this.prisma.campaigns.update({
      where: { id: campaignId },
      data,
    });
  }

  /**
   * Delete campaign (only if no applications)
   */
  async deleteCampaign(campaignId: string, ownerTeamId: string): Promise<void> {
    try {
      // Verify ownership
      const campaign = await this.prisma.campaigns.findUnique({
        where: { id: campaignId },
      });

      if (!campaign) {
        throw new Error("Campaign not found");
      }

      if (campaign.ownerTeamId !== ownerTeamId) {
        throw new Error("Unauthorized");
      }

      // Check for applications
      const applicationCount = await this.prisma.campaign_applications.count({
        where: { campaignId },
      });

      if (applicationCount > 0) {
        throw new Error("Cannot delete campaign with existing applications");
      }

      await this.prisma.campaigns.delete({
        where: { id: campaignId },
      });
    } catch (error) {
      console.error("Error deleting campaign:", error);
      throw error;
    }
  }

  /**
   * Get the won campaign bid for a given campaign and team
   */
  async getWonCampaignBidWithTeam(campaignId: string, teamId: string) {
    return this.prisma.won_campaign_bids.findFirst({
      where: {
        campaignId,
        OR: [{ winnerTeamId: teamId }, { ownerTeamId: teamId }],
      },
      include: {
        campaign: {
          select: {
            name: true,
            endDate: true,
            ownerTeamId: true,
            maxRevisions: true,
          },
        },
        winner: {
          select: {
            id: true,
            name: true,
          },
        },
        campaignOwner: {
          select: {
            id: true,
            name: true,
          },
        },
        // sharedDraft: { ... } // Omitted/commented for now
      },
    });
  }

  /**
   * Get all teams participating in a campaign (optionally filtered by status)
   */
  async getCampaignParticipants(
    campaignId: string,
    options: { status?: string } = {}
  ): Promise<PaginatedResponse<any>> {
    try {
      const where: any = { campaignId };
      if (options.status) where.status = options.status;
      const participants = await this.prisma.campaign_participants.findMany({
        where,
        include: {
          socialAccount: {
            select: {
              id: true,
              name: true,
              owner: {
                select: {
                  username: true,
                  profileImageUrl: true,
                },
              },
            },
          },
        },
      });
      return {
        data: participants,
        pagination: {
          page: 1,
          limit: participants.length,
          total: participants.length,
          totalPages: 1,
          hasNext: false,
          hasPrev: false,
        },
      };
    } catch (error) {
      console.error("Error fetching campaign participants:", error);
      throw error;
    }
  }

  /**
   * Get content for a campaign, optionally filtered by team, status, or type
   */
  async getCampaignContent(
    campaignId: string,
    filters: { teamId?: string; status?: string; type?: string } = {},
    pagination: PaginationOptions = {}
  ): Promise<PaginatedResponse<any>> {
    try {
      const {
        page = 1,
        limit = 20,
        orderBy = "createdAt",
        orderDirection = "desc",
      } = pagination;
      const skip = (page - 1) * limit;
      const where: any = { campaignId };
      if (filters.teamId) where.teamId = filters.teamId;
      if (filters.status) where.status = filters.status;
      if (filters.type) where.type = filters.type;
      // For now, use drafts as content (replace with your actual content model)
      const total = await this.prisma.drafts.count({ where });
      const content = await this.prisma.drafts.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
      });
      const totalPages = Math.ceil(total / limit);
      return {
        data: content,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      };
    } catch (error) {
      console.error("Error fetching campaign content:", error);
      throw error;
    }
  }

  /**
   * Submit content for a campaign (team-based)
   */
  async submitContent({
    campaignId,
    teamId,
    socialAccountId,
    type,
    content,
    mediaMetadata,
  }: {
    campaignId: string;
    teamId: string;
    socialAccountId: string;
    type: string;
    content: any;
    mediaMetadata?: any;
  }): Promise<string> {
    try {
      // For now, create a draft as the content (replace with your actual content model)
      const draft = await this.prisma.drafts.create({
        data: {
          campaignId,
          teamId,
          socialAccountId,
          provider: "custom", // Placeholder
          content: typeof content === "string" ? { text: content } : content,
          status: "draft",
          metadata: mediaMetadata || undefined,
        },
      });
      // TODO: Add notification logic here (commented out)
      // TODO: Add shared draft/collaboration logic here (commented out)
      return draft.id;
    } catch (error) {
      console.error("Error submitting campaign content:", error);
      throw error;
    }
  }
}

// Export helper functions
export function createCampaignService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaCampaignService(client);
}

export type CampaignServiceType = PrismaCampaignService;
