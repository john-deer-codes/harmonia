// /lib/db/schema.ts
import {
  Tweet,
  Thread,
  TaggedUser,
  ChecklistItem,
  DraftStatus,
} from "@/types/drafts";

export interface SharedDraft {
  id: string;
  draftId: string;
  draftType: "tweet" | "thread";
  createdAt: string;
  expiresAt: string;
  canComment: boolean;
  status: DraftStatus;
  creatorId: string;
  accessToken: string;
  authorName: string;
  authorHandle: string;
  authorProfileUrl?: string;
  shareState: "active" | "expired" | "revoked";
  // Auctioned Slot
  slotId?: string;
  auctionCreatorId?: string;
  auctionBuyerId?: string;

  // Brand Campaign slot
  campaignId?: string;
  campaignOwnerId?: string;
  campaignCreatorId?: string;

  // Team Id if for team approval
  teamId?: string;
}

export interface CommentMetadata {
  tweetId: string;
  highlightedContent: string;
  startOffset: number;
  endOffset: number;
}

export interface SharedDraftComment {
  id: string;
  sharedDraftId: string;
  content: string;
  authorId: string | null;
  authorName: string;
  authorProfileUrl?: string;
  createdAt: string;
  position?: number;
  metadata: CommentMetadata;
  resolved: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
  parentCommentId?: string;
}

export interface DraftTweet extends Omit<Tweet, "createdAt"> {
  createdAt: string;
  userId: string;
  updatedAt: string;
  teamId?: string; // Add teamId
  isSubmitted?: boolean; // Add submission status
  approvalId?: string;
  approvedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  checklist?: ChecklistItem[];
  slotId?: string;
}

export interface DraftThread extends Omit<Thread, "createdAt"> {
  createdAt: string;
  userId: string;
  updatedAt: string;
  teamId?: string; // Add teamId
  isSubmitted?: boolean; // Add submission status
  approvalId?: string;
  approvedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  checklist?: ChecklistItem[];
  slotId?: string;
}

export interface UserTokens {
  userId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  username: string;
  name: string;
  profileImageUrl?: string;
}

// Interface for token data joined from the database
export interface TokenData {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  userId: string;
}

export interface ScheduledTweet {
  id: string;
  content: string;
  media?: {
    mediaIds: string[];
    taggedUsers?: { [mediaId: string]: TaggedUser[] };
    descriptions?: { [mediaId: string]: string };
  };
  scheduledFor: string;
  threadId?: string;
  position?: number;
  status: "scheduled" | "published" | "failed";
  createdAt: string;
  error?: string;
  userId: string;
  teamId?: string;
  userTokens?: TokenData;
  slotId?: string;
}

export interface ScheduledThread {
  id: string;
  tweetIds: string[];
  scheduledFor: string;
  status: "scheduled" | "published" | "failed";
  createdAt: string;
  error?: string;
  userId: string;
  teamId?: string;
  userTokens?: TokenData; // Added for joined data from database
  slotId?: string;
}

export interface SharedDraftInfo {
  id: string;
  accessToken: string;
  canComment: boolean;
  expiresAt: string;
  shareState: "active" | "expired" | "revoked";
}

export interface ContentApproval {
  id: string;
  contentType: "tweet" | "thread";
  contentId: string;
  blockchainId: string;
  submittedAt: string;
  status: DraftStatus;
  requiredApprovals: number;
  currentApprovals: number;
  approvers?: string[]; // JSON serialized array of public keys
  rejectionReason?: string;
  transactionSignature?: string;
}

export interface TeamInvite {
  id: string;
  teamId: string;
  email: string;
  role: "admin" | "creator";
  status: "pending" | "accepted" | "expired" | "revoked";
  token: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt?: string;
  createdBy: string; // User ID who created the invite
}
