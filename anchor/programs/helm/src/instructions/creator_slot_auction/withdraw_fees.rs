// src/instructions/withdraw_fees.rs
use anchor_lang::prelude::*;
use anchor_spl::token::{ self, Mint, Token, TokenAccount, Transfer };
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
pub struct WithdrawFees<'info> {
    #[account(
        mut,
        constraint = authority.key() == platform_config.authority @ SlotMarketplaceError::Unauthorized
    )]
    pub authority: Signer<'info>,

    #[account(seeds = [b"platform-config"], bump = platform_config.bump)]
    pub platform_config: Account<'info, PlatformConfig>,

    #[account(seeds = [b"fee-vault", platform_config.key().as_ref()], bump = fee_vault.bump)]
    pub fee_vault: Account<'info, FeeVault>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = fee_vault
    )]
    pub fee_vault_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = recipient
    )]
    pub recipient_token_account: Account<'info, TokenAccount>,

    /// CHECK: Trusting this process for now
    /// TODO later
    /// The wallet that will receive the withdrawn fees
    /// Must be one of the authorized fee recipients in the platform config
    pub recipient: AccountInfo<'info>,

    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

pub fn withdraw_fees(ctx: Context<WithdrawFees>, amount: u64) -> Result<()> {
    // Check if there are enough tokens to withdraw
    if ctx.accounts.fee_vault_token_account.amount < amount {
        return Err(error!(SlotMarketplaceError::InsufficientBalance));
    }

    // Check if recipient is authorized
    let recipient_key = ctx.accounts.recipient.key();
    let is_authorized = ctx.accounts.platform_config.authorized_fee_recipients
        .iter()
        .any(|&authorized_recipient| authorized_recipient == recipient_key);

    if !is_authorized {
        return Err(error!(SlotMarketplaceError::UnauthorizedRecipient));
    }

    // Create PDA seeds for signing
    // Store the key in a variable to extend its lifetime
    let platform_config_key = ctx.accounts.platform_config.key();
    let fee_vault_seeds = &[
        b"fee-vault",
        platform_config_key.as_ref(),
        &[ctx.accounts.fee_vault.bump],
    ];
    let signer = &[&fee_vault_seeds[..]];

    // Transfer tokens from fee vault to recipient
    let cpi_accounts = Transfer {
        from: ctx.accounts.fee_vault_token_account.to_account_info(),
        to: ctx.accounts.recipient_token_account.to_account_info(),
        authority: ctx.accounts.fee_vault.to_account_info(),
    };

    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
    token::transfer(cpi_ctx, amount)?;

    msg!("Withdrew {} USDC from fee vault to authorized recipient", amount);

    Ok(())
}
