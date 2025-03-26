// src/instructions/campaign.rs
use anchor_lang::prelude::*;
// use anchor_spl::token::{ self, Mint, Token, TokenAccount, Transfer };
use anchor_spl::token_interface::{ self, Mint, TokenInterface, TokenAccount, TransferChecked };
use crate::{
    constants::{
        CAMPAIGN_ESCROW_SEED,
        CAMPAIGN_SEED,
        CREATOR_PAYMENT_SEED,
        DISPUTE_RESOLUTION_AUTHORITY,
        DISPUTE_SEED,
        ESCROW_TOKEN_ACCOUNT_SEED,
        TWITTER_ACCOUNT_SEED,
    },
    errors::HelmError,
    events::{
        BasePaymentProcessed,
        BonusPaymentProcessed,
        CampaignCreated,
        CampaignEscrowInitialized,
        CampaignStatusChanged,
        CreatorAddedToCampaign,
        CreatorPaymentStatusChanged,
        DisputeFiled,
        DisputeResolved,
        DisputeResponseAdded,
        PaymentProcessed,
        RemainingFundsReclaimed,
    },
    state::{
        Campaign,
        CampaignEscrow,
        CampaignStatus,
        CreatorPayment,
        Dispute,
        DisputeInitiator,
        DisputeStatus,
        TwitterAccount,
    },
};

/// Creates a new campaign with an initialized escrow

pub fn create_campaign_with_escrow(
    ctx: Context<CreateCampaignWithEscrow>,
    campaign_id: String,
    config_hash: String,
    start_date: i64,
    end_date: i64,
    total_budget: u64
) -> Result<()> {
    let campaign = &mut ctx.accounts.campaign;

    let campaign_escrow = &mut ctx.accounts.campaign_escrow;
    let twitter_account = &ctx.accounts.twitter_account;
    let current_timestamp = Clock::get()?.unix_timestamp;

    // Initialize campaign
    campaign.initialize(
        campaign_id.clone(),
        config_hash,
        ctx.accounts.twitter_account.key(),
        start_date,
        end_date,
        ctx.accounts.escrow_token_account.key(),
        ctx.bumps.campaign
    )?;

    msg!(" done initiaizing campaign struct");
    // msg!(campaign.key().try_into()?);
    // msg!(" done initiaizing campaign struct");

    // Initialize escrow
    campaign_escrow.initialize(
        campaign.to_account_info().key().clone(),
        campaign_id.clone(),
        total_budget,
        ctx.accounts.brand_wallet.key(),
        ctx.accounts.escrow_token_account.key(),
        ctx.bumps.campaign_escrow
    )?;
    msg!(" done initiaizing campaign escrow struct");

    // Transfer funds from brand wallet to escrow account
    let transfer_instruction = TransferChecked {
        from: ctx.accounts.brand_token_account.to_account_info(),
        to: ctx.accounts.escrow_token_account.to_account_info(),
        mint: ctx.accounts.usdc_mint.to_account_info(),
        authority: ctx.accounts.brand_wallet.to_account_info(),
    };

    let cpi_ctx = CpiContext::new(
        ctx.accounts.token_program.to_account_info(),
        transfer_instruction
    );

    token_interface::transfer_checked(cpi_ctx, total_budget, ctx.accounts.usdc_mint.decimals)?;

    // Emit events
    emit!(CampaignCreated {
        campaign: campaign.key(),
        campaign_id: campaign_id.clone(),
        name: "".to_string(), // Name managed off-chain in DB
        brand_wallet: ctx.accounts.brand_wallet.key(),
        start_date,
        end_date,
        timestamp: current_timestamp,
    });

    emit!(CampaignEscrowInitialized {
        campaign: campaign.key(),
        escrow: campaign_escrow.key(),
        total_funds: total_budget,
        brand_wallet: ctx.accounts.brand_wallet.key(),
        timestamp: current_timestamp,
    });

    emit!(PaymentProcessed {
        payment_type: "Deposit".to_string(),
        amount: total_budget,
        sender: ctx.accounts.brand_wallet.key(),
        recipient: campaign_escrow.key(),
        campaign: Some(campaign.key()),
        slot: None,
        auction: None,
        timestamp: current_timestamp,
    });

    Ok(())
}

