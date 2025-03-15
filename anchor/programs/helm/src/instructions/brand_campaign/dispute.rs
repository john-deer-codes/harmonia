// src/instructions/brand_campaign/dispute.rs

use anchor_lang::prelude::*;
use anchor_spl::token::{ self, Token, TokenAccount, Transfer };
use crate::state::{
    Campaign,
    CampaignEscrow,
    CreatorPayment,
    Dispute,
    campaign_status,
    dispute_status,
};

// Context for filing a dispute by a brand
#[derive(Accounts)]
#[instruction(campaign_id: String, creator_id: String, dispute_id: String)]
pub struct FileBrandDispute<'info> {
    #[account(mut)]
    pub brand_wallet: Signer<'info>,

    /// CHECK: We verify this is the creator wallet in constraints
    #[account(mut)]
    pub creator_wallet: UncheckedAccount<'info>,

    #[account(
        seeds = [b"campaign", campaign_id.as_bytes()],
        bump,
        constraint = campaign.brand_wallet == brand_wallet.key() @ ErrorCode::Unauthorized,
        constraint = campaign.status == campaign_status::ACTIVE @ ErrorCode::CampaignNotActive
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        seeds = [b"campaign_escrow", campaign_id.as_bytes()],
        bump,
        constraint = campaign_escrow.brand_wallet == brand_wallet.key() @ ErrorCode::Unauthorized
    )]
    pub campaign_escrow: Account<'info, CampaignEscrow>,

    #[account(
        seeds = [b"creator_payment", campaign_id.as_bytes(), creator_id.as_bytes()],
        bump,
        constraint = creator_payment.creator_wallet == creator_wallet.key() @ ErrorCode::InvalidCreatorWallet
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    #[account(
        init,
        payer = brand_wallet,
        space = 8 +
        4 +
        campaign_id.len() +
        4 +
        creator_id.len() +
        4 +
        dispute_id.len() +
        32 +
        32 +
        1 +
        1 +
        200 +
        200 +
        8 +
        1,
        seeds = [b"dispute", campaign_id.as_bytes(), creator_id.as_bytes(), dispute_id.as_bytes()],
        bump
    )]
    pub dispute: Account<'info, Dispute>,

    pub system_program: Program<'info, System>,
}

// Context for filing a dispute by a creator
#[derive(Accounts)]
#[instruction(campaign_id: String, creator_id: String, dispute_id: String)]
pub struct FileCreatorDispute<'info> {
    #[account(mut)]
    pub creator_wallet: Signer<'info>,

    /// CHECK: We verify this is the brand wallet in constraints
    pub brand_wallet: UncheckedAccount<'info>,

    #[account(
        seeds = [b"campaign", campaign_id.as_bytes()],
        bump,
        constraint = campaign.brand_wallet == brand_wallet.key() @ ErrorCode::InvalidBrandWallet,
        constraint = campaign.status == campaign_status::ACTIVE @ ErrorCode::CampaignNotActive
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        seeds = [b"creator_payment", campaign_id.as_bytes(), creator_id.as_bytes()],
        bump,
        constraint = creator_payment.creator_wallet == creator_wallet.key() @ ErrorCode::Unauthorized
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    #[account(
        init,
        payer = creator_wallet,
        space = 8 +
        4 +
        campaign_id.len() +
        4 +
        creator_id.len() +
        4 +
        dispute_id.len() +
        32 +
        32 +
        1 +
        1 +
        200 +
        200 +
        8 +
        1,
        seeds = [b"dispute", campaign_id.as_bytes(), creator_id.as_bytes(), dispute_id.as_bytes()],
        bump
    )]
    pub dispute: Account<'info, Dispute>,

    pub system_program: Program<'info, System>,
}

// Context for responding to a dispute
#[derive(Accounts)]
#[instruction(campaign_id: String, creator_id: String, dispute_id: String)]
pub struct RespondToDispute<'info> {
    #[account(mut)]
    pub responder: Signer<'info>,

    #[account(
        mut,
        seeds = [b"dispute", campaign_id.as_bytes(), creator_id.as_bytes(), dispute_id.as_bytes()],
        bump = dispute.bump,
        constraint = (dispute.brand_wallet == responder.key() || dispute.creator_wallet == responder.key()) @ ErrorCode::Unauthorized,
        constraint = dispute.status == dispute_status::FILED @ ErrorCode::DisputeNotInFiledState
    )]
    pub dispute: Account<'info, Dispute>,
}

