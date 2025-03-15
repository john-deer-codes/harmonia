// src/instructions/cancel_auction.rs
use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
pub struct CancelAuction<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        mut,
        constraint = auction.creator == creator.key() @ SlotMarketplaceError::Unauthorized,
        constraint = (
            // Can cancel if Created status (not yet activated)
            auction.status == AuctionStatus::Created ||
            // OR if Active with no bids
            (auction.status == AuctionStatus::Active && auction.bid_count == 0)
        ) @ SlotMarketplaceError::CannotCancelWithBids
    )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
        mut,
        constraint = slot.key() == auction.slot @ SlotMarketplaceError::SlotNotAvailable
    )]
    pub slot: Account<'info, ContentSlot>,
}

pub fn cancel_auction(ctx: Context<CancelAuction>) -> Result<()> {
    let auction = &mut ctx.accounts.auction;
    let slot = &mut ctx.accounts.slot;

    // Update auction status
    auction.status = AuctionStatus::Cancelled;

    // Update slot status back to available
    slot.status = SlotStatus::Available;

    msg!("Auction cancelled successfully");

    Ok(())
}
