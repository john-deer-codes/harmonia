// src/instructions/content.rs
use anchor_lang::prelude::*;
use crate::{
    constants::{
        ADMIN_LIST_SEED,
        CONTENT_METRICS_SEED,
        CONTENT_SEED,
        CONTENT_SLOT_SEED,
        CREATOR_LIST_SEED,
        TWITTER_ACCOUNT_SEED,
    },
    errors::HelmError,
    events::{
        ContentApproved,
        ContentCreated,
        ContentPublished,
        ContentRejected,
        ContentStatusChanged,
    },
    state::{
        AdminList,
        Content,
        ContentMetrics,
        ContentSlot,
        ContentStatus,
        ContentType,
        CreatorList,
        TwitterAccount, // Import from state instead of redefining
    },
};

/// Creates new content for a Twitter account
pub fn create_content(
    ctx: Context<CreateContent>,
    content_type: ContentType,
    content_hash: [u8; 32],
    content_uri: String,
    scheduled_for: Option<i64>
) -> Result<()> {
    let content = &mut ctx.accounts.content;
    let current_timestamp = Clock::get()?.unix_timestamp;

    // Initialize content
    content.initialize(
        ctx.accounts.twitter_account.key(),
        ctx.accounts.author.key(),
        content_type,
        content_hash,
        content_uri,
        scheduled_for,
        ctx.accounts.slot.as_ref().map(|slot| slot.key()),
        ctx.bumps.content,
        current_timestamp
    );

    // Emit event
    emit!(ContentCreated {
        content: content.key(),
        twitter_account: ctx.accounts.twitter_account.key(),
        author: ctx.accounts.author.key(),
        content_hash,
        slot: ctx.accounts.slot.as_ref().map(|slot| slot.key()),
        timestamp: current_timestamp,
    });

    Ok(())
}

/// Submits content for approval
pub fn submit_content_for_approval(ctx: Context<ContentAction>) -> Result<()> {
    let content = &mut ctx.accounts.content;
    let twitter_account = &ctx.accounts.twitter_account;

    // Store original status
    let old_status = content.status;

    // Submit content for approval with correct required_approvals check
    content.submit(ctx.accounts.authority.key(), twitter_account.required_approvals)?;

    // Emit event
    emit!(ContentStatusChanged {
        content: content.key(),
        old_status,
        new_status: content.status,
        changed_by: ctx.accounts.authority.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Approves content
pub fn approve_content(ctx: Context<ContentAction>) -> Result<()> {
    let content = &mut ctx.accounts.content;
    let twitter_account = &ctx.accounts.twitter_account;
    let admin = ctx.accounts.authority.key();

    // Store the old status for event emission
    let old_status = content.status;

    // Approve content
    content.approve(admin, twitter_account.required_approvals)?;

    // Emit approval event
    emit!(ContentApproved {
        content: content.key(),
        approved_by: admin,
        approval_count: content.approvals.len() as u8,
        required_approvals: twitter_account.required_approvals,
        timestamp: Clock::get()?.unix_timestamp,
    });

    // If status changed, emit status change event
    if content.status != old_status {
        emit!(ContentStatusChanged {
            content: content.key(),
            old_status,
            new_status: content.status,
            changed_by: admin,
            timestamp: Clock::get()?.unix_timestamp,
        });
    }

    Ok(())
}

/// Rejects content with a reason
pub fn reject_content(ctx: Context<ContentAction>, reason: String) -> Result<()> {
    let content = &mut ctx.accounts.content;
    let admin = ctx.accounts.authority.key();

    // Store the old status for event emission
    let old_status = content.status;

    // Reject content
    content.reject(reason.clone())?;

    // Emit rejection event
    emit!(ContentRejected {
        content: content.key(),
        rejected_by: admin,
        reason,
        timestamp: Clock::get()?.unix_timestamp,
    });

    // Emit status change event
    emit!(ContentStatusChanged {
        content: content.key(),
        old_status,
        new_status: ContentStatus::Rejected,
        changed_by: admin,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Cancels content
pub fn cancel_content(ctx: Context<ContentAction>) -> Result<()> {
    let content = &mut ctx.accounts.content;
    let old_status = content.status;

    // Cancel content
    content.cancel()?;

    // Emit status change event
    emit!(ContentStatusChanged {
        content: content.key(),
        old_status,
        new_status: ContentStatus::Canceled,
        changed_by: ctx.accounts.authority.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Publishes approved content
pub fn publish_content(ctx: Context<PublishContent>) -> Result<()> {
    let content = &mut ctx.accounts.content;
    let old_status = content.status;

    // Publish content
    content.publish()?;

    let current_timestamp = Clock::get()?.unix_timestamp;

    // Emit status change event
    emit!(ContentStatusChanged {
        content: content.key(),
        old_status,
        new_status: ContentStatus::Published,
        changed_by: ctx.accounts.publisher.key(),
        timestamp: current_timestamp,
    });

    // Emit publish event
    emit!(ContentPublished {
        content: content.key(),
        twitter_account: ctx.accounts.twitter_account.key(),
        author: content.author,
        published_at: current_timestamp,
        timestamp: current_timestamp,
    });

    // Initialize metrics if the account was passed
    if let Some(metrics) = &mut ctx.accounts.metrics {
        metrics.content = content.key();
        metrics.likes = 0;
        metrics.retweets = 0;
        metrics.replies = 0;
        metrics.quotes = 0;
        metrics.impressions = 0;
        metrics.updated_at = current_timestamp;
        metrics.bump = ctx.bumps.metrics.unwrap_or_default();
    }

    Ok(())
}

/// Updates metrics for published content
pub fn update_content_metrics(
    ctx: Context<UpdateContentMetrics>,
    likes: u32,
    retweets: u32,
    replies: u32,
    quotes: u32,
    impressions: u32
) -> Result<()> {
    let metrics = &mut ctx.accounts.metrics;

    // Update metrics
    metrics.likes = likes;
    metrics.retweets = retweets;
    metrics.replies = replies;
    metrics.quotes = quotes;
    metrics.impressions = impressions;
    metrics.updated_at = Clock::get()?.unix_timestamp;

    Ok(())
}

/// Account validation context for creating content
#[derive(Accounts)]
#[instruction(content_type: ContentType, content_hash: [u8; 32], content_uri: String, scheduled_for: Option<i64>)]
pub struct CreateContent<'info> {
    #[account(
        init,
        payer = author,
        space = 8 + Content::INIT_SPACE,

        seeds = [
            CONTENT_SEED,
            twitter_account.key().as_ref(),
            author.key().as_ref(),
            content_hash.as_ref(),
        ],
        bump
    )]
    pub content: Account<'info, Content>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = twitter_account.is_verified @ HelmError::TwitterAccountNotVerified
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        seeds = [ADMIN_LIST_SEED, twitter_account.twitter_id.as_bytes()],
        bump,
        constraint = admin_list.twitter_account == twitter_account.key() @ HelmError::InvalidTwitterAccount
    )]
    pub admin_list: Account<'info, AdminList>,

    #[account(
        seeds = [CREATOR_LIST_SEED, twitter_account.twitter_id.as_bytes()],
        bump,
        constraint = (
            // Author must be either the owner, an admin, or an authorized creator
            twitter_account.owner == author.key() ||
            admin_list.is_admin(&author.key()) ||
            creator_list.is_creator(&author.key())
        ) @ HelmError::Unauthorized
    )]
    pub creator_list: Account<'info, CreatorList>,

    /// Optional slot reference if content is for a specific slot
    #[account(
        seeds = [
            CONTENT_SLOT_SEED, 
            slot.twitter_account.as_ref(), 
            // slot.owner.as_ref(),  //TODO: fix
            &slot.slot_time.to_le_bytes()
        ],
        bump = slot.bump,
        constraint = slot.twitter_account == twitter_account.key() @ HelmError::InvalidTwitterAccount,
        // constraint = slot.twitter_account == author.key() @ HelmError::Unauthorized,
    )]
    pub slot: Option<Account<'info, ContentSlot>>,

    #[account(mut)]
    pub author: Signer<'info>,

    pub system_program: Program<'info, System>,
}

