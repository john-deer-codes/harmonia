// src/state/slot.rs
use anchor_lang::prelude::*;
use crate::errors::HelmError;

/// Status of a content slot
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
#[derive(InitSpace)]
pub enum SlotStatus {
    /// Available for auction
    Available,
    /// Currently being auctioned
    Auctioning,
    /// Sold but content not delivered
    Sold,
    /// Content delivered and completed
    Completed,
    /// Slot cancelled
    Cancelled,
}

/// Content slot representing a timeslot for posting
#[account]
#[derive(InitSpace)]
pub struct ContentSlot {
    /// Twitter account this slot belongs to
    pub twitter_account: Pubkey,
    /// Slot creator/owner
    pub owner: Pubkey,
    /// Unix timestamp of slot date
    pub slot_time: i64,
    /// Time (e.g., "15:00 UTC")
    // pub slot_time: String,
    /// Expected engagement rate in basis points (e.g., 550 = 5.5%)
    pub expected_engagement: u16,
    /// Maximum number of revisions allowed
    pub max_revisions: u8,
    /// Current slot status
    pub status: SlotStatus,
    /// Metrics from previous posts (avg likes, retweets, etc.)
    pub historical_engagement: Option<u32>,
    /// If slot is part of a campaign
    pub campaign: Option<Pubkey>,
    /// Current or last auction for this slot
    pub current_auction: Option<Pubkey>,
    /// When the slot was created
    pub created_at: i64,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Metadata about the NFT representation of a slot
#[account]
#[derive(InitSpace)]
pub struct SlotNFT {
    /// The content slot this NFT represents
    pub slot: Pubkey,
    /// NFT mint address
    pub mint: Pubkey,
    /// Token account holding the NFT
    pub token_account: Pubkey,
    /// Current owner of the NFT
    pub owner: Pubkey,
    /// Metadata account
    pub metadata: Pubkey,
    /// Master edition account
    pub master_edition: Pubkey,
    /// URI for NFT metadata
    #[max_len(1024)]
    pub uri: String,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Revision request for a content delivery
#[account]
#[derive(InitSpace)]
pub struct RevisionRequest {
    /// Slot being revised
    pub slot: Pubkey,
    /// Auction related to this revision
    pub auction: Pubkey,
    /// Who requested the revision
    pub requester: Pubkey,
    /// Revision description/details
    #[max_len(64)]
    pub description: String,
    /// Current revision status
    pub revision_status: RevisionStatus,
    /// When revision was requested
    pub requested_at: i64,
    /// When revision was completed (if applicable)
    pub completed_at: Option<i64>,
    /// Reference to the content being revised
    pub content: Pubkey,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Counter for revision requests
#[account]
#[derive(InitSpace)]
pub struct RevisionCounter {
    /// Slot this counter belongs to
    pub slot: Pubkey,
    /// Number of revisions made
    pub count: u8,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Status of a revision request
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
#[derive(InitSpace)]
pub enum RevisionStatus {
    /// Awaiting action
    Pending,
    /// Being worked on
    InProgress,
    /// Completed successfully
    Completed,
    /// Rejected by creator
    Rejected,
}

/// Status of content delivery
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
#[derive(InitSpace)]
pub enum DeliveryStatus {
    /// Not yet submitted
    NotSubmitted,
    /// Submitted for review
    Submitted,
    /// Accepted by buyer
    Accepted,
    /// Rejected by buyer
    Rejected,
}

/// Content delivery for a sold slot
#[account]
#[derive(InitSpace)]
pub struct ContentDelivery {
    /// The slot this delivery is for
    pub slot: Pubkey,
    /// Auction that sold this slot
    pub auction: Pubkey,
    /// Content creator
    pub creator: Pubkey,
    /// Auction winner/buyer
    pub winner: Pubkey,
    /// Reference to the content account
    pub content: Pubkey,
    /// Current delivery status
    pub status: DeliveryStatus,
    /// When content was submitted
    pub submitted_at: Option<i64>,
    /// When delivery was resolved (accepted/rejected)
    pub resolved_at: Option<i64>,
    /// Bump for PDA derivation
    pub bump: u8,
}

// Implementation methods
impl ContentSlot {
    pub fn initialize(
        &mut self,
        twitter_account: Pubkey,
        owner: Pubkey,
        slot_time: i64,
        expected_engagement: u16,
        max_revisions: u8,
        historical_engagement: Option<u32>,
        bump: u8
    ) -> Result<()> {
        // Validate date is in the future
        let current_time = Clock::get()?.unix_timestamp;
        if slot_time <= current_time {
            return Err(HelmError::SlotTimeInPast.into());
        }

        // Initialize slot
        self.twitter_account = twitter_account;
        self.owner = owner;
        self.slot_time = slot_time;
        self.expected_engagement = expected_engagement;
        self.max_revisions = max_revisions;
        self.status = SlotStatus::Available;
        self.historical_engagement = historical_engagement;
        self.campaign = None;
        self.current_auction = None;
        self.created_at = current_time;
        self.bump = bump;

        Ok(())
    }

