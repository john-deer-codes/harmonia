// src/types/drafts.ts - New Unified Content Model

import { DraftStatus } from "@prisma/client";
import {
  IconBrandX,
  IconBrandLinkedin,
  IconBrandInstagram,
  IconBrandTiktok,
  IconBrandFacebook,
} from "@tabler/icons-react";

export type PlatformKey =
  | "twitter"
  | "instagram"
  | "facebook"
  | "linkedIn"
  | "tiktok"
  | "youtube"
  | "bluesky"
  | "mastodon"
  | "threads";

// Define role hierarchy enum since we can't import from Prisma
export enum TeamRole {
  owner = "owner",
  manager = "manager",
  admin = "admin",
  editor = "editor",
  reviewer = "reviewer",
  creator = "creator",
  viewer = "viewer",
}

export interface TweetMedia {
  mediaIds?: string[];
  urls?: string[];
  descriptions?: { [mediaId: string]: string };
  taggedUsers?: { [mediaId: string]: any[] };
}

// Platform-agnostic post content
export interface ContentPost {
  id: string;
  content: string;
  media?: TweetMedia;
  metadata?: any; // Platform-specific metadata
  position: number; // Position in content sequence
}

export interface ContentProvider {
  twitter?: ContentPost[];
  linkedIn?: ContentPost[];
  tiktok?: ContentPost[];
  youtube?: ContentPost[];
  bluesky?: ContentPost[];
  mastodon?: ContentPost[];
  threads?: ContentPost[];
  instagram?: ContentPost[];
  facebook?: ContentPost[];
}

export interface SelectedTeam {
  id: string;
  platform: PlatformKey;
}

export interface ContentMetadata {
  replyToTweetId?: string;
  // Scheduling/cross-posting settings
  staggerSettings?: {
    enabled: boolean;
    intervalType: "minutes" | "hours" | "days";
    intervalValue: number;
    randomizeOffset: boolean;
    maxOffset: number;
    startImmediately?: boolean;
  };
  autoRTSettings?: {
    enabled: boolean;
    retweets: Array<{
      id: number;
      type: "hours" | "days-hours" | "days-time";
      value?: number;
      days?: number;
      hours?: number;
      time?: string;
      label: string;
      preview: string;
    }>;
  };
  crossPostingSettings?: {
    enabled: boolean;
    selectedTeams: Array<SelectedTeam>;
  };
  autoPlugSettings?: {
    enabled: boolean;
    selectedTeams: Array<SelectedTeam>;
  };
  autoDMSettings?: {
    enabled: boolean;
    selectedTeams: Array<SelectedTeam>;
  };
  // Core metadata fields
  title: string;
  createdAt: Date;
  lastEdited: Date;
  tags: Tag[];
  stats: ContentStats;
}

export interface MediaContent {
  [mediaId: string]: string;
}

// Unified content model - everything is a "post" now
export interface Content {
  id: string;
  socialAccountId: string;
  groupId?: string; // The id of the group of posts (to link post accross platforms)
  posts: ContentProvider; // Array of posts in the content
  status: DraftStatus;
  slotId?: string;
  teamSlotId?: string;
  tags: string[];
  campaignId?: string;
  teamId?: string;
  scheduledFor?: Date;
  scheduledAt?: Date;
  requiresApproval: boolean;
  checklist?: ChecklistItem[];
  metadata?: ContentMetadata;
  mediaContent?: MediaContent; // Base64 encoded media content by post ID
  createdAt: Date;
  updatedAt: Date;
  lastSaved?: string;
}

// Content with author information
export interface ContentWithAuthor extends Content {
  author?: {
    socialAccount: {
      id: string;
      provider: string;
      username: string | null;
      displayName: string | null;
      profileImageUrl: string | null;
      alias: string | null;
    };
    user: {
      name: string;
    };
  };
}

// Supporting types
export interface TaggedUser {
  id: string;
  username: string;
  name: string;
  profileImageUrl?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
}

export interface Tag {
  id: string;
  name: string;
  color?: string;
  emoji?: string;
}

// Editor props
export interface UnifiedTweetComposerProps {
  draftId: string | null;
  draftType: "content" | null;
}

// Content data structure
export interface ContentData {
  content: Content;
  posts: ContentPost[];
}

// Sidebar content props
export interface SidebarContentProps {
  posts: ContentPost[];
  selectedPostId: string | null;
  setSelectedPostId: (id: string | null) => void;
}

// Content stats
export interface ContentStats {
  wordCount: number;
  characterCount: number;
  readingTime: string;
  postCount: number;
}

// Comment system
export interface CommentMetadata {
  postId: string;
  highlightedContent: string;
  startOffset: number;
  endOffset: number;
}

