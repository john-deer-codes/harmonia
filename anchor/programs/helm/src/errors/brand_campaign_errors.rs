use anchor_lang::prelude::*;

// Error codes specific to payment operations
#[error_code]
pub enum BrandCampaignPaymentError {
    #[msg("Insufficient funds in escrow")]
    InsufficientFunds,
    #[msg("Unauthorized access")]
    Unauthorized,
    #[msg("Payment already processed")]
    PaymentAlreadyProcessed,
    #[msg("Base payment not processed yet")]
    BasePaymentNotProcessed,
    #[msg("Invalid creator token account")]
    InvalidCreatorTokenAccount,
    #[msg("Invalid brand token account")]
    InvalidBrandTokenAccount,
    #[msg("Campaign is not active")]
    CampaignNotActive,
    #[msg("Campaign is not completed")]
    CampaignNotCompleted,
    #[msg("Bonus amount exceeds maximum")]
    BonusExceedsMaximum,
    #[msg("No funds to reclaim")]
    NoFundsToReclaim,
    #[msg("Calculation error")]
    CalculationError,
}

// Error codes specific to campaign operations
#[error_code]
pub enum BrandCampaignOperationError {
    #[msg("Campaign already exists")]
    CampaignAlreadyExists,
    #[msg("Unauthorized access")]
    Unauthorized,
    #[msg("Invalid campaign status")]
    InvalidCampaignStatus,
    #[msg("Campaign hash mismatch")]
    HashMismatch,
}

// Error codes for dispute operations
#[error_code]
pub enum BrandCampaignDisputeError {
    #[msg("Unauthorized access")]
    Unauthorized,
    #[msg("Invalid brand wallet")]
    InvalidBrandWallet,
    #[msg("Invalid creator wallet")]
    InvalidCreatorWallet,
    #[msg("Campaign is not active")]
    CampaignNotActive,
    #[msg("Dispute is not in FILED state")]
    DisputeNotInFiledState,
    #[msg("Dispute is not under review")]
    DisputeNotUnderReview,
    #[msg("Invalid resolution type")]
    InvalidResolution,
    #[msg("Insufficient funds for refund")]
    InsufficientFunds,
    #[msg("Calculation error")]
    CalculationError,
}
