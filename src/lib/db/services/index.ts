import { prismaDb } from "../prisma_service";
import {
  createDraftTweetsService,
  PrismaDraftTweetsService,
} from "./draft_tweet";
import {
  createDraftThreadsService,
  PrismaDraftThreadsService,
} from "./draft_thread";
import { createUserTokensService, PrismaUserTokensService } from "./user_token";
import {
  createScheduledTweetsService,
  PrismaScheduledTweetsService,
} from "./scheduled_tweets";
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

// Service instances
let draftTweetsService: PrismaDraftTweetsService;
let draftThreadsService: PrismaDraftThreadsService;
let userTokensService: PrismaUserTokensService;
let scheduledTweetsService: PrismaScheduledTweetsService;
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

// Initialize all services
function initializeServices() {
  if (!draftTweetsService) {
    draftTweetsService = createDraftTweetsService(prismaDb);
  }
  if (!draftThreadsService) {
    draftThreadsService = createDraftThreadsService(prismaDb);
  }
  if (!userTokensService) {
    userTokensService = createUserTokensService(prismaDb);
  }
  if (!scheduledTweetsService) {
    scheduledTweetsService = createScheduledTweetsService(prismaDb);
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
    campaignService = createCampaignService(prismaDb);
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
}

// Initialize services on module import
initializeServices();

// Export initialized service instances
export {
  draftTweetsService,
  draftThreadsService,
  userTokensService,
  scheduledTweetsService,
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
};

// Types export
export type {
  PrismaDraftTweetsService,
  PrismaDraftThreadsService,
  PrismaUserTokensService,
  PrismaScheduledTweetsService,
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
};