export interface Comment {
  id: string;
  content: string;
  authorName: string;
  authorId?: string;
  authorProfileUrl?: string;
  createdAt: string;
  position?: number;
  metadata?: CommentMetadata;
  resolved?: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
  parentCommentId?: string;
}

export interface DraftResponse {
  content: Content;
  comments: Comment[];
  canComment: boolean;
  expiresAt: string;
  author: {
    id: string;
    name: string;
    handle: string;
    profileUrl?: string;
  };
}

// Media storage types
export interface StoredMedia {
  id: string;
  data: string; // base64 encoded file data
  type: string; // mime type
  lastModified: string;
}

export const platformIcons = {
  twitter: IconBrandX,
  linkedIn: IconBrandLinkedin,
  instagram: IconBrandInstagram,
  tiktok: IconBrandTiktok,
  facebook: IconBrandFacebook,
  default: IconBrandX,
};

export const platformColors = {
  twitter: "text-blue-400",
  linkedIn: "text-blue-600",
  instagram: "text-pink-500",
  tiktok: "text-purple-500",
  default: "text-neutral-400",
};

export const TWITTER_CHARACTER_STANDARD_LIMIT = 280; // Twitter default
export const TWITTER_CHARACTER_EXTENDED_LIMIT = 25000; // Twitter Blue
export const TIKTOK_CHARACTER_STANDARD_LIMIT = 2200; // TikTok default
export const LINKEDIN_CHARACTER_STANDARD_LIMIT = 3000; // LinkedIn default

// Media limits for each platform
export const TWITTER_MEDIA_LIMIT = 4; // Twitter allows up to 4 media items per tweet
export const INSTAGRAM_MEDIA_LIMIT = 10; // Instagram allows up to 10 media items per post
export const FACEBOOK_MEDIA_LIMIT = 10; // Facebook allows up to 10 media items per post
export const LINKEDIN_MEDIA_LIMIT = 9; // LinkedIn allows up to 9 images per post
export const LINKEDIN_VIDEO_LIMIT = 1; // LinkedIn allows 1 video per post
// TikTok: 1 video OR up to 35 images per post (2024/2025)
export const TIKTOK_IMAGE_LIMIT = 35; // TikTok allows up to 35 images per carousel post
export const TIKTOK_VIDEO_LIMIT = 1; // TikTok allows 1 video per post
export const YOUTUBE_MEDIA_LIMIT = 1; // YouTube allows 1 video per post
export const BLUESKY_MEDIA_LIMIT = 4; // Bluesky allows up to 4 media items per post
export const MASTODON_MEDIA_LIMIT = 4; // Mastodon allows up to 4 media items per post
export const THREADS_MEDIA_LIMIT = 10; // Threads allows up to 10 media items per post

// Media size limits (in bytes)
export const TWITTER_MEDIA_SIZE_LIMIT = 5 * 1024 * 1024; // 5MB per media file
export const LINKEDIN_MEDIA_SIZE_LIMIT = 200 * 1024 * 1024; // 200MB per media file
export const INSTAGRAM_MEDIA_SIZE_LIMIT = 100 * 1024 * 1024; // 100MB per media file
export const FACEBOOK_MEDIA_SIZE_LIMIT = 100 * 1024 * 1024; // 100MB per media file
export const YOUTUBE_MEDIA_SIZE_LIMIT = 256 * 1024 * 1024; // 256MB per media file
export const BLUESKY_MEDIA_SIZE_LIMIT = 5 * 1024 * 1024; // 5MB per media file
export const MASTODON_MEDIA_SIZE_LIMIT = 40 * 1024 * 1024; // 40MB per media file
export const TIKTOK_MEDIA_SIZE_LIMIT = 287 * 1024 * 1024; // 287MB per video file
export const THREADS_MEDIA_SIZE_LIMIT = 8 * 1024 * 1024; // 8MB per media file

// Video duration limits (in seconds)
export const TWITTER_VIDEO_DURATION_LIMIT = 140; // 2 minutes 20 seconds
export const LINKEDIN_VIDEO_DURATION_LIMIT = 600; // 10 minutes
export const INSTAGRAM_VIDEO_DURATION_LIMIT = 60; // 1 minute
export const FACEBOOK_VIDEO_DURATION_LIMIT = 240; // 4 minutes
export const YOUTUBE_VIDEO_DURATION_LIMIT = 43200; // 12 hours
export const BLUESKY_VIDEO_DURATION_LIMIT = 300; // 5 minutes
export const MASTODON_VIDEO_DURATION_LIMIT = 300; // 5 minutes
export const TIKTOK_VIDEO_DURATION_LIMIT = 600; // 10 minutes (API maximum)
export const THREADS_VIDEO_DURATION_LIMIT = 60; // 1 minute

