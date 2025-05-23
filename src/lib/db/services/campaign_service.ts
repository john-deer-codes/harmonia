import { CampaignType, CampaignStatus } from "@prisma/client";
import { PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";

export interface CreateCampaignData {
  ownerId: string;
  campaignId: string;
  name: string;
  description: string;
  contentGuidelines?: string;
  budget: number;
  startDate: string;
  endDate: string;
  tags?: string[];
  campaignType: CampaignType;
  maxCreators?: number;
  baseFee: number;
  prizes?: Array<{
    rank: number;
    amount: number;
    label: string;
  }>;
  enablePerformanceBonus: boolean;
  engagementMetrics?: any[];
  minFollowers: number;
  audienceType?: string;
  preferredTimezone?: string;
  creatorCategories?: string[];
  verifiedOnly: boolean;
  exclusivity: boolean;
  exclusivityDays?: number;
  contentApproval: boolean;
  maxRevisions: number;
  requireProof: boolean;
  restrictContentTypes: boolean;
  allowedContentTypes?: string[];
  configHash: string;
  blockchainCampaignId?: string;
  teamId?: string;
}

export interface CampaignFilters {
  // Owner filters
  ownerId?: string;
  teamId?: string;

  // Status filters
  status?: CampaignStatus | CampaignStatus[];
  campaignType?: CampaignType | CampaignType[];

  // Date filters
  startDateAfter?: string;
  startDateBefore?: string;
  endDateAfter?: string;
  endDateBefore?: string;
  activeOnly?: boolean; // Shortcut for active campaigns within date range

  // Creator requirement filters
  minFollowers?: number;
  maxMinFollowers?: number; // For creators with specific follower counts
  verifiedOnly?: boolean;
  audienceType?: string;

  // Content filters
  creatorCategories?: string[];
  allowedContentTypes?: string[];

  // Payment filters
  minBaseFee?: number;
  maxBaseFee?: number;
  minBudget?: number;
  maxBudget?: number;

  // Search
  searchTerm?: string; // Search in name and description

  // Availability filters (for creators)
  hasAvailableSlots?: boolean;
  excludeApplied?: string; // Exclude campaigns user has already applied to
  excludeOwned?: string; // Exclude campaigns owned by this user
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
  orderBy?:
    | "createdAt"
    | "updatedAt"
    | "startDate"
    | "endDate"
    | "budget"
    | "baseFee";
  orderDirection?: "asc" | "desc";
}

export interface CampaignWithDetails {
  id: string;
  name: string;
  description: string;
  contentGuidelines?: string;
  budget: number;
  startDate: string;
  endDate: string;
  tags: string[];
  campaignType: CampaignType;
  maxCreators?: number;
  baseFee: number;
  prizes?: Array<{
    rank: number;
    amount: number;
    label: string;
  }>;
  enablePerformanceBonus: boolean;
  engagementMetrics: any[];
  minFollowers: number;
  audienceType?: string;
  preferredTimezone?: string;
  creatorCategories: string[];
  verifiedOnly: boolean;
  exclusivity: boolean;
  exclusivityDays?: number;
  contentApproval: boolean;
  maxRevisions: number;
  requireProof: boolean;
  restrictContentTypes: boolean;
  allowedContentTypes?: string[];
  configHash: string;
  blockchainCampaignId?: string;
  status: CampaignStatus;
  createdAt: string;
  updatedAt: string;
  ownerId: string;
  teamId?: string;

  // Computed fields
  applicationCount?: number;
  approvedCreatorCount?: number;
  contentCount?: number;
  isActive?: boolean;
  daysRemaining?: number;
  availableSlots?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ApplicationData {
  campaignId: string;
  creatorId: string;
  pitch?: string;
  mediaLinks?: string[];
  engagementStats?: any;
}

export interface ReviewApplicationData {
  applicationId: string;
  status: "approved" | "rejected";
  reviewedBy: string;
  rejectionReason?: string;
  agreedBaseFee?: number;
}

export interface SubmitContentData {
  campaignId: string;
  creatorId: string;
  type: string;
  content?: any;
  mediaMetadata?: any;
}

export interface UpdateContentStatusData {
  contentId: string;
  status: string;
  metadata?: {
    tweetIds?: string[];
    transactionHash?: string;
    engagementMetrics?: any;
    paymentAmount?: number;
    paymentTxHash?: string;
  };
}

export class PrismaCampaignService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Create a new campaign in the database
   */
  async createCampaign(data: CreateCampaignData): Promise<string> {
    try {
      const now = new Date().toISOString();

      // Convert arrays to JSON strings for database storage
      const tagsJson = data.tags ? JSON.stringify(data.tags) : null;
      const engagementMetricsJson = data.engagementMetrics
        ? JSON.stringify(data.engagementMetrics)
        : null;
      const creatorCategoriesJson = data.creatorCategories
        ? JSON.stringify(data.creatorCategories)
        : null;
      const allowedContentTypesJson = data.allowedContentTypes
        ? JSON.stringify(data.allowedContentTypes)
        : null;
      const prizesJson = data.prizes ? JSON.stringify(data.prizes) : null;

      // Validate prizes are only set for bounty campaigns
      if (data.campaignType !== "bounty" && data.prizes) {
        throw new Error("Prizes can only be set for bounty campaigns");
      }

      if (
        data.campaignType === "bounty" &&
        (!data.prizes || data.prizes.length === 0)
      ) {
        throw new Error("Bounty campaigns must have at least one prize");
      }

      // Create the campaign in the database
      const campaign = await this.prisma.campaigns.create({
        data: {
          id: data.campaignId,
          ownerId: data.ownerId,
          name: data.name,
          description: data.description,
          contentGuidelines: data.contentGuidelines,
          budget: data.budget,
          startDate: data.startDate,
          endDate: data.endDate,
          tags: tagsJson,
          campaignType: data.campaignType,
          maxCreators: data.maxCreators,
          baseFee: data.baseFee,
          enablePerformanceBonus: data.enablePerformanceBonus,
          engagementMetrics: engagementMetricsJson,
          minFollowers: data.minFollowers,
          audienceType: data.audienceType,
          preferredTimezone: data.preferredTimezone,
          creatorCategories: creatorCategoriesJson,
          verifiedOnly: data.verifiedOnly,
          exclusivity: data.exclusivity,
          exclusivityDays: data.exclusivityDays,
          contentApproval: data.contentApproval,
          maxRevisions: data.maxRevisions,
          requireProof: data.requireProof,
          restrictContentTypes: data.restrictContentTypes,
          allowedContentTypes: allowedContentTypesJson,
          prizes: prizesJson,
          configHash: data.configHash,
          blockchainCampaignId: data.blockchainCampaignId,
          teamId: data.teamId,
          status: "active",
          createdAt: now,
          updatedAt: now,
        },
      });

      return campaign.id;
    } catch (error) {
      console.error("Error creating campaign:", error);
      throw error;
    }
  }

  /**
   * Get campaigns with comprehensive filtering and pagination
   */
  async getCampaigns(
    filters: CampaignFilters = {},
    pagination: PaginationOptions = {}
  ): Promise<PaginatedResponse<CampaignWithDetails>> {
    try {
      const {
        page = 1,
        limit = 20,
        orderBy = "createdAt",
        orderDirection = "desc",
      } = pagination;

      const skip = (page - 1) * limit;
      const now = new Date().toISOString();

      // Build where clause
      const where: any = {};

      // Owner filters
      if (filters.ownerId) {
        where.ownerId = filters.ownerId;
      }
      if (filters.teamId) {
        where.teamId = filters.teamId;
      }

      // Status filters
      if (filters.status) {
        if (Array.isArray(filters.status)) {
          where.status = { in: filters.status };
        } else {
          where.status = filters.status;
        }
      }

      if (filters.campaignType) {
        if (Array.isArray(filters.campaignType)) {
          where.campaignType = { in: filters.campaignType };
        } else {
          where.campaignType = filters.campaignType;
        }
      }

      // Date filters
      if (filters.activeOnly) {
        where.status = "active";
        where.startDate = { lte: now };
        where.endDate = { gte: now };
      } else {
        if (filters.startDateAfter) {
          where.startDate = { ...where.startDate, gte: filters.startDateAfter };
        }
        if (filters.startDateBefore) {
          where.startDate = {
            ...where.startDate,
            lte: filters.startDateBefore,
          };
        }
        if (filters.endDateAfter) {
          where.endDate = { ...where.endDate, gte: filters.endDateAfter };
        }
        if (filters.endDateBefore) {
          where.endDate = { ...where.endDate, lte: filters.endDateBefore };
        }
      }

      // Creator requirement filters
      if (filters.minFollowers !== undefined) {
        where.minFollowers = { gte: filters.minFollowers };
      }
      if (filters.maxMinFollowers !== undefined) {
        where.minFollowers = {
          ...where.minFollowers,
          lte: filters.maxMinFollowers,
        };
      }
      if (filters.verifiedOnly !== undefined) {
        where.verifiedOnly = filters.verifiedOnly;
      }
      if (filters.audienceType) {
        where.OR = [
          { audienceType: filters.audienceType },
          { audienceType: "global" },
          { audienceType: null },
        ];
      }

      // Payment filters
      if (filters.minBaseFee !== undefined) {
        where.baseFee = { gte: filters.minBaseFee };
      }
      if (filters.maxBaseFee !== undefined) {
        where.baseFee = { ...where.baseFee, lte: filters.maxBaseFee };
      }
      if (filters.minBudget !== undefined) {
        where.budget = { gte: filters.minBudget };
      }
      if (filters.maxBudget !== undefined) {
        where.budget = { ...where.budget, lte: filters.maxBudget };
      }

      // Search filter
      if (filters.searchTerm) {
        where.OR = [
          ...(where.OR || []),
          { name: { contains: filters.searchTerm, mode: "insensitive" } },
          {
            description: { contains: filters.searchTerm, mode: "insensitive" },
          },
        ];
      }

      // Exclude filters for creators
      if (filters.excludeOwned) {
        where.ownerId = { not: filters.excludeOwned };
      }

      // Get total count
      const total = await this.prisma.campaigns.count({ where });

      // Get campaigns
      const campaigns = await this.prisma.campaigns.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
      });

      // Transform and enrich campaigns
      const enrichedCampaigns = await Promise.all(
        campaigns.map(async (campaign) => {
          const enriched = await this.transformCampaign(campaign);

          // Apply complex filters that require parsed JSON
          if (
            filters.creatorCategories &&
            filters.creatorCategories.length > 0
          ) {
            const campaignCats = enriched.creatorCategories || [];
            if (
              !filters.creatorCategories.some((cat) =>
                campaignCats.includes(cat)
              )
            ) {
              return null;
            }
          }

          if (
            filters.allowedContentTypes &&
            filters.allowedContentTypes.length > 0 &&
            enriched.restrictContentTypes
          ) {
            const allowedTypes = enriched.allowedContentTypes || [];
            if (
              !filters.allowedContentTypes.some((type) =>
                allowedTypes.includes(type)
              )
            ) {
              return null;
            }
          }

          // Check if user has already applied (if excludeApplied is set)
          if (filters.excludeApplied) {
            const existingApplication =
              await this.prisma.campaign_applications.findFirst({
                where: {
                  campaignId: campaign.id,
                  applicantId: filters.excludeApplied,
                },
              });
            if (existingApplication) {
              return null;
            }
          }

          return enriched;
        })
      );

      // Filter out null results from complex filtering
      const filteredCampaigns = enrichedCampaigns.filter(
        Boolean
      ) as CampaignWithDetails[];

      // Calculate pagination info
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
   * Get a single campaign by ID with all details
   */
  async getCampaignById(
    campaignId: string
  ): Promise<CampaignWithDetails | null> {
    try {
      const campaign = await this.prisma.campaigns.findUnique({
        where: { id: campaignId },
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
   * Update campaign status
   */
  async updateCampaignStatus(
    campaignId: string,
    status: CampaignStatus
  ): Promise<void> {
    try {
      await this.prisma.campaigns.update({
        where: { id: campaignId },
        data: {
          status,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error updating campaign status:", error);
      throw error;
    }
  }

  /**
   * Update campaign's blockchain ID
   */
  async updateBlockchainId(
    campaignId: string,
    blockchainCampaignId: string
  ): Promise<void> {
    try {
      await this.prisma.campaigns.update({
        where: { id: campaignId },
        data: {
          blockchainCampaignId,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error updating campaign blockchain ID:", error);
      throw error;
    }
  }

  /**
   * Apply to a campaign
   */
  async applyToCampaign(data: ApplicationData): Promise<string> {
    try {
      const now = new Date().toISOString();

      // Check if user has already applied
      const existingApplication =
        await this.prisma.campaign_applications.findFirst({
          where: {
            campaignId: data.campaignId,
            applicantId: data.creatorId,
          },
        });

      if (existingApplication) {
        throw new Error("User has already applied to this campaign");
      }

      // Check if campaign is still accepting applications
      const campaign = await this.prisma.campaigns.findUnique({
        where: { id: data.campaignId },
      });

      if (!campaign) {
        throw new Error("Campaign not found");
      }

      if (campaign.status !== "active") {
        throw new Error("Campaign is not accepting applications");
      }

      if (new Date(campaign.endDate) < new Date()) {
        throw new Error("Campaign has ended");
      }

      // Check if campaign has reached max creators (for approval campaigns)
      if (campaign.maxCreators && campaign.campaignType === "approval") {
        const approvedCount = await this.prisma.campaign_creators.count({
          where: { campaignId: data.campaignId },
        });

        if (approvedCount >= campaign.maxCreators) {
          throw new Error("Campaign has reached maximum number of creators");
        }
      }

      // Convert arrays to JSON strings
      const mediaLinksJson = data.mediaLinks
        ? JSON.stringify(data.mediaLinks)
        : null;
      const engagementStatsJson = data.engagementStats
        ? JSON.stringify(data.engagementStats)
        : null;

      // Create application
      const application = await this.prisma.campaign_applications.create({
        data: {
          id: uuidv4(),
          campaignId: data.campaignId,
          applicantId: data.creatorId,
          status: "pending",
          pitch: data.pitch,
          mediaLinks: mediaLinksJson,
          engagementStats: engagementStatsJson,
          createdAt: now,
          updatedAt: now,
        },
      });

      return application.id;
    } catch (error) {
      console.error("Error applying to campaign:", error);
      throw error;
    }
  }

  /**
   * Review a campaign application
   */
  async reviewApplication(data: ReviewApplicationData): Promise<void> {
    try {
      const now = new Date().toISOString();

      // Get the application
      const application = await this.prisma.campaign_applications.findUnique({
        where: { id: data.applicationId },
      });

      if (!application) {
        throw new Error("Application not found");
      }

      // Update application status
      await this.prisma.campaign_applications.update({
        where: { id: data.applicationId },
        data: {
          status: data.status,
          reviewedAt: now,
          updatedAt: now,
          rejectionReason: data.rejectionReason,
        },
      });

      // If approved, create a creator record
      if (data.status === "approved") {
        const campaign = await this.prisma.campaigns.findUnique({
          where: { id: application.campaignId },
        });

        if (!campaign) {
          throw new Error("Campaign not found");
        }

        await this.prisma.campaign_creators.create({
          data: {
            id: uuidv4(),
            campaignId: application.campaignId,
            creatorId: application.applicantId,
            status: "active",
            agreedBaseFee: data.agreedBaseFee || campaign.baseFee,
            createdAt: now,
            updatedAt: now,
          },
        });
      }
    } catch (error) {
      console.error("Error reviewing application:", error);
      throw error;
    }
  }

  /**
   * Submit content for a campaign
   */
  async submitContent(data: SubmitContentData): Promise<string> {
    try {
      const now = new Date().toISOString();

      // Convert objects to JSON strings
      const contentJson = data.content ? JSON.stringify(data.content) : null;
      const mediaMetadataJson = data.mediaMetadata
        ? JSON.stringify(data.mediaMetadata)
        : null;

      // Get creator record
      const creator = await this.prisma.campaign_creators.findFirst({
        where: {
          campaignId: data.campaignId,
          creatorId: data.creatorId,
          status: "active",
        },
      });

      if (!creator) {
        throw new Error("Creator not approved for this campaign");
      }

      // Create content record
      const content = await this.prisma.campaign_content.create({
        data: {
          id: uuidv4(),
          campaignId: data.campaignId,
          creatorId: creator.id,
          type: data.type,
          status: "pending_approval",
          content: contentJson,
          mediaMetadata: mediaMetadataJson,
          createdAt: now,
          updatedAt: now,
        },
      });

      return content.id;
    } catch (error) {
      console.error("Error submitting content:", error);
      throw error;
    }
  }

  /**
   * Update content status (approve, reject, publish)
   */
  async updateContentStatus(data: UpdateContentStatusData): Promise<void> {
    try {
      const now = new Date().toISOString();

      const updateData: any = {
        status: data.status,
        updatedAt: now,
      };

      // Add additional fields based on status
      if (data.status === "published") {
        updateData.publishedAt = now;

        if (data.metadata?.tweetIds) {
          updateData.tweetIds = JSON.stringify(data.metadata.tweetIds);
        }

        if (data.metadata?.transactionHash) {
          updateData.transactionHash = data.metadata.transactionHash;
        }
      }

      if (data.metadata?.engagementMetrics) {
        updateData.engagementMetrics = JSON.stringify(
          data.metadata.engagementMetrics
        );
      }

      if (data.metadata?.paymentAmount) {
        updateData.paymentAmount = data.metadata.paymentAmount;
      }

      if (data.metadata?.paymentTxHash) {
        updateData.paymentTxHash = data.metadata.paymentTxHash;
      }

      // Update content record
      await this.prisma.campaign_content.update({
        where: { id: data.contentId },
        data: updateData,
      });
    } catch (error) {
      console.error("Error updating content status:", error);
      throw error;
    }
  }

  /**
   * Get campaign applications with pagination
   */
  async getCampaignApplications(
    campaignId: string,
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

      // Get total count
      const total = await this.prisma.campaign_applications.count({
        where: { campaignId },
      });

      // Get applications
      const applications = await this.prisma.campaign_applications.findMany({
        where: { campaignId },
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
      });

      // Transform application data
      const transformedApplications = applications.map((app) => ({
        ...app,
        mediaLinks: app.mediaLinks ? JSON.parse(app.mediaLinks) : [],
        engagementStats: app.engagementStats
          ? JSON.parse(app.engagementStats)
          : null,
      }));

      const totalPages = Math.ceil(total / limit);

      return {
        data: transformedApplications,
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
      console.error("Error fetching campaign applications:", error);
      throw error;
    }
  }

  /**
   * Get campaign creators with pagination
   */
  async getCampaignCreators(
    campaignId: string,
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

      // Get total count
      const total = await this.prisma.campaign_creators.count({
        where: { campaignId },
      });

      // Get creators
      const creators = await this.prisma.campaign_creators.findMany({
        where: { campaignId },
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
      });

      // Get content count for each creator
      const enrichedCreators = await Promise.all(
        creators.map(async (creator) => {
          const contentCount = await this.prisma.campaign_content.count({
            where: { creatorId: creator.id },
          });

          return {
            ...creator,
            contentCount,
          };
        })
      );

      const totalPages = Math.ceil(total / limit);

      return {
        data: enrichedCreators,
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
      console.error("Error fetching campaign creators:", error);
      throw error;
    }
  }

  /**
   * Get campaign content with filtering and pagination
   */
  async getCampaignContent(
    campaignId: string,
    filters?: {
      status?: string;
      creatorId?: string;
      type?: string;
    },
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
      const where: any = { campaignId };

      if (filters?.status) {
        where.status = filters.status;
      }

      if (filters?.creatorId) {
        where.creatorId = filters.creatorId;
      }

      if (filters?.type) {
        where.type = filters.type;
      }

      // Get total count
      const total = await this.prisma.campaign_content.count({ where });

      // Get content items
      const contentItems = await this.prisma.campaign_content.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
      });

      // Transform content data
      const transformedContent = contentItems.map((item) => ({
        ...item,
        content: item.content ? JSON.parse(item.content) : null,
        mediaMetadata: item.mediaMetadata
          ? JSON.parse(item.mediaMetadata)
          : null,
        tweetIds: item.tweetIds ? JSON.parse(item.tweetIds) : [],
        engagementMetrics: item.engagementMetrics
          ? JSON.parse(item.engagementMetrics)
          : null,
      }));

      const totalPages = Math.ceil(total / limit);

      return {
        data: transformedContent,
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
   * Get user's applications across all campaigns
   */
  async getUserApplications(
    userId: string,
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

      // Get total count
      const total = await this.prisma.campaign_applications.count({
        where: { applicantId: userId },
      });

      // Get applications with campaign data
      const applications = await this.prisma.campaign_applications.findMany({
        where: { applicantId: userId },
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
        include: {
          campaign: {
            select: {
              id: true,
              name: true,
              description: true,
              baseFee: true,
              status: true,
              endDate: true,
            },
          },
        },
      });

      // Transform application data
      const transformedApplications = applications.map((app) => ({
        ...app,
        mediaLinks: app.mediaLinks ? JSON.parse(app.mediaLinks) : [],
        engagementStats: app.engagementStats
          ? JSON.parse(app.engagementStats)
          : null,
      }));

      const totalPages = Math.ceil(total / limit);

      return {
        data: transformedApplications,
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
      console.error("Error fetching user applications:", error);
      throw error;
    }
  }

  /**
   * Delete a campaign (only if no applications exist)
   */
  async deleteCampaign(campaignId: string, ownerId: string): Promise<void> {
    try {
      // Verify ownership
      const campaign = await this.prisma.campaigns.findUnique({
        where: { id: campaignId },
      });

      if (!campaign) {
        throw new Error("Campaign not found");
      }

      if (campaign.ownerId !== ownerId) {
        throw new Error("Unauthorized: You can only delete your own campaigns");
      }

      // Check if there are any applications
      const applicationCount = await this.prisma.campaign_applications.count({
        where: { campaignId },
      });

      if (applicationCount > 0) {
        throw new Error("Cannot delete campaign with existing applications");
      }

      // Delete the campaign
      await this.prisma.campaigns.delete({
        where: { id: campaignId },
      });
    } catch (error) {
      console.error("Error deleting campaign:", error);
      throw error;
    }
  }

  /**
   * Update campaign details (only specific fields allowed)
   */
  async updateCampaign(
    campaignId: string,
    ownerId: string,
    updates: Partial<{
      name: string;
      description: string;
      contentGuidelines: string;
      endDate: string;
      tags: string[];
      maxCreators: number;
      baseFee: number;
      enablePerformanceBonus: boolean;
      engagementMetrics: any[];
      audienceType: string;
      preferredTimezone: string;
      creatorCategories: string[];
      exclusivityDays: number;
      maxRevisions: number;
      allowedContentTypes: string[];
    }>
  ): Promise<void> {
    try {
      // Verify ownership and that campaign can be updated
      const campaign = await this.prisma.campaigns.findUnique({
        where: { id: campaignId },
      });

      if (!campaign) {
        throw new Error("Campaign not found");
      }

      if (campaign.ownerId !== ownerId) {
        throw new Error("Unauthorized: You can only update your own campaigns");
      }

      if (campaign.status === "ended" || campaign.status === "cancelled") {
        throw new Error("Cannot update ended or cancelled campaigns");
      }

      // Check if campaign has started - some fields can't be updated after start
      const now = new Date().toISOString();
      const hasStarted = new Date(campaign.startDate) <= new Date(now);

      if (hasStarted) {
        // Only allow certain fields to be updated after campaign has started
        const allowedFields = [
          "description",
          "contentGuidelines",
          "endDate",
          "maxRevisions",
        ];
        const requestedFields = Object.keys(updates);
        const restrictedFields = requestedFields.filter(
          (field) => !allowedFields.includes(field)
        );

        if (restrictedFields.length > 0) {
          throw new Error(
            `Cannot update ${restrictedFields.join(", ")} after campaign has started`
          );
        }

        // End date can only be extended, not shortened
        if (
          updates.endDate &&
          new Date(updates.endDate) < new Date(campaign.endDate)
        ) {
          throw new Error(
            "Cannot shorten campaign end date after it has started"
          );
        }
      }

      // Prepare update data
      const updateData: any = {
        updatedAt: new Date().toISOString(),
      };

      // Handle simple fields with proper typing
      const simpleFields = [
        "name",
        "description",
        "contentGuidelines",
        "endDate",
        "maxCreators",
        "baseFee",
        "enablePerformanceBonus",
        "audienceType",
        "preferredTimezone",
        "exclusivityDays",
        "maxRevisions",
      ] as const;

      simpleFields.forEach((field) => {
        if (field in updates && updates[field] !== undefined) {
          updateData[field] = updates[field as keyof typeof updates];
        }
      });

      // Handle JSON fields
      if (updates.tags !== undefined) {
        updateData.tags = JSON.stringify(updates.tags);
      }
      if (updates.engagementMetrics !== undefined) {
        updateData.engagementMetrics = JSON.stringify(
          updates.engagementMetrics
        );
      }
      if (updates.creatorCategories !== undefined) {
        updateData.creatorCategories = JSON.stringify(
          updates.creatorCategories
        );
      }
      if (updates.allowedContentTypes !== undefined) {
        updateData.allowedContentTypes = JSON.stringify(
          updates.allowedContentTypes
        );
      }

      // Update the campaign
      await this.prisma.campaigns.update({
        where: { id: campaignId },
        data: updateData,
      });
    } catch (error) {
      console.error("Error updating campaign:", error);
      throw error;
    }
  }

  /**
   * Get campaign statistics
   */
  async getCampaignStats(campaignId: string): Promise<{
    totalApplications: number;
    pendingApplications: number;
    approvedCreators: number;
    rejectedApplications: number;
    totalContent: number;
    pendingContent: number;
    approvedContent: number;
    publishedContent: number;
    totalEngagement: Record<string, number>;
    averageEngagement: Record<string, number>;
  }> {
    try {
      const [
        totalApplications,
        pendingApplications,
        approvedCreators,
        rejectedApplications,
        totalContent,
        pendingContent,
        approvedContent,
        publishedContent,
      ] = await Promise.all([
        this.prisma.campaign_applications.count({
          where: { campaignId },
        }),
        this.prisma.campaign_applications.count({
          where: { campaignId, status: "pending" },
        }),
        this.prisma.campaign_creators.count({
          where: { campaignId, status: "active" },
        }),
        this.prisma.campaign_applications.count({
          where: { campaignId, status: "rejected" },
        }),
        this.prisma.campaign_content.count({
          where: { campaignId },
        }),
        this.prisma.campaign_content.count({
          where: { campaignId, status: "pending_approval" },
        }),
        this.prisma.campaign_content.count({
          where: { campaignId, status: "approved" },
        }),
        this.prisma.campaign_content.count({
          where: { campaignId, status: "published" },
        }),
      ]);

      // Get engagement metrics for published content
      const contentWithEngagement = await this.prisma.campaign_content.findMany(
        {
          where: {
            campaignId,
            status: "published",
            engagementMetrics: { not: null },
          },
          select: {
            engagementMetrics: true,
          },
        }
      );

      let totalEngagement: Record<string, number> = {};
      let averageEngagement: Record<string, number> = {};

      if (contentWithEngagement.length > 0) {
        const allMetrics = contentWithEngagement.map((content) =>
          JSON.parse(content.engagementMetrics!)
        );

        // Calculate totals and averages
        const metricsKeys = new Set<string>();
        allMetrics.forEach((metrics) => {
          Object.keys(metrics).forEach((key) => metricsKeys.add(key));
        });

        metricsKeys.forEach((key) => {
          const values = allMetrics
            .map((metrics) => metrics[key] || 0)
            .filter((val) => typeof val === "number");

          if (values.length > 0) {
            totalEngagement[key] = values.reduce((sum, val) => sum + val, 0);
            averageEngagement[key] = totalEngagement[key] / values.length;
          }
        });
      }

      return {
        totalApplications,
        pendingApplications,
        approvedCreators,
        rejectedApplications,
        totalContent,
        pendingContent,
        approvedContent,
        publishedContent,
        totalEngagement,
        averageEngagement,
      };
    } catch (error) {
      console.error("Error fetching campaign stats:", error);
      throw error;
    }
  }

  /**
   * Get user's campaign creator status and content for a specific campaign
   */
  async getUserCampaignStatus(
    campaignId: string,
    userId: string
  ): Promise<{
    hasApplied: boolean;
    application?: any;
    isApproved: boolean;
    creator?: any;
    content: Array<{
      id: string;
      campaignId: string;
      creatorId: string;
      type: string;
      status: string;
      content: any;
      mediaMetadata: any;
      tweetIds: string[];
      transactionHash?: string;
      engagementMetrics: any;
      paymentAmount?: number;
      paymentTxHash?: string;
      createdAt: string;
      updatedAt: string;
      publishedAt?: string;
    }>;
  }> {
    try {
      // Check if user has applied
      const application = await this.prisma.campaign_applications.findFirst({
        where: {
          campaignId,
          applicantId: userId,
        },
      });

      // Check if user is an approved creator
      const creator = await this.prisma.campaign_creators.findFirst({
        where: {
          campaignId,
          creatorId: userId,
        },
      });

      // Get user's content for this campaign
      let content: Array<{
        id: string;
        campaignId: string;
        creatorId: string;
        type: string;
        status: string;
        content: any;
        mediaMetadata: any;
        tweetIds: string[];
        transactionHash?: string;
        engagementMetrics: any;
        paymentAmount?: number;
        paymentTxHash?: string;
        createdAt: string;
        updatedAt: string;
        publishedAt?: string;
      }> = [];

      if (creator) {
        const contentItems = await this.prisma.campaign_content.findMany({
          where: {
            campaignId,
            creatorId: creator.id,
          },
          orderBy: { createdAt: "desc" },
        });

        content = contentItems.map((item) => ({
          ...item,
          content: item.content ? JSON.parse(item.content) : null,
          mediaMetadata: item.mediaMetadata
            ? JSON.parse(item.mediaMetadata)
            : null,
          tweetIds: item.tweetIds ? JSON.parse(item.tweetIds) : [],
          engagementMetrics: item.engagementMetrics
            ? JSON.parse(item.engagementMetrics)
            : null,
          transactionHash: item.transactionHash || undefined,
          paymentAmount: item.paymentAmount || undefined,
          paymentTxHash: item.paymentTxHash || undefined,
          publishedAt: item.publishedAt || undefined,
        }));
      }

      return {
        hasApplied: !!application,
        application: application
          ? {
              ...application,
              mediaLinks: application.mediaLinks
                ? JSON.parse(application.mediaLinks)
                : [],
              engagementStats: application.engagementStats
                ? JSON.parse(application.engagementStats)
                : null,
            }
          : undefined,
        isApproved: !!creator,
        creator,
        content,
      };
    } catch (error) {
      console.error("Error fetching user campaign status:", error);
      throw error;
    }
  }

  /**
   * Bulk update application statuses
   */
  async bulkReviewApplications(
    reviews: Array<{
      applicationId: string;
      status: "approved" | "rejected";
      rejectionReason?: string;
      agreedBaseFee?: number;
    }>
  ): Promise<void> {
    try {
      const now = new Date().toISOString();

      // Process each review in a transaction
      await this.prisma.$transaction(async (tx) => {
        for (const review of reviews) {
          // Get the application
          const application = await tx.campaign_applications.findUnique({
            where: { id: review.applicationId },
          });

          if (!application) {
            throw new Error(`Application ${review.applicationId} not found`);
          }

          // Update application status
          await tx.campaign_applications.update({
            where: { id: review.applicationId },
            data: {
              status: review.status,
              reviewedAt: now,
              updatedAt: now,
              rejectionReason: review.rejectionReason,
            },
          });

          // If approved, create creator record
          if (review.status === "approved") {
            const campaign = await tx.campaigns.findUnique({
              where: { id: application.campaignId },
            });

            if (!campaign) {
              throw new Error(`Campaign ${application.campaignId} not found`);
            }

            await tx.campaign_creators.create({
              data: {
                id: uuidv4(),
                campaignId: application.campaignId,
                creatorId: application.applicantId,
                status: "active",
                agreedBaseFee: review.agreedBaseFee || campaign.baseFee,
                createdAt: now,
                updatedAt: now,
              },
            });
          }
        }
      });
    } catch (error) {
      console.error("Error bulk reviewing applications:", error);
      throw error;
    }
  }

  /**
   * Get available campaigns for a specific creator based on their profile
   */
  async getAvailableCampaignsForCreator(
    creatorId: string,
    creatorProfile: {
      followerCount: number;
      isVerified: boolean;
      categories: string[];
      timezone?: string;
      audienceType?: string;
    },
    pagination: PaginationOptions = {}
  ): Promise<PaginatedResponse<CampaignWithDetails>> {
    try {
      // Build filters based on creator profile
      const filters: CampaignFilters = {
        activeOnly: true,
        excludeOwned: creatorId,
        excludeApplied: creatorId,
        maxMinFollowers: creatorProfile.followerCount,
      };

      // Add verification filter if creator is not verified
      if (!creatorProfile.isVerified) {
        filters.verifiedOnly = false;
      }

      // Add category filter
      if (creatorProfile.categories.length > 0) {
        filters.creatorCategories = creatorProfile.categories;
      }

      // Add audience type filter
      if (creatorProfile.audienceType) {
        filters.audienceType = creatorProfile.audienceType;
      }

      return await this.getCampaigns(filters, pagination);
    } catch (error) {
      console.error("Error fetching available campaigns for creator:", error);
      throw error;
    }
  }

  /**
   * Private helper method to transform campaign data
   */
  private async transformCampaign(campaign: any): Promise<CampaignWithDetails> {
    const now = new Date().toISOString();

    // Parse JSON strings back to arrays/objects
    const tags = campaign.tags ? JSON.parse(campaign.tags) : [];
    const engagementMetrics = campaign.engagementMetrics
      ? JSON.parse(campaign.engagementMetrics)
      : [];
    const creatorCategories = campaign.creatorCategories
      ? JSON.parse(campaign.creatorCategories)
      : [];
    const allowedContentTypes = campaign.allowedContentTypes
      ? JSON.parse(campaign.allowedContentTypes)
      : [];
    const prizes = campaign.prizes ? JSON.parse(campaign.prizes) : [];

    // Get counts for applications, approved creators, and content
    const [applicationCount, approvedCreatorCount, contentCount] =
      await Promise.all([
        this.prisma.campaign_applications.count({
          where: { campaignId: campaign.id },
        }),
        this.prisma.campaign_creators.count({
          where: { campaignId: campaign.id },
        }),
        this.prisma.campaign_content.count({
          where: { campaignId: campaign.id },
        }),
      ]);

    // Calculate computed fields
    const isActive =
      campaign.status === "active" &&
      new Date(campaign.startDate) <= new Date(now) &&
      new Date(campaign.endDate) >= new Date(now);

    const daysRemaining = Math.max(
      0,
      Math.ceil(
        (new Date(campaign.endDate).getTime() - new Date(now).getTime()) /
          (1000 * 60 * 60 * 24)
      )
    );

    const availableSlots = campaign.maxCreators
      ? Math.max(0, campaign.maxCreators - approvedCreatorCount)
      : undefined;

    return {
      ...campaign,
      tags,
      engagementMetrics,
      creatorCategories,
      allowedContentTypes: campaign.restrictContentTypes
        ? allowedContentTypes
        : undefined,
      prizes: campaign.campaignType === "bounty" ? prizes : undefined,
      applicationCount,
      approvedCreatorCount,
      contentCount,
      isActive,
      daysRemaining,
      availableSlots,
    };
  }
}

// Helper function to create the service with a singleton-like approach
export function createCampaignService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaCampaignService(client);
}

// Export additional utility types and functions
export type CampaignServiceType = PrismaCampaignService;

// Utility function to validate campaign dates
export function validateCampaignDates(
  startDate: string,
  endDate: string
): boolean {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const now = new Date();

  // Start date should be in the future or today
  if (start < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
    return false;
  }

  // End date should be after start date
  if (end <= start) {
    return false;
  }

  return true;
}

// Utility function to calculate campaign duration in days
export function calculateCampaignDuration(
  startDate: string,
  endDate: string
): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

// Utility function to check if campaign is within date range
export function isCampaignActive(campaign: {
  startDate: string;
  endDate: string;
  status: string;
}): boolean {
  const now = new Date();
  const start = new Date(campaign.startDate);
  const end = new Date(campaign.endDate);

  return campaign.status === "active" && start <= now && end >= now;
}
