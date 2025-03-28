// src/state/campaign.rs
use anchor_lang::prelude::*;
use crate::errors::HelmError;

/// Status of a brand campaign
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
#[derive(InitSpace)]
pub enum CampaignStatus {
    /// Campaign is active and running
    Active,
    /// Campaign is paused temporarily
    Paused,
    /// Campaign has completed
    Completed,
    /// Campaign was cancelled
    Cancelled,
}

/// Campaign verification data
#[account]
#[derive(InitSpace)]
pub struct Campaign {
    /// Unique campaign identifier (matches off-chain database ID)
    #[max_len(64)]
    pub campaign_id: String,
    /// SHA-256 hash of campaign configuration
    #[max_len(64)]
    pub config_hash: String,
    /// Twitter account this campaign belongs to
    pub twitter_account: Pubkey,
    /// Campaign creation timestamp
    pub creation_timestamp: i64,
    /// Campaign start date
    pub start_date: i64,
    /// Campaign end date
    pub end_date: i64,
    /// Current campaign status
    pub status: CampaignStatus,
    /// Associated escrow account
    pub escrow: Pubkey,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Campaign escrow to manage funds
#[account]
#[derive(InitSpace)]
pub struct CampaignEscrow {
    /// Reference to campaign
    pub campaign: Pubkey,
    /// Unique campaign identifier
    #[max_len(100)]
    pub campaign_id: String,
    /// Total funds allocated (USDC in lamports)
    pub total_funds: u64,
    /// Brand wallet address
    pub brand_wallet: Pubkey,
    /// Remaining funds
    pub remaining_funds: u64,
    /// USDC token account
    pub token_account: Pubkey,
    /// Creation timestamp
    pub creation_timestamp: i64,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Payment status for creator payments
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
#[derive(InitSpace)]
pub enum PaymentStatus {
    /// Payment pending
    Pending,
    /// Base payment has been paid
    BasePaid,
    /// Bonus payment has been paid
    BonusPaid,
    /// Payment completed
    Completed,
}

/// Creator payment data
#[account]
#[derive(InitSpace)]
pub struct CreatorPayment {
    /// Reference to campaign
    pub campaign: Pubkey,
    /// Campaign ID
    #[max_len(36)]
    pub campaign_id: String,
    /// Creator ID/identifier
    #[max_len(36)]
    pub creator_id: String,
    /// Creator wallet address
    pub creator_wallet: Pubkey,
    /// Base payment amount
    pub base_payment_amount: u64,
    /// Whether base payment has been paid
    pub base_payment_paid: bool,
    /// Maximum bonus amount
    pub max_bonus_amount: u64,
    /// Total bonus paid so far
    pub bonus_paid_amount: u64,
    /// Current payment status
    pub payment_status: PaymentStatus,
    /// Last payment timestamp
    pub last_payment_timestamp: Option<i64>,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Status of a dispute
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
#[derive(InitSpace)]
pub enum DisputeStatus {
    /// Dispute has been filed
    Filed,
    /// Dispute is under review
    UnderReview,
    /// Resolved in brand's favor
    ResolvedBrandFavor,
    /// Resolved in creator's favor
    ResolvedCreatorFavor,
    /// Resolved with a split decision
    ResolvedSplit,
}

/// Who initiated the dispute
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
#[derive(InitSpace)]
pub enum DisputeInitiator {
    /// Brand initiated
    Brand,
    /// Creator initiated
    Creator,
}

/// Campaign dispute information
#[account]
#[derive(InitSpace)]
pub struct Dispute {
    /// Reference to campaign
    pub campaign: Pubkey,
    /// Campaign ID
    #[max_len(36)]
    pub campaign_id: String,
    /// Creator ID
    #[max_len(64)]
    pub creator_id: String,
    /// Unique dispute ID
    #[max_len(36)]
    pub dispute_id: String,
    /// Brand wallet address
    pub brand_wallet: Pubkey,
    /// Creator wallet address
    pub creator_wallet: Pubkey,
    /// Who initiated the dispute
    pub initiated_by: DisputeInitiator,
    /// Current dispute status
    pub status: DisputeStatus,
    /// Brand's evidence hash
    pub brand_evidence_hash: [u8; 32],
    /// Creator's evidence hash
    pub creator_evidence_hash: [u8; 32],
    /// Dispute creation timestamp
    pub creation_timestamp: i64,
    /// Resolution timestamp (if resolved)
    pub resolution_timestamp: Option<i64>,
    /// Bump for PDA derivation
    pub bump: u8,
}

// Implementation methods
impl Campaign {
    pub fn initialize(
        &mut self,
        campaign_id: String,
        config_hash: String,
        twitter_account: Pubkey,
        start_date: i64,
        end_date: i64,
        escrow: Pubkey,
        bump: u8
    ) -> Result<()> {
        msg!(" i'm about initializing campaign");
        // Validate inputs
        if campaign_id.is_empty() || config_hash.is_empty() {
            return Err(HelmError::InvalidCampaignParameters.into());
        }

        let current_time = Clock::get()?.unix_timestamp;

        // Start date must be in the future
        if start_date <= current_time {
            return Err(HelmError::InvalidTimeframe.into());
        }

        // End date must be after start date
        if end_date <= start_date {
            return Err(HelmError::InvalidTimeframe.into());
        }

        self.campaign_id = campaign_id;
        self.config_hash = config_hash;
        self.twitter_account = twitter_account;
        self.creation_timestamp = current_time;
        self.start_date = start_date;
        self.end_date = end_date;
        self.status = CampaignStatus::Active;
        self.escrow = escrow;
        self.bump = bump;

        Ok(())
    }

