// src/instructions/brand_campaign/payment.rs

use anchor_lang::prelude::*;
use anchor_spl::token::{ self, Token, TokenAccount, Transfer };
use crate::state::{ Campaign, CampaignEscrow, CreatorPayment, campaign_status, payment_status };

// Context for initializing campaign escrow
#[derive(Accounts)]
#[instruction(campaign_id: String, total_budget: u64)]
pub struct InitializeCampaignEscrow<'info> {
    #[account(mut)]
    pub brand_wallet: Signer<'info>,

    #[account(
        seeds = [b"campaign", campaign_id.as_bytes()],
        bump,
        constraint = campaign.brand_wallet == brand_wallet.key() @ ErrorCode::Unauthorized,
        constraint = campaign.status == campaign_status::ACTIVE @ ErrorCode::CampaignNotActive
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        init,
        payer = brand_wallet,
        space = 8 + 4 + campaign_id.len() + 8 + 32 + 8 + 8 + 1, // Anchor discriminator + campaign_id + total_funds + brand_wallet + remaining_funds + timestamp + bump
        seeds = [b"campaign_escrow", campaign_id.as_bytes()],
        bump
    )]
    pub campaign_escrow: Account<'info, CampaignEscrow>,

    #[account(mut)]
    pub brand_token_account: Account<'info, TokenAccount>,

    #[account(
        init,
        payer = brand_wallet,
        token::mint = usdc_mint,
        token::authority = campaign_escrow,
        seeds = [b"escrow_token_account", campaign_id.as_bytes()],
        bump
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,

    pub usdc_mint: Account<'info, token::Mint>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

// Context for adding a creator to a campaign
#[derive(Accounts)]
#[instruction(campaign_id: String, creator_id: String)]
pub struct AddCreator<'info> {
    #[account(mut)]
    pub brand_wallet: Signer<'info>,

    // Fix: Creator wallet needs proper validation
    /// CHECK: We only store this pubkey and don't use it for signing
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
        init,
        payer = brand_wallet,
        space = 8 + 4 + campaign_id.len() + 4 + creator_id.len() + 32 + 8 + 1 + 8 + 8 + 1 + 1,
        seeds = [b"creator_payment", campaign_id.as_bytes(), creator_id.as_bytes()],
        bump
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    pub system_program: Program<'info, System>,
}

// Context for paying base payment to creator
#[derive(Accounts)]
#[instruction(campaign_id: String, creator_id: String)]
pub struct PayBasePayment<'info> {
    #[account(mut)]
    pub platform_authority: Signer<'info>,

    #[account(
        seeds = [b"campaign", campaign_id.as_bytes()],
        bump,
        constraint = campaign.status == campaign_status::ACTIVE @ ErrorCode::CampaignNotActive
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        mut,
        seeds = [b"campaign_escrow", campaign_id.as_bytes()],
        bump = campaign_escrow.bump
    )]
    pub campaign_escrow: Account<'info, CampaignEscrow>,

    #[account(
        mut,
        seeds = [b"creator_payment", campaign_id.as_bytes(), creator_id.as_bytes()],
        bump = creator_payment.bump,
        constraint = creator_payment.payment_status == payment_status::PENDING @ ErrorCode::PaymentAlreadyProcessed
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    #[account(
        mut,
        seeds = [b"escrow_token_account", campaign_id.as_bytes()],
        bump
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = creator_token_account.owner == creator_payment.creator_wallet @ ErrorCode::InvalidCreatorTokenAccount
    )]
    pub creator_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

// Context for paying bonus to creator
#[derive(Accounts)]
#[instruction(campaign_id: String, creator_id: String)]
pub struct PayBonus<'info> {
    #[account(mut)]
    pub platform_authority: Signer<'info>,

    #[account(
        seeds = [b"campaign", campaign_id.as_bytes()],
        bump,
        constraint = campaign.status == campaign_status::ACTIVE @ ErrorCode::CampaignNotActive
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        mut,
        seeds = [b"campaign_escrow", campaign_id.as_bytes()],
        bump = campaign_escrow.bump
    )]
    pub campaign_escrow: Account<'info, CampaignEscrow>,

    #[account(
        mut,
        seeds = [b"creator_payment", campaign_id.as_bytes(), creator_id.as_bytes()],
        bump = creator_payment.bump,
        constraint = creator_payment.payment_status == payment_status::BASE_PAID @ ErrorCode::BasePaymentNotProcessed
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    #[account(
        mut,
        seeds = [b"escrow_token_account", campaign_id.as_bytes()],
        bump
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = creator_token_account.owner == creator_payment.creator_wallet @ ErrorCode::InvalidCreatorTokenAccount
    )]
    pub creator_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

