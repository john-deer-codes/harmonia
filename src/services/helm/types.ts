// File: src//services/helm/types.ts

import { PublicKey } from "@solana/web3.js";
// lol
// Content Status Types
export enum ContentStatus {
  Draft = "draft",
  PendingApproval = "pendingApproval",
  Approved = "approved",
  Rejected = "rejected",
  Published = "published",
  Failed = "failed",
  Canceled = "canceled",
}

// Content Types
export type ContentType =
  | {
      tweet: {};
    }
  | {
      thread: {
        tweetCount: number;
      };
    };

// Twitter Account Types
export interface TwitterAccount {
  owner: PublicKey;
  twitterId: string;
  twitterHandle: string;
  requiredApprovals: number;
  isVerified: boolean;
  createdAt: number;
  bump: number;
}

// Admin List Types
export interface AdminList {
  twitterAccount: PublicKey;
  admins: PublicKey[];
  authority: PublicKey;
  bump: number;
}

// Creator List Types
export interface CreatorList {
  twitterAccount: PublicKey;
  creators: PublicKey[];
  authority: PublicKey;
  bump: number;
}

// Content Interface
export interface Content {
  twitterAccount: PublicKey;
  author: PublicKey;
  contentType: ContentType;
  contentHash: number[];
  scheduledFor: number | null;
  status: ContentStatus;
  approvals: PublicKey[];
  rejectionReason: string | null;
  failureReason: string | null;
  createdAt: number;
  updatedAt: number;
  bump: number;
}

// Auction Status Types
export enum AuctionStatus {
  Created = 0,
  Active = 1,
  Ended = 2,
  Completed = 3,
  Cancelled = 4
}

// Bid Status Types
export enum BidStatus {
  Active = 0,
  Outbid = 1,
  Won = 2,
  Refunded = 3,
  Cancelled = 4
}

// Slot Status Types
export enum SlotStatus {
  Available = 0,
  Auctioning = 1,
  Sold = 2,
  Completed = 3,
  Cancelled = 4
}

// Delivery Status Types
export enum DeliveryStatus {
  NotSubmitted = 0,
  Submitted = 1,
  Accepted = 2,
  Rejected = 3
}

// Revision Status Types
export enum RevisionStatus {
  Pending = 0,
  InProgress = 1,
  Completed = 2,
  Rejected = 3
}

// Campaign Status Types
export enum CampaignStatus {
  Created = 0,
  Active = 1,
  Completed = 2,
  Cancelled = 3
}

// Dispute Status Types
export enum DisputeStatus {
  Filed = 0,
  Response = 1,
  UnderReview = 2,
  Resolved = 3
}

// Dispute Resolution Types
export enum DisputeResolution {
  BrandRefund = 0,
  CreatorCompensation = 1,
  NoAction = 2
}

// Dispute Initiator Types
export enum DisputeInitiator {
  Brand = 0,
  Creator = 1
}

// Payment Status Types
export enum PaymentStatus {
  Pending = 0,
  BasePaymentPaid = 1,
  BonusPaid = 2,
  FullyPaid = 3,
  Disputed = 4
}

// Delivery Action Types
export enum DeliveryAction {
  Accept = 0,
  Reject = 1
}

// Recipient Action Types
export enum RecipientAction {
  Add = 0,
  Remove = 1
}

// Content Slot Interface
export interface ContentSlot {
  creator: PublicKey;
  slotDate: number;
  slotTime: string;
  expectedEngagement: number;
  maxRevisions: number;
  status: SlotStatus;
  bump: number;
}

// Slot Auction Interface
export interface SlotAuction {
  slot: PublicKey;
  creator: PublicKey;
  title: string;
  description: string;
  category: string;
  basePrice: number;
  highestBid: number;
  highestBidder: PublicKey | null;
  bidCount: number;
  startsAt: number;
  endsAt: number;
  status: AuctionStatus;
  escrow: PublicKey;
  nftRequired: boolean;
  nftCollection: PublicKey | null;
  bump: number;
}

// Bid Interface
export interface Bid {
  auction: PublicKey;
  bidder: PublicKey;
  amount: number;
  timestamp: number;
  status: BidStatus;
  bump: number;
}

// Content Delivery Interface
export interface ContentDelivery {
  auction: PublicKey;
  creator: PublicKey;
  winner: PublicKey;
  contentUri: string;
  status: DeliveryStatus;
  submittedAt: number | null;
  resolvedAt: number | null;
  bump: number;
}

// Revision Counter Interface
export interface RevisionCounter {
  auction: PublicKey;
  count: number;
  bump: number;
}

// Revision Request Interface
export interface RevisionRequest {
  auction: PublicKey;
  requester: PublicKey;
  description: string;
  status: RevisionStatus;
  requestedAt: number;
  completedAt: number | null;
  bump: number;
}

