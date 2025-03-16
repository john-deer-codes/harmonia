// File: src/instructions/content/mod.rs

// use anchor_lang::prelude::*;
// use crate::{
//     contexts::content::{ SubmitContentAction, ContentAction },
//     enums::ContentStatus,
//     errors::HelmError,
// };

use anchor_lang::prelude::*;
use crate::constants::{ ADMIN_LIST_SEED, TWITTER_ACCOUNT_SEED, CONTENT_SEED, BASE_CONTENT_SIZE };
use crate::state::{ Content, TwitterAccount, AdminList };
use crate::errors::HelmError;
use crate::enums::{ ContentStatus, ContentType };

// Base context that others will derive from
pub trait ContentValidator {
    fn validate_authority(&self) -> Result<()>;
    fn validate_content_status(&self) -> Result<()>;
    fn validate_admin_authority(&self) -> Result<()>;
    fn validate_content_uniqueness(&self) -> Result<()>;
}

#[derive(Accounts)]
#[instruction(content_type: ContentType, content_hash: [u8; 32])]
pub struct SubmitContentAction<'info> {
    #[account(
        init,
        payer = authority,
        space = BASE_CONTENT_SIZE,
        seeds = [
            CONTENT_SEED,
            twitter_account.key().as_ref(),
            authority.key().as_ref(),
            content_hash.as_ref(),
        ],
        bump
    )]
    pub content: Account<'info, Content>,

    #[account(
        seeds = [
            TWITTER_ACCOUNT_SEED,
            twitter_account.twitter_id.as_bytes(),
        ],
        bump = twitter_account.bump,
        constraint = twitter_account.is_verified @ HelmError::TwitterAccountNotVerified
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        seeds = [ADMIN_LIST_SEED, twitter_account.twitter_id.as_bytes()],
        bump = admin_list.bump,
        constraint = admin_list.admins.contains(&authority.key()) @ HelmError::Unauthorized
    )]
    pub admin_list: Account<'info, AdminList>,

    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ContentAction<'info> {
    #[account(
        mut,
        seeds = [
            CONTENT_SEED,
            content.twitter_account.as_ref(),
            content.author.as_ref(), 
            content.content_hash.as_ref()
        ],
        bump = content.bump,
        constraint = !content.is_terminal() @ HelmError::ContentInTerminalState
    )]
    pub content: Account<'info, Content>,

    #[account(
        seeds = [
            TWITTER_ACCOUNT_SEED,
            twitter_account.twitter_id.as_bytes(),
        ],
        bump = twitter_account.bump,
        constraint = content.twitter_account == twitter_account.key() @ HelmError::InvalidTwitterAccount,
        constraint = twitter_account.is_verified @ HelmError::TwitterAccountNotVerified
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        seeds = [ADMIN_LIST_SEED, twitter_account.twitter_id.as_bytes()],
        bump = admin_list.bump,
        constraint = admin_list.admins.contains(&authority.key()) @ HelmError::Unauthorized
    )]
    pub admin_list: Account<'info, AdminList>,

    pub authority: Signer<'info>,
}

impl<'info> ContentValidator for ContentAction<'info> {
    fn validate_content_uniqueness(&self) -> Result<()> {
        // Additional uniqueness checks if needed
        Ok(())
    }
    fn validate_authority(&self) -> Result<()> {
        require!(self.admin_list.admins.contains(&self.authority.key()), HelmError::Unauthorized);
        Ok(())
    }

    fn validate_content_status(&self) -> Result<()> {
        require!(!self.content.is_terminal(), HelmError::ContentInTerminalState);
        Ok(())
    }

    fn validate_admin_authority(&self) -> Result<()> {
        require!(self.twitter_account.is_verified, HelmError::TwitterAccountNotVerified);
        Ok(())
    }
}

pub fn submit_for_approval(ctx: Context<SubmitContentAction>) -> Result<()> {
    let content = &mut ctx.accounts.content;
    let clock = Clock::get()?;

    // Validate schedule time if present
    if let Some(scheduled_time) = content.scheduled_for {
        require!(scheduled_time > clock.unix_timestamp, HelmError::ScheduleTimeInPast);
        content.validate_scheduled_time(&clock)?;
    }

    // Transition to pending approval
    content.transition_to(ContentStatus::PendingApproval)?;

    // Handle initial approval from submitter
    let approver_key = ctx.accounts.authority.key();
    if !content.approvals.contains(&approver_key) {
        content.approvals.push(approver_key);

        // Check if we have enough approvals to auto-approve
        let required_approvals = ctx.accounts.twitter_account.required_approvals as usize;
        if content.approvals.len() >= required_approvals {
            content.transition_to(ContentStatus::Approved)?;
        }
    }

    Ok(())
}

pub fn approve_content(ctx: Context<ContentAction>) -> Result<()> {
    let content = &mut ctx.accounts.content;
    let twitter_account = &ctx.accounts.twitter_account;
    let approver_key = ctx.accounts.authority.key();
    let clock = Clock::get()?;

    // Validate current state
    require!(content.status == ContentStatus::PendingApproval, HelmError::InvalidContentStatus);
    require!(!content.approvals.contains(&approver_key), HelmError::AlreadyApproved);

    // Check schedule time if present
    if let Some(scheduled_time) = content.scheduled_for {
        require!(scheduled_time > clock.unix_timestamp, HelmError::ScheduleTimeInPast);
    }

    // Get required approvals
    let required_approvals = twitter_account.required_approvals as usize;

    // Verify we won't exceed max approvals
    require!(content.approvals.len() < required_approvals * 2, HelmError::InvalidContentStatus);

    // Add the approval
    content.approvals.push(approver_key);

    // Check if we've hit the required approvals
    if content.approvals.len() >= required_approvals {
        content.transition_to(ContentStatus::Approved)?;
    }

    content.updated_at = clock.unix_timestamp;
    Ok(())
}

pub fn reject_content(ctx: Context<ContentAction>, reason: String) -> Result<()> {
    let content = &mut ctx.accounts.content;

    require!(content.status == ContentStatus::PendingApproval, HelmError::InvalidContentStatus);
    content.transition_to(ContentStatus::Rejected)?;
    content.rejection_reason = Some(reason);
    content.updated_at = Clock::get()?.unix_timestamp;

    Ok(())
}

pub fn cancel_content(ctx: Context<ContentAction>) -> Result<()> {
    let content = &mut ctx.accounts.content;

    require!(!content.is_terminal(), HelmError::ContentInTerminalState);
    content.transition_to(ContentStatus::Canceled)?;
    content.updated_at = Clock::get()?.unix_timestamp;

    Ok(())
}
