import { PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";

export interface CreateCampaignData {
  twitterId: string;
  campaignId: string;
  name: string;
  description: string;
  contentGuidelines?: string;
  budget: number;
  startDate: string;
  endDate: string;
  tags?: string[];
  campaignType: "open" | "approval";
  maxCreators: number;
  baseFee: number;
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

export interface CampaignWithDetails {
  id: string;
  name: string;
  description: string;
  contentGuidelines?: string;
  budget: number;
  startDate: string;
  endDate: string;
  tags: string[];
  campaignType: "open" | "approval";
  maxCreators: number;
  baseFee: number;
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
  status: string;
  createdAt: string;
  updatedAt: string;
  twitterId: string;
  teamId?: string;
  applicationCount?: number;
  approvedCreatorCount?: number;
  contentCount?: number;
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

      // Create the campaign in the database
      const campaign = await this.prisma.campaigns.create({
        data: {
          id: data.campaignId,
          twitterId: data.twitterId,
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
   * Update a campaign's blockchain ID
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
   * Get all campaigns for a user
   */
  async getUserCampaigns(twitterId: string): Promise<CampaignWithDetails[]> {
    try {
      const campaigns = await this.prisma.campaigns.findMany({
        where: {
          twitterId,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      // Transform campaign data and add counts
      const enrichedCampaigns = await Promise.all(
        campaigns.map(async (campaign) => {
          // Parse JSON strings back to arrays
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

          return {
            ...campaign,
            tags,
            engagementMetrics,
            creatorCategories,
            allowedContentTypes: campaign.restrictContentTypes
              ? allowedContentTypes
              : undefined,
            applicationCount,
            approvedCreatorCount,
            contentCount,
          };
        })
      );

      return enrichedCampaigns as CampaignWithDetails[];
    } catch (error) {
      console.error("Error fetching user campaigns:", error);
      throw error;
    }
  }

  /**
   * Get all campaigns available for a creator
   */
  async getAvailableCampaigns(filters?: {
    minPayment?: number;
    categories?: string[];
    contentTypes?: string[];
    audienceType?: string;
    minFollowers?: number;
  }): Promise<CampaignWithDetails[]> {
    try {
      const now = new Date().toISOString();

      // Build the where clause based on filters
      const where: any = {
        status: "active",
        // Only get campaigns that haven't ended
        endDate: {
          gte: now,
        },
      };

      if (filters?.minPayment) {
        where.baseFee = {
          gte: filters.minPayment,
        };
      }

      if (filters?.minFollowers) {
        where.minFollowers = {
          lte: filters.minFollowers, // Creator has at least the required followers
        };
      }

      // Note: Filtering by categories, contentTypes and audienceType is more complex
      // since they're stored as JSON strings. We'll handle those after the initial query.

      const campaigns = await this.prisma.campaigns.findMany({
        where,
        orderBy: {
          createdAt: "desc",
        },
      });

      // Transform and filter campaigns based on complex criteria
      const enrichedAndFilteredCampaigns = campaigns
        .map((campaign) => {
          // Parse JSON strings back to arrays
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

          return {
            ...campaign,
            tags,
            engagementMetrics,
            creatorCategories,
            allowedContentTypes: campaign.restrictContentTypes
              ? allowedContentTypes
              : undefined,
          };
        })
        .filter((campaign) => {
          // Apply complex filters
          if (filters?.categories && filters.categories.length > 0) {
            // Check if any of the requested categories match the campaign categories
            const campaignCats = campaign.creatorCategories || [];
            if (!filters.categories.some((cat) => campaignCats.includes(cat))) {
              return false;
            }
          }

          if (
            filters?.contentTypes &&
            filters.contentTypes.length > 0 &&
            campaign.restrictContentTypes
          ) {
            // For restricted campaigns, ensure the content types match
            const allowedTypes = campaign.allowedContentTypes || [];
            if (
              !filters.contentTypes.some((type) => allowedTypes.includes(type))
            ) {
              return false;
            }
          }

          if (
            filters?.audienceType &&
            campaign.audienceType &&
            campaign.audienceType !== "global" &&
            campaign.audienceType !== filters.audienceType
          ) {
            return false;
          }

          return true;
        });

      return enrichedAndFilteredCampaigns as CampaignWithDetails[];
    } catch (error) {
      console.error("Error fetching available campaigns:", error);
      throw error;
    }
  }

  /**
   * Get a single campaign by ID with related counts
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

      // Parse JSON strings back to arrays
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

      // Get counts for applications, approved creators, and content
      const [applicationCount, approvedCreatorCount, contentCount] =
        await Promise.all([
          this.prisma.campaign_applications.count({
            where: { campaignId },
          }),
          this.prisma.campaign_creators.count({
            where: { campaignId },
          }),
          this.prisma.campaign_content.count({
            where: { campaignId },
          }),
        ]);

      return {
        ...campaign,
        tags,
        engagementMetrics,
        creatorCategories,
        allowedContentTypes: campaign.restrictContentTypes
          ? allowedContentTypes
          : undefined,
        applicationCount,
        approvedCreatorCount,
        contentCount,
      } as CampaignWithDetails;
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
    status: string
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
   * Apply to a campaign
   */
  async applyToCampaign(data: {
    campaignId: string;
    creatorId: string;
    pitch?: string;
    mediaLinks?: string[];
    engagementStats?: any;
  }): Promise<string> {
    try {
      const now = new Date().toISOString();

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
          creatorId: data.creatorId,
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
  async reviewApplication(data: {
    applicationId: string;
    status: "approved" | "rejected";
    reviewedBy: string;
    agreedBaseFee?: number;
  }): Promise<void> {
    try {
      const now = new Date().toISOString();

      // Update application status
      const application = await this.prisma.campaign_applications.update({
        where: { id: data.applicationId },
        data: {
          status: data.status,
          reviewedAt: now,
          reviewedBy: data.reviewedBy,
          updatedAt: now,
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
            creatorId: application.creatorId,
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
  async submitContent(data: {
    campaignId: string;
    creatorId: string;
    type: string;
    content?: any;
    mediaMetadata?: any;
  }): Promise<string> {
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
  async updateContentStatus(
    contentId: string,
    status: string,
    metadata?: any
  ): Promise<void> {
    try {
      const now = new Date().toISOString();

      const updateData: any = {
        status,
        updatedAt: now,
      };

      // Add additional fields based on status
      if (status === "published") {
        updateData.publishedAt = now;

        if (metadata?.tweetIds) {
          updateData.tweetIds = JSON.stringify(metadata.tweetIds);
        }

        if (metadata?.transactionHash) {
          updateData.transactionHash = metadata.transactionHash;
        }
      }

      if (metadata?.engagementMetrics) {
        updateData.engagementMetrics = JSON.stringify(
          metadata.engagementMetrics
        );
      }

      if (metadata?.paymentAmount) {
        updateData.paymentAmount = metadata.paymentAmount;
      }

      if (metadata?.paymentTxHash) {
        updateData.paymentTxHash = metadata.paymentTxHash;
      }

      // Update content record
      await this.prisma.campaign_content.update({
        where: { id: contentId },
        data: updateData,
      });
    } catch (error) {
      console.error("Error updating content status:", error);
      throw error;
    }
  }

  /**
   * Get campaign applications
   */
  async getCampaignApplications(campaignId: string): Promise<any[]> {
    try {
      const applications = await this.prisma.campaign_applications.findMany({
        where: { campaignId },
        orderBy: { createdAt: "desc" },
      });

      // Transform application data
      return applications.map((app) => ({
        ...app,
        mediaLinks: app.mediaLinks ? JSON.parse(app.mediaLinks) : [],
        engagementStats: app.engagementStats
          ? JSON.parse(app.engagementStats)
          : null,
      }));
    } catch (error) {
      console.error("Error fetching campaign applications:", error);
      throw error;
    }
  }

  /**
   * Get campaign creators
   */
  async getCampaignCreators(campaignId: string): Promise<any[]> {
    try {
      const creators = await this.prisma.campaign_creators.findMany({
        where: { campaignId },
        orderBy: { createdAt: "desc" },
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

      return enrichedCreators;
    } catch (error) {
      console.error("Error fetching campaign creators:", error);
      throw error;
    }
  }

  /**
   * Get campaign content
   */
  async getCampaignContent(
    campaignId: string,
    filters?: {
      status?: string;
      creatorId?: string;
    }
  ): Promise<any[]> {
    try {
      // Build where clause
      const where: any = { campaignId };

      if (filters?.status) {
        where.status = filters.status;
      }

      if (filters?.creatorId) {
        where.creatorId = filters.creatorId;
      }

      const contentItems = await this.prisma.campaign_content.findMany({
        where,
        orderBy: { createdAt: "desc" },
      });

      // Transform content data
      return contentItems.map((item) => ({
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
    } catch (error) {
      console.error("Error fetching campaign content:", error);
      throw error;
    }
  }
}

// Helper function to create the service with a singleton-like approach
export function createCampaignService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaCampaignService(client);
}
