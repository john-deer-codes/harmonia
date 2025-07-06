# Corrected Migration Plan: Proper Content Ownership Architecture

## Problem Statement

The initial migration from `user_tokens` to `users` + `social_accounts` incorrectly placed content-related features in the `users` table. This violates the principle that **social accounts should own content**, not users.

## Corrected Architecture

### Users Table - Authentication & Billing Only
Users should only contain:
- ✅ Authentication details (Google OAuth)
- ✅ Billing & subscription information
- ✅ Team membership management
- ✅ Account-level notifications
- ❌ ~~Content preferences~~
- ❌ ~~Slots, tags, campaigns~~
- ❌ ~~Content creation~~

### Social Accounts Table - Content Ownership
Social accounts should own:
- ✅ Content preferences & slot configuration
- ✅ Content slots and tags
- ✅ Draft threads, published content
- ✅ Campaign participation (as brand or creator)
- ✅ Auction creation and bidding
- ✅ Engagement metrics

## Migration Files Created

### 006_fix_content_ownership_to_social_accounts.sql
- Adds content fields to `social_accounts` table (`contentPreferences`, `slotConfig`, `timezone`)
- Creates new `social_account_slots` table (replaces `user_slots`)
- Creates new `social_account_tags` table (replaces `user_tags`)
- Migrates existing slot and tag data to social accounts
- Creates proper indexes and foreign key constraints

### 007_migrate_content_relationships_to_social_accounts.sql
- Adds social account foreign keys to all content tables
- Migrates draft threads, campaigns, auctions, bids to social account ownership
- Updates engagement metrics to be social account-specific
- Maintains backward compatibility with legacy relationships

### 008_cleanup_deprecated_user_content_fields.sql
- Optional cleanup migration (run after successful migration)
- Removes deprecated content fields from users table
- Adds constraints to ensure content is always owned by social accounts
- Creates status reports and verification views

## Updated Schema Structure

```sql
-- Users: Auth & Billing Only
model users {
  id                  String @id @default(cuid())
  email               String @unique
  name                String
  profileImageUrl     String?
  emailVerified       Boolean @default(false)
  onboardingCompleted Boolean @default(false)
  walletAddress       String? @unique
  
  // Billing & Subscriptions
  subscriptions       subscriptions[]
  transactions        transactions[]
  payment_methods     payment_methods[]
  
  // Team Management  
  teamMemberships     team_members[]
  ownedTeam          teams?
  
  // Social Accounts
  socialAccounts     social_accounts[]
}

-- Social Accounts: Content Ownership
model social_accounts {
  id                  String @id @default(cuid())
  userId              String
  provider            String
  // ... OAuth fields ...
  
  // Content Configuration
  contentPreferences  Json?
  slotConfig         Json?
  timezone           String? @default("UTC")
  
  // Content Ownership
  socialAccountSlots  social_account_slots[]
  socialAccountTags   social_account_tags[]
  draftThreads       draft_threads[]
  publishedContent   published_content[]
  ownedCampaigns     campaigns[]
  campaignApplications campaign_applications[]
  createdAuctions    auctions[]
  placedBids         bids[]
  engagementMetrics  engagement_metrics[]
}

-- Content owned by social accounts
model social_account_slots {
  id                 String @id
  socialAccountId    String
  day                String
  startTime          String
  // ... other slot fields ...
  
  socialAccount      social_accounts @relation(...)
}
```

## Migration Execution Order

1. **Run Migration 006**: Create social account content tables and migrate slots/tags
2. **Run Migration 007**: Migrate content relationships (drafts, campaigns, etc.)
3. **Update Application Code**: Modify queries to use social account relationships
4. **Test Thoroughly**: Verify all content is accessible through social accounts
5. **Run Migration 008** (Optional): Clean up deprecated fields

## Key Benefits

### Proper Separation of Concerns
- **Users**: Authentication, billing, team management
- **Social Accounts**: Content creation, campaign participation, engagement

### Multi-Platform Ready
- Each social platform (Twitter, LinkedIn, TikTok) can have separate content preferences
- Platform-specific slot configurations and engagement metrics
- Independent campaign participation per platform

### Team Collaboration
- Social accounts can be shared across team members
- Content ownership remains with the social account, not individual users
- Proper permission management for brand accounts

### Scalability
- Users can have multiple social accounts per platform
- Content preferences isolated per social account
- Campaign targeting can be platform-specific

## Application Code Changes Required

### Before (Incorrect)
```typescript
// Getting user's slots - WRONG
const slots = await prisma.user_slots.findMany({
  where: { usersId: userId }
});

// Creating campaign - WRONG  
const campaign = await prisma.campaigns.create({
  data: {
    newOwnerId: userId,
    // ...
  }
});
```

### After (Correct)
```typescript
// Getting social account's slots - CORRECT
const slots = await prisma.social_account_slots.findMany({
  where: { socialAccountId: socialAccountId }
});

// Creating campaign - CORRECT
const campaign = await prisma.campaigns.create({
  data: {
    ownerSocialAccountId: socialAccountId,
    // ...
  }
});
```

## Verification Steps

1. **Check Migration Status**:
   ```sql
   SELECT * FROM migration_status_report;
   ```

2. **Verify Content Ownership**:
   ```sql
   SELECT * FROM user_content_summary;
   ```

3. **Check for Orphaned Content**:
   ```sql
   SELECT COUNT(*) FROM draft_threads WHERE socialAccountId IS NULL;
   SELECT COUNT(*) FROM campaigns WHERE ownerSocialAccountId IS NULL;
   ```

## Rollback Plan

If issues arise during migration:

1. **Stop Migration**: Don't run subsequent migration files
2. **Restore from Backup**: Use pre-migration database backup
3. **Review Logs**: Check migration output for specific errors
4. **Fix Issues**: Address data inconsistencies before re-running
5. **Re-run Migrations**: Execute migrations one by one with verification

## Testing Checklist

- [ ] Users can authenticate with Google
- [ ] Social accounts are properly connected
- [ ] Content slots are accessible through social accounts
- [ ] Campaign creation works with social account ownership
- [ ] Draft threads are owned by social accounts
- [ ] Engagement metrics are tracked per social account
- [ ] Team collaboration still functions correctly
- [ ] Billing and subscriptions remain user-level

## Future Enhancements

With this corrected architecture, we can easily add:

- **Multi-platform posting**: Each social account can post to its respective platform
- **Platform-specific analytics**: Engagement metrics per social platform
- **Cross-platform campaigns**: Campaigns can target multiple social accounts
- **Advanced team permissions**: Fine-grained access control per social account
- **Platform-specific AI optimization**: Content optimization per platform algorithm

This migration correction establishes a proper foundation for a multi-platform social media management system where content creation and platform interaction are properly separated from user authentication and billing. 