    /// Update campaign status
    pub fn update_status(&mut self, new_status: CampaignStatus) -> Result<()> {
        // Completed campaigns cannot be reactivated
        if self.status == CampaignStatus::Completed && new_status != CampaignStatus::Completed {
            return Err(HelmError::CampaignAlreadyCompleted.into());
        }

        // Cancelled campaigns cannot be updated
        if self.status == CampaignStatus::Cancelled {
            return Err(HelmError::CampaignAlreadyCancelled.into());
        }

        self.status = new_status;

        Ok(())
    }

    /// Verify campaign config hash
    pub fn verify_config(&self, config_hash_to_verify: &str) -> Result<()> {
        if self.config_hash != config_hash_to_verify {
            return Err(HelmError::CampaignHashMismatch.into());
        }

        Ok(())
    }

    /// Check if campaign is active
    pub fn is_active(&self) -> bool {
        self.status == CampaignStatus::Active
    }

    /// Check if campaign can be modified
    pub fn can_be_modified(&self) -> bool {
        self.status != CampaignStatus::Completed && self.status != CampaignStatus::Cancelled
    }
}

impl CampaignEscrow {
    pub fn initialize(
        &mut self,
        campaign: Pubkey,
        campaign_id: String,
        total_funds: u64,
        brand_wallet: Pubkey,
        token_account: Pubkey,
        bump: u8
    ) -> Result<()> {
        msg!(" inside the function lol");
        let current_time = Clock::get()?.unix_timestamp;

        self.campaign = campaign;
        self.campaign_id = campaign_id;
        self.total_funds = total_funds;
        self.brand_wallet = brand_wallet;
        self.remaining_funds = total_funds;
        self.token_account = token_account;
        self.creation_timestamp = current_time;
        self.bump = bump;

        Ok(())
    }

    /// Deduct funds from escrow
    pub fn deduct_funds(&mut self, amount: u64) -> Result<()> {
        if self.remaining_funds < amount {
            return Err(HelmError::InsufficientFunds.into());
        }

        self.remaining_funds = self.remaining_funds
            .checked_sub(amount)
            .ok_or(HelmError::CalculationError)?;

        Ok(())
    }

    /// Check if there are sufficient funds
    pub fn has_sufficient_funds(&self, amount: u64) -> bool {
        self.remaining_funds >= amount
    }
}

impl CreatorPayment {
    pub fn initialize(
        &mut self,
        campaign: Pubkey,
        campaign_id: String,
        creator_id: String,
        creator_wallet: Pubkey,
        base_payment_amount: u64,
        max_bonus_amount: u64,
        bump: u8
    ) -> Result<()> {
        if creator_id.is_empty() {
            return Err(HelmError::InvalidCreatorId.into());
        }

        self.campaign = campaign;
        self.campaign_id = campaign_id;
        self.creator_id = creator_id;
        self.creator_wallet = creator_wallet;
        self.base_payment_amount = base_payment_amount;
        self.base_payment_paid = false;
        self.max_bonus_amount = max_bonus_amount;
        self.bonus_paid_amount = 0;
        self.payment_status = PaymentStatus::Pending;
        self.last_payment_timestamp = None;
        self.bump = bump;

        Ok(())
    }

    /// Process base payment
    pub fn process_base_payment(&mut self) -> Result<()> {
        if self.payment_status != PaymentStatus::Pending {
            return Err(HelmError::PaymentAlreadyProcessed.into());
        }

        self.base_payment_paid = true;
        self.payment_status = PaymentStatus::BasePaid;
        self.last_payment_timestamp = Some(Clock::get()?.unix_timestamp);

        Ok(())
    }

