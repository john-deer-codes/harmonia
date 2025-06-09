import {
  Campaign,
  CreateCampaignData,
} from "@/hooks/helm/campaign-management-data-access";
import {
  draftThreadsService,
  notificationService,
  sharedDraftsService,
} from "@/lib/db/services";
import {
  CampaignType,
  CampaignStatus,
  CampaignApplicationStatus,
} from "@prisma/client";
import { PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";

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

  // Count Filters
  countCreators?: string;
  countSubmittedContent?: string;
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

      // Validate application and campaign dates
      if (
        !this.validateCampaignDates(
          data.applicationStartDate,
          data.applicationEndDate,
          data.startDate,
          data.endDate
        )
      ) {
        throw new Error(
          "Invalid date configuration. Application dates must be before or during campaign period."
        );
      }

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
          applicationStartDate: data.applicationStartDate,
          applicationEndDate: data.applicationEndDate,
          tags: tagsJson,
          campaignType: data.campaignType,
          maxCreators: data.maxCreators,
          maxSubmissions: data.maxSubmissions,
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
          status: "accepting_apps",
          createdAt: now,
          updatedAt: now,
        },
      });

      // After successful campaign creation, before return
      await notificationService.createCampaignCreatedNotification(
        campaign.id,
        data.ownerId,
        data.name
      );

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
  ): Promise<PaginatedResponse<Campaign>> {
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
        include: {
          owner: {
            select: {
              profileImageUrl: true,
              name: true,
              verified: true,
              verifiedType: true,
            },
          },
        },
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
      const filteredCampaigns = enrichedCampaigns.filter(Boolean) as Campaign[];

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
  async getCampaignById(campaignId: string): Promise<Campaign | null> {
    try {
      const campaign = await this.prisma.campaigns.findUnique({
        where: { id: campaignId },
        include: {
          owner: {
            select: {
              profileImageUrl: true,
              name: true,
              verified: true,
              verifiedType: true,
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
      const now = new Date();
      const nowInIsoString = now.toISOString();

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

      // // Check if campaign is still accepting applications
      // const campaign = await this.prisma.campaigns.findUnique({
      //   where: { id: data.campaignId },
      //   include: { owner: { select: { name: true } } },
      // });

      // if (!campaign) {
      //   throw new Error("Campaign not found");
      // }

      // if (campaign.status !== "active") {
      //   throw new Error("Campaign is not accepting applications");
      // }

      // if (new Date(campaign.endDate) < new Date()) {
      //   throw new Error("Campaign has ended");
      // }

      // Check if campaign is still accepting applications
      const campaign = await this.prisma.campaigns.findUnique({
        where: { id: data.campaignId },
        include: { owner: { select: { name: true } } },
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

      // ... rest of existing validation logic ...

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
          createdAt: nowInIsoString,
          updatedAt: nowInIsoString,
        },
      });

      // After successful application creation, before return

      const applicant = await this.prisma.user_tokens.findUnique({
        where: { userId: data.creatorId },
        select: { name: true, username: true, profileImageUrl: true },
      });

      await notificationService.createCampaignApplicationNotification(
        data.campaignId,
        campaign.ownerId,
        campaign.name,
        applicant!.name, //TODO: this is very risky
        data.creatorId
      );

      return application.id;
    } catch (error) {
      console.error("Error applying to campaign:", error);
      throw error;
    }
  }

  /**
   * Review a campaign application
   */
  async reviewApplication(
    data: ReviewApplicationData
  ): Promise<string | undefined> {
    try {
      const now = new Date().toISOString();

      // Get the application
      const application = await this.prisma.campaign_applications.findUnique({
        where: { id: data.applicationId },
        include: {
          applicant: {
            select: {
              name: true,
              username: true,
              profileImageUrl: true,
            },
          },
        },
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

      const campaign = await this.prisma.campaigns.findUnique({
        where: { id: application.campaignId },
        include: {
          owner: {
            select: {
              name: true,
              profileImageUrl: true,
              username: true,
            },
          },
        },
      });

      if (!campaign) {
        throw new Error("Campaign not found");
      }

      // If approved, create a creator record
      if (data.status === "approved") {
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

        // TODO: create content that they would use
        // We'll need to create a default draft thread first
        const creationDate = new Date().toISOString();

        const draftId = `thread-${uuidv4()}`;
        const tweetId = `tweet-${uuidv4()}`;

        await this.prisma.$transaction(async (tx) => {
          await tx.draft_threads.create({
            data: {
              id: draftId,
              tweetIds: JSON.stringify([tweetId]),
              createdAt: creationDate,
              updatedAt: creationDate,
              status: "draft",
              tags: JSON.stringify([]),
              userId: application.applicantId, // User is the owner of the draft;
              scheduledFor: campaign.endDate,
              teamId: null,
              campaignId: campaign.id,
            },
          });

          // then create tweet to attach to it;

          await tx.draft_tweets.create({
            data: {
              id: tweetId,
              threadId: draftId,
              createdAt: creationDate,
              updatedAt: creationDate,
              status: "draft",
              content: `This tweet is how you start writing for ${campaign.owner.name}'s Campaign Slot titled: ${campaign.name} that you won`,
              tags: JSON.stringify([]),
              userId: application.applicantId, // User is the owner of the draft;
              scheduledFor: campaign.endDate,
              teamId: null,
              campaignId: campaign.id,
            },
          });

          // const sharedDraftAccessToken =
          await this.createSharedDraftForWonCampaignApplication(
            campaign.id,
            campaign.ownerId,
            application.applicantId,
            application.id,
            draftId,
            campaign.maxRevisions
          );

          // Add notification for campaign owner
          await notificationService.createCreatorJoinedNotification(
            application.campaignId,
            campaign.ownerId,
            campaign.name,
            application.applicant.name,
            application.applicantId
          );

          // Add notification for approved creator
          await notificationService.createApplicationStatusNotification(
            application.campaignId,
            application.applicantId,
            campaign.name,
            "approved",
            campaign.ownerId,
            undefined,
            draftId
          );
        });

        return draftId;
      } else {
        // Add notification for rejected creator
        await notificationService.createApplicationStatusNotification(
          application.campaignId,
          application.applicantId,
          campaign.name,
          "rejected",
          campaign.ownerId,
          data.rejectionReason
        );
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

      return "";
    } catch (error) {
      console.error("Error submitting content:", error);
      throw error;
    }
  }

  /**
   * Update campaign content submission status and handle shared draft status changes
   */
  async updateCampaignContentSubmissionStatus(
    campaignId: string,
    creatorId: string,
    isSubmitted: boolean,
    incrementRevision: boolean = false,
    rejectionReason?: string
  ): Promise<any> {
    try {
      const updateData: any = {
        isSubmitted,
        updatedAt: new Date().toISOString(),
      };

      let revisionsUsed = 0;

      // If sending back for revisions, increment the revision count
      if (incrementRevision) {
        const current = await this.prisma.won_campaign_bids.findFirst({
          where: { campaignId, acceptedCreatorId: creatorId },
          select: { revisionsUsed: true, maxRevisions: true },
        });

        if (!current) {
          throw new Error(
            `Won campaign bid not found for campaign ${campaignId} and creator ${creatorId}`
          );
        }

        if (current.revisionsUsed >= current.maxRevisions) {
          throw new Error(
            `Maximum revisions (${current.maxRevisions}) reached`
          );
        }

        revisionsUsed = current.revisionsUsed;
        updateData.revisionsUsed = { increment: 1 };
      }

      // Update status based on action
      if (isSubmitted) {
        updateData.status = "pending_approval";
      } else if (incrementRevision) {
        updateData.status = "draft";
      }

      const updatedWonCampaignBid = await this.prisma.won_campaign_bids.update({
        where: {
          campaignId_acceptedCreatorId: {
            campaignId,
            acceptedCreatorId: creatorId,
          },
        },
        data: updateData,
        include: {
          campaign: {
            select: {
              name: true,
              endDate: true,
            },
          },
          campaignCreator: {
            select: {
              name: true,
              username: true,
              profileImageUrl: true,
            },
          },
          campaignOwner: {
            select: {
              name: true,
              username: true,
              profileImageUrl: true,
            },
          },
          sharedDraft: {
            select: {
              id: true,
              draftId: true,
              draftType: true,
              accessToken: true,
            },
          },
        },
      });

      // Update shared draft status if it exists
      if (updatedWonCampaignBid.sharedDraft) {
        if (isSubmitted) {
          await this.prisma.shared_drafts.update({
            where: { id: updatedWonCampaignBid.sharedDraft.id },
            data: { status: "pending_approval" },
          });
        } else if (incrementRevision) {
          await this.prisma.shared_drafts.update({
            where: { id: updatedWonCampaignBid.sharedDraft.id },
            data: { status: "draft" },
          });
        }

        // Update draft content status
        const { draftId, draftType } = updatedWonCampaignBid.sharedDraft;
        const newStatus = incrementRevision
          ? "draft"
          : isSubmitted
            ? "pending_approval"
            : "draft";

        if (draftType === "tweet") {
          await this.prisma.draft_tweets.update({
            where: { id: draftId },
            data: {
              status: newStatus,
              updatedAt: new Date().toISOString(),
            },
          });
        } else if (draftType === "thread") {
          await this.prisma.draft_threads.update({
            where: { id: draftId },
            data: {
              status: newStatus,
              updatedAt: new Date().toISOString(),
            },
          });

          // Update all tweets in the thread
          const thread = await this.prisma.draft_threads.findUnique({
            where: { id: draftId },
            select: { tweetIds: true },
          });

          if (thread) {
            const tweetIds = JSON.parse(thread.tweetIds);
            await this.prisma.draft_tweets.updateMany({
              where: { id: { in: tweetIds } },
              data: {
                status: newStatus,
                updatedAt: new Date().toISOString(),
              },
            });
          }
        }
      }

      return updatedWonCampaignBid;
    } catch (error) {
      console.error("Error updating campaign submission status:", error);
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

      // TODO:
      // // Update content record
      // await this.prisma.campaign_content.update({
      //   where: { id: data.contentId },
      //   data: updateData,
      // });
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
        include: {
          applicant: {
            select: {
              name: true,
              profileImageUrl: true,
              username: true,
              followerCount: true,
              followingCount: true,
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
          // TODO:
          const contentCount = 0;
          // const contentCount = await this.prisma.campaign_content.count({
          //   where: { creatorId: creator.id },
          // });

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

      // Build where clause for won_campaign_bids
      const where: any = { campaignId };

      // Filter by creator if specified
      if (filters?.creatorId) {
        where.acceptedCreatorId = filters.creatorId;
      }

      // Filter by status if specified
      if (filters?.status) {
        where.status = filters.status;
      }

      // Get total count
      const total = await this.prisma.won_campaign_bids.count({ where });

      // Get campaign slots (won bids)
      const campaignSlots = await this.prisma.won_campaign_bids.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
        include: {
          application: {
            select: {
              id: true,
              pitch: true,
              mediaLinks: true,
              engagementStats: true,
            },
          },
          campaignCreator: {
            select: {
              userId: true,
              name: true,
              username: true,
              profileImageUrl: true,
              verified: true,
              verifiedType: true,
            },
          },
          sharedDraft: {
            select: {
              id: true,
              draftId: true,
              draftType: true,
              status: true,
              accessToken: true,
            },
          },
        },
      });

      // Get related draft content for each slot
      const enrichedContent = await Promise.all(
        campaignSlots.map(async (slot) => {
          let draftContent = null;
          let contentMetadata = null;

          // If there's a shared draft, get the actual draft content
          if (slot.sharedDraft) {
            const { draftId, draftType } = slot.sharedDraft;

            if (draftType === "tweet") {
              const tweet = await this.prisma.draft_tweets.findUnique({
                where: { id: draftId },
                select: {
                  id: true,
                  content: true,
                  mediaMetadata: true,
                  status: true,
                  tags: true,
                  createdAt: true,
                  updatedAt: true,
                  scheduledFor: true,
                },
              });

              if (tweet) {
                draftContent = {
                  ...tweet,
                  mediaMetadata: tweet.mediaMetadata
                    ? JSON.parse(tweet.mediaMetadata)
                    : null,
                  tags: tweet.tags ? JSON.parse(tweet.tags) : [],
                };
                contentMetadata = { type: "tweet" };
              }
            } else if (draftType === "thread") {
              const thread = await this.prisma.draft_threads.findUnique({
                where: { id: draftId },
                include: {
                  tweets: {
                    select: {
                      id: true,
                      content: true,
                      mediaMetadata: true,
                      position: true,
                    },
                    orderBy: { position: "asc" },
                  },
                },
              });

              if (thread) {
                draftContent = {
                  ...thread,
                  tweetIds: thread.tweetIds ? JSON.parse(thread.tweetIds) : [],
                  tags: thread.tags ? JSON.parse(thread.tags) : [],
                  tweets: thread.tweets.map((tweet) => ({
                    ...tweet,
                    mediaMetadata: tweet.mediaMetadata
                      ? JSON.parse(tweet.mediaMetadata)
                      : null,
                  })),
                };
                contentMetadata = {
                  type: "thread",
                  tweetCount: thread.tweets.length,
                };
              }
            }
          }

          // Get engagement metrics if available
          let engagementMetrics = null;
          if (draftContent) {
            const metrics = await this.prisma.engagement_metrics.findFirst({
              where: {
                contentId: draftContent.id,
                contentType:
                  contentMetadata?.type === "tweet" ? "tweet" : "thread",
              },
              select: {
                likeCount: true,
                retweetCount: true,
                replyCount: true,
                quoteCount: true,
                impressionCount: true,
                engagementRate: true,
                totalEngagementCount: true,
              },
            });
            engagementMetrics = metrics;
          }

          return {
            id: slot.id,
            campaignId: slot.campaignId,
            creatorId: slot.acceptedCreatorId,
            type: contentMetadata?.type || "unknown",
            status: slot.status,
            content: draftContent,
            contentMetadata,
            engagementMetrics,

            // Slot-specific data
            maxRevisions: slot.maxRevisions,
            revisionsUsed: slot.revisionsUsed,
            isSubmitted: slot.isSubmitted,

            // Application data
            application: slot.application
              ? {
                  ...slot.application,
                  mediaLinks: slot.application.mediaLinks
                    ? JSON.parse(slot.application.mediaLinks)
                    : [],
                  engagementStats: slot.application.engagementStats
                    ? JSON.parse(slot.application.engagementStats)
                    : null,
                }
              : null,

            // Creator data
            creator: slot.campaignCreator,

            // Shared draft info
            sharedDraft: slot.sharedDraft,

            // Timestamps
            createdAt: slot.createdAt,
            updatedAt: slot.updatedAt,
          };
        })
      );

      // Apply content type filter if specified (after enrichment since we need to check the actual content)
      let filteredContent = enrichedContent;
      if (filters?.type) {
        filteredContent = enrichedContent.filter(
          (item) => item.type === filters.type
        );
      }

      const totalPages = Math.ceil(total / limit);

      return {
        data: filteredContent,
        pagination: {
          page,
          limit,
          total: filteredContent.length, // Use filtered count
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
              baseFee: true,
              status: true,
              enablePerformanceBonus: true,
              engagementMetrics: true,
              prizes: true,
              owner: {
                select: {
                  name: true,
                  username: true,
                  profileImageUrl: true,
                },
              },
            },
          },
          wonSlot: {
            select: {
              sharedDraft: {
                select: {
                  draftId: true,
                },
              },
            },
          },
        },
        omit: {
          engagementStats: true,
          mediaLinks: true,
          pitch: true,
          reviewedAt: true,
          campaignId: true,
        },
      });

      // Transform application data
      const transformedApplications = applications.map((app) => ({
        ...app,
        campaign: {
          ...app.campaign,
          bonusFee: app.campaign.enablePerformanceBonus
            ? JSON.parse(app.campaign.engagementMetrics!).reduce(
                (sum: number, current: any) => sum + current.threshold,
                0
              ) * 1_000_000 //TODO: to be removed later
            : 0 +
              (app.campaign.prizes
                ? JSON.parse(app.campaign.prizes!)[0].amount
                : 0),

          engagementMetrics: undefined,
          prizes: undefined,
          draftId: app.wonSlot?.sharedDraft?.draftId,
        },
        wonSlot: undefined,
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
        data: {
          ...updateData,
          hasPendingNotifications: true,
          pendingUpdateFields: JSON.stringify(Object.keys(updates)),
        },
      });

      // After successful update, before return
      await notificationService.createCampaignUpdatedNotification(
        campaignId,
        ownerId,
        campaign.name,
        Object.keys(updates) // Pass the updated field names
      );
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
    additionalStats: {
      activeCreators: number;
      completedCreators: number;
      totalRevisions: number;
      averageRevisions: number;
      submissionRate: number;
      totalSharedDrafts: number;
    };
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
        activeCreators,
        completedCreators,
      ] = await Promise.all([
        // Application statistics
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

        // Content statistics (using won_campaign_bids as content representation)
        this.prisma.won_campaign_bids.count({
          where: { campaignId },
        }),
        this.prisma.won_campaign_bids.count({
          where: { campaignId, status: "draft" },
        }),
        this.prisma.won_campaign_bids.count({
          where: { campaignId, status: "approved" },
        }),
        this.prisma.won_campaign_bids.count({
          where: { campaignId, status: "published" },
        }),

        // Additional creator statistics
        this.prisma.won_campaign_bids.count({
          where: {
            campaignId,
            status: { in: ["draft", "pending_approval", "approved"] },
          },
        }),
        this.prisma.won_campaign_bids.count({
          where: { campaignId, status: "published" },
        }),
      ]);

      // Get revision statistics
      const revisionStats = await this.prisma.won_campaign_bids.aggregate({
        where: { campaignId },
        _sum: {
          revisionsUsed: true,
        },
        _avg: {
          revisionsUsed: true,
        },
      });

      const totalRevisions = revisionStats._sum.revisionsUsed || 0;
      const averageRevisions = revisionStats._avg.revisionsUsed || 0;

      // Calculate submission rate
      const submittedContent = await this.prisma.won_campaign_bids.count({
        where: { campaignId, isSubmitted: true },
      });
      const submissionRate =
        totalContent > 0 ? (submittedContent / totalContent) * 100 : 0;

      // Count shared drafts
      const totalSharedDrafts = await this.prisma.shared_drafts.count({
        where: { campaignId },
      });

      // Get engagement metrics for published content
      const engagementData = await this.prisma.engagement_metrics.findMany({
        where: {
          campaignId,
          // Only get metrics for content that has actual Twitter engagement data
          twitterId: { not: undefined },
        },
        select: {
          likeCount: true,
          retweetCount: true,
          replyCount: true,
          quoteCount: true,
          bookmarkCount: true,
          impressionCount: true,
          totalEngagementCount: true,
          engagementRate: true,
          urlLinkClicks: true,
          userProfileClicks: true,
          videoViewCount: true,
          reachCount: true,
          organicImpressionCount: true,
          organicLikeCount: true,
          organicRetweetCount: true,
          organicReplyCount: true,
          promotedImpressionCount: true,
          promotedLikeCount: true,
          promotedRetweetCount: true,
          promotedReplyCount: true,
        },
      });

      let totalEngagement: Record<string, number> = {};
      let averageEngagement: Record<string, number> = {};

      if (engagementData.length > 0) {
        // Calculate totals for all engagement metrics
        const metrics = {
          likes: engagementData.reduce(
            (sum, item) => sum + (item.likeCount || 0),
            0
          ),
          retweets: engagementData.reduce(
            (sum, item) => sum + (item.retweetCount || 0),
            0
          ),
          replies: engagementData.reduce(
            (sum, item) => sum + (item.replyCount || 0),
            0
          ),
          quotes: engagementData.reduce(
            (sum, item) => sum + (item.quoteCount || 0),
            0
          ),
          bookmarks: engagementData.reduce(
            (sum, item) => sum + (item.bookmarkCount || 0),
            0
          ),
          impressions: engagementData.reduce(
            (sum, item) => sum + (item.impressionCount || 0),
            0
          ),
          totalEngagements: engagementData.reduce(
            (sum, item) => sum + (item.totalEngagementCount || 0),
            0
          ),
          urlClicks: engagementData.reduce(
            (sum, item) => sum + (item.urlLinkClicks || 0),
            0
          ),
          profileClicks: engagementData.reduce(
            (sum, item) => sum + (item.userProfileClicks || 0),
            0
          ),
          videoViews: engagementData.reduce(
            (sum, item) => sum + (item.videoViewCount || 0),
            0
          ),
          reach: engagementData.reduce(
            (sum, item) => sum + (item.reachCount || 0),
            0
          ),

          // Organic metrics
          organicImpressions: engagementData.reduce(
            (sum, item) => sum + (item.organicImpressionCount || 0),
            0
          ),
          organicLikes: engagementData.reduce(
            (sum, item) => sum + (item.organicLikeCount || 0),
            0
          ),
          organicRetweets: engagementData.reduce(
            (sum, item) => sum + (item.organicRetweetCount || 0),
            0
          ),
          organicReplies: engagementData.reduce(
            (sum, item) => sum + (item.organicReplyCount || 0),
            0
          ),

          // Promoted metrics
          promotedImpressions: engagementData.reduce(
            (sum, item) => sum + (item.promotedImpressionCount || 0),
            0
          ),
          promotedLikes: engagementData.reduce(
            (sum, item) => sum + (item.promotedLikeCount || 0),
            0
          ),
          promotedRetweets: engagementData.reduce(
            (sum, item) => sum + (item.promotedRetweetCount || 0),
            0
          ),
          promotedReplies: engagementData.reduce(
            (sum, item) => sum + (item.promotedReplyCount || 0),
            0
          ),
        };

        totalEngagement = metrics;

        // Calculate averages

        Object.entries(metrics).forEach(([key, value]) => {
          averageEngagement[key] = value / engagementData.length;
        });

        // Calculate average engagement rate separately since it's already a percentage
        const avgEngagementRate =
          engagementData
            .filter((item) => item.engagementRate !== null)
            .reduce((sum, item) => sum + (item.engagementRate || 0), 0) /
          engagementData.filter((item) => item.engagementRate !== null).length;

        if (!isNaN(avgEngagementRate)) {
          averageEngagement.engagementRate = avgEngagementRate;
        }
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
        additionalStats: {
          activeCreators,
          completedCreators,
          totalRevisions,
          averageRevisions: Math.round(averageRevisions * 100) / 100, // Round to 2 decimal places
          submissionRate: Math.round(submissionRate * 100) / 100, // Round to 2 decimal places
          totalSharedDrafts,
        },
      };
    } catch (error) {
      console.error("Error fetching campaign stats:", error);
      throw error;
    }
  }

  /**
   * Get user's campaign creator status and content for a specific campaign
   */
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
    wonSlot?: any;
    content: Array<{
      id: string;
      campaignId: string;
      creatorId: string;
      type: string;
      status: string;
      content: any;
      mediaMetadata: any;
      maxRevisions: number;
      revisionsUsed: number;
      isSubmitted: boolean;
      sharedDraftId?: string;
      engagementMetrics?: any;
      createdAt: string;
      updatedAt: string;
    }>;
    sharedDrafts: Array<{
      id: string;
      draftId: string;
      draftType: string;
      status: string;
      accessToken: string;
      canComment: boolean;
      expiresAt: string;
      createdAt: string;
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

      // Check if user has a won campaign slot (accepted creator with content slot)
      const wonSlot = await this.prisma.won_campaign_bids.findFirst({
        where: {
          campaignId,
          acceptedCreatorId: userId,
        },
        include: {
          sharedDraft: {
            select: {
              id: true,
              draftId: true,
              draftType: true,
              status: true,
              accessToken: true,
              canComment: true,
              expiresAt: true,
              createdAt: true,
            },
          },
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
        maxRevisions: number;
        revisionsUsed: number;
        isSubmitted: boolean;
        sharedDraftId?: string;
        engagementMetrics?: any;
        createdAt: string;
        updatedAt: string;
      }> = [];

      // Get shared drafts for this campaign and user
      let sharedDrafts: Array<{
        id: string;
        draftId: string;
        draftType: string;
        status: string;
        accessToken: string;
        canComment: boolean;
        expiresAt: string;
        createdAt: string;
      }> = [];

      if (wonSlot) {
        // If user has a won slot, get the content associated with it
        let draftContent = null;
        let contentType = "unknown";

        if (wonSlot.sharedDraft) {
          const { draftId, draftType } = wonSlot.sharedDraft;

          if (draftType === "tweet") {
            const tweet = await this.prisma.draft_tweets.findUnique({
              where: { id: draftId },
              select: {
                id: true,
                content: true,
                mediaMetadata: true,
                status: true,
                tags: true,
                createdAt: true,
                updatedAt: true,
                scheduledFor: true,
              },
            });

            if (tweet) {
              draftContent = {
                ...tweet,
                mediaMetadata: tweet.mediaMetadata
                  ? JSON.parse(tweet.mediaMetadata)
                  : null,
                tags: tweet.tags ? JSON.parse(tweet.tags) : [],
              };
              contentType = "tweet";
            }
          } else if (draftType === "thread") {
            const thread = await this.prisma.draft_threads.findUnique({
              where: { id: draftId },
              include: {
                tweets: {
                  select: {
                    id: true,
                    content: true,
                    mediaMetadata: true,
                    position: true,
                  },
                  orderBy: { position: "asc" },
                },
              },
            });

            if (thread) {
              draftContent = {
                ...thread,
                tweetIds: thread.tweetIds ? JSON.parse(thread.tweetIds) : [],
                tags: thread.tags ? JSON.parse(thread.tags) : [],
                tweets: thread.tweets.map((tweet) => ({
                  ...tweet,
                  mediaMetadata: tweet.mediaMetadata
                    ? JSON.parse(tweet.mediaMetadata)
                    : null,
                })),
              };
              contentType = "thread";
            }
          }

          // Get engagement metrics for this content
          let engagementMetrics = null;
          if (draftContent) {
            const metrics = await this.prisma.engagement_metrics.findFirst({
              where: {
                contentId: draftContent.id,
                contentType: contentType === "tweet" ? "tweet" : "thread",
              },
              select: {
                likeCount: true,
                retweetCount: true,
                replyCount: true,
                quoteCount: true,
                impressionCount: true,
                engagementRate: true,
                totalEngagementCount: true,
                twitterId: true,
              },
            });
            engagementMetrics = metrics;
          }

          content.push({
            id: wonSlot.id,
            campaignId: wonSlot.campaignId,
            creatorId: wonSlot.acceptedCreatorId,
            type: contentType,
            status: wonSlot.status,
            content: draftContent,
            mediaMetadata: null,
            // mediaMetadata: draftContent?.mediaMetadata || null,
            maxRevisions: wonSlot.maxRevisions,
            revisionsUsed: wonSlot.revisionsUsed,
            isSubmitted: wonSlot.isSubmitted,
            sharedDraftId: wonSlot.sharedDraftId || undefined,
            engagementMetrics,
            createdAt: wonSlot.createdAt,
            updatedAt: wonSlot.updatedAt,
          });

          // Add the shared draft to the shared drafts array
          if (wonSlot.sharedDraft) {
            sharedDrafts.push(wonSlot.sharedDraft);
          }
        }
      }

      // Also get any additional shared drafts for this campaign and user
      const additionalSharedDrafts = await this.prisma.shared_drafts.findMany({
        where: {
          campaignId,
          creatorId: userId,
          // Exclude the one we already got from wonSlot to avoid duplicates
          id: wonSlot?.sharedDraftId
            ? { not: wonSlot.sharedDraftId }
            : undefined,
        },
        select: {
          id: true,
          draftId: true,
          draftType: true,
          status: true,
          accessToken: true,
          canComment: true,
          expiresAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      });

      sharedDrafts.push(...additionalSharedDrafts);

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
        wonSlot: wonSlot
          ? {
              id: wonSlot.id,
              campaignId: wonSlot.campaignId,
              acceptedCreatorId: wonSlot.acceptedCreatorId,
              status: wonSlot.status,
              maxRevisions: wonSlot.maxRevisions,
              revisionsUsed: wonSlot.revisionsUsed,
              isSubmitted: wonSlot.isSubmitted,
              sharedDraftId: wonSlot.sharedDraftId,
              createdAt: wonSlot.createdAt,
              updatedAt: wonSlot.updatedAt,
            }
          : undefined,
        content,
        sharedDrafts,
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
  ): Promise<PaginatedResponse<Campaign>> {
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

  async createSharedDraftForWonCampaignApplication(
    campaignId: string,
    campaignOwnerId: string,
    userId: string,
    applicationId: string,
    draftId: string,
    maxRevisions: number
  ): Promise<string | null> {
    try {
      // Create the shared draft
      const sharedDraft =
        await sharedDraftsService.createSharedDraftForWonCampaignBid(
          draftId,
          campaignOwnerId, // campaign owner
          userId, // creator
          campaignId
        );

      const creationDate = new Date().toISOString();
      // Create the won campaign bid record with all required fields
      await this.prisma.won_campaign_bids.create({
        data: {
          id: uuidv4(),
          applicationId: applicationId,
          campaignId: campaignId,
          campaignOwnerId: campaignOwnerId,
          acceptedCreatorId: userId,
          maxRevisions: maxRevisions,
          revisionsUsed: 0,
          isSubmitted: false,
          sharedDraftId: sharedDraft.id,
          status: "draft",
          createdAt: creationDate,
          updatedAt: creationDate,
        },
      });

      console.log(" shared draft token eh", sharedDraft.accessToken);

      return sharedDraft.accessToken;
    } catch (error) {
      console.error(
        "Error creating shared draft for won campaign application:",
        error
      );
      return null;
    }
  }

  /**
   * Get won campaign bid with user record by campaign ID and creator ID
   */
  async getWonCampaignBidWithUser(
    campaignId: string,
    creatorId: string
  ): Promise<any | null> {
    try {
      const wonBid = await this.prisma.won_campaign_bids.findFirst({
        where: {
          campaignId,
          acceptedCreatorId: creatorId,
        },
        include: {
          campaignOwner: {
            select: {
              userId: true,
              name: true,
              username: true,
              profileImageUrl: true,
              verified: true,
              verifiedType: true,
              timezone: true,
            },
          },
          campaign: {
            select: {
              name: true,
              description: true,
              campaignType: true,
              maxRevisions: true,
              status: true,
              endDate: true,
              startDate: true,
            },
          },
          sharedDraft: {
            select: {
              id: true,
              draftId: true,
              status: true,
              accessToken: true,
              expiresAt: true,
            },
          },
        },
      });

      if (!wonBid) {
        return null;
      }

      return wonBid;
    } catch (error) {
      console.error("Error fetching won campaign bid with user:", error);
      throw error;
    }
  }

  /**
   * Get campaigns that have pending notifications to send
   */
  async getCampaignsWithPendingNotifications(): Promise<
    Array<{
      id: string;
      name: string;
      pendingUpdateFields: string[];
    }>
  > {
    try {
      const campaigns = await this.prisma.campaigns.findMany({
        where: {
          hasPendingNotifications: true, // You'll need to add this field to schema
          status: "active",
        },
        select: {
          id: true,
          name: true,
          pendingUpdateFields: true, // You'll need to add this field to schema
        },
      });

      return campaigns.map((campaign) => ({
        id: campaign.id,
        name: campaign.name,
        pendingUpdateFields: campaign.pendingUpdateFields
          ? JSON.parse(campaign.pendingUpdateFields)
          : ["campaign details"],
      }));
    } catch (error) {
      console.error(
        "Error fetching campaigns with pending notifications:",
        error
      );
      throw error;
    }
  }

  /**
   * Get approved creators for a campaign
   */
  async getApprovedCreatorsForCampaign(campaignId: string): Promise<
    Array<{
      creatorId: string;
      name: string;
    }>
  > {
    try {
      const creators = await this.prisma.campaign_creators.findMany({
        where: {
          campaignId,
          status: "active",
        },
        include: {
          creator: {
            select: {
              userId: true,
              name: true,
            },
          },
        },
      });

      return creators.map((creator) => ({
        creatorId: creator.creatorId,
        name: creator.creator?.name || "Unknown Creator",
      }));
    } catch (error) {
      console.error("Error fetching approved creators:", error);
      throw error;
    }
  }

  /**
   * Clear pending notifications flag for a campaign
   */
  async clearPendingNotifications(campaignId: string): Promise<void> {
    try {
      await this.prisma.campaigns.update({
        where: { id: campaignId },
        data: {
          hasPendingNotifications: false,
          pendingUpdateFields: null,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error clearing pending notifications:", error);
      throw error;
    }
  }

  /**
   * Find campaigns that have expired but are still active
   */
  async findExpiredActiveCampaigns(): Promise<string[]> {
    try {
      const now = new Date().toISOString();

      const campaigns = await this.prisma.campaigns.findMany({
        where: {
          status: "active",
          endDate: { lt: now },
        },
        select: { id: true },
      });

      return campaigns.map((c) => c.id);
    } catch (error) {
      console.error("Error finding expired campaigns:", error);
      throw error;
    }
  }

  /**
   * Find campaigns starting in the next 24 hours
   */
  async findCampaignsStartingSoon(): Promise<
    Array<{
      id: string;
      name: string;
      startDate: string;
    }>
  > {
    try {
      const now = new Date();
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      const campaigns = await this.prisma.campaigns.findMany({
        where: {
          status: "active",
          startDate: {
            gte: now.toISOString(),
            lte: tomorrow.toISOString(),
          },
          reminderSent: { not: true }, // You'll need to add this field
        },
        select: {
          id: true,
          name: true,
          startDate: true,
        },
      });

      return campaigns;
    } catch (error) {
      console.error("Error finding campaigns starting soon:", error);
      throw error;
    }
  }

  /**
   * Mark reminder as sent for a campaign
   */
  async markReminderSent(campaignId: string): Promise<void> {
    try {
      await this.prisma.campaigns.update({
        where: { id: campaignId },
        data: {
          reminderSent: true,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error marking reminder sent:", error);
      throw error;
    }
  }

  /**
   * Get all pending applications for campaigns owned by a user
   */
  async getUserCampaignApplications(
    userId: string,
    filters: {
      status?: CampaignApplicationStatus | CampaignApplicationStatus[];
      campaignId?: string;
      searchTerm?: string; // Search in applicant name or campaign name
      minFollowers?: number;
      maxFollowers?: number;
      verifiedOnly?: boolean;
    } = {},
    pagination: PaginationOptions = {}
  ): Promise<
    PaginatedResponse<{
      // Application info
      id: string;
      campaignId: string;
      status: CampaignApplicationStatus;
      pitch?: string;
      mediaLinks: string[];
      engagementStats: any;
      createdAt: string;
      updatedAt: string;
      reviewedAt?: string;
      rejectionReason?: string;

      // Applicant info
      applicant: {
        userId: string;
        username: string;
        name: string;
        profileImageUrl?: string;
        verified: boolean;
        verifiedType?: string;
        followerCount: number;
        followingCount: number;
        email?: string;
        timezone?: string;
      };

      // Campaign info
      campaign: {
        id: string;
        name: string;
        description: string;
        campaignType: CampaignType;
        baseFee: number;
        budget: number;
        startDate: string;
        endDate: string;
        status: CampaignStatus;
        maxCreators?: number;
        minFollowers: number;
        verifiedOnly: boolean;
        tags: string[];
        creatorCategories: string[];
        enablePerformanceBonus: boolean;
        engagementMetrics: any[];
        prizes?: any[];
        applicationCount: number;
        approvedCreatorCount: number;
        availableSlots?: number;
        daysRemaining: number;
        isActive: boolean;
      };

      // Additional useful data
      campaignProgress: {
        totalApplications: number;
        pendingApplications: number;
        approvedApplications: number;
        rejectedApplications: number;
        approvalRate: number; // percentage
      };
    }>
  > {
    try {
      const {
        page = 1,
        limit = 20,
        orderBy = "createdAt",
        orderDirection = "desc",
      } = pagination;

      const skip = (page - 1) * limit;

      // Build where clause for applications
      const applicationWhere: any = {
        campaign: {
          ownerId: userId, // Only campaigns owned by this user
        },
      };

      // Status filter
      if (filters.status) {
        if (Array.isArray(filters.status)) {
          applicationWhere.status = { in: filters.status };
        } else {
          applicationWhere.status = filters.status;
        }
      } else {
        // Default to pending applications
        applicationWhere.status = "pending";
      }

      // Campaign filter
      if (filters.campaignId) {
        applicationWhere.campaignId = filters.campaignId;
      }

      // Search filter (applicant name or campaign name)
      if (filters.searchTerm) {
        applicationWhere.OR = [
          {
            applicant: {
              name: { contains: filters.searchTerm, mode: "insensitive" },
            },
          },
          {
            applicant: {
              username: { contains: filters.searchTerm, mode: "insensitive" },
            },
          },
          {
            campaign: {
              name: { contains: filters.searchTerm, mode: "insensitive" },
            },
          },
        ];
      }

      // Follower filters
      if (filters.minFollowers !== undefined) {
        applicationWhere.applicant = {
          ...applicationWhere.applicant,
          followerCount: {
            ...applicationWhere.applicant?.followerCount,
            gte: filters.minFollowers,
          },
        };
      }

      if (filters.maxFollowers !== undefined) {
        applicationWhere.applicant = {
          ...applicationWhere.applicant,
          followerCount: {
            ...applicationWhere.applicant?.followerCount,
            lte: filters.maxFollowers,
          },
        };
      }

      // Verified filter
      if (filters.verifiedOnly !== undefined) {
        applicationWhere.applicant = {
          ...applicationWhere.applicant,
          verified: filters.verifiedOnly,
        };
      }

      // Get total count
      const total = await this.prisma.campaign_applications.count({
        where: applicationWhere,
      });

      // Get applications with related data
      const applications = await this.prisma.campaign_applications.findMany({
        where: applicationWhere,
        skip,
        take: limit,
        orderBy: { [orderBy]: orderDirection },
        include: {
          applicant: {
            select: {
              userId: true,
              username: true,
              name: true,
              profileImageUrl: true,
              verified: true,
              verifiedType: true,
              followerCount: true,
              followingCount: true,
              email: true,
              timezone: true,
            },
          },
          campaign: {
            select: {
              id: true,
              name: true,
              description: true,
              campaignType: true,
              baseFee: true,
              budget: true,
              startDate: true,
              endDate: true,
              status: true,
              maxCreators: true,
              minFollowers: true,
              verifiedOnly: true,
              tags: true,
              creatorCategories: true,
              enablePerformanceBonus: true,
              engagementMetrics: true,
              prizes: true,
              ownerId: true,
            },
          },
        },
      });

      // Get campaign statistics for each unique campaign
      const campaignIds = [
        ...new Set(applications.map((app) => app.campaignId)),
      ];
      const campaignStats = await Promise.all(
        campaignIds.map(async (campaignId) => {
          const [
            totalApplications,
            pendingApplications,
            approvedApplications,
            rejectedApplications,
            approvedCreatorCount,
          ] = await Promise.all([
            this.prisma.campaign_applications.count({
              where: { campaignId },
            }),
            this.prisma.campaign_applications.count({
              where: { campaignId, status: "pending" },
            }),
            this.prisma.campaign_applications.count({
              where: { campaignId, status: "approved" },
            }),
            this.prisma.campaign_applications.count({
              where: { campaignId, status: "rejected" },
            }),
            this.prisma.campaign_creators.count({
              where: { campaignId, status: "active" },
            }),
          ]);

          const approvalRate =
            totalApplications > 0
              ? (approvedApplications / totalApplications) * 100
              : 0;

          return {
            campaignId,
            totalApplications,
            pendingApplications,
            approvedApplications,
            rejectedApplications,
            approvedCreatorCount,
            approvalRate: Math.round(approvalRate * 100) / 100, // Round to 2 decimal places
          };
        })
      );

      // Create a map for quick lookup of campaign stats
      const statsMap = new Map(
        campaignStats.map((stat) => [stat.campaignId, stat])
      );

      // Transform the applications data
      const transformedApplications = await Promise.all(
        applications.map(async (app) => {
          const now = new Date();
          const endDate = new Date(app.campaign.endDate);
          const daysRemaining = Math.max(
            0,
            Math.ceil(
              (endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
            )
          );

          const isActive =
            app.campaign.status === "active" &&
            new Date(app.campaign.startDate) <= now &&
            endDate >= now;

          const stats = statsMap.get(app.campaignId);
          const availableSlots = app.campaign.maxCreators
            ? Math.max(
                0,
                app.campaign.maxCreators - (stats?.approvedCreatorCount || 0)
              )
            : undefined;

          return {
            // Application info
            id: app.id,
            campaignId: app.campaignId,
            status: app.status,
            pitch: app.pitch || undefined,
            mediaLinks: app.mediaLinks ? JSON.parse(app.mediaLinks) : [],
            engagementStats: app.engagementStats
              ? JSON.parse(app.engagementStats)
              : null,
            createdAt: app.createdAt,
            updatedAt: app.updatedAt,
            reviewedAt: app.reviewedAt || undefined,
            rejectionReason: app.rejectionReason || undefined,

            // Applicant info
            applicant: {
              userId: app.applicant.userId,
              username: app.applicant.username,
              name: app.applicant.name,
              profileImageUrl: app.applicant.profileImageUrl || undefined,
              verified: app.applicant.verified,
              verifiedType: app.applicant.verifiedType || undefined,
              followerCount: app.applicant.followerCount,
              followingCount: app.applicant.followingCount,
              email: app.applicant.email || undefined,
              timezone: app.applicant.timezone || undefined,
            },

            // Campaign info
            campaign: {
              id: app.campaign.id,
              name: app.campaign.name,
              description: app.campaign.description,
              campaignType: app.campaign.campaignType,
              baseFee: app.campaign.baseFee,
              budget: app.campaign.budget,
              startDate: app.campaign.startDate,
              endDate: app.campaign.endDate,
              status: app.campaign.status,
              maxCreators: app.campaign.maxCreators || undefined,
              minFollowers: app.campaign.minFollowers,
              verifiedOnly: app.campaign.verifiedOnly,
              tags: app.campaign.tags ? JSON.parse(app.campaign.tags) : [],
              creatorCategories: app.campaign.creatorCategories
                ? JSON.parse(app.campaign.creatorCategories)
                : [],
              enablePerformanceBonus: app.campaign.enablePerformanceBonus,
              engagementMetrics: app.campaign.engagementMetrics
                ? JSON.parse(app.campaign.engagementMetrics)
                : [],
              prizes:
                app.campaign.campaignType === "bounty" && app.campaign.prizes
                  ? JSON.parse(app.campaign.prizes)
                  : undefined,
              applicationCount: stats?.totalApplications || 0,
              approvedCreatorCount: stats?.approvedCreatorCount || 0,
              availableSlots,
              daysRemaining,
              isActive,
            },

            // Campaign progress
            campaignProgress: {
              totalApplications: stats?.totalApplications || 0,
              pendingApplications: stats?.pendingApplications || 0,
              approvedApplications: stats?.approvedApplications || 0,
              rejectedApplications: stats?.rejectedApplications || 0,
              approvalRate: stats?.approvalRate || 0,
            },
          };
        })
      );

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
      console.error("Error fetching user campaign applications:", error);
      throw error;
    }
  }

  /**
   * Private helper method to transform campaign data
   */
  private async transformCampaign(campaign: any): Promise<Campaign> {
    const now = new Date();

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

    // Get counts for applications, approved creators, submitted content, and won slots
    const [
      applicationCount,
      approvedCreatorCount,
      submittedContentCount,
      // wonSlotsCount,
    ] = await Promise.all([
      this.prisma.campaign_applications.count({
        where: { campaignId: campaign.id },
      }),
      // Count accepted/approved creators from campaign_creators table
      this.prisma.campaign_creators.count({
        where: {
          campaignId: campaign.id,
          status: "active",
        },
      }),
      // Count submitted content from won_campaign_bids
      this.prisma.won_campaign_bids.count({
        where: {
          campaignId: campaign.id,
          isSubmitted: true,
        },
      }),
      // // Optional: Get total won slots count
      // this.prisma.won_campaign_bids.count({
      //   where: { campaignId: campaign.id },
      // }),
    ]);

    // Calculate computed fields

    const isActive =
      campaign.status === "active" &&
      new Date(campaign.startDate) <= now &&
      new Date(campaign.endDate) >= now;

    // Ensure endDate is treated as a number
    const endDateTimestamp =
      typeof campaign.endDate === "string"
        ? parseInt(campaign.endDate)
        : campaign.endDate;

    const endDate = new Date(endDateTimestamp);

    const daysRemaining = Math.max(
      0,
      Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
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
      contentCount: submittedContentCount,
      isActive,
      daysRemaining,
      availableSlots,
      brandLogo: campaign.owner?.profileImageUrl,
      brandName: campaign.owner?.name,
      brandVerified: campaign.owner?.brandVerified,
      applicationStartDate: campaign.applicationStartDate,
      applicationEndDate: campaign.applicationEndDate,
    };
  }
  /**
   * Validate campaign and application dates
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
    const now = new Date();

    // Application start must be before application end
    if (appStart >= appEnd) {
      return false;
    }

    // Campaign start must be before campaign end
    if (campStart >= campEnd) {
      return false;
    }

    // Application period must end before or at campaign start
    if (appEnd > campStart) {
      return false;
    }

    // Application start should not be in the past (with 1 hour buffer)
    const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);
    if (appStart < oneHourFromNow) {
      return false;
    }

    return true;
  }

  /**
   * Update application period for a campaign (owner only)
   * Only allows updating applicationStartDate if it hasn't started yet,
   * and applicationEndDate if it hasn't ended yet.
   */
  async updateApplicationPeriod(
    campaignId: string,
    ownerId: string,
    updates: { applicationStartDate?: string; applicationEndDate?: string }
  ): Promise<void> {
    // Fetch campaign
    const campaign = await this.prisma.campaigns.findUnique({
      where: { id: campaignId },
    });
    if (!campaign) throw new Error("Campaign not found");
    if (campaign.ownerId !== ownerId) throw new Error("Unauthorized");

    const now = new Date();
    const appStart = new Date(campaign.applicationStartDate);
    const appEnd = new Date(campaign.applicationEndDate);

    // Only allow updating start if it hasn't started
    if (updates.applicationStartDate && now >= appStart) {
      throw new Error(
        "Cannot update application start date after it has started"
      );
    }
    // Only allow updating end if it hasn't ended
    if (updates.applicationEndDate && now >= appEnd) {
      throw new Error("Cannot update application end date after it has ended");
    }

    // Validate new dates if both are present
    const newAppStart = updates.applicationStartDate
      ? new Date(updates.applicationStartDate)
      : appStart;
    const newAppEnd = updates.applicationEndDate
      ? new Date(updates.applicationEndDate)
      : appEnd;
    if (newAppStart >= newAppEnd) {
      throw new Error("Application start must be before application end");
    }
    // Campaign start must be after application end
    const campStart = new Date(campaign.startDate);
    if (newAppEnd > campStart) {
      throw new Error(
        "Application end must be before or on campaign start date"
      );
    }

    await this.prisma.campaigns.update({
      where: { id: campaignId },
      data: {
        ...(updates.applicationStartDate
          ? { applicationStartDate: updates.applicationStartDate }
          : {}),
        ...(updates.applicationEndDate
          ? { applicationEndDate: updates.applicationEndDate }
          : {}),
        updatedAt: new Date().toISOString(),
      },
    });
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
