// src/instructions/manage_recipients.rs
use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum RecipientAction {
    Add,
    Remove,
}

#[derive(Accounts)]
pub struct ManageFeeRecipients<'info> {
    #[account(
        mut,
        constraint = authority.key() == platform_config.authority @ SlotMarketplaceError::Unauthorized
    )]
    pub authority: Signer<'info>,

    #[account(
        mut,
        seeds = [b"platform-config"],
        bump = platform_config.bump
    )]
    pub platform_config: Account<'info, PlatformConfig>,

    /// CHECK: we are trusting this process
    /// for now //TODO later
    /// The recipient to add or remove
    pub recipient: AccountInfo<'info>,
}

pub fn manage_fee_recipients(
    ctx: Context<ManageFeeRecipients>,
    action: RecipientAction
) -> Result<()> {
    let platform_config = &mut ctx.accounts.platform_config;
    let recipient_key = ctx.accounts.recipient.key();

    match action {
        RecipientAction::Add => {
            // Check if already in the list
            if platform_config.authorized_fee_recipients.contains(&recipient_key) {
                msg!("Recipient already authorized");
                return Ok(());
            }

            // Add to authorized recipients
            platform_config.authorized_fee_recipients.push(recipient_key);
            msg!("Added new authorized fee recipient");
        }
        RecipientAction::Remove => {
            // Find and remove recipient
            let position = platform_config.authorized_fee_recipients
                .iter()
                .position(|&x| x == recipient_key);

            if let Some(index) = position {
                platform_config.authorized_fee_recipients.remove(index);
                msg!("Removed authorized fee recipient");
            } else {
                msg!("Recipient not found in authorized list");
            }

            // Ensure there's always at least one recipient
            if platform_config.authorized_fee_recipients.is_empty() {
                return Err(error!(SlotMarketplaceError::NoAuthorizedRecipients));
            }
        }
    }

    Ok(())
}
