// src/events.rs
use anchor_lang::prelude::*;
use crate::state::{
    ContentStatus,
    AuctionStatus,
    BidStatus,
    SlotStatus,
    RevisionStatus,
    DeliveryStatus,
    PaymentStatus,
    CampaignStatus,
    DisputeStatus,
    DisputeInitiator,
    TransactionType,
    PayoutStatus,
};

// Twitter Account Events
#[event]
pub struct TwitterAccountRegistered {
    pub twitter_account: Pubkey,
    pub owner: Pubkey,
    pub twitter_id: String,
    pub twitter_handle: String,
    pub timestamp: i64,
}

#[event]
pub struct TwitterAccountVerified {
    pub twitter_account: Pubkey,
    pub timestamp: i64,
}

// Admin Management Events
#[event]
pub struct AdminAdded {
    pub twitter_account: Pubkey,
    pub admin: Pubkey,
    pub added_by: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct AdminRemoved {
    pub twitter_account: Pubkey,
    pub admin: Pubkey,
    pub removed_by: Pubkey,
    pub timestamp: i64,
}

// Creator Management Events
#[event]
pub struct CreatorAdded {
    pub twitter_account: Pubkey,
    pub creator: Pubkey,
    pub added_by: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct CreatorRemoved {
    pub twitter_account: Pubkey,
    pub creator: Pubkey,
    pub removed_by: Pubkey,
    pub timestamp: i64,
}

// Content Events
#[event]
pub struct ContentCreated {
    pub content: Pubkey,
    pub twitter_account: Pubkey,
    pub author: Pubkey,
    pub content_hash: [u8; 32],
    pub slot: Option<Pubkey>,
    pub timestamp: i64,
}

#[event]
pub struct ContentStatusChanged {
    pub content: Pubkey,
    pub old_status: ContentStatus,
    pub new_status: ContentStatus,
    pub changed_by: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct ContentApproved {
    pub content: Pubkey,
    pub approved_by: Pubkey,
    pub approval_count: u8,
    pub required_approvals: u8,
    pub timestamp: i64,
}

#[event]
pub struct ContentRejected {
    pub content: Pubkey,
    pub rejected_by: Pubkey,
    pub reason: String,
    pub timestamp: i64,
}

#[event]
pub struct ContentPublished {
    pub content: Pubkey,
    pub twitter_account: Pubkey,
    pub author: Pubkey,
    pub published_at: i64,
    pub timestamp: i64,
}


#[event]
pub struct SlotCreated {
    pub slot: Pubkey,
    pub twitter_account: Pubkey,
    pub owner: Pubkey,
    pub slot_time: i64,
    pub expected_engagement: u16,
    pub max_revisions: u8,
    pub timestamp: i64,
}

#[event]
pub struct SlotStatusChanged {
    pub slot: Pubkey,
    pub old_status: SlotStatus,
    pub new_status: SlotStatus,
    pub changed_by: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct SlotNFTMinted {
    pub slot: Pubkey,
    pub nft: Pubkey,
    pub mint: Pubkey,
    pub owner: Pubkey,
    pub timestamp: i64,
}

// Auction Events
#[event]
pub struct AuctionCreated {
    pub auction: Pubkey,
    pub slot: Pubkey,
    pub creator: Pubkey,
    pub title: String,
    pub base_price: u64,
    pub starts_at: i64,
    pub ends_at: i64,
    pub timestamp: i64,
}

#[event]
pub struct AuctionStatusChanged {
    pub auction: Pubkey,
    pub slot: Pubkey,
    pub old_status: AuctionStatus,
    pub new_status: AuctionStatus,
    pub changed_by: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct BidPlaced {
    pub auction: Pubkey,
    pub slot: Pubkey,
    pub bidder: Pubkey,
    pub amount: u64,
    pub fee_amount: u64,
    pub previous_bid: Option<Pubkey>,
    pub timestamp: i64,
}

#[event]
pub struct BidRefunded {
    pub auction: Pubkey,
    pub slot: Pubkey,
    pub bid: Pubkey,
    pub bidder: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}

#[event]
pub struct AuctionEnded {
    pub auction: Pubkey,
    pub slot: Pubkey,
    pub winner: Option<Pubkey>,
    pub winning_bid: u64,
    pub bid_count: u32,
    pub timestamp: i64,
}

// Revision Events
#[event]
pub struct RevisionRequested {
    pub revision: Pubkey,
    pub slot: Pubkey,
    pub auction: Pubkey,
    pub requester: Pubkey,
    pub content: Pubkey,
    pub revision_count: u8,
    pub max_revisions: u8,
    pub timestamp: i64,
}

#[event]
pub struct RevisionStatusChanged {
    pub revision: Pubkey,
    pub old_status: RevisionStatus,
    pub new_status: RevisionStatus,
    pub changed_by: Pubkey,
    pub timestamp: i64,
}

// Content Delivery Events
#[event]
pub struct ContentDelivered {
    pub delivery: Pubkey,
    pub slot: Pubkey,
    pub auction: Pubkey,
    pub creator: Pubkey,
    pub winner: Pubkey,
    pub content: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct DeliveryStatusChanged {
    pub delivery: Pubkey,
    pub old_status: DeliveryStatus,
    pub new_status: DeliveryStatus,
    pub changed_by: Pubkey,
    pub timestamp: i64,
}

// Campaign Events
#[event]
pub struct CampaignCreated {
    pub campaign: Pubkey,
    pub campaign_id: String,
    pub name: String,
    pub brand_wallet: Pubkey,
    pub start_date: i64,
    pub end_date: i64,
    pub timestamp: i64,
}

#[event]
pub struct CampaignStatusChanged {
    pub campaign: Pubkey,
    pub old_status: CampaignStatus,
    pub new_status: CampaignStatus,
    pub changed_by: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct CampaignEscrowInitialized {
    pub campaign: Pubkey,
    pub escrow: Pubkey,
    pub total_funds: u64,
    pub brand_wallet: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct CreatorAddedToCampaign {
    pub campaign: Pubkey,
    pub creator_id: String,
    pub creator_wallet: Pubkey,
    pub base_payment: u64,
    pub max_bonus: u64,
    pub timestamp: i64,
}

#[event]
pub struct SlotAddedToCampaign {
    pub campaign: Pubkey,
    pub slot: Pubkey,
    pub relationship_type: String,
    pub creator_payment: Option<Pubkey>,
    pub auction: Option<Pubkey>,
    pub timestamp: i64,
}

// Payment Events
#[event]
pub struct PaymentProcessed {
    pub payment_type: String,
    pub amount: u64,
    pub sender: Pubkey,
    pub recipient: Pubkey,
    pub campaign: Option<Pubkey>,
    pub slot: Option<Pubkey>,
    pub auction: Option<Pubkey>,
    pub timestamp: i64,
}

#[event]
pub struct CreatorPaymentStatusChanged {
    pub creator_payment: Pubkey,
    pub old_status: PaymentStatus,
    pub new_status: PaymentStatus,
    pub amount: u64,
    pub timestamp: i64,
}

#[event]
pub struct BasePaymentProcessed {
    pub creator_payment: Pubkey,
    pub campaign: Pubkey,
    pub creator_wallet: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}

#[event]
pub struct BonusPaymentProcessed {
    pub creator_payment: Pubkey,
    pub campaign: Pubkey,
    pub creator_wallet: Pubkey,
    pub bonus_amount: u64,
    pub total_bonus_paid: u64,
    pub max_bonus: u64,
    pub timestamp: i64,
}

#[event]
pub struct RemainingFundsReclaimed {
    pub campaign: Pubkey,
    pub brand_wallet: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}

// Dispute Events
#[event]
pub struct DisputeFiled {
    pub dispute: Pubkey,
    pub campaign: Pubkey,
    pub creator_id: String,
    pub dispute_id: String,
    pub initiated_by: DisputeInitiator,
    pub reason: String,
    pub timestamp: i64,
}

#[event]
pub struct DisputeResponseAdded {
    pub dispute: Pubkey,
    pub responder: Pubkey,
    pub responder_type: String,
    pub timestamp: i64,
}

#[event]
pub struct DisputeResolved {
    pub dispute: Pubkey,
    pub resolution: DisputeStatus,
    pub refund_amount: Option<u64>,
    pub refund_recipient: Option<Pubkey>,
    pub notes: String,
    pub timestamp: i64,
}

// Transaction Events
#[event]
pub struct TransactionRecorded {
    pub transaction: Pubkey,
    pub transaction_type: TransactionType,
    pub amount: u64,
    pub sender: Pubkey,
    pub recipient: Pubkey,
    pub campaign: Option<Pubkey>,
    pub slot: Option<Pubkey>,
    pub auction: Option<Pubkey>,
    pub dispute: Option<Pubkey>,
    pub timestamp: i64,
}

// Payout Events
#[event]
pub struct PayoutCreated {
    pub payout: Pubkey,
    pub creator: Pubkey,
    pub amount: u64,
    pub campaign: Option<Pubkey>,
    pub slot: Option<Pubkey>,
    pub auction: Option<Pubkey>,
    pub content_delivery: Option<Pubkey>,
    pub timestamp: i64,
}

#[event]
pub struct PayoutStatusChanged {
    pub payout: Pubkey,
    pub old_status: PayoutStatus,
    pub new_status: PayoutStatus,
    pub changed_by: Option<Pubkey>,
    pub timestamp: i64,
}

// Platform Events
#[event]
pub struct PlatformInitialized {
    pub platform_config: Pubkey,
    pub authority: Pubkey,
    pub fee_basis_points: u16,
    pub timestamp: i64,
}

#[event]
pub struct FeeCollected {
    pub fee_vault: Pubkey,
    pub amount: u64,
    pub from: Pubkey,
    pub source_type: String,
    pub source: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct FeeWithdrawn {
    pub fee_vault: Pubkey,
    pub amount: u64,
    pub recipient: Pubkey,
    pub authority: Pubkey,
    pub timestamp: i64,
}

#[event]
pub struct FeeRecipientChanged {
    pub platform_config: Pubkey,
    pub recipient: Pubkey,
    pub action: String,
    pub authority: Pubkey,
    pub timestamp: i64,
}

// Revenue and Spending Events
#[event]
pub struct CreatorRevenueUpdated {
    pub creator_revenue: Pubkey,
    pub creator: Pubkey,
    pub total_revenue: u64,
    pub campaign_revenue: u64,
    pub auction_revenue: u64,
    pub timestamp: i64,
}

#[event]
pub struct BrandSpendingUpdated {
    pub brand_spending: Pubkey,
    pub brand: Pubkey,
    pub total_spent: u64,
    pub campaign_spent: u64,
    pub auction_spent: u64,
    pub timestamp: i64,
}