    /// Process bonus payment
    pub fn process_bonus_payment(&mut self, bonus_amount: u64) -> Result<()> {
        if
            self.payment_status != PaymentStatus::BasePaid &&
            self.payment_status != PaymentStatus::BonusPaid
        {
            return Err(HelmError::BasePaymentNotProcessed.into());
        }

        // Check if bonus amount is valid
        let available_bonus = self.max_bonus_amount
            .checked_sub(self.bonus_paid_amount)
            .ok_or(HelmError::CalculationError)?;

        if bonus_amount > available_bonus {
            return Err(HelmError::BonusExceedsMaximum.into());
        }

        // Update bonus amount paid
        self.bonus_paid_amount = self.bonus_paid_amount
            .checked_add(bonus_amount)
            .ok_or(HelmError::CalculationError)?;

        // Update payment status
        if self.bonus_paid_amount >= self.max_bonus_amount {
            self.payment_status = PaymentStatus::Completed;
        } else {
            self.payment_status = PaymentStatus::BonusPaid;
        }

        self.last_payment_timestamp = Some(Clock::get()?.unix_timestamp);

        Ok(())
    }

    /// Check if payment is complete
    pub fn is_completed(&self) -> bool {
        self.payment_status == PaymentStatus::Completed
    }

    /// Calculate remaining bonus available
    pub fn available_bonus(&self) -> Result<u64> {
        self.max_bonus_amount
            .checked_sub(self.bonus_paid_amount)
            .ok_or(HelmError::CalculationError.into())
    }
}

impl Dispute {
    pub fn initialize(
        &mut self,
        campaign: Pubkey,
        campaign_id: String,
        creator_id: String,
        dispute_id: String,
        brand_wallet: Pubkey,
        creator_wallet: Pubkey,
        initiated_by: DisputeInitiator,
        evidence_hash: [u8; 32],
        bump: u8
    ) -> Result<()> {
        if dispute_id.is_empty() {
            return Err(HelmError::InvalidDisputeId.into());
        }

        self.campaign = campaign;
        self.campaign_id = campaign_id;
        self.creator_id = creator_id;
        self.dispute_id = dispute_id;
        self.brand_wallet = brand_wallet;
        self.creator_wallet = creator_wallet;
        self.initiated_by = initiated_by;
        self.status = DisputeStatus::Filed;

        // Initialize evidence hashes
        self.brand_evidence_hash = [0; 32];
        self.creator_evidence_hash = [0; 32];

        // Set evidence based on initiator
        match initiated_by {
            DisputeInitiator::Brand => {
                self.brand_evidence_hash = evidence_hash;
            }
            DisputeInitiator::Creator => {
                self.creator_evidence_hash = evidence_hash;
            }
        }

        self.creation_timestamp = Clock::get()?.unix_timestamp;
        self.resolution_timestamp = None;
        self.bump = bump;

        Ok(())
    }

    /// Add response to dispute
    pub fn add_response(&mut self, responder: Pubkey, response_hash: [u8; 32]) -> Result<()> {
        if self.status != DisputeStatus::Filed {
            return Err(HelmError::DisputeNotInFiledState.into());
        }

        if responder == self.brand_wallet {
            self.brand_evidence_hash = response_hash;
        } else if responder == self.creator_wallet {
            self.creator_evidence_hash = response_hash;
        } else {
            return Err(HelmError::Unauthorized.into());
        }

        // Check if both parties have provided evidence
        if
            !self.brand_evidence_hash.iter().all(|&b| b == 0) &&
            !self.creator_evidence_hash.iter().all(|&b| b == 0)
        {
            self.status = DisputeStatus::UnderReview;
        }

        Ok(())
    }

    pub fn resolve(&mut self, resolution: DisputeStatus, refund_amount: Option<u64>) -> Result<()> {
        // Validate current status
        if self.status != DisputeStatus::UnderReview {
            return Err(HelmError::DisputeNotUnderReview.into());
        }

        // Validate resolution status
        match resolution {
            | DisputeStatus::ResolvedBrandFavor
            | DisputeStatus::ResolvedCreatorFavor
            | DisputeStatus::ResolvedSplit => {
                self.status = resolution;
                self.resolution_timestamp = Some(Clock::get()?.unix_timestamp);
                Ok(())
            }
            _ => Err(HelmError::InvalidResolution.into()),
        }
    }

    /// Check if dispute is resolved
    pub fn is_resolved(&self) -> bool {
        matches!(
            self.status,
            DisputeStatus::ResolvedBrandFavor |
                DisputeStatus::ResolvedCreatorFavor |
                DisputeStatus::ResolvedSplit
        )
    }

    /// Calculate dispute duration in days
    pub fn duration_days(&self) -> Option<u32> {
        match self.resolution_timestamp {
            Some(resolution) => {
                let duration = resolution - self.creation_timestamp;
                Some((duration / (24 * 60 * 60)) as u32)
            }
            None => None,
        }
    }
}