// Context for resolving a dispute
#[derive(Accounts)]
#[instruction(campaign_id: String, creator_id: String, dispute_id: String)]
pub struct ResolveDispute<'info> {
    #[account(mut)]
    pub platform_authority: Signer<'info>,

    /// CHECK: This is either brand or creator depending on resolution
    #[account(mut)]
    pub refund_recipient: UncheckedAccount<'info>,

    #[account(seeds = [b"campaign", campaign_id.as_bytes()], bump)]
    pub campaign: Account<'info, Campaign>,

    #[account(
        mut,
        seeds = [b"campaign_escrow", campaign_id.as_bytes()],
        bump
    )]
    pub campaign_escrow: Account<'info, CampaignEscrow>,

    #[account(
        mut,
        seeds = [b"creator_payment", campaign_id.as_bytes(), creator_id.as_bytes()],
        bump
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    #[account(
        mut,
        seeds = [b"dispute", campaign_id.as_bytes(), creator_id.as_bytes(), dispute_id.as_bytes()],
        bump = dispute.bump,
        constraint = dispute.status == dispute_status::UNDER_REVIEW @ ErrorCode::DisputeNotUnderReview
    )]
    pub dispute: Account<'info, Dispute>,

    #[account(
        mut,
        seeds = [b"escrow_token_account", campaign_id.as_bytes()],
        bump
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub recipient_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

// Implementation of file_brand_dispute
pub fn file_brand_dispute(
    ctx: Context<FileBrandDispute>,
    campaign_id: String,
    creator_id: String,
    dispute_id: String,
    dispute_reason: String,
    evidence: String
) -> Result<()> {
    let dispute = &mut ctx.accounts.dispute;
    let clock = Clock::get()?;

    // Initialize dispute
    dispute.campaign_id = campaign_id;
    dispute.creator_id = creator_id;
    dispute.dispute_id = dispute_id;
    dispute.brand_wallet = ctx.accounts.brand_wallet.key();
    dispute.creator_wallet = ctx.accounts.creator_wallet.key();
    dispute.initiated_by = 0; // 0 for brand, 1 for creator
    dispute.status = dispute_status::FILED;
    dispute.brand_evidence = evidence;
    dispute.creator_evidence = String::new();
    dispute.creation_timestamp = clock.unix_timestamp;
    dispute.bump = ctx.bumps.dispute;

    emit!(DisputeEvent {
        campaign_id: dispute.campaign_id.clone(),
        creator_id: dispute.creator_id.clone(),
        dispute_id: dispute.dispute_id.clone(),
        action: "filed".to_string(),
        initiated_by: "brand".to_string(),
        reason: dispute_reason,
        timestamp: dispute.creation_timestamp,
    });

    Ok(())
}

// Implementation of file_creator_dispute
pub fn file_creator_dispute(
    ctx: Context<FileCreatorDispute>,
    campaign_id: String,
    creator_id: String,
    dispute_id: String,
    dispute_reason: String,
    evidence: String
) -> Result<()> {
    let dispute = &mut ctx.accounts.dispute;
    let clock = Clock::get()?;

    // Initialize dispute
    dispute.campaign_id = campaign_id;
    dispute.creator_id = creator_id;
    dispute.dispute_id = dispute_id;
    dispute.brand_wallet = ctx.accounts.brand_wallet.key();
    dispute.creator_wallet = ctx.accounts.creator_wallet.key();
    dispute.initiated_by = 1; // 0 for brand, 1 for creator
    dispute.status = dispute_status::FILED;
    dispute.brand_evidence = String::new();
    dispute.creator_evidence = evidence;
    dispute.creation_timestamp = clock.unix_timestamp;
    dispute.bump = ctx.bumps.dispute;

    emit!(DisputeEvent {
        campaign_id: dispute.campaign_id.clone(),
        creator_id: dispute.creator_id.clone(),
        dispute_id: dispute.dispute_id.clone(),
        action: "filed".to_string(),
        initiated_by: "creator".to_string(),
        reason: dispute_reason,
        timestamp: dispute.creation_timestamp,
    });

    Ok(())
}

