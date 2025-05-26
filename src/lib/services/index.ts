import { prismaDb } from "../db/prisma_service";
import {
  createDraftTweetsService,
  PrismaDraftTweetsService,
} from "../db/services/draft_tweet";
import {
  createDraftThreadsService,
  PrismaDraftThreadsService,
} from "../db/services/draft_thread";
import {
  createUserTokensService,
  PrismaUserTokensService,
} from "../db/services/user_token";
import {
  createScheduledTweetsService,
  PrismaScheduledTweetsService,
} from "../db/services/scheduled_tweets";
import {
  createScheduledThreadsService,
  PrismaScheduledThreadsService,
} from "../db/services/scheduled_threads";
import {
  createSharedDraftsService,
  PrismaSharedDraftsService,
} from "../db/services/shared_draft";
import {
  createSharedDraftCommentsService,
  PrismaSharedDraftCommentsService,
} from "../db/services/shared_draft_comment";
import {
  createContentApprovalsService,
  PrismaContentApprovalsService,
} from "../db/services/content_approval";
import {
  createTeamInvitesService,
  PrismaTeamInvitesService,
} from "../db/services/team_invite";
import {
  createPublishedContentService,
  PrismaPublishedContentService,
} from "../db/services/published_content";
import {
  createNotificationService,
  PrismaNotificationService,
} from "../db/services/notification_service";
import {
  createAuctionService,
  PrismaAuctionService,
} from "../db/services/auction_service";
import {
  createSlotService,
  PrismaSlotService,
} from "../db/services/slot_service";
import {
  createCampaignService,
  PrismaCampaignService,
} from "../db/services/campaign_service";
import {
  PrismaEngagementAggregationService,
  createEngagementAggregationService,
} from "../db/services/engagement_aggregation_service";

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
};
