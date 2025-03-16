// File: src/lib.rs

use anchor_lang::prelude::*;
// use crate::contexts::*;
use crate::enums::ContentType;

pub mod state;
// pub mod contexts;
pub mod instructions;
pub mod errors;
pub mod constants;
pub mod enums;
use crate::instructions::*;

declare_id!("D9nBEe6FjDwub19rBUPUsThMqgBYF4aGCNaYBVcGr2zf");

#[program]
pub mod helm {
    use super::*;

    ///
    /// Code for collaboration and solo workers
    pub fn register_twitter_account(
        ctx: Context<RegisterTwitterAccount>,
        twitter_id: String,
        twitter_handle: String
    ) -> Result<()> {
        instructions::collaboration::register(ctx, twitter_id, twitter_handle)
    }

    pub fn add_admin(ctx: Context<ManageAdmin>, admin: Pubkey) -> Result<()> {
        instructions::admin::add(ctx, admin)
    }

    pub fn remove_admin(ctx: Context<ManageAdmin>, admin: Pubkey) -> Result<()> {
        instructions::admin::remove(ctx, admin)
    }

    pub fn verify_twitter_account(ctx: Context<VerifyTwitterAccount>) -> Result<()> {
        let twitter_account = &mut ctx.accounts.twitter_account;
        twitter_account.is_verified = true;
        Ok(())
    }

    pub fn add_creator(ctx: Context<ManageCreator>, creator: Pubkey) -> Result<()> {
        instructions::creator::add(ctx, creator)
    }

    pub fn remove_creator(ctx: Context<ManageCreator>, creator: Pubkey) -> Result<()> {
        instructions::creator::remove(ctx, creator)
    }

    // Update content workflow instructions
    pub fn submit_for_approval(
        ctx: Context<SubmitContentAction>,
        content_type: ContentType,
        content_hash: [u8; 32],
        scheduled_for: Option<i64>
    ) -> Result<()> {
        let content = &mut ctx.accounts.content;

        // Initialize content with provided parameters
        content.initialize(
            ctx.accounts.twitter_account.key(),
            ctx.accounts.authority.key(),
            content_type,
            content_hash,
            scheduled_for,
            ctx.bumps.content,
            Clock::get()?.unix_timestamp
        );

        instructions::content::submit_for_approval(ctx)
    }

    pub fn approve_content(ctx: Context<ContentAction>) -> Result<()> {
        instructions::content::approve_content(ctx)
    }

    pub fn reject_content(ctx: Context<ContentAction>, reason: String) -> Result<()> {
        instructions::content::reject_content(ctx, reason)
    }

    pub fn cancel_content(ctx: Context<ContentAction>) -> Result<()> {
        instructions::content::cancel_content(ctx)
    }

    ///
    /// CODE FOR BRAND CAMPAIGN REGISTRY FUNCTION
    ///
    ///
    ///
    ///
    ///

    pub fn create_brand_campaign(
        ctx: Context<CreateCampaign>,
        campaign_id: String,
        config_hash: String
    ) -> Result<()> {
        instructions::brand_campaign::campaign::create_campaign(ctx, campaign_id, config_hash)
    }

    pub fn update_brand_campaign_status(
        ctx: Context<UpdateCampaignStatus>,
        new_status: u8
    ) -> Result<()> {
        instructions::brand_campaign::campaign::update_campaign_status(ctx, new_status)
    }

    pub fn verify_brand_campaign(
        ctx: Context<VerifyCampaign>,
        config_hash_to_verify: String
    ) -> Result<()> {
        instructions::brand_campaign::campaign::verify_campaign(ctx, config_hash_to_verify)
    }

    // // // Payment Escrow Functions
    pub fn initialize_campaign_escrow(
        ctx: Context<InitializeCampaignEscrow>,
        campaign_id: String,
        total_budget: u64
    ) -> Result<()> {
        instructions::brand_campaign::payment::initialize_campaign_escrow(
            ctx,
            campaign_id,
            total_budget
        )
    }

    pub fn add_creator_to_brand_campaign(
        ctx: Context<AddCreator>,
        campaign_id: String,
        creator_id: String,
        base_payment: u64,
        max_bonus: u64
    ) -> Result<()> {
        instructions::brand_campaign::payment::add_creator(
            ctx,
            campaign_id,
            creator_id,
            base_payment,
            max_bonus
        )
    }

    pub fn pay_base_payment(
        ctx: Context<PayBasePayment>,
        campaign_id: String,
        creator_id: String
    ) -> Result<()> {
        instructions::brand_campaign::payment::pay_base_payment(ctx, campaign_id, creator_id)
    }

    pub fn pay_bonus(
        ctx: Context<PayBonus>,
        campaign_id: String,
        creator_id: String,
        bonus_amount: u64
    ) -> Result<()> {
        instructions::brand_campaign::payment::pay_bonus(ctx, campaign_id, creator_id, bonus_amount)
    }

