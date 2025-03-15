// src/instructions/request_revision.rs
use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
#[instruction(description: String)]
pub struct RequestRevision<'info> {
    #[account(mut)]
    pub requester: Signer<'info>,

    #[account(
        constraint = auction.status == AuctionStatus::Completed @ SlotMarketplaceError::AuctionNotActive,
        constraint = auction.highest_bidder.unwrap() == requester.key() @ SlotMarketplaceError::Unauthorized
    )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
        mut,
        constraint = slot.key() == auction.slot @ SlotMarketplaceError::SlotNotAvailable
    )]
    pub slot: Account<'info, ContentSlot>,

    #[account(
        init_if_needed,
        payer = requester,
        space = 8 + std::mem::size_of::<RevisionCounter>(),
        seeds = [b"revision-counter", auction.key().as_ref()],
        bump
    )]
    pub revision_counter: Account<'info, RevisionCounter>,

    #[account(
        init,
        payer = requester,
        space = 8 + std::mem::size_of::<RevisionRequest>() + description.len(),
        seeds = [b"revision", auction.key().as_ref(), &revision_counter.count.to_le_bytes()],
        bump
    )]
    pub revision_request: Account<'info, RevisionRequest>,

    pub system_program: Program<'info, System>,
}

pub fn request_revision(ctx: Context<RequestRevision>, description: String) -> Result<()> {
    let revision_request = &mut ctx.accounts.revision_request;
    let revision_counter = &mut ctx.accounts.revision_counter;
    let slot = &ctx.accounts.slot;

    // Initialize counter if it's new
    if revision_counter.auction != ctx.accounts.auction.key() {
        revision_counter.auction = ctx.accounts.auction.key();
        revision_counter.count = 0;
        revision_counter.bump = ctx.bumps.revision_counter;
    }

    // Check if we've reached maximum revisions
    if revision_counter.count >= slot.max_revisions {
        return Err(error!(SlotMarketplaceError::MaxRevisionsReached));
    }

    // Initialize revision request
    revision_request.auction = ctx.accounts.auction.key();
    revision_request.requester = ctx.accounts.requester.key();
    revision_request.description = description;
    revision_request.status = RevisionStatus::Pending;
    revision_request.requested_at = Clock::get()?.unix_timestamp;
    revision_request.completed_at = None;
    revision_request.bump = ctx.bumps.revision_request;

    // Increment the revision counter
    revision_counter.count = revision_counter.count
        .checked_add(1)
        .ok_or(error!(SlotMarketplaceError::MaxRevisionsReached))?;

    msg!(
        "Revision request created successfully. Current count: {}/{}",
        revision_counter.count,
        slot.max_revisions
    );

    Ok(())
}
