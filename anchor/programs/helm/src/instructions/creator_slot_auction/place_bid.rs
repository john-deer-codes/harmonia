// src/instructions/place_bid.rs
use anchor_lang::prelude::*;
use anchor_spl::token::{ self, Mint, Token, TokenAccount, Transfer };
use crate::state::*;
use crate::errors::*;
use anchor_spl::metadata::MetadataAccount;

// Update the PlaceBid struct to include NFT verification if required:
#[derive(Accounts)]
pub struct PlaceBid<'info> {
    #[account(mut)]
    pub bidder: Signer<'info>,

    #[account(
        mut,
        constraint = auction.status == AuctionStatus::Active @ SlotMarketplaceError::AuctionNotActive,
        constraint = Clock::get().unwrap().unix_timestamp >= auction.starts_at @ SlotMarketplaceError::AuctionNotStarted,
        constraint = Clock::get().unwrap().unix_timestamp < auction.ends_at @ SlotMarketplaceError::AuctionEnded
    )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = auction
    )]
    pub escrow: Account<'info, TokenAccount>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = bidder
    )]
    pub bidder_usdc_account: Account<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = bidder,
        space = 8 + std::mem::size_of::<Bid>(),
        seeds = [b"bid", auction.key().as_ref(), bidder.key().as_ref()],
        bump
    )]
    pub bid: Account<'info, Bid>,

    #[account(seeds = [b"platform-config"], bump = platform_config.bump)]
    pub platform_config: Account<'info, PlatformConfig>,

    #[account(seeds = [b"fee-vault", platform_config.key().as_ref()], bump = fee_vault.bump)]
    pub fee_vault: Account<'info, FeeVault>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = fee_vault
    )]
    pub fee_vault_token_account: Account<'info, TokenAccount>,

    /// Optional reference to the previous highest bid account
    /// This is needed for client compatibility
    /// CHECK: This account is optional and only used for reference
    pub previous_highest_bid: Option<AccountInfo<'info>>,

    /// CHECK: NFT metadata account, validated in the instruction
    #[account(owner = anchor_spl::metadata::ID)]
    pub nft_metadata: Option<AccountInfo<'info>>,

    /// CHECK: NFT token account, validated if NFT required
    #[account(owner = anchor_spl::token::ID)]
    pub nft_token_account: Option<AccountInfo<'info>>,

    pub usdc_mint: Account<'info, Mint>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

pub fn place_bid(ctx: Context<PlaceBid>, amount: u64) -> Result<()> {
    let auction = &mut ctx.accounts.auction;
    let bid = &mut ctx.accounts.bid;
    let current_time = Clock::get()?.unix_timestamp;

    // Check if bid is valid
    let min_bid_amount = if auction.highest_bid > 0 {
        // Must be at least 1% higher than previous bid
        auction.highest_bid
            .checked_mul(101)
            .ok_or(error!(SlotMarketplaceError::BidTooLow))?
            .checked_div(100)
            .ok_or(error!(SlotMarketplaceError::BidTooLow))?
    } else {
        auction.base_price
    };

    if amount < min_bid_amount {
        return Err(error!(SlotMarketplaceError::BidTooLow));
    }

    // Check NFT requirement if needed
    if auction.nft_required {
        // Verify NFT token account and metadata are provided
        let nft_token_account = ctx.accounts.nft_token_account
            .as_ref()
            .ok_or(error!(SlotMarketplaceError::NftRequirementNotMet))?;

        let nft_metadata = ctx.accounts.nft_metadata
            .as_ref()
            .ok_or(error!(SlotMarketplaceError::NftRequirementNotMet))?;

        // Verify token account belongs to bidder
        let token_account_data = TokenAccount::try_deserialize(
            &mut &nft_token_account.data.borrow()[..]
        )?;

        if token_account_data.owner != ctx.accounts.bidder.key() {
            return Err(error!(SlotMarketplaceError::NftRequirementNotMet));
        }

        // Verify token balance is at least 1
        if token_account_data.amount < 1 {
            return Err(error!(SlotMarketplaceError::NftRequirementNotMet));
        }

        // If a specific collection is required
        if let Some(collection) = auction.nft_collection {
            // Deserialize metadata to check collection
            let metadata = MetadataAccount::try_deserialize(&mut &nft_metadata.data.borrow()[..])?;

            // Check if the NFT belongs to the required collection
            let belongs_to_collection = metadata.collection
                .as_ref()
                .map_or(false, |c| c.key == collection && c.verified);

            if !belongs_to_collection {
                return Err(error!(SlotMarketplaceError::NftRequirementNotMet));
            }
        }
    }

    // Calculate platform fee (fee_basis_points / 10000 * amount)
    let fee_amount = amount
        .checked_mul(ctx.accounts.platform_config.fee_basis_points as u64)
        .ok_or(error!(SlotMarketplaceError::InvalidFeeBasisPoints))?
        .checked_div(10000)
        .ok_or(error!(SlotMarketplaceError::InvalidFeeBasisPoints))?;

    let total_amount = amount
        .checked_add(fee_amount)
        .ok_or(error!(SlotMarketplaceError::InvalidFeeBasisPoints))?;

    // Check if bidder has enough funds
    if ctx.accounts.bidder_usdc_account.amount < total_amount {
        return Err(error!(SlotMarketplaceError::InsufficientBalance));
    }

    // If this bidder already has an active bid, update it
    if bid.auction == auction.key() && bid.status == BidStatus::Active {
        // Update existing bid status to outbid
        bid.status = BidStatus::Outbid;
    }

    // Transfer bid amount to escrow
    let cpi_accounts = Transfer {
        from: ctx.accounts.bidder_usdc_account.to_account_info(),
        to: ctx.accounts.escrow.to_account_info(),
        authority: ctx.accounts.bidder.to_account_info(),
    };
    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts);
    token::transfer(cpi_ctx, amount)?;

    // Transfer fee to fee vault
    let fee_cpi_accounts = Transfer {
        from: ctx.accounts.bidder_usdc_account.to_account_info(),
        to: ctx.accounts.fee_vault_token_account.to_account_info(),
        authority: ctx.accounts.bidder.to_account_info(),
    };
    let fee_cpi_ctx = CpiContext::new(
        ctx.accounts.token_program.to_account_info(),
        fee_cpi_accounts
    );
    token::transfer(fee_cpi_ctx, fee_amount)?;

    // Update auction state
    auction.highest_bid = amount;
    auction.highest_bidder = Some(ctx.accounts.bidder.key());
    auction.bid_count = auction.bid_count.checked_add(1).unwrap_or(auction.bid_count + 1);

    // Update bid state
    bid.auction = auction.key();
    bid.bidder = ctx.accounts.bidder.key();
    bid.amount = amount;
    bid.timestamp = current_time;
    bid.status = BidStatus::Active;
    bid.bump = ctx.bumps.bid;

    msg!("Bid of {} USDC placed successfully", amount);

    Ok(())
}
