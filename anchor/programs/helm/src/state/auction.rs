// src/state/auction.rs
use anchor_lang::prelude::*;
use crate::errors::HelmError;

/// Current status of an auction
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
#[derive(InitSpace)]
pub enum AuctionStatus {
    /// Created but not yet active
    Created,
    /// Currently active and accepting bids
    Active,
    /// Auction period has ended
    Ended,
    /// Auction completed with a winner
    Completed,
    /// Auction cancelled
    Cancelled,
}

/// An auction for a content slot
#[account]
#[derive(InitSpace)]
pub struct SlotAuction {
    /// Content slot being auctioned
    pub slot: Pubkey,
    /// Slot owner/creator
    pub creator: Pubkey,
    #[max_len(64)]
    config_hash: String,
    /// Auction title
    // pub title: String,
    /// Auction description
    // pub description: String,
    /// Content category
    // pub category: String,
    /// Minimum bid price in USDC (lamports)
    pub base_price: u64,
    /// Current highest bid amount
    pub highest_bid: u64,
    /// Current highest bidder (if any)
    pub highest_bidder: Option<Pubkey>,
    /// Number of bids placed
    pub bid_count: u32,
    /// Auction start timestamp
    pub starts_at: i64,
    /// Auction end timestamp
    pub ends_at: i64,
    /// Current auction status
    pub status: AuctionStatus,
    /// USDC token account for bid escrow
    pub escrow: Pubkey,
    /// Whether NFT ownership is required to bid
    pub nft_required: bool,
    /// Required NFT collection (if any)
    pub nft_collection: Option<Pubkey>,
    /// Platform fee basis points charged (e.g., 250 = 2.5%)
    pub fee_basis_points: u16,
    /// When the auction was created
    pub created_at: i64,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Status of a bid
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
#[derive(InitSpace)]
pub enum BidStatus {
    /// Currently the highest bid
    Active,
    /// Outbid by another bidder
    Outbid,
    /// Won the auction
    Won,
    /// Refunded to bidder
    Refunded,
    /// Cancelled by admin or bidder
    Cancelled,
}

/// A bid on an auction
#[account]
#[derive(InitSpace)]
pub struct Bid {
    /// Auction being bid on
    pub auction: Pubkey,
    /// Bidder wallet address
    pub bidder: Pubkey,
    /// Bid amount in USDC (lamports)
    pub amount: u64,
    /// When bid was placed
    pub timestamp: i64,
    /// Current bid status
    pub status: BidStatus,
    /// Platform fee paid with this bid
    pub fee_paid: u64,
    /// Associated slot
    pub slot: Pubkey,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Platform configuration
#[account]
#[derive(InitSpace)]
pub struct PlatformConfig {
    /// Platform admin authority
    pub authority: Pubkey,
    /// Platform fee basis points (e.g., 250 = 2.5%)
    pub fee_basis_points: u16,
    /// USDC token mint address
    pub usdc_mint: Pubkey,
    /// List of authorized fee recipients
    #[max_len(3)]
    pub authorized_fee_recipients: Vec<Pubkey>,
    /// Minimum auction duration in seconds
    pub min_auction_duration: u32,
    /// Maximum auction duration in seconds
    pub max_auction_duration: u32,
    /// Minimum bid increment percentage (e.g., 5 = 5%)
    pub min_bid_increment: u8,
    /// Bump for PDA derivation
    pub bump: u8,
}

// Implementation methods
impl SlotAuction {
    pub fn initialize(
        &mut self,
        slot: Pubkey,
        creator: Pubkey,
        title: String,
        description: String,
        category: String,
        base_price: u64,
        starts_at: i64,
        ends_at: i64,
        escrow: Pubkey,
        nft_required: bool,
        nft_collection: Option<Pubkey>,
        fee_basis_points: u16,
        bump: u8
    ) -> Result<()> {
        // Validate inputs
        if title.is_empty() || description.is_empty() || category.is_empty() {
            return Err(HelmError::InvalidAuctionParameters.into());
        }

        let current_time = Clock::get()?.unix_timestamp;

        // Auction must start in the future
        if starts_at <= current_time {
            return Err(HelmError::InvalidTimeframe.into());
        }

        // End time must be after start time
        if ends_at <= starts_at {
            return Err(HelmError::InvalidTimeframe.into());
        }

        // Duration must be reasonable (at least 5 minutes)
        // if ends_at - starts_at < 300 { //TODO
        if ends_at - starts_at < 10 {
            return Err(HelmError::InvalidTimeframe.into());
        }

        self.slot = slot;
        self.creator = creator;
        // self.title = title;
        // self.description = description;
        // self.category = category;
        self.base_price = base_price;
        self.highest_bid = 0;
        self.highest_bidder = None;
        self.bid_count = 0;
        self.starts_at = starts_at;
        self.ends_at = ends_at;
        self.status = AuctionStatus::Created;
        self.escrow = escrow;
        self.nft_required = nft_required;
        self.nft_collection = nft_collection;
        self.fee_basis_points = fee_basis_points;
        self.created_at = current_time;
        self.bump = bump;

        Ok(())
    }

