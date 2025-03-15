// src/instructions/complete_revision.rs
use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
pub struct CompleteRevision<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        constraint = auction.creator == creator.key() @ SlotMarketplaceError::Unauthorized,
        constraint = auction.status == AuctionStatus::Completed @ SlotMarketplaceError::AuctionNotActive
    )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
        mut,
        constraint = revision_request.auction == auction.key(),
        constraint = revision_request.status == RevisionStatus::Pending @ SlotMarketplaceError::RevisionNotPending
    )]
    pub revision_request: Account<'info, RevisionRequest>,
}

pub fn complete_revision(ctx: Context<CompleteRevision>) -> Result<()> {
    let revision_request = &mut ctx.accounts.revision_request;

    // Update revision status
    revision_request.status = RevisionStatus::Completed;
    revision_request.completed_at = Some(Clock::get()?.unix_timestamp);

    msg!("Revision completed successfully");

    Ok(())
}
