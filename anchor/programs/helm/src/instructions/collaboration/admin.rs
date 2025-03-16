// File: src/instructions/admin/mod.rs
// use anchor_lang::prelude::*;
// use crate::{
//     contexts::admin::{ ManageAdmin, AdminValidator },
//     errors::HelmError,
//     constants::MAX_ADMINS,
// };

use anchor_lang::prelude::*;
use crate::{
    constants::{ ADMIN_LIST_SEED, MAX_ADMINS, TWITTER_ACCOUNT_SEED },
    errors::HelmError,
    state::{ AdminList, TwitterAccount },
};

pub trait AdminValidator {
    fn validate_admin_count(&self) -> Result<()>;
    fn validate_admin_authority(&self) -> Result<()>;
    fn validate_twitter_verified(&self) -> Result<()>;
}

#[derive(Accounts)]
#[instruction(admin: Pubkey)]
pub struct ManageAdmin<'info> {
    #[account(
        mut,
        seeds = [
            ADMIN_LIST_SEED,
            twitter_account.twitter_id.as_bytes()
        ],
        bump = admin_list.bump
    )]
    pub admin_list: Account<'info, AdminList>,

    #[account(
        seeds = [
            TWITTER_ACCOUNT_SEED,
            twitter_account.twitter_id.as_bytes(),
        ],
        bump = twitter_account.bump,
        constraint = twitter_account.owner == owner.key() @ HelmError::Unauthorized,
        constraint = twitter_account.is_verified @ HelmError::TwitterAccountNotVerified
    )]
    pub twitter_account: Account<'info, TwitterAccount>,

    #[account(mut)]
    pub owner: Signer<'info>,
}

impl<'info> AdminValidator for ManageAdmin<'info> {
    fn validate_admin_count(&self) -> Result<()> {
        require!(self.admin_list.admins.len() > 1, HelmError::CannotRemoveLastAdmin);
        Ok(())
    }

    fn validate_admin_authority(&self) -> Result<()> {
        require!(self.twitter_account.owner == self.owner.key(), HelmError::Unauthorized);
        Ok(())
    }

    fn validate_twitter_verified(&self) -> Result<()> {
        require!(self.twitter_account.is_verified, HelmError::TwitterAccountNotVerified);
        Ok(())
    }
}

pub fn add(ctx: Context<ManageAdmin>, admin: Pubkey) -> Result<()> {
    // Validate all conditions using the trait
    ctx.accounts.validate_admin_authority()?;
    ctx.accounts.validate_twitter_verified()?;

    let admin_list = &mut ctx.accounts.admin_list;

    require!(!admin_list.admins.contains(&admin), HelmError::AdminAlreadyExists);
    require!(admin_list.admins.len() < MAX_ADMINS, HelmError::MaxAdminsReached);

    admin_list.admins.push(admin);
    Ok(())
}

pub fn remove(ctx: Context<ManageAdmin>, admin: Pubkey) -> Result<()> {
    // Validate conditions
    ctx.accounts.validate_admin_authority()?;

    let admin_list = &mut ctx.accounts.admin_list;

    // Check if admin exists
    require!(admin_list.admins.contains(&admin), HelmError::AdminDoesNotExist);

    // Check if trying to remove the last admin
    require!(admin_list.admins.len() > 1, HelmError::CannotRemoveLastAdmin);

    // If admin is authority, ensure there's another admin who is authority
    if admin == ctx.accounts.twitter_account.owner {
        let has_other_authority = admin_list.admins
            .iter()
            .any(|&x| x != admin && x == ctx.accounts.twitter_account.owner);
        require!(has_other_authority, HelmError::CannotRemoveLastAdmin);
    }

    admin_list.admins.retain(|&x| x != admin);
    Ok(())
}
