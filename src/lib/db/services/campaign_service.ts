import {
  Campaign,
  CreateCampaignData,
} from "@/hooks/helm/campaign-management-data-access";
import {
  CampaignType,
  CampaignStatus,
  CampaignApplicationStatus,
} from "@prisma/client";
import { PrismaClient, DraftStatus } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";
import { PaginatedResponse, PaginationOptions } from "./common";
import type { ShareConfig } from "@/services/sharing/draft-access-service";
import type { DraftAccessService } from "@/services/sharing/draft-access-service";
import { createNotificationService } from "./notification_service";
import type { PrismaNotificationService } from "./notification_service";
import type {
  NotificationType,
  NotificationActor,
} from "@/types/notifications";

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

  // Application date filters
  applicationStartDateAfter?: string;
  applicationStartDateBefore?: string;
  applicationEndDateAfter?: string;
  applicationEndDateBefore?: string;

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

  // Availability filters
  hasAvailableSlots?: boolean; // Only show campaigns with available slots
}

export interface ApplicationData {
  campaignId: string;
  teamId: string;
  pitch?: string;
  portfolioLinks?: string[];
  engagementStats?: any;
  socialAccountId: string;
  provider: string;
}

export interface ReviewApplicationData {
  applicationId: string;
  status: "approved" | "rejected";
  reviewedBy: string;
  rejectionReason?: string;
}

export class PrismaCampaignService {
  private prisma: PrismaClient;
  private draftAccessService?: DraftAccessService;
  private contentService: any;
  private notificationService: PrismaNotificationService;

