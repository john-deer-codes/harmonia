// src/instructions/deliver_content.rs
use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
#[instruction(content_uri: String)]
pub struct DeliverContent<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        constraint = auction.creator == creator.key() @ SlotMarketplaceError::Unauthorized,
        constraint = auction.status == AuctionStatus::Completed @ SlotMarketplaceError::AuctionNotActive,
        constraint = auction.highest_bidder.is_some() @ SlotMarketplaceError::AuctionNotActive
    )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
        init_if_needed,
        payer = creator,
        space = 8 + std::mem::size_of::<ContentDelivery>() + content_uri.len(),
        seeds = [b"content-delivery", auction.key().as_ref()],
        bump
    )]
    pub content_delivery: Account<'info, ContentDelivery>,

    pub system_program: Program<'info, System>,
}

pub fn deliver_content(ctx: Context<DeliverContent>, content_uri: String) -> Result<()> {
    let delivery = &mut ctx.accounts.content_delivery;
    let auction = &ctx.accounts.auction;
    let current_time = Clock::get()?.unix_timestamp;

    // Initialize delivery if new
    if delivery.auction != auction.key() {
        delivery.auction = auction.key();
        delivery.creator = ctx.accounts.creator.key();
        delivery.winner = auction.highest_bidder.unwrap();
        delivery.status = DeliveryStatus::NotSubmitted;
        delivery.submitted_at = None;
        delivery.resolved_at = None;
        delivery.bump = ctx.bumps.content_delivery;
    }

    // Update content URI and status
    delivery.content_uri = content_uri;
    delivery.status = DeliveryStatus::Submitted;
    delivery.submitted_at = Some(current_time);

    msg!("Content delivered successfully, awaiting winner confirmation");

    Ok(())
}
