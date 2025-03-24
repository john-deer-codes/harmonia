// src/lib.rs
use anchor_lang::prelude::*;

pub mod state;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod constants;

use crate::state::*;
use crate::instructions::*;

declare_id!("D9nBEe6FjDwub19rBUPUsThMqgBYF4aGCNaYBVcGr2zf");

#[program]
pub mod helm {
    use super::*;

    /// Initializes the platform configuration
    pub fn initialize_platform(
        ctx: Context<InitializePlatform>,
        fee_basis_points: u16,
        min_auction_duration: u32,
        max_auction_duration: u32,
        min_bid_increment: u8
    ) -> Result<()> {
        instructions::platform::initialize_platform(
            ctx,
            fee_basis_points,
            min_auction_duration,
            max_auction_duration,
            min_bid_increment
        )
    }

    // Twitter Account Management Instructions

    /// Registers a new Twitter account with the platform
    pub fn register_twitter_account(
        ctx: Context<RegisterTwitterAccount>,
        twitter_id: String,
        twitter_handle: String,
        required_approvals: u8
    ) -> Result<()> {
        instructions::twitter_account::register_twitter_account(
            ctx,
            twitter_id,
            twitter_handle,
            required_approvals
        )
    }

    /// Verifies a registered Twitter account
    pub fn verify_twitter_account(ctx: Context<VerifyTwitterAccount>) -> Result<()> {
        instructions::twitter_account::verify_twitter_account(ctx)
    }

    /// Adds an admin to a Twitter account
    pub fn add_admin(ctx: Context<ManageAdmin>, admin: Pubkey) -> Result<()> {
        instructions::twitter_account::add_admin(ctx, admin)
    }

    /// Removes an admin from a Twitter account
    pub fn remove_admin(ctx: Context<ManageAdmin>, admin: Pubkey) -> Result<()> {
        instructions::twitter_account::remove_admin(ctx, admin)
    }

    /// Adds a creator to a Twitter account
    pub fn add_creator(ctx: Context<ManageCreator>, creator: Pubkey) -> Result<()> {
        instructions::twitter_account::add_creator(ctx, creator)
    }

    /// Removes a creator from a Twitter account
    pub fn remove_creator(ctx: Context<ManageCreator>, creator: Pubkey) -> Result<()> {
        instructions::twitter_account::remove_creator(ctx, creator)
    }

    /// Updates the required approvals for a Twitter account
    pub fn update_required_approvals(
        ctx: Context<UpdateTwitterAccount>,
        new_required_approvals: u8
    ) -> Result<()> {
        instructions::twitter_account::update_required_approvals(ctx, new_required_approvals)
    }

    // Content Management Instructions

    /// Creates new content for a Twitter account
    pub fn create_content(
        ctx: Context<CreateContent>,
        content_type: ContentType,
        content_hash: [u8; 32],
        content_uri: String,
        scheduled_for: Option<i64>
    ) -> Result<()> {
        instructions::content::create_content(
            ctx,
            content_type,
            content_hash,
            content_uri,
            scheduled_for
        )
    }

    /// Submits content for approval
    pub fn submit_content_for_approval(ctx: Context<ContentAction>) -> Result<()> {
        instructions::content::submit_content_for_approval(ctx)
    }

    /// Approves content
    pub fn approve_content(ctx: Context<ContentAction>) -> Result<()> {
        instructions::content::approve_content(ctx)
    }

    /// Rejects content with a reason
    pub fn reject_content(ctx: Context<ContentAction>, reason: String) -> Result<()> {
        instructions::content::reject_content(ctx, reason)
    }

    /// Cancels content
    pub fn cancel_content(ctx: Context<ContentAction>) -> Result<()> {
        instructions::content::cancel_content(ctx)
    }

    /// Publishes approved content
    pub fn publish_content(ctx: Context<PublishContent>) -> Result<()> {
        instructions::content::publish_content(ctx)
    }

    /// Updates metrics for published content
    pub fn update_content_metrics(
        ctx: Context<UpdateContentMetrics>,
        likes: u32,
        retweets: u32,
        replies: u32,
        quotes: u32,
        impressions: u32
    ) -> Result<()> {
        instructions::content::update_content_metrics(
            ctx,
            likes,
            retweets,
            replies,
            quotes,
            impressions
        )
    }

    // Slot and Auction Instructions

    /// Creates a new content slot
    pub fn create_slot(
        ctx: Context<CreateSlot>,
        slot_time: i64,
        expected_engagement: u16,
        max_revisions: u8,
        historical_engagement: Option<u32>
    ) -> Result<()> {
        instructions::slot_auction::create_slot(
            ctx,
            slot_time,
            expected_engagement,
            max_revisions,
            historical_engagement
        )
    }

    /// Mints an NFT representing a content slot
    pub fn mint_slot_nft(
        ctx: Context<MintSlotNFT>,
        metadata_uri: String,
        name: String,
        symbol: String
    ) -> Result<()> {
        instructions::slot_auction::mint_slot_nft(ctx, metadata_uri, name, symbol)
    }

    /// Creates an auction for a content slot
    pub fn create_auction(
        ctx: Context<CreateAuction>,
        title: String,
        description: String,
        category: String,
        base_price: u64,
        starts_at: i64,
        ends_at: i64,
        nft_required: bool,
        nft_collection: Option<Pubkey>
    ) -> Result<()> {
        instructions::slot_auction::create_auction(
            ctx,
            title,
            description,
            category,
            base_price,
            starts_at,
            ends_at,
            nft_required,
            nft_collection
        )
    }

