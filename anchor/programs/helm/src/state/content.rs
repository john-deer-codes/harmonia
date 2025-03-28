// src/state/content.rs
use anchor_lang::prelude::*;
use crate::errors::HelmError;

/// Type of content being created
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq)]
#[derive(InitSpace)]
pub enum ContentType {
    /// Single tweet
    Tweet,
    /// Thread with multiple tweets
    Thread {
        tweet_count: u8,
    },
}

/// Status of content in workflow
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Copy)]
#[derive(InitSpace)]
pub enum ContentStatus {
    /// Initial draft state
    Draft,
    /// Submitted and awaiting approval
    PendingApproval,
    /// Approved and ready for publication
    Approved,
    /// Rejected by admin
    Rejected,
    /// Successfully published
    Published,
    /// Failed to publish
    Failed,
    /// Canceled by author or admin
    Canceled,
}

/// Content for a Twitter account
#[account]
#[derive(InitSpace)]
pub struct Content {
    /// Reference to the Twitter account this content belongs to
    pub twitter_account: Pubkey,
    /// Content creator's public key
    pub author: Pubkey,
    /// Content type (single tweet or thread)
    pub content_type: ContentType,
    /// Keccak256 hash of the content
    pub content_hash: [u8; 32],
    /// URI to the content (IPFS, Arweave, etc.)
    #[max_len(100)]
    pub content_uri: String,
    /// Unix timestamp for scheduled publication
    pub scheduled_for: Option<i64>,
    /// Current content status
    pub status: ContentStatus,
    /// List of admin approvals (pubkeys)
    #[max_len(10)]
    pub approvals: Vec<Pubkey>,
    /// Reason for rejection if rejected
    #[max_len(64)]
    pub rejection_reason: Option<String>,
    /// Reason for failure if failed
    #[max_len(64)]
    pub failure_reason: Option<String>,
    /// Associated slot if this content is from an auction
    pub slot: Option<Pubkey>,
    /// When the content was created
    pub created_at: i64,
    /// Last time content was modified
    pub updated_at: i64,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Metrics for published content
#[account]
#[derive(InitSpace)]
pub struct ContentMetrics {
    /// Reference to the content
    pub content: Pubkey,
    /// Number of likes/favorites
    pub likes: u32,
    /// Number of retweets/shares
    pub retweets: u32,
    /// Number of replies/comments
    pub replies: u32,
    /// Number of quote tweets
    pub quotes: u32,
    /// Impressions count
    pub impressions: u32,
    /// When metrics were last updated
    pub updated_at: i64,
    /// Bump for PDA derivation
    pub bump: u8,
}

// Implementation methods
impl Content {
    pub fn initialize(
        &mut self,
        twitter_account: Pubkey,
        author: Pubkey,
        content_type: ContentType,
        content_hash: [u8; 32],
        content_uri: String,
        scheduled_for: Option<i64>,
        slot: Option<Pubkey>,
        bump: u8,
        timestamp: i64
    ) {
        self.twitter_account = twitter_account;
        self.author = author;
        self.content_type = content_type;
        self.content_hash = content_hash;
        self.content_uri = content_uri;
        self.scheduled_for = scheduled_for;
        self.status = ContentStatus::Draft;
        self.approvals = Vec::new();
        self.rejection_reason = None;
        self.failure_reason = None;
        self.slot = slot;
        self.created_at = timestamp;
        self.updated_at = timestamp;
        self.bump = bump;
    }

    /// Submit content for approval
    pub fn submit(&mut self, authority: Pubkey, required_approvals: u8) -> Result<()> {
        if self.status != ContentStatus::Draft {
            return Err(HelmError::InvalidContentStatus.into());
        }

        // Validate scheduled time if present
        if let Some(scheduled_time) = self.scheduled_for {
            let clock = Clock::get()?;
            if scheduled_time <= clock.unix_timestamp {
                return Err(HelmError::ScheduleTimeInPast.into());
            }

            // Minimum 5 minutes in future
            if scheduled_time < clock.unix_timestamp + 300 {
                return Err(HelmError::InvalidScheduleTime.into());
            }

            // Maximum 30 days in future
            if scheduled_time > clock.unix_timestamp + 30 * 24 * 60 * 60 {
                return Err(HelmError::InvalidScheduleTime.into());
            }
        }

        // Change status to PendingApproval first
        self.transition_to(ContentStatus::PendingApproval)?;

        // Auto-approve only if required_approvals is 1 and we have at least one approval
        if required_approvals == 1 && !self.approvals.is_empty() {
            self.transition_to(ContentStatus::Approved)?;
        }

        Ok(())
    }