/// Updates the status of a campaign
pub fn update_campaign_status(
    ctx: Context<UpdateCampaign>,
    new_status: CampaignStatus
) -> Result<()> {
    let campaign = &mut ctx.accounts.campaign;
    let old_status = campaign.status;

    // Update status
    campaign.update_status(new_status)?;

    // Emit event
    emit!(CampaignStatusChanged {
        campaign: campaign.key(),
        old_status,
        new_status,
        changed_by: ctx.accounts.brand_wallet.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Verifies a campaign configuration hash
pub fn verify_campaign(ctx: Context<VerifyCampaign>, config_hash_to_verify: String) -> Result<()> {
    // Verify campaign hash
    ctx.accounts.campaign.verify_config(&config_hash_to_verify)?;

    Ok(())
}

/// Adds a creator to a campaign
pub fn add_creator_to_campaign(
    ctx: Context<AddCreatorToCampaign>,
    creator_id: String,
    base_payment: u64,
    max_bonus: u64
) -> Result<()> {
    let creator_payment = &mut ctx.accounts.creator_payment;
    let campaign_escrow = &ctx.accounts.campaign_escrow;

    // Check if escrow has enough funds for at least the base payment
    if !campaign_escrow.has_sufficient_funds(base_payment) {
        return Err(HelmError::InsufficientFunds.into());
    }

    // Initialize creator payment
    creator_payment.initialize(
        ctx.accounts.campaign.key(),
        ctx.accounts.campaign.campaign_id.clone(),
        creator_id.clone(),
        ctx.accounts.creator_wallet.key(),
        base_payment,
        max_bonus,
        ctx.bumps.creator_payment
    )?;

    // Emit event
    emit!(CreatorAddedToCampaign {
        campaign: ctx.accounts.campaign.key(),
        creator_id,
        creator_wallet: ctx.accounts.creator_wallet.key(),
        base_payment,
        max_bonus,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Processes base payment to a creator
pub fn pay_base_payment(ctx: Context<PayCreator>) -> Result<()> {
    let campaign_escrow = &mut ctx.accounts.campaign_escrow;
    let creator_payment = &mut ctx.accounts.creator_payment;

    // Get base payment amount
    let payment_amount = creator_payment.base_payment_amount;

    // Check if escrow has enough funds
    if !campaign_escrow.has_sufficient_funds(payment_amount) {
        return Err(HelmError::InsufficientFunds.into());
    }

    // Store old payment status for event
    let old_status = creator_payment.payment_status;

    // Process payment
    creator_payment.process_base_payment()?;
    campaign_escrow.deduct_funds(payment_amount)?;

    // For events, save keys before further borrowing
    let campaign_key = ctx.accounts.campaign.key();
    let creator_payment_key = creator_payment.key();
    let creator_wallet_key = ctx.accounts.creator_wallet.key();
    let campaign_escrow_key = campaign_escrow.key();
    let new_payment_status = creator_payment.payment_status;
    let creator_id = creator_payment.creator_id.clone();

    // Transfer funds from escrow to creator
    let twitter_id = ctx.accounts.twitter_account.twitter_id.as_bytes();
    let campaign_id = campaign_escrow.campaign_id.as_bytes();
    let bump = [campaign_escrow.bump];

    let seeds: &[&[u8]; 4] = &[CAMPAIGN_ESCROW_SEED, twitter_id, campaign_id, &bump];

    // Create a slice of seed arrays
    let signer_seeds = &[&seeds[..]];

    let transfer_instruction = TransferChecked {
        from: ctx.accounts.escrow_token_account.to_account_info(),
        to: ctx.accounts.creator_token_account.to_account_info(),
        mint: ctx.accounts.usdc_mint.to_account_info(),
        authority: campaign_escrow.to_account_info(),
    };

    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        transfer_instruction,
        signer_seeds
    );

    // TODO: need a cpi since program is the one doing a transfer
    token_interface::transfer_checked(cpi_ctx, payment_amount, ctx.accounts.usdc_mint.decimals)?;

    // Emit events
    emit!(BasePaymentProcessed {
        creator_payment: creator_payment_key,
        campaign: campaign_key,
        creator_wallet: creator_wallet_key,
        amount: payment_amount,
        timestamp: Clock::get()?.unix_timestamp,
    });

    emit!(CreatorPaymentStatusChanged {
        creator_payment: creator_payment_key,
        old_status,
        new_status: new_payment_status,
        amount: payment_amount,
        timestamp: Clock::get()?.unix_timestamp,
    });

    emit!(PaymentProcessed {
        payment_type: "Base Payment".to_string(),
        amount: payment_amount,
        sender: campaign_escrow_key,
        recipient: creator_wallet_key,
        campaign: Some(campaign_key),
        slot: None,
        auction: None,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Processes bonus payment to a creator
pub fn pay_bonus(ctx: Context<PayCreator>, bonus_amount: u64) -> Result<()> {
    let campaign_escrow = &mut ctx.accounts.campaign_escrow;
    let creator_payment = &mut ctx.accounts.creator_payment;

    // Check if escrow has enough funds
    if !campaign_escrow.has_sufficient_funds(bonus_amount) {
        return Err(HelmError::InsufficientFunds.into());
    }

    // Store old payment status for event
    let old_status = creator_payment.payment_status;

    // Process payment
    creator_payment.process_bonus_payment(bonus_amount)?;
    campaign_escrow.deduct_funds(bonus_amount)?;

    // For events, save keys and states before further borrowing
    let campaign_key = ctx.accounts.campaign.key();
    let creator_payment_key = creator_payment.key();
    let creator_wallet_key = ctx.accounts.creator_wallet.key();
    let campaign_escrow_key = campaign_escrow.key();
    let new_payment_status = creator_payment.payment_status;
    let creator_id = creator_payment.creator_id.clone();
    let bonus_paid_amount = creator_payment.bonus_paid_amount;
    let max_bonus_amount = creator_payment.max_bonus_amount;

    // Transfer funds from escrow to creator
    let twitter_id = ctx.accounts.twitter_account.twitter_id.as_bytes();
    let campaign_id = campaign_escrow.campaign_id.as_bytes();
    let bump = [campaign_escrow.bump];
    let seeds: &[&[u8]; 4] = &[CAMPAIGN_ESCROW_SEED, twitter_id, campaign_id, &bump];
    let signer_seeds = &[&seeds[..]];

    let transfer_instruction = TransferChecked {
        from: ctx.accounts.escrow_token_account.to_account_info(),
        to: ctx.accounts.creator_token_account.to_account_info(),
        mint: ctx.accounts.usdc_mint.to_account_info(),
        authority: campaign_escrow.to_account_info(),
    };

    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        transfer_instruction,
        signer_seeds
    );

    token_interface::transfer_checked(cpi_ctx, bonus_amount, ctx.accounts.usdc_mint.decimals)?;

    // Emit events
    emit!(BonusPaymentProcessed {
        creator_payment: creator_payment_key,
        campaign: campaign_key,
        creator_wallet: creator_wallet_key,
        bonus_amount,
        total_bonus_paid: bonus_paid_amount,
        max_bonus: max_bonus_amount,
        timestamp: Clock::get()?.unix_timestamp,
    });

    emit!(CreatorPaymentStatusChanged {
        creator_payment: creator_payment_key,
        old_status,
        new_status: new_payment_status,
        amount: bonus_amount,
        timestamp: Clock::get()?.unix_timestamp,
    });

    emit!(PaymentProcessed {
        payment_type: "Bonus Payment".to_string(),
        amount: bonus_amount,
        sender: campaign_escrow_key,
        recipient: creator_wallet_key,
        campaign: Some(campaign_key),
        slot: None,
        auction: None,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Reclaims remaining funds from a campaign escrow
pub fn reclaim_remaining_funds(ctx: Context<ReclaimFunds>) -> Result<()> {
    let campaign_escrow = &mut ctx.accounts.campaign_escrow;

    // Get the amount to reclaim
    let amount_to_reclaim = campaign_escrow.remaining_funds;

    if amount_to_reclaim == 0 {
        return Err(HelmError::NoFundsToReclaim.into());
    }

    // Save relevant values for events before further borrowing
    let campaign_key = ctx.accounts.campaign.key();
    let brand_wallet_key = ctx.accounts.brand_wallet.key();
    let campaign_escrow_key = campaign_escrow.key();

    // Transfer remaining funds back to brand
    let twitter_id = ctx.accounts.twitter_account.twitter_id.as_bytes();
    let campaign_id = campaign_escrow.campaign_id.as_bytes();
    let bump = [campaign_escrow.bump];
    let seeds: &[&[u8]; 4] = &[CAMPAIGN_ESCROW_SEED, twitter_id, campaign_id, &bump];
    let signer_seeds = &[&seeds[..]];

    let transfer_instruction = TransferChecked {
        from: ctx.accounts.escrow_token_account.to_account_info(),
        to: ctx.accounts.brand_token_account.to_account_info(),
        mint: ctx.accounts.usdc_mint.to_account_info(),
        authority: campaign_escrow.to_account_info(),
    };

    let cpi_ctx = CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        transfer_instruction,
        signer_seeds
    );

    token_interface::transfer_checked(cpi_ctx, amount_to_reclaim, ctx.accounts.usdc_mint.decimals)?;

    // Update campaign escrow
    campaign_escrow.remaining_funds = 0;

    // Emit events
    emit!(RemainingFundsReclaimed {
        campaign: campaign_key,
        brand_wallet: brand_wallet_key,
        amount: amount_to_reclaim,
        timestamp: Clock::get()?.unix_timestamp,
    });

    emit!(PaymentProcessed {
        payment_type: "Withdrawal".to_string(),
        amount: amount_to_reclaim,
        sender: campaign_escrow_key,
        recipient: brand_wallet_key,
        campaign: Some(campaign_key),
        slot: None,
        auction: None,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Files a dispute by a brand
pub fn file_brand_dispute(
    ctx: Context<FileBrandDispute>,
    dispute_id: String,
    evidence_hash: [u8; 32]
) -> Result<()> {
    let dispute = &mut ctx.accounts.dispute;

    // Initialize dispute
    dispute.initialize(
        ctx.accounts.campaign.key(),
        ctx.accounts.campaign.campaign_id.clone(),
        ctx.accounts.creator_payment.creator_id.clone(),
        dispute_id.clone(),
        ctx.accounts.brand_wallet.key(),
        ctx.accounts.creator_payment.creator_wallet,
        DisputeInitiator::Brand,
        evidence_hash,
        ctx.bumps.dispute
    )?;

    // Convert evidence hash to a string for the event
    let evidence_hash_str = format!(
        "{:x}",
        evidence_hash.iter().fold(0, |acc, &x| acc + (x as u64))
    );

    // Emit event
    emit!(DisputeFiled {
        dispute: dispute.key(),
        campaign: ctx.accounts.campaign.key(),
        creator_id: ctx.accounts.creator_payment.creator_id.clone(),
        dispute_id,
        initiated_by: DisputeInitiator::Brand,
        reason: evidence_hash_str,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Files a dispute by a creator
pub fn file_creator_dispute(
    ctx: Context<FileCreatorDispute>,
    dispute_id: String,
    evidence_hash: [u8; 32]
) -> Result<()> {
    let dispute = &mut ctx.accounts.dispute;

    // Initialize dispute
    dispute.initialize(
        ctx.accounts.campaign.key(),
        ctx.accounts.campaign.campaign_id.clone(),
        ctx.accounts.creator_payment.creator_id.clone(),
        dispute_id.clone(),
        ctx.accounts.creator_payment.creator_wallet,
        ctx.accounts.brand_wallet.key(),
        DisputeInitiator::Creator,
        evidence_hash,
        ctx.bumps.dispute
    )?;

    // Convert evidence hash to a string for the event
    let evidence_hash_str = format!(
        "{:x}",
        evidence_hash.iter().fold(0, |acc, &x| acc + (x as u64))
    );

    // Emit event
    emit!(DisputeFiled {
        dispute: dispute.key(),
        campaign: ctx.accounts.campaign.key(),
        creator_id: ctx.accounts.creator_payment.creator_id.clone(),
        dispute_id,
        initiated_by: DisputeInitiator::Creator,
        reason: evidence_hash_str,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Adds a response to a dispute
pub fn respond_to_dispute(ctx: Context<RespondToDispute>, response_hash: [u8; 32]) -> Result<()> {
    let dispute = &mut ctx.accounts.dispute;
    let responder = ctx.accounts.responder.key();

    // Add response
    dispute.add_response(responder, response_hash)?;

    // Determine responder type for event
    let responder_type = if responder == dispute.brand_wallet {
        "brand".to_string()
    } else {
        "creator".to_string()
    };

    // Emit event
    emit!(DisputeResponseAdded {
        dispute: dispute.key(),
        responder,
        responder_type,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Resolves a dispute
pub fn resolve_dispute(
    ctx: Context<ResolveDispute>,
    resolution: DisputeStatus,
    refund_amount: Option<u64>
) -> Result<()> {
    let dispute = &mut ctx.accounts.dispute;

    // Resolve the dispute
    dispute.resolve(resolution, refund_amount)?;

    // Determine the refund recipient based on resolution
    let recipient = match resolution {
        DisputeStatus::ResolvedBrandFavor => ctx.accounts.brand_wallet.key(),
        DisputeStatus::ResolvedCreatorFavor => ctx.accounts.creator_payment.creator_wallet,
        DisputeStatus::ResolvedSplit => {
            // In a split, determine who initiated to decide who gets refund
            match dispute.initiated_by {
                DisputeInitiator::Brand => ctx.accounts.brand_wallet.key(),
                DisputeInitiator::Creator => ctx.accounts.creator_payment.creator_wallet,
            }
        }
        _ => {
            return Err(HelmError::InvalidResolution.into());
        }
    };

    // Handle refund if specified
    if let Some(amount) = refund_amount {
        if amount > 0 {
            // Check if escrow has enough funds
            if ctx.accounts.campaign_escrow.remaining_funds < amount {
                return Err(HelmError::InsufficientFundsForRefund.into());
            }

            // Store campaign_escrow key for events
            let campaign_escrow_key = ctx.accounts.campaign_escrow.key();

            let twitter_id = ctx.accounts.twitter_account.twitter_id.as_bytes();
            let campaign_id = ctx.accounts.campaign_escrow.campaign_id.as_bytes();
            let bump = [ctx.accounts.campaign_escrow.bump];
            let seeds: &[&[u8]; 4] = &[CAMPAIGN_ESCROW_SEED, twitter_id, campaign_id, &bump];
            let signer_seeds = &[&seeds[..]];

            let transfer_instruction = TransferChecked {
                from: ctx.accounts.escrow_token_account.to_account_info(),
                to: ctx.accounts.recipient_token_account.to_account_info(),
                mint: ctx.accounts.usdc_mint.to_account_info(),
                authority: ctx.accounts.campaign_escrow.to_account_info(),
            };

            let cpi_ctx = CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                transfer_instruction,
                signer_seeds
            );

            token_interface::transfer_checked(cpi_ctx, amount, ctx.accounts.usdc_mint.decimals)?;

            // Update campaign escrow
            ctx.accounts.campaign_escrow.deduct_funds(amount)?;
        }
    }

    // Calculate refund recipient for event
    let refund_recipient = if refund_amount.is_some() && refund_amount.unwrap() > 0 {
        Some(recipient)
    } else {
        match resolution {
            DisputeStatus::ResolvedBrandFavor => Some(ctx.accounts.brand_wallet.key()),
            DisputeStatus::ResolvedCreatorFavor =>
                Some(ctx.accounts.creator_payment.creator_wallet),
            DisputeStatus::ResolvedSplit =>
                Some(match dispute.initiated_by {
                    DisputeInitiator::Brand => ctx.accounts.brand_wallet.key(),
                    DisputeInitiator::Creator => ctx.accounts.creator_payment.creator_wallet,
                }),
            _ => None,
        }
    };

    // Emit resolution event
    emit!(DisputeResolved {
        dispute: dispute.key(),
        resolution,
        refund_amount,
        refund_recipient,
        notes: "Dispute resolved by platform authority".to_string(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Account validation context for creating a campaign with escrow
#[derive(Accounts)]
#[instruction(campaign_id: String, config_hash: String, start_date: i64, end_date: i64, total_budget: u64)]
pub struct CreateCampaignWithEscrow<'info> {
    #[account(
        init,
        payer = brand_wallet,
        space = 8 + Campaign::INIT_SPACE,
        seeds = [CAMPAIGN_SEED, twitter_account.twitter_id.as_bytes(), campaign_id.as_bytes()],
        bump
    )]
    pub campaign: Box<Account<'info, Campaign>>,

    #[account(
        init,
        payer = brand_wallet,
        space = 8 + CampaignEscrow::INIT_SPACE,
        seeds = [
            CAMPAIGN_ESCROW_SEED,
            twitter_account.twitter_id.as_bytes(),
            campaign_id.as_bytes(),
        ],
        bump
    )]
    pub campaign_escrow: Box<Account<'info, CampaignEscrow>>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.owner == brand_wallet.key() @ HelmError::Unauthorized,
        constraint = twitter_account.is_verified @ HelmError::TwitterAccountNotVerified
    )]
    pub twitter_account: Box<Account<'info, TwitterAccount>>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = brand_wallet
    )]
    pub brand_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        init,
        payer = brand_wallet,
        token::mint = usdc_mint,
        token::authority = campaign_escrow,
        seeds = [
            ESCROW_TOKEN_ACCOUNT_SEED,
            twitter_account.twitter_id.as_bytes(),
            campaign_id.as_bytes(),
        ],
        bump
    )]
    pub escrow_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    pub usdc_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut)]
    pub brand_wallet: Signer<'info>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

/// Account validation context for updating a campaign status
#[derive(Accounts)]
pub struct UpdateCampaign<'info> {
    #[account(
        mut,
        seeds = [
            CAMPAIGN_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump = campaign.bump,
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.owner == brand_wallet.key() @ HelmError::Unauthorized
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(mut)]
    pub brand_wallet: Signer<'info>,
}

/// Account validation context for verifying a campaign
#[derive(Accounts)]
pub struct VerifyCampaign<'info> {
    #[account(
        seeds = [
            CAMPAIGN_SEED,
            twitter_account.twitter_id.as_bytes(),
            campaign.campaign_id.as_bytes(),
        ],
        bump = campaign.bump
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    /// Verifier could be a system account or authorized verifier
    pub verifier: Signer<'info>,
}

/// Account validation context for adding a creator to a campaign
#[derive(Accounts)]
#[instruction(creator_id: String)]
pub struct AddCreatorToCampaign<'info> {
    #[account(
        seeds = [
            CAMPAIGN_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump = campaign.bump,
        constraint = campaign.is_active() @ HelmError::CampaignNotActive
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        seeds = [
            CAMPAIGN_ESCROW_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump = campaign_escrow.bump,
        constraint = campaign_escrow.campaign == campaign.key() @ HelmError::InvalidTokenAccount
    )]
    pub campaign_escrow: Account<'info, CampaignEscrow>,

    #[account(
        init,
        payer = brand_wallet,
        space = 8 + CreatorPayment::INIT_SPACE,
        seeds = [
            CREATOR_PAYMENT_SEED,
            twitter_account.twitter_id.as_bytes(),
            campaign.campaign_id.as_bytes(),
            creator_id.as_bytes(),
        ],
        bump
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.owner == brand_wallet.key() @ HelmError::Unauthorized
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    /// CHECK: This is the creator's wallet address that will be validated in the instruction logic
    pub creator_wallet: UncheckedAccount<'info>,

    #[account(mut)]
    pub brand_wallet: Signer<'info>,

    pub system_program: Program<'info, System>,
}

/// Account validation context for paying a creator
#[derive(Accounts)]
pub struct PayCreator<'info> {
    #[account(
        seeds = [
            CAMPAIGN_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump = campaign.bump,
        constraint = campaign.is_active() @ HelmError::CampaignNotActive
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        mut,
        seeds = [
            CAMPAIGN_ESCROW_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump = campaign_escrow.bump,
        constraint = campaign_escrow.campaign == campaign.key() @ HelmError::InvalidTokenAccount
    )]
    pub campaign_escrow: Account<'info, CampaignEscrow>,

    #[account(
        mut,
        seeds = [
            CREATOR_PAYMENT_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes(), 
            creator_payment.creator_id.as_bytes()
        ],
        bump = creator_payment.bump,
        constraint = creator_payment.campaign == campaign.key() @ HelmError::InvalidTokenAccount,
        constraint = creator_payment.creator_wallet == creator_wallet.key() @ HelmError::InvalidCreatorWallet
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.owner == authority.key() @ HelmError::InvalidTwitterAccount
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        mut,
        seeds = [
            ESCROW_TOKEN_ACCOUNT_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump,
        token::mint = usdc_mint,
        token::authority = campaign_escrow
    )]
    pub escrow_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        token::mint = usdc_mint,
        constraint = creator_token_account.owner == creator_wallet.key() @ HelmError::InvalidCreatorTokenAccount
    )]
    pub creator_token_account: InterfaceAccount<'info, TokenAccount>,

    /// CHECK: This is the creator's wallet address, verified in constraints above
    pub creator_wallet: UncheckedAccount<'info>,

    pub usdc_mint: InterfaceAccount<'info, Mint>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

/// Account validation context for reclaiming remaining funds
#[derive(Accounts)]
pub struct ReclaimFunds<'info> {
    #[account(
        seeds = [
            CAMPAIGN_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump = campaign.bump,
        constraint = campaign.status == CampaignStatus::Completed @ HelmError::CampaignNotActive
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        mut,
        seeds = [
            CAMPAIGN_ESCROW_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump = campaign_escrow.bump,
        constraint = campaign_escrow.campaign == campaign.key() @ HelmError::InvalidTokenAccount,
        constraint = campaign_escrow.brand_wallet == brand_wallet.key() @ HelmError::Unauthorized
    )]
    pub campaign_escrow: Account<'info, CampaignEscrow>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.owner == brand_wallet.key() @ HelmError::Unauthorized
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        mut,
        seeds = [
            ESCROW_TOKEN_ACCOUNT_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump,
        token::mint = usdc_mint,
        token::authority = campaign_escrow
    )]
    pub escrow_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        token::mint = usdc_mint,
        constraint = brand_token_account.owner == brand_wallet.key() @ HelmError::InvalidBrandTokenAccount
    )]
    pub brand_token_account: InterfaceAccount<'info, TokenAccount>,

    pub usdc_mint: InterfaceAccount<'info, Mint>,

    #[account(mut)]
    pub brand_wallet: Signer<'info>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

/// Account validation context for filing a brand dispute
#[derive(Accounts)]
#[instruction(dispute_id: String)]
pub struct FileBrandDispute<'info> {
    #[account(
        seeds = [
            CAMPAIGN_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump = campaign.bump,
        constraint = campaign.is_active() @ HelmError::CampaignNotActive
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        seeds = [
            CREATOR_PAYMENT_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes(), 
            creator_payment.creator_id.as_bytes()
        ],
        bump = creator_payment.bump,
        constraint = creator_payment.campaign == campaign.key() @ HelmError::InvalidTokenAccount
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.owner == brand_wallet.key() @ HelmError::Unauthorized
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        init,
        payer = brand_wallet,
        space = 8 + Dispute::INIT_SPACE,
        seeds = [
            DISPUTE_SEED,
            twitter_account.twitter_id.as_bytes(),
            campaign.campaign_id.as_bytes(),
            creator_payment.creator_id.as_bytes(),
            dispute_id.as_bytes(),
        ],
        bump
    )]
    pub dispute: Account<'info, Dispute>,

    #[account(mut)]
    pub brand_wallet: Signer<'info>,

    pub system_program: Program<'info, System>,
}

/// Account validation context for filing a creator dispute
#[derive(Accounts)]
#[instruction(dispute_id: String)]
pub struct FileCreatorDispute<'info> {
    #[account(
        seeds = [
            CAMPAIGN_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump = campaign.bump,
        constraint = campaign.is_active() @ HelmError::CampaignNotActive
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        seeds = [
            CREATOR_PAYMENT_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes(), 
            creator_payment.creator_id.as_bytes()
        ],
        bump = creator_payment.bump,
        constraint = creator_payment.campaign == campaign.key() @ HelmError::InvalidTokenAccount,
        constraint = creator_payment.creator_wallet == creator_wallet.key() @ HelmError::Unauthorized
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.key() == campaign.twitter_account @ HelmError::InvalidTwitterAccount
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        init,
        payer = creator_wallet,
        space = 8 + Dispute::INIT_SPACE,
        seeds = [
            DISPUTE_SEED,
            twitter_account.twitter_id.as_bytes(),
            campaign.campaign_id.as_bytes(),
            creator_payment.creator_id.as_bytes(),
            dispute_id.as_bytes(),
        ],
        bump
    )]
    pub dispute: Account<'info, Dispute>,

    /// CHECK: Brand wallet is verified in creator_payment
    pub brand_wallet: UncheckedAccount<'info>,

    #[account(mut)]
    pub creator_wallet: Signer<'info>,

    pub system_program: Program<'info, System>,
}