    /// Activates an auction
    pub fn activate_auction(ctx: Context<ActivateAuction>) -> Result<()> {
        instructions::slot_auction::activate_auction(ctx)
    }

    /// Places a bid on an auction
    pub fn place_bid(ctx: Context<PlaceBid>, amount: u64) -> Result<()> {
        instructions::slot_auction::place_bid(ctx, amount)
    }

    /// Ends an auction
    pub fn end_auction(ctx: Context<EndAuction>) -> Result<()> {
        instructions::slot_auction::end_auction(ctx)
    }

    /// Cancels an auction
    pub fn cancel_auction(ctx: Context<CancelAuction>) -> Result<()> {
        instructions::slot_auction::cancel_auction(ctx)
    }

    /// Refunds a bid
    pub fn refund_bid(ctx: Context<RefundBid>) -> Result<()> {
        instructions::slot_auction::refund_bid(ctx)
    }

    /// Requests a revision for delivered content
    pub fn request_revision(
        ctx: Context<RequestRevision>,
        description: String,
        revision_number: u8
    ) -> Result<()> {
        instructions::slot_auction::request_revision(ctx, description, revision_number)
    }
    // pub fn request_revision(ctx: Context<RequestRevision>, description: String) -> Result<()> {
    //     instructions::slot_auction::request_revision(ctx, description)
    // }

    /// Completes a revision request
    pub fn complete_revision(ctx: Context<CompleteRevision>) -> Result<()> {
        instructions::slot_auction::complete_revision(ctx)
    }

    /// Delivers content for a slot
    pub fn deliver_content(ctx: Context<DeliverContent>) -> Result<()> {
        instructions::slot_auction::deliver_content(ctx)
    }

    /// Confirms or rejects delivered content
    pub fn confirm_delivery(ctx: Context<ConfirmDelivery>, accept: bool) -> Result<()> {
        instructions::slot_auction::confirm_delivery(ctx, accept)
    }

    // Campaign and Payment Instructions

    /// Creates a new campaign with initialized escrow
    pub fn create_campaign_with_escrow(
        ctx: Context<CreateCampaignWithEscrow>,
        campaign_id: String,
        config_hash: String,
        start_date: i64,
        end_date: i64,
        total_budget: u64
    ) -> Result<()> {
        instructions::campaign::create_campaign_with_escrow(
            ctx,
            campaign_id,
            config_hash,
            start_date,
            end_date,
            total_budget
        )
    }

    /// Updates the status of a campaign
    pub fn update_campaign_status(
        ctx: Context<UpdateCampaign>,
        new_status: CampaignStatus
    ) -> Result<()> {
        instructions::campaign::update_campaign_status(ctx, new_status)
    }

    /// Verifies a campaign configuration hash
    pub fn verify_campaign(
        ctx: Context<VerifyCampaign>,
        config_hash_to_verify: String
    ) -> Result<()> {
        instructions::campaign::verify_campaign(ctx, config_hash_to_verify)
    }

    /// Adds a creator to a campaign
    pub fn add_creator_to_campaign(
        ctx: Context<AddCreatorToCampaign>,
        creator_id: String,
        base_payment: u64,
        max_bonus: u64
    ) -> Result<()> {
        instructions::campaign::add_creator_to_campaign(ctx, creator_id, base_payment, max_bonus)
    }

    /// Processes base payment to a creator
    pub fn pay_base_payment(ctx: Context<PayCreator>) -> Result<()> {
        instructions::campaign::pay_base_payment(ctx)
    }

    /// Processes bonus payment to a creator
    pub fn pay_bonus(ctx: Context<PayCreator>, bonus_amount: u64) -> Result<()> {
        instructions::campaign::pay_bonus(ctx, bonus_amount)
    }

    /// Reclaims remaining funds from a campaign escrow
    pub fn reclaim_remaining_funds(ctx: Context<ReclaimFunds>) -> Result<()> {
        instructions::campaign::reclaim_remaining_funds(ctx)
    }

    /// Files a dispute by a brand
    pub fn file_brand_dispute(
        ctx: Context<FileBrandDispute>,
        dispute_id: String,
        evidence_hash: [u8; 32]
    ) -> Result<()> {
        instructions::campaign::file_brand_dispute(ctx, dispute_id, evidence_hash)
    }

    /// Files a dispute by a creator
    pub fn file_creator_dispute(
        ctx: Context<FileCreatorDispute>,
        dispute_id: String,
        evidence_hash: [u8; 32]
    ) -> Result<()> {
        instructions::campaign::file_creator_dispute(ctx, dispute_id, evidence_hash)
    }

    /// Adds a response to a dispute
    pub fn respond_to_dispute(
        ctx: Context<RespondToDispute>,
        response_hash: [u8; 32]
    ) -> Result<()> {
        instructions::campaign::respond_to_dispute(ctx, response_hash)
    }

    /// Resolves a dispute
    pub fn resolve_dispute(
        ctx: Context<ResolveDispute>,
        resolution: DisputeStatus,
        refund_amount: Option<u64>
    ) -> Result<()> {
        instructions::campaign::resolve_dispute(ctx, resolution, refund_amount)
    }
}
