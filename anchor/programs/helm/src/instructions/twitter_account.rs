// src/instructions/twitter_account.rs
use anchor_lang::prelude::*;
use crate::{
    constants::{ ADMIN_LIST_SEED, CREATOR_LIST_SEED, TWITTER_ACCOUNT_SEED, VERIFICATION_AUTHORITY },
    errors::HelmError,
    events::{
        AdminAdded,
        AdminRemoved,
        CreatorAdded,
        CreatorRemoved,
        TwitterAccountRegistered,
        TwitterAccountVerified,
    },
    state::{ AdminList, CreatorList, TwitterAccount },
};

/// Registers a new Twitter account with the platform
pub fn register_twitter_account(
    ctx: Context<RegisterTwitterAccount>,
    twitter_id: String,
    twitter_handle: String,
    required_approvals: u8
) -> Result<()> {
    // Validate inputs
    if twitter_id.is_empty() || !twitter_id.chars().all(|c| c.is_ascii_digit()) {
        return Err(HelmError::InvalidTwitterId.into());
    }

    if
        twitter_handle.is_empty() ||
        !twitter_handle.chars().all(|c| (c.is_alphanumeric() || c == '_'))
    {
        return Err(HelmError::InvalidTwitterHandle.into());
    }

    if required_approvals == 0 || required_approvals > 10 {
        return Err(HelmError::InvalidRequiredApprovals.into());
    }

    let twitter_account = &mut ctx.accounts.twitter_account;
    let admin_list = &mut ctx.accounts.admin_list;
    let creator_list = &mut ctx.accounts.creator_list;
    let current_timestamp = Clock::get()?.unix_timestamp;

    // Initialize Twitter account
    twitter_account.initialize(
        ctx.accounts.owner.key(), //TODO: is this the right owner fr?
        twitter_id.clone(),
        twitter_handle.clone(),
        required_approvals,
        current_timestamp,
        ctx.bumps.twitter_account
    )?;

    // Initialize admin list with owner as first admin
    admin_list.initialize(twitter_account.key(), ctx.accounts.owner.key(), ctx.bumps.admin_list)?;

    // Initialize creator list
    creator_list.initialize(
        twitter_account.key(),
        ctx.accounts.owner.key(),
        ctx.bumps.creator_list
    )?;

    // Emit event
    emit!(TwitterAccountRegistered {
        twitter_account: twitter_account.key(),
        owner: ctx.accounts.owner.key(),
        twitter_id: twitter_id,
        twitter_handle: twitter_handle,
        timestamp: current_timestamp,
    });

    Ok(())
}

