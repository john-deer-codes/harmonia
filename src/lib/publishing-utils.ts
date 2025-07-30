// src/lib/publishing-utils.ts - Publishing utility functions

import { Content, SelectedTeam } from "@/types/drafts";
import { createPlatformPostId, createPublishError, StandardizedPublishResult } from "@/types/publishing";
import { publishedContentService } from "@/lib/db/services";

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
