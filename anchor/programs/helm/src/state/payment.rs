// src/state/payment.rs
use anchor_lang::prelude::*;
use crate::errors::HelmError;

/// Transaction type for payment history
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
pub enum TransactionType {
    /// Deposit into escrow
    Deposit,
    /// Withdrawal from escrow
    Withdrawal,
    /// Payment to creator
    Payment,
    /// Refund to bidder
    Refund,
    /// Platform fee
    Fee,
    /// Dispute resolution
    Dispute,
}

/// Payment transaction record
#[account]
pub struct PaymentTransaction {
    /// Transaction source (campaign, auction, etc.)
    pub source: Pubkey,
    /// Transaction type
    pub transaction_type: TransactionType,
    /// Amount in USDC (lamports)
    pub amount: u64,
    /// Sender wallet
    pub sender: Pubkey,
    /// Recipient wallet
    pub recipient: Pubkey,
    /// Associated campaign (if applicable)
    pub campaign: Option<Pubkey>,
    /// Associated slot (if applicable)
    pub slot: Option<Pubkey>,
    /// Associated auction (if applicable)
    pub auction: Option<Pubkey>,
    /// Associated dispute (if applicable)
    pub dispute: Option<Pubkey>,
    /// Transaction memo/description
    pub memo: String,
    /// Transaction timestamp
    pub timestamp: i64,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Status of a payout
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
pub enum PayoutStatus {
    /// Pending approval
    Pending,
    /// Approved and ready for processing
    Approved,
    /// Successfully processed
    Processed,
    /// Failed to process
    Failed,
    /// Cancelled
    Cancelled,
}

/// Creator payout for completed work
#[account]
pub struct CreatorPayout {
    /// Creator wallet
    pub creator: Pubkey,
    /// Payout amount in USDC (lamports)
    pub amount: u64,
    /// Associated campaign (if applicable)
    pub campaign: Option<Pubkey>,
    /// Associated slot (if applicable)
    pub slot: Option<Pubkey>,
    /// Associated auction (if applicable)
    pub auction: Option<Pubkey>,
    /// Associated content delivery
    pub content_delivery: Option<Pubkey>,
    /// Current payout status
    pub status: PayoutStatus,
    /// Approved by (if applicable)
    pub approved_by: Option<Pubkey>,
    /// Failure reason (if applicable)
    pub failure_reason: Option<String>,
    /// Created timestamp
    pub created_at: i64,
    /// Processed timestamp (if applicable)
    pub processed_at: Option<i64>,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Creator revenue summary
#[account]
pub struct CreatorRevenue {
    /// Creator wallet
    pub creator: Pubkey,
    /// Associated Twitter account (if applicable)
    pub twitter_account: Option<Pubkey>,
    /// Total revenue earned (lifetime)
    pub total_revenue: u64,
    /// Campaign revenue (lifetime)
    pub campaign_revenue: u64,
    /// Auction revenue (lifetime)
    pub auction_revenue: u64,
    /// Total content count
    pub content_count: u32,
    /// Total slot count
    pub slot_count: u32,
    /// Total auction count
    pub auction_count: u32,
    /// Total campaign count
    pub campaign_count: u32,
    /// Last updated timestamp
    pub updated_at: i64,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Brand spending summary
#[account]
pub struct BrandSpending {
    /// Brand wallet
    pub brand: Pubkey,
    /// Associated Twitter account (if applicable)
    pub twitter_account: Option<Pubkey>,
    /// Total spent (lifetime)
    pub total_spent: u64,
    /// Campaign spending (lifetime)
    pub campaign_spent: u64,
    /// Auction spending (lifetime)
    pub auction_spent: u64,
    /// Total campaign count
    pub campaign_count: u32,
    /// Total auction count
    pub auction_count: u32,
    /// Total creator count
    pub creator_count: u32,
    /// Total content count
    pub content_count: u32,
    /// Last updated timestamp
    pub updated_at: i64,
    /// Bump for PDA derivation
    pub bump: u8,
}

// Implementation methods
impl PaymentTransaction {
    pub fn initialize(
        &mut self,
        source: Pubkey,
        transaction_type: TransactionType,
        amount: u64,
        sender: Pubkey,
        recipient: Pubkey,
        campaign: Option<Pubkey>,
        slot: Option<Pubkey>,
        auction: Option<Pubkey>,
        dispute: Option<Pubkey>,
        memo: String,
        bump: u8
    ) -> Result<()> {
        self.source = source;
        self.transaction_type = transaction_type;
        self.amount = amount;
        self.sender = sender;
        self.recipient = recipient;
        self.campaign = campaign;
        self.slot = slot;
        self.auction = auction;
        self.dispute = dispute;
        self.memo = memo;
        self.timestamp = Clock::get()?.unix_timestamp;
        self.bump = bump;

        Ok(())
    }
}

impl CreatorPayout {
    pub fn initialize(
        &mut self,
        creator: Pubkey,
        amount: u64,
        campaign: Option<Pubkey>,
        slot: Option<Pubkey>,
        auction: Option<Pubkey>,
        content_delivery: Option<Pubkey>,
        bump: u8
    ) -> Result<()> {
        if amount == 0 {
            return Err(HelmError::InvalidPayoutAmount.into());
        }

        self.creator = creator;
        self.amount = amount;
        self.campaign = campaign;
        self.slot = slot;
        self.auction = auction;
        self.content_delivery = content_delivery;
        self.status = PayoutStatus::Pending;
        self.approved_by = None;
        self.failure_reason = None;
        self.created_at = Clock::get()?.unix_timestamp;
        self.processed_at = None;
        self.bump = bump;

        Ok(())
    }