/// Verifies a registered Twitter account
pub fn verify_twitter_account(ctx: Context<VerifyTwitterAccount>) -> Result<()> {
    let twitter_account = &mut ctx.accounts.twitter_account;

    // Check if already verified
    if twitter_account.is_verified {
        return Err(HelmError::TwitterAccountAlreadyVerified.into());
    }

    // Update verification status
    twitter_account.is_verified = true;

    // Emit event
    emit!(TwitterAccountVerified {
        twitter_account: twitter_account.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Adds an admin to a Twitter account
pub fn add_admin(ctx: Context<ManageAdmin>, admin: Pubkey) -> Result<()> {
    let admin_list = &mut ctx.accounts.admin_list;

    // Add admin
    admin_list.add_admin(admin)?;

    // Emit event
    emit!(AdminAdded {
        twitter_account: ctx.accounts.twitter_account.key(),
        admin,
        added_by: ctx.accounts.owner.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Removes an admin from a Twitter account
pub fn remove_admin(ctx: Context<ManageAdmin>, admin: Pubkey) -> Result<()> {
    let admin_list = &mut ctx.accounts.admin_list;

    // Remove admin
    admin_list.remove_admin(&admin)?;

    // Emit event
    emit!(AdminRemoved {
        twitter_account: ctx.accounts.twitter_account.key(),
        admin,
        removed_by: ctx.accounts.owner.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Adds a creator to a Twitter account
pub fn add_creator(ctx: Context<ManageCreator>, creator: Pubkey) -> Result<()> {
    let creator_list = &mut ctx.accounts.creator_list;

    // Add creator
    creator_list.add_creator(creator)?;

    // Emit event
    emit!(CreatorAdded {
        twitter_account: ctx.accounts.twitter_account.key(),
        creator,
        added_by: ctx.accounts.owner.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Removes a creator from a Twitter account
pub fn remove_creator(ctx: Context<ManageCreator>, creator: Pubkey) -> Result<()> {
    let creator_list = &mut ctx.accounts.creator_list;

    // Remove creator
    creator_list.remove_creator(&creator)?;

    // Emit event
    emit!(CreatorRemoved {
        twitter_account: ctx.accounts.twitter_account.key(),
        creator,
        removed_by: ctx.accounts.owner.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Updates the required approvals for a Twitter account
pub fn update_required_approvals(
    ctx: Context<UpdateTwitterAccount>,
    new_required_approvals: u8
) -> Result<()> {
    let twitter_account = &mut ctx.accounts.twitter_account;

    // Update required approvals
    twitter_account.update_required_approvals(new_required_approvals)?;

    Ok(())
}

/// Account validation context for registering a Twitter account
#[derive(Accounts)]
#[instruction(twitter_id: String, twitter_handle: String, required_approvals: u8)]
pub struct RegisterTwitterAccount<'info> {
    #[account(
        init,
        payer = owner,
        space = 8 + TwitterAccount::INIT_SPACE,
        seeds = [TWITTER_ACCOUNT_SEED, twitter_id.as_bytes()],
        bump
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        init,
        payer = owner,
        space = 8 + AdminList::INIT_SPACE,
        seeds = [ADMIN_LIST_SEED, twitter_id.as_bytes()],
        bump
    )]
    pub admin_list: Account<'info, AdminList>,

    #[account(
        init,
        payer = owner,
        space = 8 + CreatorList::INIT_SPACE,
        seeds = [CREATOR_LIST_SEED, twitter_id.as_bytes()],
        bump
    )]
    pub creator_list: Account<'info, CreatorList>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

/// Account validation context for verifying a Twitter account
#[derive(Accounts)]
pub struct VerifyTwitterAccount<'info> {
    #[account(
        mut,
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        // constraint = twitter_account.owner == authority.key() @ HelmError::Unauthorized
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    /// CHECK: This is a verification authority account - specific implementation details would depend on your verification process
    #[account(constraint = authority.key() == VERIFICATION_AUTHORITY @ HelmError::Unauthorized)]
    pub authority: Signer<'info>,
}

/// Account validation context for managing admins
#[derive(Accounts)]
pub struct ManageAdmin<'info> {
    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.owner == owner.key() @ HelmError::Unauthorized
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        mut,
        seeds = [ADMIN_LIST_SEED, twitter_account.twitter_id.as_bytes()],
        bump = admin_list.bump,
        constraint = admin_list.twitter_account == twitter_account.key() @ HelmError::InvalidTwitterAccount
    )]
    pub admin_list: Account<'info, AdminList>,

    #[account(mut)]
    pub owner: Signer<'info>,
}

/// Account validation context for managing creators
#[derive(Accounts)]
pub struct ManageCreator<'info> {
    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.owner == owner.key() @ HelmError::Unauthorized
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        mut,
        seeds = [CREATOR_LIST_SEED, twitter_account.twitter_id.as_bytes()],
        bump = creator_list.bump,
        constraint = creator_list.twitter_account == twitter_account.key() @ HelmError::InvalidTwitterAccount
    )]
    pub creator_list: Account<'info, CreatorList>,

    #[account(mut)]
    pub owner: Signer<'info>,
}

/// Account validation context for updating Twitter account settings
#[derive(Accounts)]
pub struct UpdateTwitterAccount<'info> {
    #[account(
        mut,
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.owner == owner.key() @ HelmError::Unauthorized
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(mut)]
    pub owner: Signer<'info>,
}
