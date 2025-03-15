// File: src/state/campaign.rs

use anchor_lang::prelude::*;

// Campaign account to store campaign verification data
#[account]
pub struct Campaign {
    pub campaign_id: String, // Matches off-chain database ID
    pub config_hash: String, // SHA-256 hash of campaign config as a string
    pub brand_wallet: Pubkey, // Wallet of campaign creator
    pub creation_timestamp: i64, // When campaign was created
    pub status: u8, // Active (1), Paused (2), or Completed (3)
    pub bump: u8, // PDA bump
}

// Campaign Escrow account to manage campaign funds
#[account]
pub struct CampaignEscrow {
    pub campaign_id: String, // Campaign ID (reference to Campaign)
    pub total_funds: u64, // USDC amount in lamports
    pub brand_wallet: Pubkey, // Brand wallet address
    pub remaining_funds: u64, // Remaining funds
    pub creation_timestamp: i64, // Creation timestamp
    pub bump: u8, // PDA bump
}

// Creator Payment account to track payments to creators
#[account]
pub struct CreatorPayment {
    pub campaign_id: String, // Campaign ID
    pub creator_id: String, // Creator ID
    pub creator_wallet: Pubkey, // Creator wallet address
    pub base_payment_amount: u64, // Base payment amount
    pub base_payment_paid: bool, // Whether base payment has been paid
    pub max_bonus_amount: u64, // Maximum bonus amount
    pub bonus_paid_amount: u64, // Total bonus paid so far
    pub payment_status: u8, // Status: pending (0), base_paid (1), bonus_paid (2), completed (3)
    pub bump: u8, // PDA bump
}

// Constants for campaign status
pub mod campaign_status {
    pub const ACTIVE: u8 = 1;
    pub const PAUSED: u8 = 2;
    pub const COMPLETED: u8 = 3;
}

// Constants for payment status
pub mod payment_status {
    pub const PENDING: u8 = 0;
    pub const BASE_PAID: u8 = 1;
    pub const BONUS_PAID: u8 = 2;
    pub const COMPLETED: u8 = 3;
}

// Dispute account to track dispute information
#[account]
pub struct Dispute {
    pub campaign_id: String, // Campaign ID
    pub creator_id: String, // Creator ID
    pub dispute_id: String, // Unique dispute ID
    pub brand_wallet: Pubkey, // Brand wallet address
    pub creator_wallet: Pubkey, // Creator wallet address
    pub initiated_by: u8, // 0 for brand, 1 for creator
    pub status: u8, // Status of the dispute
    pub brand_evidence: String, // Brand evidence/statement
    pub creator_evidence: String, // Creator evidence/statement
    pub creation_timestamp: i64, // When dispute was created
    pub bump: u8, // PDA bump
}

// Constants for dispute status
pub mod dispute_status {
    pub const FILED: u8 = 0;
    pub const UNDER_REVIEW: u8 = 1;
    pub const RESOLVED_BRAND_FAVOR: u8 = 2;
    pub const RESOLVED_CREATOR_FAVOR: u8 = 3;
    pub const RESOLVED_SPLIT: u8 = 4;
}
