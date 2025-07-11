import { prismaDb } from "../prisma_service";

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
import {
  staggeredPostService,
  StaggeredPostService,
} from "./staggered_posts_service";
import {
  scheduledPostsService,
  ScheduledPostsService,
} from "./scheduled_posts_service";
import {
  masterSchedulingService,
  MasterSchedulingService,
} from "./master_scheduling_service";
import {
  createRetweetsService,
  PrismaRetweetsService,
} from "./retweets_service";

// Evergreen services
import { EvergreenSelectionService } from "@/services/evergreen/evergreen-selection-service";
import { SlotFillingService } from "@/services/evergreen/slot-filling-service";

// Service instances
let sharedDraftCommentsService: PrismaSharedDraftCommentsService;
let contentApprovalsService: PrismaContentApprovalsService;
let teamInvitesService: PrismaTeamInvitesService;
let publishedContentService: PrismaPublishedContentService;
let campaignService: PrismaCampaignService;
let notificationService: PrismaNotificationService;
let auctionService: PrismaAuctionService;
let engagementAggregationService: PrismaEngagementAggregationService;
let twitterUserPoolService: PrismaTwitterUserPoolService;
let teamService: PrismaTeamService;
let draftsService: PrismaDraftsService;
let contentService: PrismaContentService;
let draftAccessService: DraftAccessService;
let retweetsService: PrismaRetweetsService;

// Evergreen service instances
let evergreenSelectionService: EvergreenSelectionService;
let slotFillingService: SlotFillingService;

// Initialize all services
function initializeServices() {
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
  if (!retweetsService) {
    retweetsService = createRetweetsService(prismaDb);
  }

  // Initialize evergreen services
  if (!evergreenSelectionService) {
    evergreenSelectionService = new EvergreenSelectionService(prismaDb);
  }
  if (!slotFillingService) {
    slotFillingService = new SlotFillingService(prismaDb);
  }
}

// Initialize services on module import
initializeServices();

// Export initialized service instances
export {
  sharedDraftCommentsService,
  contentApprovalsService,
  teamInvitesService,
  publishedContentService,
  campaignService,
  notificationService,
  auctionService,
  engagementAggregationService,
  twitterUserPoolService,
  teamService,
  draftsService,
  contentService,
  draftAccessService,
  staggeredPostService,
  scheduledPostsService,
  masterSchedulingService,
  retweetsService,
  // Evergreen services
  evergreenSelectionService,
  slotFillingService,
};

// Types export
export type {
  PrismaSharedDraftCommentsService,
  PrismaContentApprovalsService,
  PrismaTeamInvitesService,
  PrismaPublishedContentService,
  PrismaCampaignService,
  PrismaNotificationService,
  PrismaAuctionService,
  PrismaEngagementAggregationService,
  PrismaTwitterUserPoolService,
  PrismaTeamService,
  PrismaDraftsService,
  PrismaRetweetsService,
};

// Core database services
export * from "./common";

// User and authentication services
export * from "./verification_codes";

// Content services
export * from "./content_service";
export * from "./published_content";
export * from "./shared_draft_comment";
export * from "./content_approval";
export * from "./staggered_posts_service";
export * from "./retweets_service";

// Team and collaboration services
export * from "./team-service";
export * from "./team_invite";
export * from "./social-team-service";

// Campaign and auction services
export * from "./campaign_service";
export * from "./auction_service";

// Analytics and engagement services
export * from "./engagement_aggregation_service";

// Notification services
export * from "./notification_service";

// Payment services
export * from "./payment_service";

// Twitter-specific services
export * from "./twitter_user_pool_service";
