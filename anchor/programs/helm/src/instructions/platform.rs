use anchor_lang::prelude::*;
use anchor_spl::token_interface::{ Mint, TokenAccount, TokenInterface };

use crate::{
    constants::{ FEE_VAULT_SEED, PLATFORM_CONFIG_SEED },
    events,
    state::PlatformConfig,
};

/// Initializes the platform configuration
pub fn initialize_platform(
    ctx: Context<InitializePlatform>,
    fee_basis_points: u16,
    min_auction_duration: u32,
    max_auction_duration: u32,
    min_bid_increment: u8
) -> Result<()> {
    let platform_config = &mut ctx.accounts.platform_config;

    // Initialize platform config
    platform_config.authority = ctx.accounts.authority.key();
    platform_config.fee_basis_points = fee_basis_points;
    platform_config.usdc_mint = ctx.accounts.usdc_mint.key();
    platform_config.authorized_fee_recipients = Vec::new();
    platform_config.min_auction_duration = min_auction_duration;
    platform_config.max_auction_duration = max_auction_duration;
    platform_config.min_bid_increment = min_bid_increment;
    platform_config.bump = ctx.bumps.platform_config;

    // Emit platform initialized event
    emit!(events::PlatformInitialized {
        platform_config: platform_config.key(),
        authority: platform_config.authority,
        fee_basis_points: platform_config.fee_basis_points,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Account validation context for initializing the platform
#[derive(Accounts)]
pub struct InitializePlatform<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + PlatformConfig::INIT_SPACE,
        seeds = [PLATFORM_CONFIG_SEED],
        bump
    )]
    pub platform_config: Account<'info, PlatformConfig>,

    #[account(
        init,
        payer = authority,
        token::mint = usdc_mint,
        token::authority = platform_config,
        seeds = [FEE_VAULT_SEED],
        bump
    )]
    pub fee_vault_token_account: InterfaceAccount<'info, TokenAccount>,

    pub usdc_mint: InterfaceAccount<'info, Mint>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}