    pub fn reclaim_remaining_funds(
        ctx: Context<ReclaimRemainingFunds>,
        campaign_id: String
    ) -> Result<()> {
        instructions::brand_campaign::payment::reclaim_remaining_funds(ctx, campaign_id)
    }

    // // Dispute Functions
    pub fn file_brand_dispute(
        ctx: Context<FileBrandDispute>,
        campaign_id: String,
        creator_id: String,
        dispute_id: String,
        dispute_reason: String,
        evidence: String
    ) -> Result<()> {
        instructions::brand_campaign::dispute::file_brand_dispute(
            ctx,
            campaign_id,
            creator_id,
            dispute_id,
            dispute_reason,
            evidence
        )
    }

    pub fn file_creator_dispute(
        ctx: Context<FileCreatorDispute>,
        campaign_id: String,
        creator_id: String,
        dispute_id: String,
        dispute_reason: String,
        evidence: String
    ) -> Result<()> {
        instructions::brand_campaign::dispute::file_creator_dispute(
            ctx,
            campaign_id,
            creator_id,
            dispute_id,
            dispute_reason,
            evidence
        )
    }

    pub fn respond_to_dispute(
        ctx: Context<RespondToDispute>,
        campaign_id: String,
        creator_id: String,
        dispute_id: String,
        response: String
    ) -> Result<()> {
        instructions::brand_campaign::dispute::respond_to_dispute(
            ctx,
            campaign_id,
            creator_id,
            dispute_id,
            response
        )
    }

    pub fn resolve_dispute(
        ctx: Context<ResolveDispute>,
        campaign_id: String,
        creator_id: String,
        dispute_id: String,
        resolution: u8,
        refund_amount: u64,
        resolution_notes: String
    ) -> Result<()> {
        instructions::brand_campaign::dispute::resolve_dispute(
            ctx,
            campaign_id,
            creator_id,
            dispute_id,
            resolution,
            refund_amount,
            resolution_notes
        )
    }

    ///
    /// CODE FOR CREATOR SLOT AUCTION
    ///
    ///
    ///
    ///
    ///

    pub fn initialize_creator_slot_auction_platform(
        ctx: Context<InitializePlatform>,
        fee_basis_points: u16,
        authorized_fee_recipients: Vec<Pubkey>
    ) -> Result<()> {
        instructions::initialize::initialize_platform(
            ctx,
            fee_basis_points,
            authorized_fee_recipients
        )
    }

    pub fn create_slot(
        ctx: Context<CreateSlot>,
        slot_date: i64,
        slot_time: String,
        expected_engagement: u16,
        max_revisions: u8
    ) -> Result<()> {
        instructions::create_slot::create_slot(
            ctx,
            slot_date,
            slot_time,
            expected_engagement,
            max_revisions
        )
    }

    pub fn create_auction(
        ctx: Context<CreateAuction>,
        title: String,
        description: String,
        category: String,
        base_price: u64,
        starts_at: i64,
        duration_seconds: i64,
        nft_required: bool,
        nft_collection: Option<Pubkey>
    ) -> Result<()> {
        instructions::create_auction::create_auction(
            ctx,
            title,
            description,
            category,
            base_price,
            starts_at,
            duration_seconds,
            nft_required,
            nft_collection
        )
    }

    pub fn activate_auction(ctx: Context<ActivateAuction>) -> Result<()> {
        instructions::activate_auction::activate_auction(ctx)
    }

    pub fn place_bid(ctx: Context<PlaceBid>, amount: u64) -> Result<()> {
        instructions::place_bid::place_bid(ctx, amount)
    }

    pub fn end_auction(ctx: Context<EndAuction>) -> Result<()> {
        instructions::end_auction::end_auction(ctx)
    }

    pub fn request_revision(ctx: Context<RequestRevision>, description: String) -> Result<()> {
        instructions::request_revision::request_revision(ctx, description)
    }

    pub fn complete_revision(ctx: Context<CompleteRevision>) -> Result<()> {
        instructions::complete_revision::complete_revision(ctx)
    }

    pub fn cancel_auction(ctx: Context<CancelAuction>) -> Result<()> {
        instructions::cancel_auction::cancel_auction(ctx)
    }

    pub fn refund_bid(ctx: Context<RefundBid>) -> Result<()> {
        instructions::refund_bid::refund_bid(ctx)
    }

    pub fn withdraw_fees(ctx: Context<WithdrawFees>, amount: u64) -> Result<()> {
        instructions::withdraw_fees::withdraw_fees(ctx, amount)
    }

    pub fn manage_fee_recipients(
        ctx: Context<ManageFeeRecipients>,
        action: RecipientAction
    ) -> Result<()> {
        instructions::manage_recipients::manage_fee_recipients(ctx, action)
    }

    pub fn deliver_content(ctx: Context<DeliverContent>, content_uri: String) -> Result<()> {
        instructions::deliver_content::deliver_content(ctx, content_uri)
    }

    pub fn confirm_delivery(ctx: Context<ConfirmDelivery>, action: DeliveryAction) -> Result<()> {
        instructions::confirm_delivery::confirm_delivery(ctx, action)
    }
}
