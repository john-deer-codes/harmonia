// src/types/drafts.ts - New Unified Content Model

import { DraftStatus } from "@prisma/client";

export const TWITTER_CHARACTER_STANDARD_LIMIT = 280; // Twitter default
export const TWITTER_CHARACTER_EXTENDED_LIMIT = 25000; // Twitter Blue
export const TIKTOK_CHARACTER_STANDARD_LIMIT = 2200; // TikTok default
export const LINKEDIN_CHARACTER_STANDARD_LIMIT = 3000; // LinkedIn default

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
  mediaContent?: { [postId: string]: string[] }; // Base64 encoded media content by post ID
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

// Content metadata
export interface ContentMetadata {
  title: string;
  createdAt: Date;
  lastEdited: Date;
  tags: Tag[];
  stats: ContentStats;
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
