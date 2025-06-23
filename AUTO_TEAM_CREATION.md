# Auto Team Creation for Social Accounts

This feature automatically creates teams when users connect social media accounts to their Harmonia Suite account.

## How It Works

When a user connects a new social account (Twitter, LinkedIn, TikTok, etc.), the system automatically:

1. **Checks** if a team already exists for that social account
2. **Creates** a new team if one doesn't exist
3. **Names** the team using the format: `{Display Name} Team`
4. **Adds** the social account as the team owner with full permissions

## Implementation Details

### Code Changes

- **`src/lib/social-accounts.ts`**:
  - Added `ensureTeamForSocialAccount()` helper function
  - Modified `connectSocialAccount()` to call the helper after account creation
  - Imports `TeamService` for team creation functionality

### Database Migration

- **`migrations/009_auto_create_teams_for_social_accounts.sql`**:
  - Creates teams for existing social accounts that don't have teams
  - Adds team memberships with owner role for each social account
  - Only processes content accounts (excludes Google auth accounts)

### Test Script

- **`scripts/test-auto-team-creation.js`**:
  - Verifies that social accounts have teams
  - Shows current state and identifies missing teams
  - Helps validate the feature implementation

## Business Rules

1. **One Team Per Social Account**: Each social account gets exactly one team
2. **Owner Role**: The social account that owns the team gets the "owner" role with full permissions
3. **Google Accounts Excluded**: Google accounts are used only for authentication, not content creation
4. **Non-Blocking**: Team creation errors don't prevent social account connection
5. **Automatic Naming**: Teams are named as `{displayName || username || "User"} Team`

## Team Permissions

Auto-created team owners get these permissions:

- ✅ View Analytics
- ✅ Approve Content
- ✅ Manage Billing
- ✅ Invite Members
- ✅ Manage Campaigns
- ✅ Schedule Content
- ✅ Publish Directly

## Usage Examples

### When User Connects Twitter

```
User connects: @johndoe (John Doe)
→ Team created: "John Doe Team"
→ @johndoe becomes team owner
```

### When User Connects LinkedIn

```
User connects: linkedin.com/in/janedoe (Jane Professional)
→ Team created: "Jane Professional Team"
→ LinkedIn account becomes team owner
```

## Verification

To check if the feature is working:

1. **Run the test script**:

   ```bash
   node scripts/test-auto-team-creation.js
   ```

2. **Check database directly**:

   ```sql
   -- Count social accounts vs teams
   SELECT
     (SELECT COUNT(*) FROM social_accounts WHERE provider != 'google' AND "isActive" = true) as social_accounts,
     (SELECT COUNT(*) FROM teams) as teams;

   -- Show accounts without teams
   SELECT sa.provider, sa.username, sa."displayName"
   FROM social_accounts sa
   WHERE sa.provider != 'google'
     AND sa."isActive" = true
     AND NOT EXISTS (SELECT 1 FROM teams t WHERE t."ownerSocialAccountId" = sa.id);
   ```

3. **Test by connecting a new account**:
   - Connect a new Twitter/LinkedIn account
   - Verify team appears in team management page
   - Confirm user has owner permissions

## Migration Instructions

For existing installations:

1. **Backup database**:

   ```bash
   pg_dump your_database > backup_before_auto_teams.sql
   ```

2. **Run migration**:

   ```sql
   \i migrations/009_auto_create_teams_for_social_accounts.sql
   ```

3. **Verify results**:
   ```bash
   node scripts/test-auto-team-creation.js
   ```

## Error Handling

- Team creation failures are logged but don't block social account connection
- Duplicate team prevention through database checks
- Graceful handling of missing display names/usernames

## Future Enhancements

- Custom team naming rules
- Team templates for different account types
- Bulk team management tools
- Team analytics and insights
