// src/constants.rs
use anchor_lang::prelude::*;

// Program Authority - controls system operations and fee management
pub const SERVICE_AUTHORITY: Pubkey = pubkey!("harmjb4zeSp6WAfYnCZrUsmn7gFPzgFjWMJcjwYPq6K");
pub const VERIFICATION_AUTHORITY: Pubkey = pubkey!("harmjb4zeSp6WAfYnCZrUsmn7gFPzgFjWMJcjwYPq6K");
pub const DISPUTE_RESOLUTION_AUTHORITY: Pubkey = pubkey!(
    "harmjb4zeSp6WAfYnCZrUsmn7gFPzgFjWMJcjwYPq6K"
);

// Account Sizes and Limits
pub const MAX_ADMINS: usize = 10;
pub const MAX_CREATORS: usize = 10;
pub const MAX_TWITTER_ID_LENGTH: usize = 64;
pub const MAX_TWITTER_HANDLE_LENGTH: usize = 32;
pub const MAX_REJECTION_REASON_LENGTH: usize = 256;
pub const MAX_FAILURE_REASON_LENGTH: usize = 256;
pub const MIN_REQUIRED_APPROVALS: u8 = 1;
pub const MAX_REQUIRED_APPROVALS: u8 = 10;
pub const MAX_THREAD_LENGTH: u8 = 50; // Maximum number of tweets in a thread
pub const MAX_CONTENT_URI_LENGTH: usize = 256;
pub const MAX_SLOT_TAGS: usize = 5;
pub const MAX_TAG_LENGTH: usize = 32;

// Time Constants (in seconds)
pub const MIN_SCHEDULE_DELAY: i64 = 300; // 5 minutes minimum delay for scheduling
pub const MAX_SCHEDULE_DELAY: i64 = 30 * 24 * 60 * 60; // 30 days maximum scheduling window
pub const MIN_AUCTION_DURATION: i64 = 300; // 5 minutes minimum auction duration
pub const MAX_AUCTION_DURATION: i64 = 14 * 24 * 60 * 60; // 14 days maximum auction duration
pub const MIN_CAMPAIGN_DURATION: i64 = 24 * 60 * 60; // 1 day minimum campaign duration
pub const MAX_CAMPAIGN_DURATION: i64 = 365 * 24 * 60 * 60; // 1 year maximum campaign duration

// Fee Constants
pub const DEFAULT_FEE_BASIS_POINTS: u16 = 250; // 2.5% default platform fee
pub const MIN_FEE_BASIS_POINTS: u16 = 0; // 0% minimum fee
pub const MAX_FEE_BASIS_POINTS: u16 = 1000; // 10% maximum fee
pub const MIN_BID_INCREMENT_PERCENT: u8 = 5; // 5% minimum bid increment

// Default Values
pub const DEFAULT_REQUIRED_APPROVALS: u8 = 3;
pub const DEFAULT_MAX_REVISIONS: u8 = 3;

// PDA Seeds
pub const TWITTER_ACCOUNT_SEED: &[u8] = b"twitter-account";
pub const ADMIN_LIST_SEED: &[u8] = b"admin-list";
pub const CREATOR_LIST_SEED: &[u8] = b"creator-list";
pub const CONTENT_SEED: &[u8] = b"content";
pub const CONTENT_METRICS_SEED: &[u8] = b"content-metrics";
pub const CONTENT_SLOT_SEED: &[u8] = b"content-slot";
pub const SLOT_NFT_SEED: &[u8] = b"slot-nft";
pub const SLOT_AUCTION_SEED: &[u8] = b"slot-auction";
pub const BID_SEED: &[u8] = b"bid";
pub const REVISION_SEED: &[u8] = b"revision";
pub const REVISION_COUNTER_SEED: &[u8] = b"revision-counter";
pub const CONTENT_DELIVERY_SEED: &[u8] = b"content-delivery";
pub const PLATFORM_CONFIG_SEED: &[u8] = b"platform-config";
pub const FEE_VAULT_SEED: &[u8] = b"fee-vault";
pub const CAMPAIGN_SEED: &[u8] = b"campaign";
pub const CAMPAIGN_ESCROW_SEED: &[u8] = b"campaign-escrow";
pub const CREATOR_PAYMENT_SEED: &[u8] = b"creator-payment";
pub const CAMPAIGN_SLOT_SEED: &[u8] = b"campaign-slot";
pub const DISPUTE_SEED: &[u8] = b"dispute";
pub const PAYMENT_TRANSACTION_SEED: &[u8] = b"payment-transaction";
pub const CREATOR_REVENUE_SEED: &[u8] = b"creator-revenue";
pub const BRAND_SPENDING_SEED: &[u8] = b"brand-spending";
pub const USER_PROFILE_SEED: &[u8] = b"user-profile";
pub const ESCROW_TOKEN_ACCOUNT_SEED: &[u8] = b"escrow-token-account";

// Standard Space Calculations
pub const ANCHOR_DISCRIMINATOR_SIZE: usize = 8;
pub const PUBKEY_SIZE: usize = 32;
pub const BOOL_SIZE: usize = 1;
pub const U8_SIZE: usize = 1;
pub const U16_SIZE: usize = 2;
pub const U32_SIZE: usize = 4;
pub const U64_SIZE: usize = 8;
pub const I64_SIZE: usize = 8;
pub const OPTION_SIZE: usize = 1; // Just the tag

// Additional space for common components
pub const PUBKEY_VECTOR_SIZE: usize = 4 + PUBKEY_SIZE * MAX_ADMINS; // Length prefix + max items
pub const STRING_SIZE: fn(usize) -> usize = |max_len| 4 + max_len; // Length prefix + max chars
pub const OPTION_I64_SIZE: usize = OPTION_SIZE + I64_SIZE;
pub const OPTION_PUBKEY_SIZE: usize = OPTION_SIZE + PUBKEY_SIZE;

// Token Constants
pub const USDC_TOKEN_DECIMALS: u8 = 6;
