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

import { PrismaTeamService, createTeamService } from "./team-service";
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
// import {
//   masterSchedulingService,
//   MasterSchedulingService,
// } from "./master_scheduling_service";
import {
  createRetweetsService,
  PrismaRetweetsService,
} from "./retweets_service";

// Evergreen services
import { EvergreenSelectionService } from "@/services/evergreen/evergreen-selection-service";
import { SlotFillingService } from "@/services/evergreen/slot-filling-service";
import { createPlatformPostId, createPublishError, StandardizedPublishResult } from "@/types/publishing";
import { Content, SelectedTeam } from "@/types/drafts";

// Service instances
let sharedDraftCommentsService: PrismaSharedDraftCommentsService;
let contentApprovalsService: PrismaContentApprovalsService;
let teamInvitesService: PrismaTeamInvitesService;
let publishedContentService: PrismaPublishedContentService;
let campaignService: PrismaCampaignService;
let notificationService: PrismaNotificationService;
let auctionService: PrismaAuctionService;
let teamService: PrismaTeamService;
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

  if (!notificationService) {
    notificationService = createNotificationService(prismaDb);
  }
  if (!contentService) {
    contentService = createContentService(prismaDb);
  }
  if (!auctionService) {
    auctionService = createAuctionService(prismaDb, contentService);
  }

  if (!teamService) {
    teamService = createTeamService(prismaDb);
  }

  if (!draftAccessService) {
    draftAccessService = new DraftAccessService();
  }
  if (!retweetsService) {
    retweetsService = createRetweetsService(prismaDb);
  }
  if (!campaignService) {
    campaignService = createCampaignService(prismaDb, {
      contentService,
      draftAccessService,
    });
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
  teamService,
  contentService,
  draftAccessService,
  staggeredPostService,
  scheduledPostsService,
  // masterSchedulingService,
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
  PrismaTeamService,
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
// export * from "./engagement_aggregation_service";

// Notification services
export * from "./notification_service";

// Payment services
export * from "./payment_service";

// Log successful Twitter publishing
export async function logTwitterPublish(
  content: Content,
  team: SelectedTeam,
  publishResult: StandardizedPublishResult
) {
  if (publishResult.success && publishResult.postIds) {
    const platformPostIds = publishResult.postIds.map((postId, index) =>
      createPlatformPostId(postId, {
        partIndex: index,
        threadId: publishResult.postIds![0], // First post ID as thread ID
        platform: "twitter",
      })
    );

    await publishedContentService.markAsPublished(
      content.id,
      team.id,
      platformPostIds,
      new Date(),
      {
        totalPlatforms: 1,
        successfulPlatforms: 1,
        failedPlatforms: 0,
        totalParts: platformPostIds.length,
        publishedParts: platformPostIds.length,
        isComplete: true,
      }
    );

    console.log(`✅ Published to Twitter for team ${team.id}:`, {
      draftId: content.id,
      teamId: team.id,
      platformPostIds: platformPostIds.length,
      postIds: platformPostIds.map((p: { postId: string }) => p.postId),
    });
  } else {
    // Log error if publish failed
    const error = createPublishError(
      publishResult?.error ||
        "Twitter publishing failed - no responses received",
      "TWITTER_PUBLISH_ERROR"
    );
    await publishedContentService.markAsPublishedWithError(
      content.id,
      team.id,
      error
    );
    console.log(`❌ Failed to publish to Twitter for team ${team.id}:`, error);
  }
}

// Log successful LinkedIn publishing
export async function logLinkedInPublish(
  content: Content,
  team: SelectedTeam,
  publishResult: StandardizedPublishResult
) {
  if (publishResult.success && publishResult.postIds) {
    const platformPostIds = publishResult.postIds.map((postId: string) =>
      createPlatformPostId(postId, {
        platform: "linkedin",
      })
    );

    await publishedContentService.markAsPublished(
      content.id,
      team.id,
      platformPostIds,
      new Date(),
      {
        totalPlatforms: 1,
        successfulPlatforms: 1,
        failedPlatforms: 0,
        totalParts: 1,
        publishedParts: 1,
        isComplete: true,
      }
    );

    console.log(`✅ Published to LinkedIn for team ${team.id}:`, {
      draftId: content.id,
      teamId: team.id,
      platformPostIds: platformPostIds.length,
      postIds: platformPostIds.map((p: { postId: string }) => p.postId),
    });
  } else {
    // Log error if publish failed
    const error = createPublishError(
      publishResult?.error || "LinkedIn publishing failed",
      "LINKEDIN_PUBLISH_ERROR"
    );
    await publishedContentService.markAsPublishedWithError(
      content.id,
      team.id,
      error
    );
    console.log(`❌ Failed to publish to LinkedIn for team ${team.id}:`, error);
  }
}

// Log successful TikTok publishing
export async function logTikTokPublish(
  content: Content,
  team: SelectedTeam,
  publishResult: StandardizedPublishResult
) {
  if (publishResult.success && publishResult.postIds) {
    const platformPostIds = publishResult.postIds.map((postId: string) =>
      createPlatformPostId(postId, {
        platform: "tiktok",
      })
    );

    await publishedContentService.markAsPublished(
      content.id,
      team.id,
      platformPostIds,
      new Date(),
      {
        totalPlatforms: 1,
        successfulPlatforms: 1,
        failedPlatforms: 0,
        totalParts: 1,
        publishedParts: 1,
        isComplete: true,
      }
    );

    console.log(`✅ Published to TikTok for team ${team.id}:`, {
      draftId: content.id,
      teamId: team.id,
      platformPostIds: platformPostIds.length,
      postIds: platformPostIds.map((p: { postId: string }) => p.postId),
    });
  } else {
    // Log error if publish failed
    const error = createPublishError(
      publishResult?.error || "TikTok publishing failed",
      "TIKTOK_PUBLISH_ERROR"
    );
    await publishedContentService.markAsPublishedWithError(
      content.id,
      team.id,
      error
    );
    console.log(`❌ Failed to publish to TikTok for team ${team.id}:`, error);
  }
}

// Log publishing error for any platform
export async function logPublishingError(
  content: Content,
  team: SelectedTeam,
  error: any
) {
  const publishError = createPublishError(
    error instanceof Error ? error.message : String(error),
    `${team.platform.toUpperCase()}_PUBLISH_ERROR`
  );

  try {
    await publishedContentService.markAsPublishedWithError(
      content.id,
      team.id,
      publishError
    );
    console.log(
      `❌ Publishing error for ${team.platform} team ${team.id}:`,
      publishError
    );
  } catch (logError) {
    console.error("Failed to log publishing error:", logError);
  }
}
