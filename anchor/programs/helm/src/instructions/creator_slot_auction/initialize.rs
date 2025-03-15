// src/instructions/initialize.rs
use anchor_lang::prelude::*;
use anchor_spl::token::{ Token, TokenAccount };
use anchor_spl::token::Mint;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
#[instruction(fee_basis_points: u16, authorized_fee_recipients: Vec<Pubkey>)]
pub struct InitializePlatform<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = 8 +
        std::mem::size_of::<PlatformConfig>() +
        (4 + authorized_fee_recipients.len() * 32) + // Account for vector size
        (4 + 2 * 32), // Allocate space for 2 more recipients (3 total)
        seeds = [b"platform-config"],
        bump
    )]
    pub platform_config: Account<'info, PlatformConfig>,

    #[account(
        init,
        payer = authority,
        space = 8 + std::mem::size_of::<FeeVault>(),
        seeds = [b"fee-vault", platform_config.key().as_ref()],
        bump
    )]
    pub fee_vault: Account<'info, FeeVault>,

    #[account(init, payer = authority, token::mint = usdc_mint, token::authority = fee_vault)]
    pub fee_vault_token_account: Account<'info, TokenAccount>,

    pub usdc_mint: Account<'info, Mint>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

pub fn initialize_platform(
    ctx: Context<InitializePlatform>,
    fee_basis_points: u16,
    authorized_fee_recipients: Vec<Pubkey>
) -> Result<()> {
    // Validate fee basis points (maximum 10%)
    if fee_basis_points > 1000 {
        return Err(SlotMarketplaceError::InvalidFeeBasisPoints.into());
    }

    // Ensure at least one authorized fee recipient
    if authorized_fee_recipients.is_empty() {
        return Err(error!(SlotMarketplaceError::NoAuthorizedRecipients));
    }

    let platform_config = &mut ctx.accounts.platform_config;
    let fee_vault = &mut ctx.accounts.fee_vault;

    // Initialize platform configuration
    platform_config.authority = ctx.accounts.authority.key();
    platform_config.fee_basis_points = fee_basis_points;
    platform_config.usdc_mint = ctx.accounts.usdc_mint.key();
    platform_config.authorized_fee_recipients = authorized_fee_recipients;
    platform_config.bump = ctx.bumps.platform_config;

    // Initialize fee vault
    fee_vault.platform_config = platform_config.key();
    fee_vault.bump = ctx.bumps.fee_vault;

    msg!("Platform initialized with fee rate of {}%", (fee_basis_points as f64) / 100.0);
    msg!("Added {} authorized fee recipients", platform_config.authorized_fee_recipients.len());

    Ok(())
}
