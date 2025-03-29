// src/errors.rs
use anchor_lang::prelude::*;

#[error_code]
pub enum HelmError {
    // General Errors
    #[msg("Not authorized")]
    Unauthorized,
    #[msg("Calculation error or overflow")]
    CalculationError,

    // Account Management Errors
    #[msg("Twitter account not verified")]
    TwitterAccountNotVerified,
    #[msg("Twitter account already verified")]
    TwitterAccountAlreadyVerified,
    #[msg("Invalid Twitter handle format")]
    InvalidTwitterHandle,
    #[msg("Invalid Twitter ID format")]
    InvalidTwitterId,
    #[msg("Invalid Twitter account")]
    InvalidTwitterAccount,

    // Admin Management Errors
    #[msg("Admin already exists")]
    AdminAlreadyExists,
    #[msg("Admin does not exist")]
    AdminDoesNotExist,
    #[msg("Cannot remove last admin")]
    CannotRemoveLastAdmin,
    #[msg("Maximum number of admins reached")]
    MaxAdminsReached,
    #[msg("Invalid required approvals")]
    InvalidRequiredApprovals,

    // Creator Management Errors
    #[msg("Creator already exists")]
    CreatorAlreadyExists,
    #[msg("Creator does not exist")]
    CreatorDoesNotExist,
    #[msg("Maximum number of creators reached")]
    MaxCreatorsReached,
    #[msg("Invalid creator ID")]
    InvalidCreatorId,

    // Content Errors
    #[msg("Invalid content status for operation")]
    InvalidContentStatus,
    #[msg("Content already approved by this admin")]
    AlreadyApproved,
    #[msg("Content is in terminal state")]
    ContentInTerminalState,
    #[msg("Invalid state transition")]
    InvalidStateTransition,
    #[msg("Insufficient approvals")]
    InsufficientApprovals,
    #[msg("Invalid content hash")]
    InvalidContentHash,
    #[msg("Content too long")]
    ContentTooLong,
    #[msg("Thread too long")]
    ThreadTooLong,

    // Scheduling Errors
    #[msg("Invalid scheduling time")]
    InvalidScheduleTime,
    #[msg("Schedule time required")]
    ScheduleTimeRequired,
    #[msg("Schedule time in past")]
    ScheduleTimeInPast,

    // Slot Errors
    #[msg("Slot not available")]
    SlotNotAvailable,
    #[msg("Invalid slot status")]
    InvalidSlotStatus,
    #[msg("Slot time in past")]
    SlotTimeInPast,
    #[msg("Invalid slot time format")]
    InvalidSlotTime,
    #[msg("Slot not auctioning")]
    SlotNotAuctioning,
    #[msg("Slot not sold")]
    SlotNotSold,

    // Auction Errors
    #[msg("Auction has not started yet")]
    AuctionNotStarted,
    #[msg("Auction has already started")]
    AuctionAlreadyStarted,
    #[msg("Auction has already ended")]
    AuctionEnded,
    #[msg("Auction is not active")]
    AuctionNotActive,
    #[msg("Auction has not ended yet")]
    AuctionNotEnded,
    #[msg("Bid is too low")]
    BidTooLow,
    #[msg("Invalid auction parameters")]
    InvalidAuctionParameters,
    #[msg("Invalid auction status")]
    InvalidAuctionStatus,
    #[msg("Cannot cancel auction")]
    CannotCancelAuction,
    #[msg("Invalid timeframe")]
    InvalidTimeframe,
    #[msg("Invalid fee basis points")]
    InvalidFeeBasisPoints,
    #[msg("Invalid bid status")]
    InvalidBidStatus,

    // Revision Errors
    #[msg("Maximum number of revisions already used")]
    MaxRevisionsReached,
    #[msg("Revision not pending")]
    RevisionNotPending,
    #[msg("Revision not in progress")]
    RevisionNotInProgress,
    #[msg("Invalid revision description")]
    InvalidRevisionDescription,
    #[msg("Invalid revision number")]
    InvalidRevisionNumber,

    // Delivery Errors
    #[msg("Invalid delivery status")]
    InvalidDeliveryStatus,

    // Payment Errors
    #[msg("Insufficient funds in escrow")]
    InsufficientFunds,
    #[msg("Payment already processed")]
    PaymentAlreadyProcessed,
    #[msg("Base payment not processed yet")]
    BasePaymentNotProcessed,
    #[msg("Invalid creator token account")]
    InvalidCreatorTokenAccount,
    #[msg("Invalid brand token account")]
    InvalidBrandTokenAccount,
    #[msg("Bonus amount exceeds maximum")]
    BonusExceedsMaximum,
    #[msg("No funds to reclaim")]
    NoFundsToReclaim,
    #[msg("Insufficient funds for refund")]
    InsufficientFundsForRefund,
    #[msg("Recipient not authorized to receive fees")]
    UnauthorizedRecipient,
    #[msg("No authorized fee recipients provided")]
    NoAuthorizedRecipients,
    #[msg("Bid already refunded")]
    BidAlreadyRefunded,
    #[msg("Insufficient token balance")]
    InsufficientBalance,
    #[msg("Invalid token account")]
    InvalidTokenAccount,
    #[msg("Invalid payout status")]
    InvalidPayoutStatus,
    #[msg("Invalid payout amount")]
    InvalidPayoutAmount,

    // NFT Errors
    #[msg("Required NFT not owned by bidder")]
    NftRequirementNotMet,

    // Campaign Errors
    #[msg("Campaign already exists")]
    CampaignAlreadyExists,
    #[msg("Campaign is not active")]
    CampaignNotActive,
    #[msg("Campaign already completed")]
    CampaignAlreadyCompleted,
    #[msg("Campaign already cancelled")]
    CampaignAlreadyCancelled,
    #[msg("Campaign hash mismatch")]
    CampaignHashMismatch,
    #[msg("Invalid campaign parameters")]
    InvalidCampaignParameters,
    #[msg("Invalid campaign status")]
    InvalidCampaignStatus,

    // Dispute Errors
    #[msg("Dispute is not in FILED state")]
    DisputeNotInFiledState,
    #[msg("Dispute is not under review")]
    DisputeNotUnderReview,
    #[msg("Invalid resolution type")]
    InvalidResolution,
    #[msg("Invalid brand wallet")]
    InvalidBrandWallet,
    #[msg("Invalid creator wallet")]
    InvalidCreatorWallet,
    #[msg("Invalid dispute ID")]
    InvalidDisputeId,

    // Rate Limiting
    #[msg("Too many requests")]
    TooManyRequests,
}