    /// Activate the auction to start accepting bids
    pub fn activate(&mut self) -> Result<()> {
        if self.status != AuctionStatus::Created {
            return Err(HelmError::InvalidAuctionStatus.into());
        }

        let current_time = Clock::get()?.unix_timestamp;

        // Ensure auction hasn't already started
        if current_time >= self.starts_at {
            return Err(HelmError::AuctionAlreadyStarted.into());
        }

        self.status = AuctionStatus::Active;

        Ok(())
    }

    /// End the auction
    pub fn end(&mut self) -> Result<()> {
        if self.status != AuctionStatus::Active {
            return Err(HelmError::AuctionNotActive.into());
        }

        let current_time = Clock::get()?.unix_timestamp;

        // Ensure auction period has elapsed
        if current_time < self.ends_at {
            return Err(HelmError::AuctionNotEnded.into());
        }

        // If there's a winner, mark as completed
        if self.highest_bidder.is_some() && self.highest_bid > 0 {
            self.status = AuctionStatus::Completed;
        } else {
            // No valid bids, mark as ended
            self.status = AuctionStatus::Ended;
        }

        Ok(())
    }

    /// Cancel the auction
    pub fn cancel(&mut self) -> Result<()> {
        // Can only cancel if Created or Active with no bids
        match self.status {
            AuctionStatus::Created => {
                self.status = AuctionStatus::Cancelled;
                Ok(())
            }
            AuctionStatus::Active if self.bid_count == 0 => {
                self.status = AuctionStatus::Cancelled;
                Ok(())
            }
            _ => Err(HelmError::CannotCancelAuction.into()),
        }
    }

    /// Process a new bid
    pub fn process_bid(
        &mut self,
        bidder: Pubkey,
        amount: u64,
        fee_amount: u64,
        previous_bid: Option<&mut Bid>
    ) -> Result<()> {
        // Validate auction status
        if self.status != AuctionStatus::Active {
            return Err(HelmError::AuctionNotActive.into());
        }

        let current_time = Clock::get()?.unix_timestamp;

        // Ensure auction has started
        if current_time < self.starts_at {
            return Err(HelmError::AuctionNotStarted.into());
        }

        // Ensure auction hasn't ended
        if current_time >= self.ends_at {
            return Err(HelmError::AuctionEnded.into());
        }

        // Calculate minimum required bid
        let min_bid = if self.highest_bid > 0 {
            // 1% higher than previous bid
            self.highest_bid
                .checked_mul(101)
                .ok_or(HelmError::CalculationError)?
                .checked_div(100)
                .ok_or(HelmError::CalculationError)?
        } else {
            self.base_price
        };

        // Verify bid is high enough
        if amount < min_bid {
            return Err(HelmError::BidTooLow.into());
        }

        // If previous highest bidder exists, mark their bid as outbid
        if let Some(prev_bid) = previous_bid {
            if prev_bid.status == BidStatus::Active {
                prev_bid.status = BidStatus::Outbid;
            }
        }

        // Update auction state
        self.highest_bid = amount;
        self.highest_bidder = Some(bidder);
        self.bid_count = self.bid_count.checked_add(1).unwrap_or(self.bid_count + 1);

        Ok(())
    }

    /// Check if auction is active and can accept bids
    pub fn is_active(&self) -> bool {
        let current_time = Clock::get()
            .map(|clock| clock.unix_timestamp)
            .unwrap_or(0);

        self.status == AuctionStatus::Active &&
            current_time >= self.starts_at &&
            current_time < self.ends_at
    }

    /// Calculate fee for a given bid amount
    pub fn calculate_fee(&self, amount: u64) -> Result<u64> {
        amount
            .checked_mul(self.fee_basis_points as u64)
            .ok_or(HelmError::CalculationError)?
            .checked_div(10000)
            .ok_or(HelmError::CalculationError.into())
    }
}

impl Bid {
    pub fn initialize(
        &mut self,
        auction: Pubkey,
        slot: Pubkey,
        bidder: Pubkey,
        amount: u64,
        fee_paid: u64,
        bump: u8
    ) -> Result<()> {
        self.auction = auction;
        self.slot = slot;
        self.bidder = bidder;
        self.amount = amount;
        self.timestamp = Clock::get()?.unix_timestamp;
        self.status = BidStatus::Active;
        self.fee_paid = fee_paid;
        self.bump = bump;

        Ok(())
    }

    pub fn mark_as_outbid(&mut self) -> Result<()> {
        if self.status != BidStatus::Active {
            return Err(HelmError::InvalidBidStatus.into());
        }

        self.status = BidStatus::Outbid;

        Ok(())
    }

    pub fn mark_as_won(&mut self) -> Result<()> {
        if self.status != BidStatus::Active {
            return Err(HelmError::InvalidBidStatus.into());
        }

        self.status = BidStatus::Won;

        Ok(())
    }

    pub fn mark_as_refunded(&mut self) -> Result<()> {
        if self.status != BidStatus::Outbid && self.status != BidStatus::Active {
            return Err(HelmError::InvalidBidStatus.into());
        }

        self.status = BidStatus::Refunded;

        Ok(())
    }

    pub fn can_be_refunded(&self) -> bool {
        self.status == BidStatus::Outbid ||
            (self.status == BidStatus::Active && self.is_auction_cancelled())
    }

    pub fn is_auction_cancelled(&self) -> bool {
        // This would need to check the auction account in practice
        // For method demonstration only
        false
    }
}
