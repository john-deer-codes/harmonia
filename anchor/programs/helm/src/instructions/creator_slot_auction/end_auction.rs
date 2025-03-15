// src/instructions/end_auction.rs
use anchor_lang::prelude::*;
use anchor_spl::token::Mint;
use anchor_spl::token::{ self, Token, TokenAccount, Transfer };
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
pub struct EndAuction<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        mut,
        constraint = auction.creator == creator.key() @ SlotMarketplaceError::Unauthorized,
        constraint = auction.status == AuctionStatus::Active @ SlotMarketplaceError::AuctionNotActive,
        constraint = Clock::get().unwrap().unix_timestamp >= auction.ends_at @ SlotMarketplaceError::AuctionNotEnded
    )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
        mut,
        constraint = slot.key() == auction.slot @ SlotMarketplaceError::SlotNotAvailable
    )]
    pub slot: Account<'info, ContentSlot>,

    #[account(mut)]
    pub escrow: Account<'info, TokenAccount>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = creator
    )]
    pub creator_usdc_account: Account<'info, TokenAccount>,

    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}
pub fn end_auction(ctx: Context<EndAuction>) -> Result<()> {
    let auction = &mut ctx.accounts.auction;
    let slot = &mut ctx.accounts.slot;

    // Check if auction has a winning bid
    if let Some(winner) = auction.highest_bidder {
        if auction.highest_bid > 0 {
            // Transfer funds from escrow to creator
            let seeds = &[b"slot-auction", auction.slot.as_ref(), &[auction.bump]];
            let signer = &[&seeds[..]];

            let cpi_accounts = Transfer {
                from: ctx.accounts.escrow.to_account_info(),
                to: ctx.accounts.creator_usdc_account.to_account_info(),
                authority: auction.to_account_info(),
            };

            let cpi_program = ctx.accounts.token_program.to_account_info();
            let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
            token::transfer(cpi_ctx, auction.highest_bid)?;

            // Update slot status
            slot.status = SlotStatus::Sold;

            msg!("Auction ended with winning bid of {} USDC", auction.highest_bid);
        } else {
            // Edge case: There's a highest bidder but bid is 0
            slot.status = SlotStatus::Available;
            msg!("Auction ended with invalid zero bid");
        }
    } else {
        // No bids were placed
        slot.status = SlotStatus::Available;
        msg!("Auction ended with no bids");
    }

    // Update auction status
    auction.status = AuctionStatus::Completed;

    Ok(())
}
