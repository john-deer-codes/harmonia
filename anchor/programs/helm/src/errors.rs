use anchor_lang::prelude::*;

#[error_code]
pub enum HelmError {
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
    #[msg("Calculation error")]
    CalculationError,
    #[msg("Insufficient funds for refund")]
    InsufficientFundsForRefund,

    // Campaign Errors
    #[msg("Campaign already exists")]
    CampaignAlreadyExists,
    #[msg("Campaign is not active")]
    CampaignNotActive,
    #[msg("Campaign is not completed")]
    CampaignNotCompleted,
    #[msg("Campaign hash mismatch")]
    CampaignHashMismatch,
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

    // Twitter Account Errors
    #[msg("Twitter account not verified")]
    TwitterAccountNotVerified,
    #[msg("Twitter account already verified")]
    AlreadyVerified,
    #[msg("Invalid Twitter handle format")]
    InvalidTwitterHandle,
    #[msg("Invalid Twitter ID format")]
    InvalidTwitterId,
    #[msg("Invalid Twitter account")]
    InvalidTwitterAccount,

    // Content Status Errors
    #[msg("Invalid content status for operation")]
    InvalidContentStatus,
    #[msg("Content is in terminal state")]
    ContentInTerminalState,
    #[msg("Content not active")]
    ContentNotActive,
    #[msg("Invalid state transition")]
    InvalidStateTransition,
    #[msg("Content already submitted for approval")]
    AlreadySubmitted,

    // Approval Errors
    #[msg("Content already approved by this admin")]
    AlreadyApproved,
    #[msg("Insufficient approvals")]
    InsufficientApprovals,
    #[msg("Invalid minimum required approvals")]
    InvalidRequiredApprovals,

    // Admin Management Errors
    #[msg("Admin already exists")]
    AdminAlreadyExists,
    #[msg("Admin does not exist")]
    AdminDoesNotExist,
    #[msg("Cannot remove last admin")]
    CannotRemoveLastAdmin,
    #[msg("Maximum number of admins reached")]
    MaxAdminsReached,

    // Creator Management Errors
    #[msg("Creator already exists")]
    CreatorAlreadyExists,
    #[msg("Creator does not exist")]
    CreatorDoesNotExist,
    #[msg("Maximum number of creators reached")]
    MaxCreatorsReached,

    // Schedule Errors
    #[msg("Invalid scheduling time")]
    InvalidScheduleTime,
    #[msg("Schedule time required")]
    ScheduleTimeRequired,
    #[msg("Schedule time in past")]
    ScheduleTimeInPast,

    // Authorization Errors
    #[msg("Not authorized")]
    Unauthorized,

    // Validation Errors
    #[msg("Invalid content hash")]
    InvalidContentHash,
    #[msg("Content too long")]
    ContentTooLong,
    #[msg("Thread too long")]
    ThreadTooLong,

    // Rate Limiting
    #[msg("Too many requests")]
    TooManyRequests,

    // Auction Errors
    #[msg("Auction has not started yet")]
    AuctionNotStarted,
    #[msg("Auction has already ended")]
    AuctionEnded,
    #[msg("Auction is not active")]
    AuctionNotActive,
    #[msg("Auction has not ended yet")]
    AuctionNotEnded,
    #[msg("Bid is too low")]
    BidTooLow,
    #[msg("Maximum number of revisions already used")]
    MaxRevisionsReached,
    #[msg("Required NFT not owned by bidder")]
    NftRequirementNotMet,
    #[msg("Slot is not available")]
    SlotNotAvailable,
    #[msg("Invalid auction timeframe")]
    InvalidTimeframe,
    #[msg("Cannot cancel auction with active bids")]
    CannotCancelWithBids,
    #[msg("Invalid fee basis points")]
    InvalidFeeBasisPoints,
    #[msg("Insufficient token balance")]
    InsufficientBalance,
    #[msg("Invalid token account")]
    InvalidTokenAccount,
    #[msg("Revision not pending")]
    RevisionNotPending,
    #[msg("Bid already refunded")]
    BidAlreadyRefunded,
    #[msg("Recipient not authorized to receive fees")]
    UnauthorizedRecipient,
    #[msg("No authorized fee recipients provided")]
    NoAuthorizedRecipients,
}
