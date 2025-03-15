// src/instructions/create_auction.rs
use anchor_lang::prelude::*;
use anchor_spl::token::{ Mint, Token, TokenAccount };
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
#[instruction(title: String, description: String, category: String, starts_at: i64, duration_seconds: i64)]
pub struct CreateAuction<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        mut,
        constraint = slot.creator == creator.key() @ SlotMarketplaceError::Unauthorized,
        constraint = slot.status == SlotStatus::Available @ SlotMarketplaceError::SlotNotAvailable
    )]
    pub slot: Account<'info, ContentSlot>,

    #[account(
        init,
        payer = creator,
        space = 8 +
        std::mem::size_of::<SlotAuction>() +
        title.len() +
        description.len() +
        category.len(),
        seeds = [b"slot-auction", slot.key().as_ref()],
        bump
    )]
    pub auction: Account<'info, SlotAuction>,

    #[account(init, payer = creator, token::mint = usdc_mint, token::authority = auction)]
    pub escrow: Account<'info, TokenAccount>,

    pub usdc_mint: Account<'info, Mint>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

pub fn create_auction(
    ctx: Context<CreateAuction>,
    title: String,
    description: String,
    category: String,
    base_price: u64,
    starts_at: i64,
    duration_seconds: i64,
    nft_required: bool,
    nft_collection: Option<Pubkey>
) -> Result<()> {
    let current_time = Clock::get()?.unix_timestamp;
    let ends_at = starts_at
        .checked_add(duration_seconds)
        .ok_or(error!(SlotMarketplaceError::InvalidTimeframe))?;

    // Validate timeframe
    if starts_at <= current_time {
        return Err(error!(SlotMarketplaceError::InvalidTimeframe));
    }

    if duration_seconds < 59 {
        // if duration_seconds < 300 {
        // Minimum 5 mins auction
        return Err(error!(SlotMarketplaceError::InvalidTimeframe));
    }

    let auction = &mut ctx.accounts.auction;
    let slot = &mut ctx.accounts.slot;
    let slot_key = slot.key();

    // Initialize auction
    auction.slot = slot_key;
    auction.creator = ctx.accounts.creator.key();
    auction.title = title;
    auction.description = description;
    auction.category = category;
    auction.base_price = base_price;
    auction.highest_bid = 0;
    auction.highest_bidder = None;
    auction.bid_count = 0;
    auction.starts_at = starts_at;
    auction.ends_at = ends_at;
    auction.status = AuctionStatus::Created;
    auction.escrow = ctx.accounts.escrow.key();
    auction.nft_required = nft_required;
    auction.nft_collection = nft_collection;
    auction.bump = ctx.bumps.auction;

    // Update slot status
    slot.status = SlotStatus::Auctioning;

    msg!("Auction created for slot with base price {} USDC", base_price);

    Ok(())
}
