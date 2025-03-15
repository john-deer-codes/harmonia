// src/instructions/activate_auction.rs
use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
pub struct ActivateAuction<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        mut,
        constraint = auction.creator == creator.key() @ SlotMarketplaceError::Unauthorized,
        constraint = auction.status == AuctionStatus::Created @ SlotMarketplaceError::AuctionNotActive
    )]
    pub auction: Account<'info, SlotAuction>,
}

pub fn activate_auction(ctx: Context<ActivateAuction>) -> Result<()> {
    let auction = &mut ctx.accounts.auction;
    let current_time = Clock::get()?.unix_timestamp;

    // Check if auction start time is valid
    if auction.starts_at <= current_time {
        return Err(error!(SlotMarketplaceError::InvalidTimeframe));
    }

    // Update auction status
    auction.status = AuctionStatus::Active;

    msg!("Auction activated successfully");

    Ok(())
}
