import { prismaDb } from "../prisma_service";
import {
  createDraftThreadsService,
  PrismaDraftThreadsService,
} from "./draft_thread";
import { createUserTokensService, PrismaUserTokensService } from "./user_token";
import {
  createScheduledThreadsService,
  PrismaScheduledThreadsService,
} from "./scheduled_threads";
import {
  createSharedDraftsService,
  PrismaSharedDraftsService,
} from "./shared_draft";
import {
  createSharedDraftCommentsService,
  PrismaSharedDraftCommentsService,
} from "./shared_draft_comment";
import {
  createContentApprovalsService,
  PrismaContentApprovalsService,
} from "./content_approval";
import {
  createTeamInvitesService,
  PrismaTeamInvitesService,
} from "./team_invite";
import {
  createPublishedContentService,
  PrismaPublishedContentService,
} from "./published_content";
import {
  createNotificationService,
  PrismaNotificationService,
} from "./notification_service";
import { createAuctionService, PrismaAuctionService } from "./auction_service";
import { createSlotService, PrismaSlotService } from "./slot_service";
import {
  createCampaignService,
  PrismaCampaignService,
} from "./campaign_service";
import {
  PrismaEngagementAggregationService,
  createEngagementAggregationService,
} from "./engagement_aggregation_service";
import {
  PrismaTwitterUserPoolService,
  createTwitterUserPoolService,
} from "./twitter_user_pool_service";
import { PrismaTeamService, createTeamService } from "./team-service";
import { createDraftsService, PrismaDraftsService } from "./drafts_service";
import { DraftAccessService } from "@/services/sharing/draft-access-service";
import { createContentService, PrismaContentService } from "./content_service";

// Service instances
let draftThreadsService: PrismaDraftThreadsService;
let userTokensService: PrismaUserTokensService;
let scheduledThreadsService: PrismaScheduledThreadsService;
let sharedDraftsService: PrismaSharedDraftsService;
let sharedDraftCommentsService: PrismaSharedDraftCommentsService;
let contentApprovalsService: PrismaContentApprovalsService;
let teamInvitesService: PrismaTeamInvitesService;
let publishedContentService: PrismaPublishedContentService;
let campaignService: PrismaCampaignService;
let notificationService: PrismaNotificationService;
let auctionService: PrismaAuctionService;
let slotService: PrismaSlotService;
let engagementAggregationService: PrismaEngagementAggregationService;
let twitterUserPoolService: PrismaTwitterUserPoolService;
let teamService: PrismaTeamService;
let draftsService: PrismaDraftsService;
let contentService: PrismaContentService;
let draftAccessService: DraftAccessService;

// Initialize all services
function initializeServices() {
  if (!draftThreadsService) {
    draftThreadsService = createDraftThreadsService(prismaDb);
  }
  if (!userTokensService) {
    userTokensService = createUserTokensService(prismaDb);
  }

  if (!scheduledThreadsService) {
    scheduledThreadsService = createScheduledThreadsService(prismaDb);
  }
  if (!sharedDraftsService) {
    sharedDraftsService = createSharedDraftsService(prismaDb);
  }
  if (!sharedDraftCommentsService) {
    sharedDraftCommentsService = createSharedDraftCommentsService(prismaDb);
  }
  if (!contentApprovalsService) {
    contentApprovalsService = createContentApprovalsService(prismaDb);
  }
  if (!teamInvitesService) {
    teamInvitesService = createTeamInvitesService(prismaDb);
  }
  if (!publishedContentService) {
    publishedContentService = createPublishedContentService(prismaDb);
  }
  if (!campaignService) {
    campaignService = createCampaignService(prismaDb, {
      draftsService: draftsService || createDraftsService(prismaDb),
      draftAccessService: draftAccessService || new DraftAccessService(),
    });
  }
  if (!notificationService) {
    notificationService = createNotificationService(prismaDb);
  }
  if (!auctionService) {
    auctionService = createAuctionService(prismaDb);
  }
  if (!slotService) {
    slotService = createSlotService(prismaDb);
  }
  if (!engagementAggregationService) {
    engagementAggregationService = createEngagementAggregationService(prismaDb);
  }
  if (!twitterUserPoolService) {
    twitterUserPoolService = createTwitterUserPoolService(prismaDb);
  }
  if (!teamService) {
    teamService = createTeamService(prismaDb);
  }
  if (!draftsService) {
    draftsService = createDraftsService(prismaDb);
  }
  if (!contentService) {
    contentService = createContentService(prismaDb);
  }
  if (!draftAccessService) {
    draftAccessService = new DraftAccessService();
  }
}

// Initialize services on module import
initializeServices();

// Export initialized service instances
export {
  draftThreadsService,
  userTokensService,
  scheduledThreadsService,
  sharedDraftsService,
  sharedDraftCommentsService,
  contentApprovalsService,
  teamInvitesService,
  publishedContentService,
  campaignService,
  notificationService,
  auctionService,
  slotService,
  engagementAggregationService,
  twitterUserPoolService,
  teamService,
  draftsService,
  contentService,
  draftAccessService,
};

// Types export
export type {
  PrismaDraftThreadsService,
  PrismaUserTokensService,
  PrismaScheduledThreadsService,
  PrismaSharedDraftsService,
  PrismaSharedDraftCommentsService,
  PrismaContentApprovalsService,
  PrismaTeamInvitesService,
  PrismaPublishedContentService,
  PrismaCampaignService,
  PrismaNotificationService,
  PrismaAuctionService,
  PrismaSlotService,
  PrismaEngagementAggregationService,
  PrismaTwitterUserPoolService,
  PrismaTeamService,
  PrismaDraftsService,
};

// Core database services
export * from "./common";

// User and authentication services
export * from "./user_token";
export * from "./verification_codes";

// Content services
export * from "./draft_thread"; // Legacy service for backward compatibility
export * from "./content_service";
export * from "./draft_tweet";
export * from "./published_content";
export * from "./scheduled_threads";
export * from "./shared_draft";
export * from "./shared_draft_comment";
export * from "./content_approval";

// Team and collaboration services
export * from "./team-service";
export * from "./team_invite";
export * from "./social-team-service";

// Campaign and auction services
export * from "./campaign_service";
export * from "./auction_service";
export * from "./slot_service";

// Analytics and engagement services
export * from "./engagement_aggregation_service";

// Notification services
export * from "./notification_service";

// Payment services
export * from "./payment_service";

// Twitter-specific services
export * from "./twitter_user_pool_service";
