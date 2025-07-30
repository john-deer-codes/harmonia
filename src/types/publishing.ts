// src/types/publishing.ts - Publishing-related TypeScript interfaces

import { publishedContentService } from "@/lib/db/services";
import { Content, SelectedTeam } from "./drafts";

export interface PlatformPostId {
  postId: string; // Platform-specific post ID
  publishedAt: Date; // When it was published on this platform
  metadata?: Record<string, any>; // Platform-specific metadata
  partIndex?: number; // For thread parts (0-based index)
  threadId?: string; // ID of the thread this part belongs to
}

export interface PublishError {
  error: string; // Error message
  timestamp: Date; // When the error occurred
  retryCount?: number; // Number of retry attempts
  errorCode?: string; // Platform-specific error code
  details?: Record<string, any>; // Additional error details
  partIndex?: number; // For thread part errors
  errorType?:
    | "thread_part_error"
    | "platform_error"
    | "general_error"
    | "schedule_error";
}

// ScheduleError is now merged into PublishError with errorType discriminator
// Use PublishError with errorType: "schedule_error" for scheduling errors

export interface PublishingMetadata {
  totalPlatforms: number; // Total number of platforms attempted
  successfulPlatforms: number; // Number of platforms that succeeded
  failedPlatforms: number; // Number of platforms that failed
  publishDuration?: number; // Time taken to publish in milliseconds
  retryAttempts?: number; // Total retry attempts across all platforms
  publishingStrategy?: "all_at_once" | "sequential" | "parallel"; // How platforms were published

  // Thread-specific fields
  totalParts?: number; // Total number of parts in the thread
  publishedParts?: number; // Number of parts successfully published
  failedParts?: number; // Number of parts that failed to publish
  isComplete?: boolean; // Whether the entire thread is complete
  completedAt?: Date; // When the thread was completed
  lastPartUpdatedAt?: Date; // When the last part was updated
  lastPartAddedAt?: Date; // When the last part was added
  lastErrorAt?: Date; // When the last error occurred
}

export interface PublishingResult {
  success: boolean;
  platformPostIds: PlatformPostId[];
  errors: PublishError[];
  metadata: PublishingMetadata;
  publishedAt: Date;
}

// Standardized publishing result interface for all platforms
export interface StandardizedPublishResult {
  success: boolean;
  postIds?: string[]; // Array of post IDs (Twitter can be a thread, others use first index)
  error?: string;
}

export interface PublishingOptions {
  platforms: string[]; // Which platforms to publish to
  strategy?: "all_at_once" | "sequential" | "parallel";
  retryOnFailure?: boolean;
  maxRetries?: number;
  delayBetweenRetries?: number; // milliseconds
  timeout?: number; // milliseconds
}

// Platform-specific post data
export interface TwitterPostData {
  tweetId: string;
  url: string;
  replyToTweetId?: string;
  quotedTweetId?: string;
  mediaIds?: string[];
}

export interface LinkedInPostData {
  postId: string;
  url: string;
  articleId?: string;
  mediaIds?: string[];
}

export interface InstagramPostData {
  postId: string;
  url: string;
  mediaIds?: string[];
  isStory?: boolean;
  isReel?: boolean;
}

export interface TikTokPostData {
  videoId: string;
  url: string;
  description?: string;
  hashtags?: string[];
}

export interface FacebookPostData {
  postId: string;
  url: string;
  mediaIds?: string[];
  isStory?: boolean;
}

// Union type for platform-specific data
export type PlatformPostData =
  | TwitterPostData
  | LinkedInPostData
  | InstagramPostData
  | TikTokPostData
  | FacebookPostData;

// Extended PlatformPostId with platform-specific data
export interface ExtendedPlatformPostId extends PlatformPostId {
  platformData?: PlatformPostData;
}

// Publishing status enum
export enum PublishingStatus {
  PENDING = "pending",
  PUBLISHING = "publishing",
  PUBLISHED = "published",
  FAILED = "failed",
  CANCELLED = "cancelled",
  SCHEDULED = "scheduled",
}

// Platform enum for type safety (unused - kept for future use)
export enum Platform {
  TWITTER = "twitter",
  LINKEDIN = "linkedIn",
  INSTAGRAM = "instagram",
  TIKTOK = "tiktok",
  FACEBOOK = "facebook",
  YOUTUBE = "youtube",
  BLUESKY = "bluesky",
  MASTODON = "mastodon",
  THREADS = "threads",
}

// Helper functions for creating publishing objects
export const createPlatformPostId = (
  postId: string,
  metadata?: Record<string, any>
): PlatformPostId => ({
  postId,
  publishedAt: new Date(),
  metadata,
});

export const createPublishError = (
  error: string,
  errorCode?: string,
  details?: Record<string, any>
): PublishError => ({
  error,
  timestamp: new Date(),
  errorCode,
  retryCount: 0,
  details,
});

export const createPublishingMetadata = (
  totalPlatforms: number,
  successfulPlatforms: number,
  failedPlatforms: number,
  publishDuration?: number,
  retryAttempts?: number
): PublishingMetadata => ({
  totalPlatforms,
  successfulPlatforms,
  failedPlatforms,
  publishDuration,
  retryAttempts,
});

export const createPublishingResult = (
  success: boolean,
  platformPostIds: PlatformPostId[],
  errors: PublishError[],
  metadata: PublishingMetadata
): PublishingResult => ({
  success,
  platformPostIds,
  errors,
  metadata,
  publishedAt: new Date(),
});

// Thread-specific helper functions
export const createThreadPartPostId = (
  postId: string,
  partIndex: number,
  threadId?: string,
  metadata?: Record<string, any>
): PlatformPostId => ({
  postId,
  publishedAt: new Date(),
  metadata,
  partIndex,
  threadId,
});

export const createThreadPartError = (
  error: string,
  partIndex: number,
  errorCode?: string,
  details?: Record<string, any>
): PublishError => ({
  error,
  timestamp: new Date(),
  errorCode,
  retryCount: 0,
  details,
  partIndex,
  errorType: "thread_part_error",
});

export const createThreadMetadata = (
  totalParts: number,
  publishedParts: number = 0,
  failedParts: number = 0,
  isComplete: boolean = false
): PublishingMetadata => ({
  totalPlatforms: 0,
  successfulPlatforms: 0,
  failedPlatforms: 0,
  totalParts,
  publishedParts,
  failedParts,
  isComplete,
});

export const createThreadPublishingResult = (
  success: boolean,
  platformPostIds: PlatformPostId[],
  errors: PublishError[],
  totalParts: number,
  publishedParts: number,
  failedParts: number
): PublishingResult => ({
  success,
  platformPostIds,
  errors,
  metadata: createThreadMetadata(
    totalParts,
    publishedParts,
    failedParts,
    publishedParts === totalParts
  ),
  publishedAt: new Date(),
});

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