// Helper function to get platform-specific media limits
export const getPlatformMediaLimits = (platform: PlatformKey) => {
  const limits = {
    twitter: {
      maxFiles: TWITTER_MEDIA_LIMIT,
      maxFileSize: TWITTER_MEDIA_SIZE_LIMIT,
      videoDuration: TWITTER_VIDEO_DURATION_LIMIT,
      characterLimit: TWITTER_CHARACTER_STANDARD_LIMIT,
      allowedTypes: ['image/', 'video/'],
    },
    linkedIn: {
      maxFiles: LINKEDIN_MEDIA_LIMIT,
      videoCount: LINKEDIN_VIDEO_LIMIT,
      maxFileSize: LINKEDIN_MEDIA_SIZE_LIMIT,
      videoDuration: LINKEDIN_VIDEO_DURATION_LIMIT,
      characterLimit: LINKEDIN_CHARACTER_STANDARD_LIMIT,
      allowedTypes: ['image/', 'video/'],
    },
    tiktok: {
      imageCount: TIKTOK_IMAGE_LIMIT,
      videoCount: TIKTOK_VIDEO_LIMIT,
      maxFileSize: TIKTOK_MEDIA_SIZE_LIMIT,
      videoDuration: TIKTOK_VIDEO_DURATION_LIMIT,
      characterLimit: TIKTOK_CHARACTER_STANDARD_LIMIT,
      allowedTypes: ['image/', 'video/'],
    },
    instagram: {
      maxFiles: INSTAGRAM_MEDIA_LIMIT,
      maxFileSize: INSTAGRAM_MEDIA_SIZE_LIMIT,
      videoDuration: INSTAGRAM_VIDEO_DURATION_LIMIT,
      characterLimit: 2200, // Instagram character limit
      allowedTypes: ['image/', 'video/'],
    },
    facebook: {
      maxFiles: FACEBOOK_MEDIA_LIMIT,
      maxFileSize: FACEBOOK_MEDIA_SIZE_LIMIT,
      videoDuration: FACEBOOK_VIDEO_DURATION_LIMIT,
      characterLimit: 63206, // Facebook character limit
      allowedTypes: ['image/', 'video/'],
    },
    youtube: {
      maxFiles: YOUTUBE_MEDIA_LIMIT,
      maxFileSize: YOUTUBE_MEDIA_SIZE_LIMIT,
      videoDuration: YOUTUBE_VIDEO_DURATION_LIMIT,
      characterLimit: 5000, // YouTube description character limit
      allowedTypes: ['video/'],
    },
    bluesky: {
      maxFiles: BLUESKY_MEDIA_LIMIT,
      maxFileSize: BLUESKY_MEDIA_SIZE_LIMIT,
      videoDuration: BLUESKY_VIDEO_DURATION_LIMIT,
      characterLimit: 300, // Bluesky character limit
      allowedTypes: ['image/', 'video/'],
    },
    mastodon: {
      maxFiles: MASTODON_MEDIA_LIMIT,
      maxFileSize: MASTODON_MEDIA_SIZE_LIMIT,
      videoDuration: MASTODON_VIDEO_DURATION_LIMIT,
      characterLimit: 500, // Mastodon character limit
      allowedTypes: ['image/', 'video/'],
    },
    threads: {
      maxFiles: THREADS_MEDIA_LIMIT,
      maxFileSize: THREADS_MEDIA_SIZE_LIMIT,
      videoDuration: THREADS_VIDEO_DURATION_LIMIT,
      characterLimit: 500, // Threads character limit
      allowedTypes: ['image/', 'video/'],
    },
  };

  return limits[platform] || limits.twitter; // Default to Twitter limits
};

// TikTok-specific media validation: either 1 video OR up to 35 images, not both
export function isValidTiktokMedia(mediaFiles: { type: string }[]): boolean {
  if (!mediaFiles || mediaFiles.length === 0) return true;
  const images = mediaFiles.filter((f) => f.type.startsWith("image/"));
  const videos = mediaFiles.filter((f) => f.type.startsWith("video/"));
  if (videos.length > 0) {
    // Only 1 video allowed, and no images
    return videos.length === 1 && images.length === 0;
  } else {
    // Up to 35 images allowed, no videos
    return images.length > 0 && images.length <= TIKTOK_IMAGE_LIMIT;
  }
}

// LinkedIn-specific media validation: either 1 video OR up to 9 images, not both
export function isValidLinkedInMedia(mediaFiles: { type: string }[]): boolean {
  if (!mediaFiles || mediaFiles.length === 0) return true;
  const images = mediaFiles.filter((f) => f.type.startsWith("image/"));
  const videos = mediaFiles.filter((f) => f.type.startsWith("video/"));
  if (videos.length > 0) {
    // Only 1 video allowed, and no images
    return videos.length === 1 && images.length === 0;
  } else {
    // Up to 9 images allowed, no videos
    return images.length > 0 && images.length <= LINKEDIN_MEDIA_LIMIT;
  }
}
