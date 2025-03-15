// src/instructions/refund_bid.rs
use anchor_lang::prelude::*;
use anchor_spl::token::{ self, Token, TokenAccount, Transfer };
use anchor_spl::token::Mint;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
pub struct RefundBid<'info> {
    #[account(mut)]
    pub bidder: Signer<'info>,

    #[account(
        mut,
        constraint = bid.bidder == bidder.key() @ SlotMarketplaceError::Unauthorized,
        constraint = bid.status == BidStatus::Outbid || bid.status == BidStatus::Active @ SlotMarketplaceError::BidAlreadyRefunded
    )]
    pub bid: Account<'info, Bid>,

    #[account(
        mut,
        constraint = auction.key() == bid.auction @ SlotMarketplaceError::InvalidTokenAccount,
        constraint = auction.escrow == escrow.key() @ SlotMarketplaceError::InvalidTokenAccount
    )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
        mut,
        token::authority = auction
    )]
    pub escrow: Account<'info, TokenAccount>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = bidder
    )]
    pub bidder_usdc_account: Account<'info, TokenAccount>,

    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

pub fn refund_bid(ctx: Context<RefundBid>) -> Result<()> {
    let bid = &mut ctx.accounts.bid;
    let auction = &ctx.accounts.auction;

    // Check if this is the current highest bid
    if
        bid.status == BidStatus::Active &&
        auction.highest_bidder.is_some() &&
        auction.highest_bidder.unwrap() == bid.bidder &&
        auction.status == AuctionStatus::Active
    {
        return Err(error!(SlotMarketplaceError::Unauthorized));
    }

    // Get the amount to refund
    let refund_amount = bid.amount;

    // Transfer tokens from escrow back to bidder
    let seeds = &[b"slot-auction", auction.slot.as_ref(), &[auction.bump]];
    let signer = &[&seeds[..]];

    let cpi_accounts = Transfer {
        from: ctx.accounts.escrow.to_account_info(),
        to: ctx.accounts.bidder_usdc_account.to_account_info(),
        authority: auction.to_account_info(),
    };

    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
    token::transfer(cpi_ctx, refund_amount)?;

    // Update bid status
    bid.status = BidStatus::Refunded;

    msg!("Bid of {} USDC refunded successfully", refund_amount);

    Ok(())
}