// Context for reclaiming remaining funds
#[derive(Accounts)]
#[instruction(campaign_id: String)]
pub struct ReclaimRemainingFunds<'info> {
    #[account(mut)]
    pub brand_wallet: Signer<'info>,

    #[account(
        seeds = [b"campaign", campaign_id.as_bytes()],
        bump,
        constraint = campaign.brand_wallet == brand_wallet.key() @ ErrorCode::Unauthorized,
        constraint = campaign.status == campaign_status::COMPLETED @ ErrorCode::CampaignNotCompleted
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        mut,
        seeds = [b"campaign_escrow", campaign_id.as_bytes()],
        bump = campaign_escrow.bump,
        constraint = campaign_escrow.brand_wallet == brand_wallet.key() @ ErrorCode::Unauthorized
    )]
    pub campaign_escrow: Account<'info, CampaignEscrow>,

    #[account(
        mut,
        seeds = [b"escrow_token_account", campaign_id.as_bytes()],
        bump
    )]
    pub escrow_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = brand_token_account.owner == brand_wallet.key() @ ErrorCode::InvalidBrandTokenAccount
    )]
    pub brand_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

// Implementation of initialize_campaign_escrow
pub fn initialize_campaign_escrow(
    ctx: Context<InitializeCampaignEscrow>,
    campaign_id: String,
    total_budget: u64
) -> Result<()> {
    let campaign_escrow = &mut ctx.accounts.campaign_escrow;
    let clock = Clock::get()?;

    campaign_escrow.campaign_id = campaign_id;
    campaign_escrow.total_funds = total_budget;
    campaign_escrow.brand_wallet = ctx.accounts.brand_wallet.key();
    campaign_escrow.remaining_funds = total_budget;
    campaign_escrow.creation_timestamp = clock.unix_timestamp;
    campaign_escrow.bump = ctx.bumps.campaign_escrow;

    // Transfer funds from brand wallet to escrow account
    let transfer_instruction = Transfer {
        from: ctx.accounts.brand_token_account.to_account_info(),
        to: ctx.accounts.escrow_token_account.to_account_info(),
        authority: ctx.accounts.brand_wallet.to_account_info(),
    };

    let cpi_ctx = CpiContext::new(
        ctx.accounts.token_program.to_account_info(),
        transfer_instruction
    );

    token::transfer(cpi_ctx, total_budget)?;

    Ok(())
}

// Implementation of add_creator
pub fn add_creator(
    ctx: Context<AddCreator>,
    campaign_id: String,
    creator_id: String,
    base_payment: u64,
    max_bonus: u64
) -> Result<()> {
    let creator_payment = &mut ctx.accounts.creator_payment;

    // Make sure we have enough funds in escrow for at least the base payment
    let remaining_funds = ctx.accounts.campaign_escrow.remaining_funds;
    if remaining_funds < base_payment {
        return Err(ErrorCode::InsufficientFunds.into());
    }

    creator_payment.campaign_id = campaign_id;
    creator_payment.creator_id = creator_id;
    creator_payment.creator_wallet = ctx.accounts.creator_wallet.key(); // This should be replaced with the actual creator wallet
    creator_payment.base_payment_amount = base_payment;
    creator_payment.base_payment_paid = false;
    creator_payment.max_bonus_amount = max_bonus;
    creator_payment.bonus_paid_amount = 0;
    creator_payment.payment_status = payment_status::PENDING;
    creator_payment.bump = ctx.bumps.creator_payment;

    Ok(())
}

// Implementation of pay_base_payment
pub fn pay_base_payment(
    ctx: Context<PayBasePayment>,
    campaign_id: String,
    creator_id: String
) -> Result<()> {
    let campaign_escrow = &mut ctx.accounts.campaign_escrow;
    let creator_payment = &mut ctx.accounts.creator_payment;

    // Check that we have enough funds
    let base_payment = creator_payment.base_payment_amount;
    if campaign_escrow.remaining_funds < base_payment {
        return Err(ErrorCode::InsufficientFunds.into());
    }

    // Fix: Correct seed derivation with proper campaign_id
    let seeds = &[b"campaign_escrow", campaign_id.as_bytes(), &[campaign_escrow.bump]];
    let signer = &[&seeds[..]];

    let transfer_instruction = Transfer {
        from: ctx.accounts.escrow_token_account.to_account_info(),
        to: ctx.accounts.creator_token_account.to_account_info(),
        authority: campaign_escrow.to_account_info(),
    };

    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        transfer_instruction,
        signer
    );

    token::transfer(cpi_ctx, base_payment)?;

    // Update state
    campaign_escrow.remaining_funds = campaign_escrow.remaining_funds
        .checked_sub(base_payment)
        .ok_or(ErrorCode::CalculationError)?;

    creator_payment.base_payment_paid = true;
    creator_payment.payment_status = payment_status::BASE_PAID;

    Ok(())
}

