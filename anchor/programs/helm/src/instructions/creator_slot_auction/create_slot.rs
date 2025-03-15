// src/instructions/create_slot.rs
use anchor_lang::prelude::*;
use crate::state::*;

#[derive(Accounts)]
#[instruction(slot_date: i64, slot_time: String)]
pub struct CreateSlot<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        init,
        payer = creator,
        space = 8 + std::mem::size_of::<ContentSlot>() + slot_time.len(),
        seeds = [b"content-slot", creator.key().as_ref(), &slot_date.to_le_bytes()],
        bump
    )]
    pub slot: Account<'info, ContentSlot>,

    pub system_program: Program<'info, System>,
}

pub fn create_slot(
    ctx: Context<CreateSlot>,
    slot_date: i64,
    slot_time: String,
    expected_engagement: u16,
    max_revisions: u8
) -> Result<()> {
    let slot = &mut ctx.accounts.slot;

    // Initialize content slot
    slot.creator = ctx.accounts.creator.key();
    slot.slot_date = slot_date;
    slot.slot_time = slot_time;
    slot.expected_engagement = expected_engagement;
    slot.max_revisions = max_revisions;
    slot.status = SlotStatus::Available;
    slot.bump = ctx.bumps.slot;

    msg!("Content slot created for date {}", slot_date);

    Ok(())
}
