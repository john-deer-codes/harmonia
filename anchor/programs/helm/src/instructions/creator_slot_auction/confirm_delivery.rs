// src/instructions/confirm_delivery.rs
use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum DeliveryAction {
    Accept,
    Reject,
}

#[derive(Accounts)]
pub struct ConfirmDelivery<'info> {
    #[account(mut)]
    pub winner: Signer<'info>,

    #[account(
        constraint = auction.highest_bidder.unwrap() == winner.key() @ HelmError::Unauthorized,
        constraint = auction.status == AuctionStatus::Completed @ HelmError::AuctionNotActive
    )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
        mut,
        constraint = slot.key() == auction.slot @ HelmError::SlotNotAvailable
    )]
    pub slot: Account<'info, ContentSlot>,

    #[account(
        mut,
        constraint = content_delivery.auction == auction.key() @ HelmError::InvalidTokenAccount,
        constraint = content_delivery.winner == winner.key() @ HelmError::Unauthorized,
        constraint = content_delivery.status == DeliveryStatus::Submitted @ HelmError::InvalidTokenAccount
    )]
    pub content_delivery: Account<'info, ContentDelivery>,
}

pub fn confirm_delivery(ctx: Context<ConfirmDelivery>, action: DeliveryAction) -> Result<()> {
    let delivery = &mut ctx.accounts.content_delivery;
    let slot = &mut ctx.accounts.slot;
    let current_time = Clock::get()?.unix_timestamp;

    match action {
        DeliveryAction::Accept => {
            delivery.status = DeliveryStatus::Accepted;
            slot.status = SlotStatus::Completed;
            msg!("Content delivery accepted");
        }
        DeliveryAction::Reject => {
            delivery.status = DeliveryStatus::Rejected;
            msg!("Content delivery rejected");
        }
    }

    delivery.resolved_at = Some(current_time);

    Ok(())
}