    /// Approve payout
    pub fn approve(&mut self, approver: Pubkey) -> Result<()> {
        if self.status != PayoutStatus::Pending {
            return Err(HelmError::InvalidPayoutStatus.into());
        }

        self.status = PayoutStatus::Approved;
        self.approved_by = Some(approver);

        Ok(())
    }

    /// Mark payout as processed
    pub fn process(&mut self) -> Result<()> {
        if self.status != PayoutStatus::Approved {
            return Err(HelmError::InvalidPayoutStatus.into());
        }

        self.status = PayoutStatus::Processed;
        self.processed_at = Some(Clock::get()?.unix_timestamp);

        Ok(())
    }

    /// Mark payout as failed
    pub fn fail(&mut self, reason: String) -> Result<()> {
        if self.status != PayoutStatus::Approved {
            return Err(HelmError::InvalidPayoutStatus.into());
        }

        self.status = PayoutStatus::Failed;
        self.failure_reason = Some(reason);

        Ok(())
    }

    /// Cancel pending payout
    pub fn cancel(&mut self) -> Result<()> {
        if self.status != PayoutStatus::Pending && self.status != PayoutStatus::Approved {
            return Err(HelmError::InvalidPayoutStatus.into());
        }

        self.status = PayoutStatus::Cancelled;

        Ok(())
    }
}

impl CreatorRevenue {
    pub fn initialize(
        &mut self,
        creator: Pubkey,
        twitter_account: Option<Pubkey>,
        bump: u8
    ) -> Result<()> {
        self.creator = creator;
        self.twitter_account = twitter_account;
        self.total_revenue = 0;
        self.campaign_revenue = 0;
        self.auction_revenue = 0;
        self.content_count = 0;
        self.slot_count = 0;
        self.auction_count = 0;
        self.campaign_count = 0;
        self.updated_at = Clock::get()?.unix_timestamp;
        self.bump = bump;

        Ok(())
    }

    /// Add campaign revenue
    pub fn add_campaign_revenue(&mut self, amount: u64) -> Result<()> {
        self.campaign_revenue = self.campaign_revenue
            .checked_add(amount)
            .ok_or(HelmError::CalculationError)?;

        self.total_revenue = self.total_revenue
            .checked_add(amount)
            .ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }

    /// Add auction revenue
    pub fn add_auction_revenue(&mut self, amount: u64) -> Result<()> {
        self.auction_revenue = self.auction_revenue
            .checked_add(amount)
            .ok_or(HelmError::CalculationError)?;

        self.total_revenue = self.total_revenue
            .checked_add(amount)
            .ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }

    /// Increment content count
    pub fn increment_content_count(&mut self) -> Result<()> {
        self.content_count = self.content_count.checked_add(1).ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }

    /// Increment slot count
    pub fn increment_slot_count(&mut self) -> Result<()> {
        self.slot_count = self.slot_count.checked_add(1).ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }

    /// Increment auction count
    pub fn increment_auction_count(&mut self) -> Result<()> {
        self.auction_count = self.auction_count.checked_add(1).ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }

    /// Increment campaign count
    pub fn increment_campaign_count(&mut self) -> Result<()> {
        self.campaign_count = self.campaign_count
            .checked_add(1)
            .ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }
}

impl BrandSpending {
    pub fn initialize(
        &mut self,
        brand: Pubkey,
        twitter_account: Option<Pubkey>,
        bump: u8
    ) -> Result<()> {
        self.brand = brand;
        self.twitter_account = twitter_account;
        self.total_spent = 0;
        self.campaign_spent = 0;
        self.auction_spent = 0;
        self.campaign_count = 0;
        self.auction_count = 0;
        self.creator_count = 0;
        self.content_count = 0;
        self.updated_at = Clock::get()?.unix_timestamp;
        self.bump = bump;

        Ok(())
    }

    /// Add campaign spending
    pub fn add_campaign_spending(&mut self, amount: u64) -> Result<()> {
        self.campaign_spent = self.campaign_spent
            .checked_add(amount)
            .ok_or(HelmError::CalculationError)?;

        self.total_spent = self.total_spent.checked_add(amount).ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }

    /// Add auction spending
    pub fn add_auction_spending(&mut self, amount: u64) -> Result<()> {
        self.auction_spent = self.auction_spent
            .checked_add(amount)
            .ok_or(HelmError::CalculationError)?;

        self.total_spent = self.total_spent.checked_add(amount).ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }

    /// Increment campaign count
    pub fn increment_campaign_count(&mut self) -> Result<()> {
        self.campaign_count = self.campaign_count
            .checked_add(1)
            .ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }

    /// Increment auction count
    pub fn increment_auction_count(&mut self) -> Result<()> {
        self.auction_count = self.auction_count.checked_add(1).ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }

    /// Increment creator count
    pub fn increment_creator_count(&mut self) -> Result<()> {
        self.creator_count = self.creator_count.checked_add(1).ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }

    /// Increment content count
    pub fn increment_content_count(&mut self) -> Result<()> {
        self.content_count = self.content_count.checked_add(1).ok_or(HelmError::CalculationError)?;

        self.updated_at = Clock::get()?.unix_timestamp;

        Ok(())
    }
}