    pub fn mark_as_auctioning(&mut self, auction: Pubkey) -> Result<()> {
        if self.status != SlotStatus::Available {
            return Err(HelmError::SlotNotAvailable.into());
        }

        self.status = SlotStatus::Auctioning;
        self.current_auction = Some(auction);

        Ok(())
    }

    pub fn mark_as_sold(&mut self) -> Result<()> {
        if self.status != SlotStatus::Auctioning {
            return Err(HelmError::SlotNotAuctioning.into());
        }

        self.status = SlotStatus::Sold;

        Ok(())
    }

    pub fn mark_as_completed(&mut self) -> Result<()> {
        if self.status != SlotStatus::Sold {
            return Err(HelmError::SlotNotSold.into());
        }

        self.status = SlotStatus::Completed;

        Ok(())
    }

    pub fn mark_as_available(&mut self) -> Result<()> {
        // Can only transition to available from auctioning (cancelled auction)
        // or from sold (cancelled purchase)
        if self.status != SlotStatus::Auctioning && self.status != SlotStatus::Sold {
            return Err(HelmError::InvalidSlotStatus.into());
        }

        self.status = SlotStatus::Available;

        Ok(())
    }

    pub fn cancel(&mut self) -> Result<()> {
        if self.status == SlotStatus::Completed || self.status == SlotStatus::Cancelled {
            return Err(HelmError::InvalidSlotStatus.into());
        }

        self.status = SlotStatus::Cancelled;

        Ok(())
    }

    pub fn is_active(&self) -> bool {
        self.status != SlotStatus::Cancelled && self.status != SlotStatus::Completed
    }
}

impl RevisionRequest {
    pub fn initialize(
        &mut self,
        slot: Pubkey,
        auction: Pubkey,
        requester: Pubkey,
        description: String,
        content: Pubkey,
        bump: u8
    ) -> Result<()> {
        if description.is_empty() {
            return Err(HelmError::InvalidRevisionDescription.into());
        }

        self.slot = slot;
        self.auction = auction;
        self.requester = requester;
        self.description = description;
        self.revision_status = RevisionStatus::Pending;
        self.requested_at = Clock::get()?.unix_timestamp;
        self.completed_at = None;
        self.content = content;
        self.bump = bump;

        Ok(())
    }

    pub fn mark_in_progress(&mut self) -> Result<()> {
        if self.revision_status != RevisionStatus::Pending {
            return Err(HelmError::RevisionNotPending.into());
        }

        self.revision_status = RevisionStatus::InProgress;

        Ok(())
    }

    pub fn complete(&mut self) -> Result<()> {
        if
            self.revision_status != RevisionStatus::Pending &&
            self.revision_status != RevisionStatus::InProgress
        {
            return Err(HelmError::RevisionNotInProgress.into());
        }

        self.revision_status = RevisionStatus::Completed;
        self.completed_at = Some(Clock::get()?.unix_timestamp);

        Ok(())
    }

    pub fn reject(&mut self) -> Result<()> {
        if self.revision_status != RevisionStatus::Pending {
            return Err(HelmError::RevisionNotPending.into());
        }

        self.revision_status = RevisionStatus::Rejected;

        Ok(())
    }
}

impl ContentDelivery {
    pub fn initialize(
        &mut self,
        slot: Pubkey,
        auction: Pubkey,
        creator: Pubkey,
        winner: Pubkey,
        content: Pubkey,
        bump: u8
    ) -> Result<()> {
        self.slot = slot;
        self.auction = auction;
        self.creator = creator;
        self.winner = winner;
        self.content = content;
        self.status = DeliveryStatus::NotSubmitted;
        self.submitted_at = None;
        self.resolved_at = None;
        self.bump = bump;

        Ok(())
    }

    pub fn submit(&mut self) -> Result<()> {
        if self.status != DeliveryStatus::NotSubmitted {
            return Err(HelmError::InvalidDeliveryStatus.into());
        }

        self.status = DeliveryStatus::Submitted;
        self.submitted_at = Some(Clock::get()?.unix_timestamp);

        Ok(())
    }

    pub fn accept(&mut self) -> Result<()> {
        if self.status != DeliveryStatus::Submitted {
            return Err(HelmError::InvalidDeliveryStatus.into());
        }

        self.status = DeliveryStatus::Accepted;
        self.resolved_at = Some(Clock::get()?.unix_timestamp);

        Ok(())
    }

    pub fn reject(&mut self) -> Result<()> {
        if self.status != DeliveryStatus::Submitted {
            return Err(HelmError::InvalidDeliveryStatus.into());
        }

        self.status = DeliveryStatus::Rejected;
        self.resolved_at = Some(Clock::get()?.unix_timestamp);

        Ok(())
    }
}

impl RevisionCounter {
    pub fn initialize(&mut self, slot: Pubkey, bump: u8) -> Result<()> {
        self.slot = slot;
        self.count = 0;
        self.bump = bump;

        Ok(())
    }

    pub fn increment(&mut self, max_revisions: u8) -> Result<()> {
        if self.count >= max_revisions {
            return Err(HelmError::MaxRevisionsReached.into());
        }

        self.count = self.count.checked_add(1).ok_or(HelmError::MaxRevisionsReached)?;

        Ok(())
    }
}
