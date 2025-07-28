// src/types/publishing.ts - Publishing-related TypeScript interfaces

export interface PlatformPostId {
  platform: string; // 'twitter', 'linkedIn', 'instagram', 'tiktok', 'facebook', etc.
  postId: string; // Platform-specific post ID
  url?: string; // Direct link to the post
  publishedAt: Date; // When it was published on this platform
  metadata?: Record<string, any>; // Platform-specific metadata
  partIndex?: number; // For thread parts (0-based index)
  threadId?: string; // ID of the thread this part belongs to
}

export interface PublishError {
  error: string; // Error message
  timestamp: Date; // When the error occurred
  platform?: string; // Which platform failed (if applicable)
  retryCount?: number; // Number of retry attempts
  errorCode?: string; // Platform-specific error code
  details?: Record<string, any>; // Additional error details
  partIndex?: number; // For thread part errors
  errorType?: "thread_part_error" | "platform_error" | "general_error";
}

export interface ScheduleError {
  error: string; // Error message
  timestamp: Date; // When the error occurred
  retryCount?: number; // Number of retry attempts
  scheduleId?: string; // ID of the scheduled post
  details?: Record<string, any>; // Additional error details
  partIndex?: number; // For thread part scheduling errors
}

export interface PublishingMetadata {
  totalPlatforms: number; // Total number of platforms attempted
  successfulPlatforms: number; // Number of platforms that succeeded
  failedPlatforms: number; // Number of platforms that failed
  publishDuration?: number; // Time taken to publish in milliseconds
  retryAttempts?: number; // Total retry attempts across all platforms
  lastPublishedAt?: Date; // When it was last published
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

// Platform enum for type safety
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
  platform: string,
  postId: string,
  url?: string,
  metadata?: Record<string, any>
): PlatformPostId => ({
  platform,
  postId,
  url,
  publishedAt: new Date(),
  metadata,
});

export const createPublishError = (
  error: string,
  platform?: string,
  errorCode?: string,
  details?: Record<string, any>
): PublishError => ({
  error,
  timestamp: new Date(),
  platform,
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
  lastPublishedAt: new Date(),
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
  platform: string,
  postId: string,
  partIndex: number,
  threadId?: string,
  url?: string,
  metadata?: Record<string, any>
): PlatformPostId => ({
  platform,
  postId,
  url,
  publishedAt: new Date(),
  metadata,
  partIndex,
  threadId,
});

export const createThreadPartError = (
  error: string,
  partIndex: number,
  platform?: string,
  errorCode?: string,
  details?: Record<string, any>
): PublishError => ({
  error,
  timestamp: new Date(),
  platform,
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
  lastPublishedAt: new Date(),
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
