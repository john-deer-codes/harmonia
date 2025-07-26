// Error log category and code types for use across the backend

// Extensive standardized error log categories
export type ErrorLogCategory =
  | "api"
  | "database"
  | "external_api"
  | "business_logic"
  | "auth"
  | "rate_limit"
  | "system"
  | "validation"
  | "network"
  | "storage"
  | "payment"
  | "billing"
  | "notification"
  | "email"
  | "webhook"
  | "integration"
  | "security"
  | "analytics"
  | "media"
  | "queue"
  | "scheduler"
  | "migration"
  | "deployment"
  | "feature_flag"
  | "config"
  | "user"
  | "team"
  | "campaign"
  | "auction"
  | "content"
  | "draft"
  | "slot"
  | "retweet"
  | "evergreen"
  | "shared_draft"
  | "prisma"
  | "stripe"
  | "solana"
  | "sui"
  | "helm"
  | "linkedIn"
  | "twitter"
  | "tiktok"
  | "instagram"
  | "discord"
  | "github"
  | "google"
  | "apple"
  | "aws"
  | "gcp"
  | "azure"
  | "cron"
  | "cache"
  | "session"
  | "throttle"
  | "timeout"
  | "resource"
  | "permission"
  | "rbac"
  | "audit"
  | "logging"
  | "monitoring"
  | "alert"
  | "test"
  | "dev"
  | "prod"
  | "staging"
  | "ci"
  | "cd"
  | "infra"
  | "platform"
  | "other"
  | "unknown";