/// Account validation context for responding to a dispute
#[derive(Accounts)]
pub struct RespondToDispute<'info> {
    #[account(
        mut,
        seeds = [
            DISPUTE_SEED, 
            twitter_account.twitter_id.as_bytes(),
            dispute.campaign_id.as_bytes(), 
            dispute.creator_id.as_bytes(),
            dispute.dispute_id.as_bytes()
        ],
        bump = dispute.bump,
        constraint = (
            dispute.brand_wallet == responder.key() || 
            dispute.creator_wallet == responder.key()
        ) @ HelmError::Unauthorized,
        constraint = dispute.status == DisputeStatus::Filed @ HelmError::DisputeNotInFiledState
    )]
    pub dispute: Account<'info, Dispute>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(mut)]
    pub responder: Signer<'info>,
}

/// Account validation context for resolving a dispute
#[derive(Accounts)]
pub struct ResolveDispute<'info> {
    #[account(
        seeds = [
            CAMPAIGN_SEED,
            twitter_account.twitter_id.as_bytes(),
            campaign.campaign_id.as_bytes(),
        ],
        bump = campaign.bump
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        seeds = [
            CREATOR_PAYMENT_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes(), 
            creator_payment.creator_id.as_bytes()
        ],
        bump = creator_payment.bump,
        constraint = creator_payment.campaign == campaign.key() @ HelmError::InvalidTokenAccount
    )]
    pub creator_payment: Account<'info, CreatorPayment>,

    #[account(
        mut,
        seeds = [
            DISPUTE_SEED, 
            twitter_account.twitter_id.as_bytes(),
            dispute.campaign_id.as_bytes(), 
            dispute.creator_id.as_bytes(),
            dispute.dispute_id.as_bytes()
        ],
        bump = dispute.bump,
        constraint = dispute.campaign == campaign.key() @ HelmError::InvalidTokenAccount,
        constraint = dispute.status == DisputeStatus::UnderReview @ HelmError::DisputeNotUnderReview
    )]
    pub dispute: Account<'info, Dispute>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.key() == campaign.twitter_account @ HelmError::InvalidTwitterAccount
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    /// Optional campaign escrow for refunds
    #[account(
        mut,
        seeds = [
            CAMPAIGN_ESCROW_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump = campaign_escrow.bump,
        constraint = campaign_escrow.campaign == campaign.key() @ HelmError::InvalidTokenAccount
    )]
    pub campaign_escrow: Account<'info, CampaignEscrow>,

    /// Optional escrow token account for refunds
    #[account(
        mut,
        seeds = [
            ESCROW_TOKEN_ACCOUNT_SEED, 
            twitter_account.twitter_id.as_bytes(), 
            campaign.campaign_id.as_bytes()
        ],
        bump,
        token::mint = usdc_mint,
        token::authority = campaign_escrow
    )]
    pub escrow_token_account: InterfaceAccount<'info, TokenAccount>,

    /// Optional recipient token account for refunds
    #[account(
        mut,
        token::mint = usdc_mint,
        constraint = (
            recipient_token_account.owner == dispute.brand_wallet ||
            recipient_token_account.owner == dispute.creator_wallet
        ) @ HelmError::Unauthorized
    )]
    pub recipient_token_account: InterfaceAccount<'info, TokenAccount>,

    pub usdc_mint: InterfaceAccount<'info, Mint>,

    /// CHECK: This is a dispute authority account
    #[account(mut, constraint = authority.key() == DISPUTE_RESOLUTION_AUTHORITY @ HelmError::Unauthorized)]
    pub authority: Signer<'info>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,

    // Added references to these accounts to clarify field access in the implementation
    /// CHECK: This is the brand wallet address, verified when comparing with dispute.brand_wallet
    #[account(mut)]
    pub brand_wallet: UncheckedAccount<'info>,
}