// Implementation of pay_bonus
pub fn pay_bonus(
    ctx: Context<PayBonus>,
    campaign_id: String,
    creator_id: String,
    bonus_amount: u64
) -> Result<()> {
    let campaign_escrow = &mut ctx.accounts.campaign_escrow;
    let creator_payment = &mut ctx.accounts.creator_payment;

    // Check that bonus amount doesn't exceed max
    let available_bonus = creator_payment.max_bonus_amount
        .checked_sub(creator_payment.bonus_paid_amount)
        .ok_or(ErrorCode::CalculationError)?;

    if bonus_amount > available_bonus {
        return Err(ErrorCode::BonusExceedsMaximum.into());
    }

    // Check that we have enough funds
    if campaign_escrow.remaining_funds < bonus_amount {
        return Err(ErrorCode::InsufficientFunds.into());
    }

    // Transfer bonus to creator
    let seeds = &[b"campaign_escrow", campaign_id.as_bytes(), &[campaign_escrow.bump]];
    let signer = &[&seeds[..]];

    let transfer_instruction = Transfer {
        from: ctx.accounts.escrow_token_account.to_account_info(),
        to: ctx.accounts.creator_token_account.to_account_info(),
        authority: campaign_escrow.to_account_info(),
    };

    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        transfer_instruction,
        signer
    );

    token::transfer(cpi_ctx, bonus_amount)?;

    // Update state
    campaign_escrow.remaining_funds = campaign_escrow.remaining_funds
        .checked_sub(bonus_amount)
        .ok_or(ErrorCode::CalculationError)?;

    creator_payment.bonus_paid_amount = creator_payment.bonus_paid_amount
        .checked_add(bonus_amount)
        .ok_or(ErrorCode::CalculationError)?;

    if creator_payment.bonus_paid_amount >= creator_payment.max_bonus_amount {
        creator_payment.payment_status = payment_status::COMPLETED;
    } else {
        creator_payment.payment_status = payment_status::BONUS_PAID;
    }

    Ok(())
}

// Implementation of reclaim_remaining_funds
pub fn reclaim_remaining_funds(
    ctx: Context<ReclaimRemainingFunds>,
    campaign_id: String
) -> Result<()> {
    let campaign_escrow = &mut ctx.accounts.campaign_escrow;

    // Get the amount to reclaim
    let amount_to_reclaim = campaign_escrow.remaining_funds;

    if amount_to_reclaim == 0 {
        return Err(ErrorCode::NoFundsToReclaim.into());
    }

    // Transfer remaining funds back to brand
    let seeds = &[b"campaign_escrow", campaign_id.as_bytes(), &[campaign_escrow.bump]];
    let signer = &[&seeds[..]];

    let transfer_instruction = Transfer {
        from: ctx.accounts.escrow_token_account.to_account_info(),
        to: ctx.accounts.brand_token_account.to_account_info(),
        authority: campaign_escrow.to_account_info(),
    };

    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        transfer_instruction,
        signer
    );

    token::transfer(cpi_ctx, amount_to_reclaim)?;

    // Update state
    campaign_escrow.remaining_funds = 0;

    Ok(())
}

// Error codes specific to payment operations
#[error_code]
pub enum ErrorCode {
    #[msg("Insufficient funds in escrow")]
    InsufficientFunds,
    #[msg("Unauthorized access")]
    Unauthorized,
    #[msg("Payment already processed")]
    PaymentAlreadyProcessed,
    #[msg("Base payment not processed yet")]
    BasePaymentNotProcessed,
    #[msg("Invalid creator token account")]
    InvalidCreatorTokenAccount,
    #[msg("Invalid brand token account")]
    InvalidBrandTokenAccount,
    #[msg("Campaign is not active")]
    CampaignNotActive,
    #[msg("Campaign is not completed")]
    CampaignNotCompleted,
    #[msg("Bonus amount exceeds maximum")]
    BonusExceedsMaximum,
    #[msg("No funds to reclaim")]
    NoFundsToReclaim,
    #[msg("Calculation error")]
    CalculationError,
}