// Implementation of respond_to_dispute
pub fn respond_to_dispute(
    ctx: Context<RespondToDispute>,
    _campaign_id: String,
    _creator_id: String,
    _dispute_id: String,
    response: String
) -> Result<()> {
    let dispute = &mut ctx.accounts.dispute;

    // Update the appropriate evidence field based on who is responding
    if ctx.accounts.responder.key() == dispute.brand_wallet {
        dispute.brand_evidence = response;
    } else {
        dispute.creator_evidence = response;
    }

    // Update status to under review once both parties have responded
    if !dispute.brand_evidence.is_empty() && !dispute.creator_evidence.is_empty() {
        dispute.status = dispute_status::UNDER_REVIEW;
    }

    emit!(DisputeEvent {
        campaign_id: dispute.campaign_id.clone(),
        creator_id: dispute.creator_id.clone(),
        dispute_id: dispute.dispute_id.clone(),
        action: "response".to_string(),
        initiated_by: if ctx.accounts.responder.key() == dispute.brand_wallet {
            "brand".to_string()
        } else {
            "creator".to_string()
        },
        reason: "".to_string(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

// Implementation of resolve_dispute
pub fn resolve_dispute(
    ctx: Context<ResolveDispute>,
    _campaign_id: String,
    _creator_id: String,
    _dispute_id: String,
    resolution: u8,
    refund_amount: u64,
    resolution_notes: String
) -> Result<()> {
    let dispute = &mut ctx.accounts.dispute;
    let campaign_escrow = &mut ctx.accounts.campaign_escrow;
    let creator_payment = &mut ctx.accounts.creator_payment;

    // Validate resolution
    if
        resolution != dispute_status::RESOLVED_BRAND_FAVOR &&
        resolution != dispute_status::RESOLVED_CREATOR_FAVOR &&
        resolution != dispute_status::RESOLVED_SPLIT
    {
        return Err(ErrorCode::InvalidResolution.into());
    }

    // Check if there's a refund to process
    if refund_amount > 0 {
        // Make sure we have enough funds if refunding to creator
        if
            (resolution == dispute_status::RESOLVED_CREATOR_FAVOR ||
                resolution == dispute_status::RESOLVED_SPLIT) &&
            campaign_escrow.remaining_funds < refund_amount
        {
            return Err(ErrorCode::InsufficientFunds.into());
        }

        // Handle token transfer if needed
        let seeds = &[b"campaign_escrow", dispute.campaign_id.as_bytes(), &[campaign_escrow.bump]];
        let signer = &[&seeds[..]];

        let transfer_instruction = Transfer {
            from: ctx.accounts.escrow_token_account.to_account_info(),
            to: ctx.accounts.recipient_token_account.to_account_info(),
            authority: campaign_escrow.to_account_info(),
        };

        let cpi_ctx = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            transfer_instruction,
            signer
        );

        token::transfer(cpi_ctx, refund_amount)?;

        // Update escrow remaining funds if paying creator
        if
            resolution == dispute_status::RESOLVED_CREATOR_FAVOR ||
            resolution == dispute_status::RESOLVED_SPLIT
        {
            campaign_escrow.remaining_funds = campaign_escrow.remaining_funds
                .checked_sub(refund_amount)
                .ok_or(ErrorCode::CalculationError)?;
        }
    }

    // Update dispute status
    dispute.status = resolution;

    // Emit event for the resolution
    emit!(DisputeResolutionEvent {
        campaign_id: dispute.campaign_id.clone(),
        creator_id: dispute.creator_id.clone(),
        dispute_id: dispute.dispute_id.clone(),
        resolution_type: match resolution {
            dispute_status::RESOLVED_BRAND_FAVOR => "brand_favor".to_string(),
            dispute_status::RESOLVED_CREATOR_FAVOR => "creator_favor".to_string(),
            dispute_status::RESOLVED_SPLIT => "split".to_string(),
            _ => "unknown".to_string(),
        },
        refund_amount,
        notes: resolution_notes,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

// Events
#[event]
pub struct DisputeEvent {
    pub campaign_id: String,
    pub creator_id: String,
    pub dispute_id: String,
    pub action: String,
    pub initiated_by: String,
    pub reason: String,
    pub timestamp: i64,
}

#[event]
pub struct DisputeResolutionEvent {
    pub campaign_id: String,
    pub creator_id: String,
    pub dispute_id: String,
    pub resolution_type: String,
    pub refund_amount: u64,
    pub notes: String,
    pub timestamp: i64,
}

// Error codes for dispute operations
#[error_code]
pub enum ErrorCode {
    #[msg("Unauthorized access")]
    Unauthorized,
    #[msg("Invalid brand wallet")]
    InvalidBrandWallet,
    #[msg("Invalid creator wallet")]
    InvalidCreatorWallet,
    #[msg("Campaign is not active")]
    CampaignNotActive,
    #[msg("Dispute is not in FILED state")]
    DisputeNotInFiledState,
    #[msg("Dispute is not under review")]
    DisputeNotUnderReview,
    #[msg("Invalid resolution type")]
    InvalidResolution,
    #[msg("Insufficient funds for refund")]
    InsufficientFunds,
    #[msg("Calculation error")]
    CalculationError,
}
