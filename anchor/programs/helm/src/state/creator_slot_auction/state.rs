// src/state.rs
use anchor_lang::prelude::*;

#[account]
pub struct PlatformConfig {
    pub authority: Pubkey, // Platform admin
    pub fee_basis_points: u16, // Platform fee (e.g., 200 = 2%)
    pub usdc_mint: Pubkey, // USDC token mint address
    pub authorized_fee_recipients: Vec<Pubkey>, // List of authorized fee recipients
    pub bump: u8, // PDA bump
}

#[account]
pub struct FeeVault {
    pub platform_config: Pubkey, // Reference to platform config
    pub bump: u8, // PDA bump
}

#[account]
pub struct ContentSlot {
    pub creator: Pubkey, // Slot creator
    pub slot_date: i64, // Unix timestamp of slot date
    pub slot_time: String, // Time (e.g., "15:00")
    pub expected_engagement: u16, // In basis points (e.g., 550 = 5.5%)
    pub max_revisions: u8, // Number of allowed revisions
    pub status: SlotStatus, // Current slot status
    pub bump: u8, // PDA bump
}

#[account]
pub struct SlotAuction {
    pub slot: Pubkey, // Content slot account
    pub creator: Pubkey, // Slot creator
    pub title: String, // Auction title
    pub description: String, // Auction description
    pub category: String, // Content category
    pub base_price: u64, // Minimum price in USDC (lamports)
    pub highest_bid: u64, // Current highest bid
    pub highest_bidder: Option<Pubkey>, // Current winning bidder
    pub bid_count: u32, // Number of bids placed
    pub starts_at: i64, // Auction start timestamp
    pub ends_at: i64, // Auction end timestamp
    pub status: AuctionStatus, // Current auction status
    pub escrow: Pubkey, // USDC token account for bids
    pub nft_required: bool, // Whether NFT gate is enabled
    pub nft_collection: Option<Pubkey>, // NFT collection address if gated
    pub bump: u8, // PDA bump
}

#[account]
pub struct Bid {
    pub auction: Pubkey, // Auction account
    pub bidder: Pubkey, // Bidder wallet address
    pub amount: u64, // Bid amount in USDC (lamports)
    pub timestamp: i64, // When bid was placed
    pub status: BidStatus, // Current bid status
    pub bump: u8, // PDA bump
}

#[account]
pub struct RevisionRequest {
    pub auction: Pubkey, // Auction account
    pub requester: Pubkey, // Who requested revision
    pub description: String, // Revision details
    pub status: RevisionStatus, // Current revision status
    pub requested_at: i64, // Request timestamp
    pub completed_at: Option<i64>, // Completion timestamp
    pub bump: u8, // PDA bump
}

// Enums
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum SlotStatus {
    Available,
    Auctioning,
    Sold,
    Completed,
    Cancelled,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum AuctionStatus {
    Created,
    Active,
    Ended,
    Completed,
    Cancelled,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum BidStatus {
    Active,
    Outbid,
    Won,
    Refunded,
    Cancelled,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum RevisionStatus {
    Pending,
    InProgress,
    Completed,
    Rejected,
}

// src/state.rs
#[account]
pub struct RevisionCounter {
    pub auction: Pubkey, // The auction this counter belongs to
    pub count: u8, // Current count of revisions made
    pub bump: u8, // PDA bump
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum DeliveryStatus {
    NotSubmitted,
    Submitted,
    Accepted,
    Rejected,
}

#[account]
pub struct ContentDelivery {
    pub auction: Pubkey, // The auction this delivery is for
    pub creator: Pubkey, // Content creator
    pub winner: Pubkey, // Auction winner
    pub content_uri: String, // URI/hash to content
    pub status: DeliveryStatus, // Current delivery status
    pub submitted_at: Option<i64>, // When content was submitted
    pub resolved_at: Option<i64>, // When delivery was accepted/rejected
    pub bump: u8, // PDA bump
}