// Campaign Interface
export interface Campaign {
  campaignId: string;
  configHash: string;
  brandWallet: PublicKey;
  creationTimestamp: number;
  status: CampaignStatus;
  bump: number;
}

// Campaign Escrow Interface
export interface CampaignEscrow {
  campaignId: string;
  totalFunds: number;
  brandWallet: PublicKey;
  remainingFunds: number;
  creationTimestamp: number;
  bump: number;
}

// Creator Payment Interface
export interface CreatorPayment {
  campaignId: string;
  creatorId: string;
  creatorWallet: PublicKey;
  basePaymentAmount: number;
  basePaymentPaid: boolean;
  maxBonusAmount: number;
  bonusPaidAmount: number;
  paymentStatus: PaymentStatus;
  bump: number;
}

// Dispute Interface
export interface Dispute {
  campaignId: string;
  creatorId: string;
  disputeId: string;
  brandWallet: PublicKey;
  creatorWallet: PublicKey;
  initiatedBy: DisputeInitiator;
  status: DisputeStatus;
  brandEvidence: string;
  creatorEvidence: string;
  creationTimestamp: number;
  bump: number;
}

// Platform Config Interface
export interface PlatformConfig {
  authority: PublicKey;
  feeBasisPoints: number;
  usdcMint: PublicKey;
  authorizedFeeRecipients: PublicKey[];
  bump: number;
}

// Fee Vault Interface
export interface FeeVault {
  platformConfig: PublicKey;
  bump: number;
}

// Program Error Codes
export enum HelmError {
  // Campaign and payment errors (6000-6018)
  InsufficientFunds = 6000,
  PaymentAlreadyProcessed = 6001,
  BasePaymentNotProcessed = 6002,
  InvalidCreatorTokenAccount = 6003,
  InvalidBrandTokenAccount = 6004,
  BonusExceedsMaximum = 6005,
  NoFundsToReclaim = 6006,
  CalculationError = 6007,
  InsufficientFundsForRefund = 6008,
  CampaignAlreadyExists = 6009,
  CampaignNotActive = 6010,
  CampaignNotCompleted = 6011,
  CampaignHashMismatch = 6012,
  InvalidCampaignStatus = 6013,

  // Dispute related errors (6014-6018)
  DisputeNotInFiledState = 6014,
  DisputeNotUnderReview = 6015,
  InvalidResolution = 6016,
  InvalidBrandWallet = 6017,
  InvalidCreatorWallet = 6018,

  // Twitter account errors (6019-6023)
  TwitterAccountNotVerified = 6019,
  AlreadyVerified = 6020,
  InvalidTwitterHandle = 6021,
  InvalidTwitterId = 6022,
  InvalidTwitterAccount = 6023,

  // Content errors (6024-6031)
  InvalidContentStatus = 6024,
  ContentInTerminalState = 6025,
  ContentNotActive = 6026,
  InvalidStateTransition = 6027,
  AlreadySubmitted = 6028,
  AlreadyApproved = 6029,
  InsufficientApprovals = 6030,
  InvalidRequiredApprovals = 6031,

  // Admin and creator management errors (6032-6038)
  AdminAlreadyExists = 6032,
  AdminDoesNotExist = 6033,
  CannotRemoveLastAdmin = 6034,
  MaxAdminsReached = 6035,
  CreatorAlreadyExists = 6036,
  CreatorDoesNotExist = 6037,
  MaxCreatorsReached = 6038,

  // Scheduling errors (6039-6041)
  InvalidScheduleTime = 6039,
  ScheduleTimeRequired = 6040,
  ScheduleTimeInPast = 6041,

  // Access and authorization errors (6042)
  Unauthorized = 6042,

  // Content format errors (6043-6045)
  InvalidContentHash = 6043,
  ContentTooLong = 6044,
  ThreadTooLong = 6045,

  // Rate limiting (6046)
  TooManyRequests = 6046,

  // Auction and slot errors (6047-6061)
  AuctionNotStarted = 6047,
  AuctionEnded = 6048,
  AuctionNotActive = 6049,
  AuctionNotEnded = 6050,
  BidTooLow = 6051,
  MaxRevisionsReached = 6052,
  NftRequirementNotMet = 6053,
  SlotNotAvailable = 6054,
  InvalidTimeframe = 6055,
  CannotCancelWithBids = 6056,
  InvalidFeeBasisPoints = 6057,
  InsufficientBalance = 6058,
  InvalidTokenAccount = 6059,
  RevisionNotPending = 6060,
  BidAlreadyRefunded = 6061,

  // Platform and fee errors (6062-6063)
  UnauthorizedRecipient = 6062,
  NoAuthorizedRecipients = 6063
}