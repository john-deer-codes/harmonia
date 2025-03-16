// src/errors/creator_slot_auction/errors.rs
use anchor_lang::prelude::*;

#[error_code]
pub enum SlotMarketplaceError {
    #[msg("You are not authorized to perform this action")]
    Unauthorized,

    #[msg("Auction has not started yet")]
    AuctionNotStarted,

    #[msg("Auction has already ended")]
    AuctionEnded,

    #[msg("Auction is not active")]
    AuctionNotActive,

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

    #[msg("Auction has not ended yet")]
    AuctionNotEnded,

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
