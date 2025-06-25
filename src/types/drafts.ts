// src/types/drafts.ts - New Unified Content Model

export type DraftStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "scheduled"
  | "published";

// Platform-agnostic post content
export interface ContentPost {
  id: string;
  content: string;
  media?: {
    mediaIds?: string[];
    urls?: string[];
    descriptions?: { [mediaId: string]: string };
    taggedUsers?: { [mediaId: string]: any[] };
  };
  metadata?: any; // Platform-specific metadata
  position: number; // Position in content sequence
}

// Unified content model - everything is a "post" now
export interface Content {
  id: string;
  socialAccountId: string;
  provider: string; // 'twitter', 'linkedin', 'tiktok', etc.
  posts: ContentPost[]; // Array of posts in the content
  status: DraftStatus;
  slotId?: string;
  tags: string[];
  campaignId?: string;
  teamId?: string;
  scheduledFor?: Date;
  requiresApproval: boolean;
  approvedAt?: Date;
  approvedBy?: string;
  rejectedAt?: Date;
  rejectionReason?: string;
  checklist?: ChecklistItem[];
  metadata?: any;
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
