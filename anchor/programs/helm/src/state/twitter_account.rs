// src/state/twitter_account.rs
use anchor_lang::prelude::*;
use crate::errors::HelmError;

/// Twitter account information with verification status
#[account]
#[derive(InitSpace)]
pub struct TwitterAccount {
    /// The wallet that owns this Twitter account integration
    pub owner: Pubkey,
    /// Twitter account identifier (numeric ID)
    #[max_len(36)]
    pub twitter_id: String,
    /// Twitter handle without @ symbol
    #[max_len(36)]
    pub twitter_handle: String,
    /// Number of approvals required for content
    pub required_approvals: u8,
    /// Whether the Twitter account is verified with the service
    pub is_verified: bool,
    /// When this integration was created
    pub created_at: i64,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Admins who can approve content for a Twitter account
#[account]
#[derive(InitSpace)]
pub struct AdminList {
    /// The Twitter account this admin list belongs to
    pub twitter_account: Pubkey,
    /// List of admin public keys that can approve content
    #[max_len(10)]
    pub admins: Vec<Pubkey>,
    /// Authority who can add/remove admins (usually twitter_account owner)
    pub authority: Pubkey,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Creators who can submit content for a Twitter account
#[account]
#[derive(InitSpace)]
pub struct CreatorList {
    /// The Twitter account this creator list belongs to
    pub twitter_account: Pubkey,
    /// List of creator public keys that can create content
    #[max_len(10)]
    pub creators: Vec<Pubkey>,
    /// Authority who can add/remove creators (usually twitter_account owner)
    pub authority: Pubkey,
    /// Bump for PDA derivation
    pub bump: u8,
}

/// Verification level for platform participants
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Copy)]
#[derive(InitSpace)]
pub enum VerificationLevel {
    /// Not verified with any method
    None,
    /// Email verification completed
    Email,
    /// Phone verification completed
    Phone,
    /// ID verification completed
    ID,
    /// Full verification with KYC
    KYC,
}

// Implementation methods
impl TwitterAccount {
    pub fn initialize(
        &mut self,
        owner: Pubkey,
        twitter_id: String,
        twitter_handle: String,
        required_approvals: u8,
        timestamp: i64,
        bump: u8
    ) -> Result<()> {
        // Validate inputs
        if twitter_id.is_empty() || !twitter_id.chars().all(|c| c.is_ascii_digit()) {
            return Err(HelmError::InvalidTwitterId.into());
        }

        if
            twitter_handle.is_empty() ||
            !twitter_handle.chars().all(|c| (c.is_alphanumeric() || c == '_'))
        {
            return Err(HelmError::InvalidTwitterHandle.into());
        }

        self.owner = owner;
        self.twitter_id = twitter_id;
        self.twitter_handle = twitter_handle;
        self.required_approvals = required_approvals;
        self.is_verified = false;
        self.created_at = timestamp;
        self.bump = bump;

        Ok(())
    }

    pub fn update_required_approvals(&mut self, new_value: u8) -> Result<()> {
        if new_value == 0 || new_value > 10 {
            return Err(HelmError::InvalidRequiredApprovals.into());
        }
        self.required_approvals = new_value;
        Ok(())
    }
}

impl AdminList {
    pub fn initialize(
        &mut self,
        twitter_account: Pubkey,
        authority: Pubkey,
        bump: u8
    ) -> Result<()> {
        // Initialize with pre-allocated capacity
        self.admins = Vec::with_capacity(10);

        // Add the authority as the first admin
        self.admins.push(authority);

        self.twitter_account = twitter_account;
        self.authority = authority;
        self.bump = bump;

        Ok(())
    }

    pub fn add_admin(&mut self, admin: Pubkey) -> Result<()> {
        // Check if we've reached the maximum number of admins
        if self.admins.len() >= 10 {
            return Err(HelmError::MaxAdminsReached.into());
        }

        // Check if admin already exists
        if self.admins.contains(&admin) {
            return Err(HelmError::AdminAlreadyExists.into());
        }

        self.admins.push(admin);
        Ok(())
    }

    pub fn remove_admin(&mut self, admin: &Pubkey) -> Result<()> {
        // Check if trying to remove the last admin
        if self.admins.len() <= 1 {
            return Err(HelmError::CannotRemoveLastAdmin.into());
        }

        // Check if admin exists before removal
        if !self.admins.contains(admin) {
            return Err(HelmError::AdminDoesNotExist.into());
        }

        self.admins.retain(|&x| x != *admin);
        Ok(())
    }

    pub fn is_admin(&self, admin: &Pubkey) -> bool {
        self.admins.contains(admin)
    }
}

impl CreatorList {
    pub fn initialize(
        &mut self,
        twitter_account: Pubkey,
        authority: Pubkey,
        bump: u8
    ) -> Result<()> {
        self.twitter_account = twitter_account;
        self.creators = Vec::with_capacity(10);
        self.authority = authority;
        self.bump = bump;

        Ok(())
    }

    pub fn add_creator(&mut self, creator: Pubkey) -> Result<()> {
        // Check if we've reached the maximum number of creators
        if self.creators.len() >= 10 {
            return Err(HelmError::MaxCreatorsReached.into());
        }

        // Check if creator already exists
        if self.creators.contains(&creator) {
            return Err(HelmError::CreatorAlreadyExists.into());
        }

        self.creators.push(creator);
        Ok(())
    }

    pub fn remove_creator(&mut self, creator: &Pubkey) -> Result<()> {
        // Check if creator exists before removal
        if !self.creators.contains(creator) {
            return Err(HelmError::CreatorDoesNotExist.into());
        }

        self.creators.retain(|&x| x != *creator);
        Ok(())
    }

    pub fn is_creator(&self, creator: &Pubkey) -> bool {
        self.creators.contains(creator)
    }
}
