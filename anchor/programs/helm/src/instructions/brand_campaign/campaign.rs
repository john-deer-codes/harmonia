// src/instructions/brand_campaign/campaign.rs

use anchor_lang::prelude::*;

use crate::state::{ campaign_status, Campaign };

// Context for the create_campaign instruction
#[derive(Accounts)]
#[instruction(campaign_id: String, config_hash: String)]
pub struct CreateCampaign<'info> {
    #[account(mut)]
    pub brand_wallet: Signer<'info>,

    #[account(
        init,
        payer = brand_wallet,
        space = 8 + 4 + campaign_id.len() + 4 + config_hash.len() + 32 + 8 + 1 + 1, // Anchor discriminator + campaign_id + config_hash + brand_wallet + timestamp + status + bump
        seeds = [b"campaign", campaign_id.as_bytes()],
        bump
    )]
    pub campaign: Account<'info, Campaign>,

    pub system_program: Program<'info, System>,
}

// Context for the update_campaign_status instruction
#[derive(Accounts)]
pub struct UpdateCampaignStatus<'info> {
    #[account(
        mut,
        seeds = [b"campaign", campaign.campaign_id.as_bytes()],
        bump = campaign.bump,
        constraint = brand_wallet.key() == campaign.brand_wallet @ ErrorCode::Unauthorized
    )]
    pub campaign: Account<'info, Campaign>,

    pub brand_wallet: Signer<'info>,
}

// Context for the verify_campaign instruction
#[derive(Accounts)]
#[instruction(campaign_id: String)]
pub struct VerifyCampaign<'info> {
    #[account(seeds = [b"campaign", campaign.campaign_id.as_bytes()], bump = campaign.bump)]
    pub campaign: Account<'info, Campaign>,
}

// Implementation of create_campaign
pub fn create_campaign(
    ctx: Context<CreateCampaign>,
    campaign_id: String,
    config_hash: String
) -> Result<()> {
    let campaign = &mut ctx.accounts.campaign;
    let clock = Clock::get()?;

    campaign.campaign_id = campaign_id;
    campaign.config_hash = config_hash;
    campaign.brand_wallet = ctx.accounts.brand_wallet.key();
    campaign.creation_timestamp = clock.unix_timestamp;
    campaign.status = campaign_status::ACTIVE;
    campaign.bump = ctx.bumps.campaign;

    Ok(())
}

// Implementation of update_campaign_status
pub fn update_campaign_status(ctx: Context<UpdateCampaignStatus>, new_status: u8) -> Result<()> {
    let campaign = &mut ctx.accounts.campaign;

    // Validate status is valid
    if
        new_status != campaign_status::ACTIVE &&
        new_status != campaign_status::PAUSED &&
        new_status != campaign_status::COMPLETED
    {
        return Err(ErrorCode::InvalidCampaignStatus.into());
    }

    campaign.status = new_status;

    Ok(())
}

// Implementation of verify_campaign
pub fn verify_campaign(ctx: Context<VerifyCampaign>, config_hash_to_verify: String) -> Result<()> {
    let campaign = &ctx.accounts.campaign;

    // Ensure we're comparing strings properly
    if campaign.config_hash == config_hash_to_verify {
        Ok(())
    } else {
        msg!("Hash mismatch. Expected: {}, Found: {}", config_hash_to_verify, campaign.config_hash);
        Err(ErrorCode::HashMismatch.into())
    }
}

// Error codes specific to campaign operations
#[error_code]
pub enum ErrorCode {
    #[msg("Campaign already exists")]
    CampaignAlreadyExists,
    #[msg("Unauthorized access")]
    Unauthorized,
    #[msg("Invalid campaign status")]
    InvalidCampaignStatus,
    #[msg("Campaign hash mismatch")]
    HashMismatch,
}