  constructor(
    prismaClient: PrismaClient,
    dependencies?: {
      draftAccessService?: DraftAccessService;
      contentService?: any;
      notificationService?: PrismaNotificationService;
    }
  ) {
    this.prisma = prismaClient;
    this.draftAccessService = dependencies?.draftAccessService;
    this.contentService = dependencies?.contentService;
    this.notificationService =
      dependencies?.notificationService ||
      createNotificationService(prismaClient);
    if (!this.contentService) throw new Error("contentService is required");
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
        select: {
          id: true,
          name: true,
          ownerSocialAccountId: true,
          owner: {
            select: {
              userId: true,
              displayName: true,
              username: true,
              provider: true,
              profileImageUrl: true,
            },
          },
        },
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

      // Notify the creator (team owner user)
      if (team.owner && team.owner.userId) {
        await this.notificationService.createNotification({
          userIds: [team.owner.userId],
          type: "campaign_created",
          title: `Campaign Created`,
          content: `Your campaign <a href="/campaigns/${campaign.id}">${campaign.name}</a> has been created.`,
          sourceId: campaign.id,
          sourceType: "campaign",
          teamId: team.id,
          campaignId: campaign.id,
          actor: {
            socialAccountId: team.ownerSocialAccountId,
            name: team.owner.displayName || team.name,
            username: team.owner.username || "",
            provider:
              (team.owner
                .provider as import("@/types/notifications").NotificationProvider) ||
              ("system" as import("@/types/notifications").NotificationProvider),
            profileImageUrl: team.owner.profileImageUrl || undefined,
          },
        });
      }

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

      if (filters.startDateAfter) {
        where.startDate = { gte: new Date(filters.startDateAfter) };
      }
      if (filters.startDateBefore) {
        where.startDate = {
          ...where.startDate,
          lte: new Date(filters.startDateBefore),
        };
      }
      if (filters.endDateAfter) {
        where.endDate = { gte: new Date(filters.endDateAfter) };
      }
      if (filters.endDateBefore) {
        where.endDate = {
          ...where.endDate,
          lte: new Date(filters.endDateBefore),
        };
      }

      // Application date filters
      if (filters.applicationStartDateAfter) {
        where.applicationStartDate = {
          gte: new Date(filters.applicationStartDateAfter),
        };
      }
      if (filters.applicationStartDateBefore) {
        where.applicationStartDate = {
          ...where.applicationStartDate,
          lte: new Date(filters.applicationStartDateBefore),
        };
      }
      if (filters.applicationEndDateAfter) {
        where.applicationEndDate = {
          gte: new Date(filters.applicationEndDateAfter),
        };
      }
      if (filters.applicationEndDateBefore) {
        where.applicationEndDate = {
          ...where.applicationEndDate,
          lte: new Date(filters.applicationEndDateBefore),
        };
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

      // Exclude campaigns this team has already applied to
      if (filters.excludeApplied) {
        const appliedCampaignIds =
          await this.prisma.campaign_applications.findMany({
            where: {
              teamId: filters.excludeApplied,
            },
            select: {
              campaignId: true,
            },
          });

        const appliedIds = appliedCampaignIds.map(
          (app: { campaignId: string }) => app.campaignId
        );
        if (appliedIds.length > 0) {
          where.id = { notIn: appliedIds };
        }
      }

      // Filter for campaigns with available slots
      if (filters.hasAvailableSlots) {
        // We'll need to check this post-query since it involves counting participants
        // For now, we can add a basic filter for campaigns that haven't reached maxCreators
        // More complex logic will be applied after transformation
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
      let transformedCampaigns = await Promise.all(
        campaigns.map((campaign) => this.transformCampaign(campaign))
      );

      // Apply post-transformation filters
      if (filters.hasAvailableSlots) {
        transformedCampaigns = transformedCampaigns.filter((campaign) => {
          // Check if campaign has available slots
          const maxCreators = campaign.maxCreators || 0;
          const approvedCreatorCount = campaign.approvedCreatorCount || 0;
          const availableSlots =
            campaign.availableSlots || maxCreators - approvedCreatorCount;

          return availableSlots > 0;
        });
      }

      const totalPages = Math.ceil(total / limit);

      return {
        data: transformedCampaigns,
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
  async applyToCampaign(
    data: ApplicationData
  ): Promise<{ applicationId: string; draftId?: string }> {
    try {
      const now = new Date();

      // Wrap everything in a transaction to ensure data consistency
      return await this.prisma.$transaction(async (tx) => {
        // Check if team already applied
        const existingApplication = await tx.campaign_applications.findFirst({
          where: {
            campaignId: data.campaignId,
            teamId: data.teamId,
          },
        });
        if (existingApplication) {
          throw new Error("Team has already applied to this campaign");
        }

        // Get campaign details
        const campaign = await tx.campaigns.findUnique({
          where: { id: data.campaignId },
          include: {
            owner: {
              select: {
                name: true,
                id: true,
                ownerSocialAccountId: true,
                owner: {
                  select: {
                    userId: true,
                    displayName: true,
                    username: true,
                    provider: true,
                    profileImageUrl: true,
                  },
                },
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
        const team = await tx.teams.findUnique({
          where: { id: data.teamId },
          select: {
            id: true,
            name: true,
            ownerSocialAccountId: true,
            owner: {
              select: {
                userId: true,
                displayName: true,
                username: true,
                provider: true,
                profileImageUrl: true,
              },
            },
          },
        });
        if (!team) {
          throw new Error("Team not found");
        }

        // Determine application status
        let applicationStatus: "pending" | "approved" = "pending";
        let draftId: string | undefined = undefined;
        if (campaign.campaignType !== "approval") {
          applicationStatus = "approved";
        }

        // Create application
        const application = await tx.campaign_applications.create({
          data: {
            id: uuidv4(),
            campaignId: data.campaignId,
            teamId: data.teamId,
            socialAccountId: data.socialAccountId,
            status: applicationStatus,
            pitch: data.pitch,
            portfolioLinks: data.portfolioLinks || undefined,
            engagementStats: data.engagementStats || undefined,
            createdAt: now,
          },
        });

        // If auto-approved, create participant and draft
        if (applicationStatus === "approved") {
          // Create starting draft post
          let draft: any;

          draft = await this.createCampaignTemplateDraft({
            socialAccountId: data.socialAccountId,
            provider: data.provider,
            campaignId: data.campaignId,
            teamId: data.teamId,
            scheduledFor:
              campaign.startDate instanceof Date
                ? campaign.startDate.toISOString()
                : campaign.startDate,
            requiresApproval: campaign.campaignType === "approval",
            campaignName: campaign.name,
          });

          draftId = draft?.id;

          // Create shared draft for campaign participant
          let sharedDraft;
          if (this.draftAccessService && draft) {
            const shareConfig = {
              shareType: "campaign" as const,
              accessLevel: "edit" as const,
              requiresAuth: true,
              allowAnonymousComments: false,
              trackViews: true,
              logAccess: false,
              preventScreenshots: false,
              creatorTeamId: campaign.ownerTeamId,
              winnerTeamId: data.teamId,
            };

            sharedDraft = await this.draftAccessService.createSecureShare(
              draft.id,
              data.socialAccountId,
              shareConfig
            );
          }

          // Create content approval record
          const contentApproval = await tx.content_approvals.create({
            data: {
              socialAccountId: data.socialAccountId,
              draftId: draftId || "",
              teamId: data.teamId,
              requiredApprovals: campaign.campaignType === "approval" ? 1 : 0,
              currentApprovals: 0,
              status: "draft",
              submittedAt: now,
              approvers: [],
              sharedDraftId: sharedDraft?.id || null,
              isSubmitted: false,
              deliveredAt: null,
              revisionsUsed: 0,
              agreedBaseFee: campaign.baseFee || 0,
              paymentStatus: "pending",
              paymentType: "campaign_base",
              contractAddress: null,
              escrowReleased: false,
              createdAt: now,
              updatedAt: now,
            },
          });

          // Attach approvalId to draft
          if (draft?.id && contentApproval.id) {
            await tx.draft_team_posts.update({
              where: {
                draftId_teamId: {
                  draftId: draft.id,
                  teamId: data.teamId,
                },
              },
              data: {
                approvalId: contentApproval.id,
              },
            });
          }

          await tx.campaign_participants.create({
            data: {
              id: uuidv4(),
              campaignId: data.campaignId,
              teamId: data.teamId,
              socialAccountId: data.socialAccountId,
              status: "active",
              contentApprovalId: contentApproval.id,
              createdAt: now,
              updatedAt: now,
              teamsId: data.teamId,
            },
          });

          // TODO: Create notification for auto-approved application
          console.log(
            `Stub: Create auto-approved notification for team ${team.name}, campaign ${campaign.name}, draft ${draftId}`
          );
        } else {
          // TODO: Create notification for pending application
          console.log(
            `Stub: Create pending application notification for team ${team.name}, campaign ${campaign.name}`
          );
        }

        // Notify campaign owner (creator) of new application
        if (
          campaign.owner &&
          campaign.owner.owner &&
          campaign.owner.owner.userId
        ) {
         
          await this.notificationService.createNotification({
            userIds: [campaign.owner.owner.userId],
            type: "creator_joined",
            title: `New Application Received`,
            content: `A creator has applied to your campaign <a href="/campaigns/${campaign.id}">${campaign.name}</a>.`,
            sourceId: campaign.id,
            sourceType: "campaign",
            teamId: campaign.owner.id,
            campaignId: campaign.id,
            actor: {
              socialAccountId: team.ownerSocialAccountId,
              name: team.owner?.displayName || team.name,
              username: team.owner?.username || "",
              provider:
                (team.owner
                  ?.provider as import("@/types/notifications").NotificationProvider) ||
                ("system" as import("@/types/notifications").NotificationProvider),
              profileImageUrl: team.owner?.profileImageUrl || undefined,
            },
          });
        }

        // TODO: Create notification for campaign owner about new application
        console.log(
          `Stub: Create owner notification for campaign ${campaign.id}, new application from team ${team.name}`
        );

        console.log(`Team ${team.name} applied to campaign ${campaign.name}`);
        return {
          applicationId: application.id,
          ...(draftId ? { draftId } : {}),
        };
      });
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

      // Wrap everything in a transaction to ensure data consistency
      await this.prisma.$transaction(async (tx) => {
        // Get application with all required relations first
        const application = await tx.campaign_applications.update({
          where: { id: data.applicationId },
          data: {
            status: data.status,
            reviewedAt: now,
            rejectionReason: data.rejectionReason,
          },
          include: {
            team: {
              select: {
                id: true,
                name: true,
                ownerSocialAccountId: true,
                owner: {
                  select: {
                    userId: true,
                    displayName: true,
                    username: true,
                    provider: true,
                    profileImageUrl: true,
                  },
                },
              },
            },
            socialAccount: {
              select: {
                id: true,
                provider: true,
                displayName: true,
                username: true,
                profileImageUrl: true,
              },
            },
            campaign: {
              select: {
                id: true,
                name: true,
                maxRevisions: true,
                ownerTeamId: true,
                startDate: true,
                campaignType: true,
                baseFee: true,
                owner: {
                  select: {
                    id: true,
                    name: true,
                    ownerSocialAccountId: true,
                    owner: {
                      select: {
                        userId: true,
                        displayName: true,
                        username: true,
                        provider: true,
                        profileImageUrl: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (!application) {
          throw new Error("Application not found");
        }

        // Handle approved applications
        if (data.status === "approved") {
          // Create starting draft post
          let draft: any;

          draft = await this.createCampaignTemplateDraft({
            socialAccountId: application.socialAccountId,
            provider: application.socialAccount?.provider || "unknown",
            campaignId: application.campaignId,
            teamId: application.teamId,
            scheduledFor:
              application.campaign.startDate instanceof Date
                ? application.campaign.startDate.toISOString()
                : application.campaign.startDate,
            requiresApproval: application.campaign.campaignType === "approval",
            campaignName: application.campaign.name,
          });

          // Create shared draft for campaign participant
          let sharedDraft;
          if (this.draftAccessService && draft) {
            const shareConfig = {
              shareType: "campaign" as const,
              accessLevel: "approve" as const,
              requiresAuth: true,
              allowAnonymousComments: false,
              trackViews: true,
              logAccess: false,
              preventScreenshots: false,
              creatorTeamId: application.campaign.ownerTeamId,
              winnerTeamId: application.teamId,
            };

            sharedDraft = await this.draftAccessService.createSecureShare(
              draft.id,
              application.socialAccountId,
              shareConfig
            );
          }

          // Create content approval record
          const contentApproval = await tx.content_approvals.create({
            data: {
              socialAccountId: application.socialAccountId,
              draftId: draft?.id || "",
              teamId: application.teamId,
              requiredApprovals:
                application.campaign.campaignType === "approval" ? 1 : 0,
              currentApprovals: 0,
              status: "draft",
              submittedAt: now,
              approvers: [],
              sharedDraftId: sharedDraft?.id || null,
              isSubmitted: false,
              deliveredAt: null,
              revisionsUsed: 0,
              agreedBaseFee: application.campaign.baseFee,
              paymentStatus: "pending",
              paymentType: "campaign_base",
              contractAddress: null,
              escrowReleased: false,
              createdAt: now,
              updatedAt: now,
            },
          });

          // Attach approvalId to draft
          if (draft?.id && contentApproval.id) {
            await tx.draft_team_posts.update({
              where: {
                draftId_teamId: {
                  draftId: draft.id,
                  teamId: application.teamId,
                },
              },
              data: {
                approvalId: contentApproval.id,
              },
            });
          }

          // Create participant record
          await tx.campaign_participants.create({
            data: {
              id: uuidv4(),
              campaignId: application.campaignId,
              teamId: application.teamId,
              socialAccountId: application.socialAccountId,
              status: "active",
              contentApprovalId: contentApproval.id,
              createdAt: now,
              updatedAt: now,
              teamsId: application.teamId,
            },
          });

          // Notify applicant creator
          if (
            application.team &&
            application.team.owner &&
            application.team.owner.userId
          ) {
            let contentLink = draft
              ? ` <a href="/content/editor?content=${draft.id}">View Content</a>`
              : "";
            await this.notificationService.createNotification({
              userIds: [application.team.owner.userId],
              type: "campaign_verified",
              title: `Application Approved`,
              content: `Your application to campaign <a href="/campaigns/${application.campaign.id}">${application.campaign.name}</a> has been approved!${contentLink}`,
              sourceId: application.campaign.id,
              sourceType: "campaign",
              teamId: application.team.id,
              campaignId: application.campaign.id,
              actor: {
                socialAccountId: application.socialAccount.id,
                name:
                  application.socialAccount.displayName ||
                  application.team.name,
                username: application.socialAccount.username || "",
                provider:
                  (application.socialAccount
                    .provider as import("@/types/notifications").NotificationProvider) ||
                  ("system" as import("@/types/notifications").NotificationProvider),
                profileImageUrl:
                  application.socialAccount.profileImageUrl || undefined,
              },
            });
          }

          // TODO: Create notification for approved application
          console.log(
            `Stub: Create approved notification for application ${data.applicationId}, team ${application.team.name}, campaign ${application.campaign.name}`
          );
        } else if (data.status === "rejected") {
          // Update application status
          await tx.campaign_applications.update({
            where: { id: data.applicationId },
            data: {
              status: data.status,
              reviewedAt: now,
              rejectionReason: data.rejectionReason,
            },
          });
          // TODO: Create notification for rejected application
          console.log(
            `Stub: Create rejected notification for application ${data.applicationId}, team ${application.team.name}, campaign ${application.campaign.name}, reason: ${data.rejectionReason || "No reason provided"}`
          );
          // Notify applicant creator
          if (
            application.team &&
            application.team.owner &&
            application.team.owner.userId
          ) {
            await this.notificationService.createNotification({
              userIds: [application.team.owner.userId],
              type: "campaign_updated",
              title: `Application Rejected`,
              content: `Your application to campaign <a href="/campaigns/${application.campaign.id}">${application.campaign.name}</a> was rejected. Reason: ${data.rejectionReason || "No reason provided"}`,
              sourceId: application.campaign.id,
              sourceType: "campaign",
              teamId: application.team.id,
              campaignId: application.campaign.id,
              actor: {
                socialAccountId: application.socialAccount.id,
                name:
                  application.socialAccount.displayName ||
                  application.team.name,
                username: application.socialAccount.username || "",
                provider:
                  (application.socialAccount
                    .provider as import("@/types/notifications").NotificationProvider) ||
                  ("system" as import("@/types/notifications").NotificationProvider),
                profileImageUrl:
                  application.socialAccount.profileImageUrl || undefined,
              },
            });
          }
        }

        // Notify campaign owner (creator) about application review
        if (
          application.campaign.owner &&
          application.campaign.owner.owner &&
          application.campaign.owner.owner.userId
        ) {
          await this.notificationService.createNotification({
            userIds: [application.campaign.owner.owner.userId],
            type: "campaign_updated",
            title: `Application Reviewed`,
            content: `An application for your campaign <a href="/campaigns/${application.campaign.id}">${application.campaign.name}</a> was ${data.status}.`,
            sourceId: application.campaign.id,
            sourceType: "campaign",
            teamId: application.campaign.owner.id,
            campaignId: application.campaign.id,
            actor: {
              socialAccountId: application.socialAccount.id,
              name:
                application.socialAccount.displayName || application.team.name,
              username: application.socialAccount.username || "",
              provider:
                (application.socialAccount
                  .provider as import("@/types/notifications").NotificationProvider) ||
                ("system" as import("@/types/notifications").NotificationProvider),
              profileImageUrl:
                application.socialAccount.profileImageUrl || undefined,
            },
          });
        }

        console.log(
          `Application ${data.applicationId} ${data.status} for team ${application.team.name} by ${application.socialAccount.displayName}`
        );
      });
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
          team: {
            select: {
              id: true,
              name: true,
              ownerSocialAccountId: true,
              owner: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  profileImageUrl: true,
                  provider: true,
                  metadata: true,
                  timezone: true,
                },
              },
            },
          },
        },
      });
      // Map to include applicant details for frontend
      const mappedApplications = applications.map((app) => {
        const owner = app.team?.owner;
        let verified = false;
        let followerCount = 0;
        let followingCount = 0;
        let verifiedType = undefined;
        let timezone = owner?.timezone || undefined;
        if (owner?.metadata) {
          try {
            const meta =
              typeof owner.metadata === "string"
                ? JSON.parse(owner.metadata)
                : owner.metadata;
            verified = !!meta.verified;
            verifiedType = meta.verified_type || meta.verifiedType;
            followerCount = meta.followerCount || 0;
            followingCount = meta.followingCount || 0;
            timezone = meta.timezone || timezone;
          } catch {}
        }
        return {
          ...app,
          applicant: {
            userId: owner?.id,
            username: owner?.username,
            name: owner?.displayName || app.team?.name,
            profileImageUrl: owner?.profileImageUrl,
            verified,
            verifiedType,
            followerCount,
            followingCount,
            timezone,
          },
        };
      });
      const totalPages = Math.ceil(total / limit);
      return {
        data: mappedApplications,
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
   * Get the won campaign participant for a given campaign and team
   */
  async getWonCampaignBidWithTeam(campaignId: string, teamId: string) {
    // Find the participant for this campaign and team
    return this.prisma.campaign_participants.findFirst({
      where: {
        campaignId,
        teamId,
      },
      select: {
        id: true,
        campaignId: true,
        socialAccountId: true,
        teamId: true,
        status: true,
        contentApproval: true,
        createdAt: true,
        updatedAt: true,
        teamsId: true,
        campaign: {
          select: {
            name: true,
            startDate: true,
            endDate: true,
            ownerTeamId: true,
            maxRevisions: true,
            campaignType: true,
            owner: {
              select: {
                owner: {
                  select: {
                    id: true,
                    displayName: true,
                    username: true,
                    profileImageUrl: true,
                  },
                },
              },
            },
          },
        },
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
          teams: {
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

  private async createCampaignTemplateDraft(data: {
    socialAccountId: string;
    provider: string;
    campaignId: string;
    teamId: string;
    scheduledFor: string;
    requiresApproval: boolean;
    campaignName?: string;
  }) {
    // Get campaign details for better template
    const campaign = await this.prisma.campaigns.findUnique({
      where: { id: data.campaignId },
      select: {
        name: true,
        endDate: true,
        contentGuidelines: true,
        maxRevisions: true,
        baseFee: true,
        enablePerformanceBonus: true,
      },
    });

    // Create template content based on provider
    const campaignName = campaign?.name || data.campaignName || "this campaign";
    const endDateStr = campaign?.endDate
      ? new Date(campaign.endDate).toLocaleDateString()
      : "the campaign end date";
    const revisions = campaign?.maxRevisions || 3;
    const feeStr = campaign?.baseFee
      ? `${(campaign.baseFee / 1_000_000).toFixed(2)} USDC`
      : "the agreed amount";
    const bonusStr = campaign?.enablePerformanceBonus
      ? " with potential performance bonuses"
      : "";

    const now = Date.now();

    // Checklist items at draft level
    const checklist = [
      {
        id: `check-${uuidv4()}`,
        text: "Read campaign guidelines thoroughly",
        completed: false,
        createdAt: now,
      },
      {
        id: `check-${uuidv4()}`,
        text: "Create unique content following guidelines",
        completed: false,
        createdAt: now,
      },
      {
        id: `check-${uuidv4()}`,
        text: "Review content for brand alignment",
        completed: false,
        createdAt: now,
      },
      {
        id: `check-${uuidv4()}`,
        text: "Check media quality and format",
        completed: false,
        createdAt: now,
      },
      {
        id: `check-${uuidv4()}`,
        text: "Verify posting time is within campaign period",
        completed: false,
        createdAt: now,
      },
    ];

    // Create posts array based on provider
    const posts =
      data.provider === "twitter"
        ? [
            {
              id: `post-${uuidv4()}`,
              content: `Welcome to ${campaignName}! This is your draft for submitting content. Please ensure you publish before ${endDateStr}. Check the sidebar for your content checklist! ✨`,
              media: { mediaIds: [] },
              position: 0,
            },
            {
              id: `post-${uuidv4()}`,
              content: `Guidelines: ${campaign?.contentGuidelines || "Follow the campaign guidelines"}. You have up to ${revisions} revisions available. Base payment is ${feeStr}${bonusStr}.`,
              media: { mediaIds: [] },
              position: 1,
            },
            {
              id: `post-${uuidv4()}`,
              content: `Pro tip: Use the checklist in the sidebar to track your progress! This is a thread template - you can create your content as a thread too. DO NOT delete this draft, it's used for tracking.`,
              media: { mediaIds: [] },
              position: 2,
            },
          ]
        : [
            {
              id: `post-${uuidv4()}`,
              content: `Welcome to ${campaignName}!\n\nThis is your draft for submitting content. Please ensure you:\n- Publish before ${endDateStr}\n- Follow the guidelines: ${campaign?.contentGuidelines || "campaign guidelines"}\n- Stay within ${revisions} revisions\n\nBase payment: ${feeStr}${bonusStr}\n\n💡 Check the sidebar for your content checklist to help you track progress!\n\nDO NOT delete this draft as it's used for tracking.`,
              media: { mediaIds: [] },
              position: 0,
            },
          ];

    const draft = await this.contentService.saveContent({
      id: uuidv4(),
      socialAccountId: data.socialAccountId,
      posts: { twitter: posts },
      status: DraftStatus.draft,
      teamId: data.teamId,
      campaignId: data.campaignId,
      scheduledFor: new Date(data.scheduledFor),
      requiresApproval: data.requiresApproval,
      tags: ["campaign", data.provider, "sponsored"],
      checklist: checklist,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return draft;
  }
}

// Export helper functions
export function createCampaignService(
  prismaClient?: PrismaClient,
  dependencies?: {
    draftAccessService?: DraftAccessService;
    contentService?: any;
    notificationService?: PrismaNotificationService;
  }
) {
  const client = prismaClient || new PrismaClient();
  if (!dependencies?.contentService)
    throw new Error("contentService is required");
  return new PrismaCampaignService(client, dependencies);
}

export type CampaignServiceType = PrismaCampaignService;