/// Account validation context for content actions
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
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = content.twitter_account == twitter_account.key() @ HelmError::InvalidTwitterAccount,
        constraint = twitter_account.is_verified @ HelmError::TwitterAccountNotVerified
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(
        seeds = [ADMIN_LIST_SEED, twitter_account.twitter_id.as_bytes()],
        bump,
        constraint = (
            // Admin can perform any action
            admin_list.is_admin(&authority.key()) ||
            // Author can submit/cancel their own content
            (content.author == authority.key() && 
             (content.status == ContentStatus::Draft || 
              content.status == ContentStatus::PendingApproval || 
              content.status == ContentStatus::Approved))
        ) @ HelmError::Unauthorized
    )]
    pub admin_list: Account<'info, AdminList>,

    #[account(mut)]
    pub authority: Signer<'info>,
}

/// Account validation context for publishing content
#[derive(Accounts)]
pub struct PublishContent<'info> {
    #[account(
        mut,
        seeds = [
            CONTENT_SEED,
            content.twitter_account.as_ref(),
            content.author.as_ref(),
            content.content_hash.as_ref()
        ],
        bump = content.bump,
        constraint = content.status == ContentStatus::Approved @ HelmError::InvalidContentStatus
    )]
    pub content: Account<'info, Content>,

    #[account(
        seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
        bump = twitter_account.bump,
        constraint = content.twitter_account == twitter_account.key() @ HelmError::InvalidTwitterAccount,
        constraint = twitter_account.is_verified @ HelmError::TwitterAccountNotVerified
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    /// Optional metrics account to initialize
    #[account(
        init_if_needed,
        payer = publisher,
        space = 8 + ContentMetrics::INIT_SPACE,
        seeds = [CONTENT_METRICS_SEED, content.key().as_ref()],
        bump
    )]
    pub metrics: Option<Account<'info, ContentMetrics>>,

    /// Publishing authority - likely a system account or verified publisher
    #[account(mut)]
    pub publisher: Signer<'info>,

    pub system_program: Program<'info, System>,
}

/// Account validation context for updating content metrics
#[derive(Accounts)]
pub struct UpdateContentMetrics<'info> {
    #[account(
        seeds = [
     CONTENT_SEED,
            content.twitter_account.as_ref(),
            content.author.as_ref(),
            content.content_hash.as_ref()
        ],
        bump = content.bump,
        constraint = content.status == ContentStatus::Published @ HelmError::InvalidContentStatus
    )]
    pub content: Account<'info, Content>,

    #[account(
        mut,
        seeds = [CONTENT_METRICS_SEED, content.key().as_ref()],
        bump
    )]
    pub metrics: Account<'info, ContentMetrics>,

    /// Metrics updater - likely a system account or analytics service
    pub updater: Signer<'info>,
}