    /// Approve content by an admin
    pub fn approve(&mut self, approver: Pubkey, required_approvals: u8) -> Result<()> {
        if self.status != ContentStatus::PendingApproval {
            return Err(HelmError::InvalidContentStatus.into());
        }

        if self.approvals.contains(&approver) {
            return Err(HelmError::AlreadyApproved.into());
        }

        // Prevent abuse by limiting total possible approvals
        if self.approvals.len() >= (required_approvals as usize) * 2 {
            return Err(HelmError::InvalidContentStatus.into());
        }

        self.approvals.push(approver);

        // Check if we have enough approvals to auto-approve
        if self.approvals.len() >= (required_approvals as usize) {
            self.transition_to(ContentStatus::Approved)?;
        }

        self.updated_at = Clock::get()?.unix_timestamp;
        Ok(())
    }

    /// Reject content with a reason
    pub fn reject(&mut self, reason: String) -> Result<()> {
        if self.status != ContentStatus::PendingApproval {
            return Err(HelmError::InvalidContentStatus.into());
        }

        self.transition_to(ContentStatus::Rejected)?;
        self.rejection_reason = Some(reason);
        self.updated_at = Clock::get()?.unix_timestamp;
        Ok(())
    }

    /// Cancel content
    pub fn cancel(&mut self) -> Result<()> {
        if self.is_terminal() {
            return Err(HelmError::ContentInTerminalState.into());
        }

        self.transition_to(ContentStatus::Canceled)?;
        self.updated_at = Clock::get()?.unix_timestamp;
        Ok(())
    }

    /// Mark content as published
    pub fn publish(&mut self) -> Result<()> {
        if self.status != ContentStatus::Approved {
            return Err(HelmError::InvalidContentStatus.into());
        }

        self.transition_to(ContentStatus::Published)?;
        self.updated_at = Clock::get()?.unix_timestamp;
        Ok(())
    }

    /// Mark content as failed to publish with a reason
    pub fn fail(&mut self, reason: String) -> Result<()> {
        if self.status != ContentStatus::Approved {
            return Err(HelmError::InvalidContentStatus.into());
        }

        self.transition_to(ContentStatus::Failed)?;
        self.failure_reason = Some(reason);
        self.updated_at = Clock::get()?.unix_timestamp;
        Ok(())
    }

    // Change content status with validation
    pub fn transition_to(&mut self, new_status: ContentStatus) -> Result<()> {
        if !self.can_transition_to(new_status) {
            return Err(HelmError::InvalidStateTransition.into());
        }

        if new_status == ContentStatus::Draft {
            self.approvals.clear();
            self.rejection_reason = None;
            self.failure_reason = None;
        }

        if self.status == ContentStatus::Rejected && new_status != ContentStatus::Rejected {
            self.rejection_reason = None;
        }

        self.status = new_status;
        self.updated_at = Clock::get()?.unix_timestamp;
        Ok(())
    }

    // Check if state transition is valid
    pub fn can_transition_to(&self, new_status: ContentStatus) -> bool {
        match (self.status, new_status) {
            // From Draft
            (ContentStatus::Draft, ContentStatus::PendingApproval) => true,
            (ContentStatus::Draft, ContentStatus::Canceled) => true,
            (ContentStatus::Draft, ContentStatus::Rejected) => true, //TODO

            // From PendingApproval
            (ContentStatus::PendingApproval, ContentStatus::Approved) => true,
            (ContentStatus::PendingApproval, ContentStatus::Rejected) => true,
            (ContentStatus::PendingApproval, ContentStatus::Canceled) => true,

            // From Approved
            (ContentStatus::Approved, ContentStatus::Published) => true,
            (ContentStatus::Approved, ContentStatus::Failed) => true,
            (ContentStatus::Approved, ContentStatus::Canceled) => true,
            (ContentStatus::Approved, ContentStatus::Rejected) => true, //TODO

            // From Rejected/Failed - allow retry
            (ContentStatus::Rejected, ContentStatus::Draft) => true,
            (ContentStatus::Failed, ContentStatus::Draft) => true,

            // Terminal states
            (ContentStatus::Published, _) => false,
            (ContentStatus::Canceled, _) => false,

            _ => false,
        }
    }

    // Check if content is in a terminal state
    pub fn is_terminal(&self) -> bool {
        matches!(
            self.status,
            ContentStatus::Published | ContentStatus::Failed | ContentStatus::Canceled
        )
    }
}