// Extensive error log codes for autocomplete and documentation
// (any string is still allowed for flexibility)
export type ErrorLogCode =
  // HelmError codes (as string literals for clarity)
  | "InsufficientFunds"
  | "PaymentAlreadyProcessed"
  | "BasePaymentNotProcessed"
  | "InvalidCreatorTokenAccount"
  | "InvalidBrandTokenAccount"
  | "BonusExceedsMaximum"
  | "NoFundsToReclaim"
  | "CalculationError"
  | "InsufficientFundsForRefund"
  | "CampaignAlreadyExists"
  | "CampaignNotActive"
  | "CampaignNotCompleted"
  | "CampaignHashMismatch"
  | "InvalidCampaignStatus"
  | "DisputeNotInFiledState"
  | "DisputeNotUnderReview"
  | "InvalidResolution"
  | "InvalidBrandWallet"
  | "InvalidCreatorWallet"
  | "TwitterAccountNotVerified"
  | "AlreadyVerified"
  | "InvalidTwitterHandle"
  | "InvalidTwitterId"
  | "InvalidTwitterAccount"
  | "InvalidContentStatus"
  | "ContentInTerminalState"
  | "ContentNotActive"
  | "InvalidStateTransition"
  | "AlreadySubmitted"
  | "AlreadyApproved"
  | "InsufficientApprovals"
  | "InvalidRequiredApprovals"
  | "AdminAlreadyExists"
  | "AdminDoesNotExist"
  | "CannotRemoveLastAdmin"
  | "MaxAdminsReached"
  | "CreatorAlreadyExists"
  | "CreatorDoesNotExist"
  | "MaxCreatorsReached"
  | "InvalidScheduleTime"
  | "ScheduleTimeRequired"
  | "ScheduleTimeInPast"
  | "Unauthorized"
  | "InvalidContentHash"
  | "ContentTooLong"
  | "ThreadTooLong"
  | "TooManyRequests"
  | "AuctionNotStarted"
  | "AuctionEnded"
  | "AuctionNotActive"
  | "AuctionNotEnded"
  | "BidTooLow"
  | "MaxRevisionsReached"
  | "NftRequirementNotMet"
  | "SlotNotAvailable"
  | "InvalidTimeframe"
  | "CannotCancelWithBids"
  | "InvalidFeeBasisPoints"
  | "InsufficientBalance"
  | "InvalidTokenAccount"
  | "RevisionNotPending"
  | "BidAlreadyRefunded"
  | "UnauthorizedRecipient"
  | "NoAuthorizedRecipients"
  // Common external/platform error codes
  | "PRISMA_P2002"
  | "PRISMA_P2025"
  | "STRIPE_PAYMENT_FAILED"
  | "STRIPE_WEBHOOK_SIGNATURE"
  | "SOLANA_TX_ERROR"
  | "OAUTH1_FAILED"
  | "OAUTH2_FAILED"
  | "GOOGLE_AUTH_ERROR"
  | "TWITTER_API_RATE_LIMIT"
  | "TWITTER_API_ERROR"
  | "LINKEDIN_API_ERROR"
  | "TIKTOK_API_ERROR"
  | "INSTAGRAM_API_ERROR"
  | "DISCORD_API_ERROR"
  | "GITHUB_API_ERROR"
  | "AWS_S3_ERROR"
  | "GCP_STORAGE_ERROR"
  | "AZURE_BLOB_ERROR"
  | "EMAIL_DELIVERY_FAILED"
  | "WEBHOOK_DELIVERY_FAILED"
  | "SESSION_EXPIRED"
  | "RATE_LIMIT_EXCEEDED"
  | "TIMEOUT"
  | "RESOURCE_NOT_FOUND"
  | "PERMISSION_DENIED"
  | "RBAC_DENIED"
  | "AUDIT_LOG_ERROR"
  | "MONITORING_ALERT"
  | "INTEGRATION_ERROR"
  | "BILLING_ERROR"
  | "PAYMENT_ERROR"
  | "MIGRATION_ERROR"
  | "DEPLOYMENT_ERROR"
  | "CONFIG_ERROR"
  | "FEATURE_FLAG_ERROR"
  | "QUEUE_ERROR"
  | "SCHEDULER_ERROR"
  | "CRON_ERROR"
  | "CACHE_ERROR"
  | "STORAGE_ERROR"
  | "MEDIA_PROCESSING_ERROR"
  | "ANALYTICS_ERROR"
  | "NOTIFICATION_ERROR"
  | "EMAIL_ERROR"
  | "USER_NOT_FOUND"
  | "TEAM_NOT_FOUND"
  | "CAMPAIGN_NOT_FOUND"
  | "AUCTION_NOT_FOUND"
  | "CONTENT_NOT_FOUND"
  | "DRAFT_NOT_FOUND"
  | "SLOT_NOT_FOUND"
  | "RETWEET_NOT_FOUND"
  | "EVERGREEN_NOT_FOUND"
  | "SHARED_DRAFT_NOT_FOUND"
  | "PLATFORM_ERROR"
  | "UNKNOWN_ERROR"
  | string; // Allow any string for custom codes

export const ALLOWED_CATEGORIES: ErrorLogCategory[] = [
  "api",
  "database",
  "external_api",
  "business_logic",
  "auth",
  "rate_limit",
  "system",
  "validation",
  "network",
  "storage",
  "payment",
  "billing",
  "notification",
  "email",
  "webhook",
  "integration",
  "security",
  "analytics",
  "media",
  "queue",
  "scheduler",
  "migration",
  "deployment",
  "feature_flag",
  "config",
  "user",
  "team",
  "campaign",
  "auction",
  "content",
  "draft",
  "slot",
  "retweet",
  "evergreen",
  "shared_draft",
  "prisma",
  "stripe",
  "solana",
  "sui",
  "helm",
  "linkedIn",
  "twitter",
  "tiktok",
  "instagram",
  "discord",
  "github",
  "google",
  "apple",
  "aws",
  "gcp",
  "azure",
  "cron",
  "cache",
  "session",
  "throttle",
  "timeout",
  "resource",
  "permission",
  "rbac",
  "audit",
  "logging",
  "monitoring",
  "alert",
  "test",
  "dev",
  "prod",
  "staging",
  "ci",
  "cd",
  "infra",
  "platform",
  "other",
  "unknown",
];
