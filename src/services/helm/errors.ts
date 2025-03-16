// File: src//services/helm/errors.ts
import { HelmError } from "./types";
import { AnchorError } from "@coral-xyz/anchor";

const ERROR_MESSAGES: Record<HelmError, string> = {
  // Campaign and payment errors
  [HelmError.InsufficientFunds]: "Insufficient funds in escrow",
  [HelmError.PaymentAlreadyProcessed]: "Payment already processed",
  [HelmError.BasePaymentNotProcessed]: "Base payment not processed yet",
  [HelmError.InvalidCreatorTokenAccount]: "Invalid creator token account",
  [HelmError.InvalidBrandTokenAccount]: "Invalid brand token account",
  [HelmError.BonusExceedsMaximum]: "Bonus amount exceeds maximum",
  [HelmError.NoFundsToReclaim]: "No funds to reclaim",
  [HelmError.CalculationError]: "Calculation error",
  [HelmError.InsufficientFundsForRefund]: "Insufficient funds for refund",
  [HelmError.CampaignAlreadyExists]: "Campaign already exists",
  [HelmError.CampaignNotActive]: "Campaign is not active",
  [HelmError.CampaignNotCompleted]: "Campaign is not completed",
  [HelmError.CampaignHashMismatch]: "Campaign hash mismatch",
  [HelmError.InvalidCampaignStatus]: "Invalid campaign status",

  // Dispute related errors
  [HelmError.DisputeNotInFiledState]: "Dispute is not in FILED state",
  [HelmError.DisputeNotUnderReview]: "Dispute is not under review",
  [HelmError.InvalidResolution]: "Invalid resolution type",
  [HelmError.InvalidBrandWallet]: "Invalid brand wallet",
  [HelmError.InvalidCreatorWallet]: "Invalid creator wallet",

  // Twitter account errors
  [HelmError.TwitterAccountNotVerified]: "Twitter account must be verified first",
  [HelmError.AlreadyVerified]: "Twitter account is already verified",
  [HelmError.InvalidTwitterHandle]: "The provided Twitter handle is invalid",
  [HelmError.InvalidTwitterId]: "The provided Twitter ID is invalid",
  [HelmError.InvalidTwitterAccount]: "Invalid Twitter account",

  // Content errors
  [HelmError.InvalidContentStatus]: "Invalid content status for this operation",
  [HelmError.ContentInTerminalState]: "Content is in a terminal state and cannot be modified",
  [HelmError.ContentNotActive]: "Content is not active",
  [HelmError.InvalidStateTransition]: "Invalid state transition requested",
  [HelmError.AlreadySubmitted]: "Content has already been submitted for approval",
  [HelmError.AlreadyApproved]: "Content has already been approved by this admin",
  [HelmError.InsufficientApprovals]: "Not enough approvals to proceed",
  [HelmError.InvalidRequiredApprovals]: "Invalid number of required approvals",
  [HelmError.InvalidContentHash]: "Invalid content hash",
  [HelmError.ContentTooLong]: "Content exceeds maximum length",
  [HelmError.ThreadTooLong]: "Thread exceeds maximum length",
  [HelmError.TooManyRequests]: "Too many requests, please try again later",

  // Admin and creator management errors
  [HelmError.AdminAlreadyExists]: "This admin already exists",
  [HelmError.AdminDoesNotExist]: "Admin not found",
  [HelmError.CannotRemoveLastAdmin]: "Cannot remove the last admin",
  [HelmError.MaxAdminsReached]: "Maximum number of admins reached",
  [HelmError.CreatorAlreadyExists]: "This creator already exists",
  [HelmError.CreatorDoesNotExist]: "Creator not found",
  [HelmError.MaxCreatorsReached]: "Maximum number of creators reached",

  // Scheduling errors
  [HelmError.InvalidScheduleTime]: "Invalid scheduling time",
  [HelmError.ScheduleTimeRequired]: "Schedule time is required",
  [HelmError.ScheduleTimeInPast]: "Cannot schedule content in the past",

  // Access and authorization errors
  [HelmError.Unauthorized]: "Not authorized to perform this action",

  // Auction and slot errors
  [HelmError.AuctionNotStarted]: "Auction has not started yet",
  [HelmError.AuctionEnded]: "Auction has already ended",
  [HelmError.AuctionNotActive]: "Auction is not active",
  [HelmError.AuctionNotEnded]: "Auction has not ended yet",
  [HelmError.BidTooLow]: "Bid is too low",
  [HelmError.MaxRevisionsReached]: "Maximum number of revisions already used",
  [HelmError.NftRequirementNotMet]: "Required NFT not owned by bidder",
  [HelmError.SlotNotAvailable]: "Slot is not available",
  [HelmError.InvalidTimeframe]: "Invalid auction timeframe",
  [HelmError.CannotCancelWithBids]: "Cannot cancel auction with active bids",
  [HelmError.RevisionNotPending]: "Revision not pending",
  [HelmError.BidAlreadyRefunded]: "Bid already refunded",

  // Platform and fee errors
  [HelmError.InvalidFeeBasisPoints]: "Invalid fee basis points",
  [HelmError.InsufficientBalance]: "Insufficient token balance",
  [HelmError.InvalidTokenAccount]: "Invalid token account",
  [HelmError.UnauthorizedRecipient]: "Recipient not authorized to receive fees",
  [HelmError.NoAuthorizedRecipients]: "No authorized fee recipients provided"
};

export class HelmErrorHandler {
  /**
   * Parse program error into user-friendly message
   */
  static parseError(error: any): string {
    if (error instanceof AnchorError) {
      const code = error.error.errorCode.number;
      return ERROR_MESSAGES[code as HelmError] || error.message;
    }
    
    // Handle other types of errors
    if (error.message) {
      // Check if error message contains a program error code
      const errorCodeMatch = error.message.match(/0x[0-9a-fA-F]+/);
      if (errorCodeMatch) {
        const code = parseInt(errorCodeMatch[0]);
        return ERROR_MESSAGES[code as HelmError] || error.message;
      }
    }
    
    return error.message || "An unknown error occurred";
  }

  /**
   * Check if error is a specific program error
   */
  static isError(error: any, code: HelmError): boolean {
    if (error instanceof AnchorError) {
      return error.error.errorCode.number === code;
    }
    return false;
  }

  /**
   * Format transaction error for logging
   */
  static formatTransactionError(error: any): {
    message: string;
    code?: number;
    details?: any;
  } {
    return {
      message: this.parseError(error),
      code: error instanceof AnchorError ? error.error.errorCode.number : undefined,
      details: error instanceof AnchorError ? error.error : error,
    };
  }
}