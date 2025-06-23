# Database Migration Plan: Twitter-Only → Multi-Platform Authentication

## Overview

This document outlines the complete migration from Twitter-only authentication to a multi-platform social authentication system supporting Google as primary auth and multiple social accounts.

## Current State

- Users authenticate via Twitter → stored in `user_tokens`
- All relationships point to `user_tokens.userId`
- Single social platform support

## Target State

- Users authenticate via Google → stored in `users`
- Social accounts stored in `social_accounts` (supports multiple platforms)
- All relationships point to `users.id`
- Multi-platform + multi-account support

## Migration Phases

### Phase 1: Schema Deployment ✅ (COMPLETED)

**Status:** ✅ Done

- Deployed new schema with dual relationship support
- All new relationships are optional
- Legacy relationships remain intact

### Phase 2: Data Migration

**Timeline:** 1-2 hours  
**Risk Level:** Low (reversible)

#### Pre-Migration Checklist

- [ ] Database backup completed
- [ ] Migration scripts tested on staging
- [ ] Rollback procedure verified
- [ ] Monitoring alerts configured

#### Execution Steps

1. **Run Migration 001** - Create users from tokens

```bash
psql $DATABASE_URL -f migrations/001_create_users_from_tokens.sql
```

2. **Run Migration 002** - Create social accounts

```bash
psql $DATABASE_URL -f migrations/002_create_social_accounts.sql
```

3. **Run Migration 003** - Migrate relationships

```bash
psql $DATABASE_URL -f migrations/003_migrate_relationships.sql
```

4. **Verify Data Integrity**

```sql
-- Check that all users were migrated
SELECT COUNT(*) FROM migration_user_mapping;

-- Verify social accounts were created
SELECT provider, COUNT(*) FROM social_accounts GROUP BY provider;

-- Check relationship migrations
SELECT
  'draft_threads' as table_name,
  COUNT(*) as total,
  COUNT("usersId") as migrated
FROM draft_threads;
```

### Phase 3: Application Code Update

**Timeline:** 2-3 days  
**Risk Level:** Medium

#### Authentication Layer Updates

1. **Update Session Management**

```typescript
// Before: Twitter-only session
interface Session {
  userId: string; // Twitter ID
  username: string;
  // ...
}

// After: Multi-platform session
interface Session {
  userId: string; // users.id (new)
  email: string;
  socialAccounts: SocialAccount[];
  // ...
}
```

2. **Update User Service**

```typescript
// Add to your user service
export class UserService {
  // New method: Get user by ID (new system)
  async getUserById(id: string) {
    return await prisma.users.findUnique({
      where: { id },
      include: { socialAccounts: true },
    });
  }

  // Migration helper: Get user by legacy ID
  async getUserByLegacyId(legacyUserId: string) {
    const mapping = await prisma.migration_user_mapping.findUnique({
      where: { legacy_user_id: legacyUserId },
    });

    if (mapping) {
      return await this.getUserById(mapping.new_user_id);
    }

    // Fallback to legacy system
    return await prisma.user_tokens.findUnique({
      where: { userId: legacyUserId },
    });
  }

  // Check which authentication system user is on
  async getUserSystemType(userId: string): Promise<"new" | "legacy"> {
    const mapping = await prisma.migration_user_mapping.findFirst({
      where: {
        OR: [{ new_user_id: userId }, { legacy_user_id: userId }],
      },
    });

    return mapping?.new_user_id === userId ? "new" : "legacy";
  }
}
```

3. **Update Content Queries**

```typescript
// Before: Query by legacy userId
const userDrafts = await prisma.draft_threads.findMany({
  where: { userId: legacyUserId },
});

// After: Query by either system
export async function getUserDrafts(userId: string) {
  const systemType = await userService.getUserSystemType(userId);

  if (systemType === "new") {
    return await prisma.draft_threads.findMany({
      where: { usersId: userId },
    });
  } else {
    return await prisma.draft_threads.findMany({
      where: { userId: userId },
    });
  }
}

// Or use a unified query (works for both)
export async function getUserDraftsUnified(userId: string) {
  return await prisma.draft_threads.findMany({
    where: {
      OR: [
        { userId: userId }, // Legacy system
        { usersId: userId }, // New system
      ],
    },
  });
}
```

#### Social Account Management

4. **Create Social Account Service**

```typescript
export class SocialAccountService {
  async getAccountCredentials(
    userId: string,
    provider: string,
    accountId?: string
  ) {
    const accounts = await prisma.social_accounts.findMany({
      where: {
        userId,
        provider,
        isActive: true,
        ...(accountId && { id: accountId }),
      },
      orderBy: { isDefault: "desc" },
    });

    return accounts[0]; // Return default or specified account
  }

  async postToAccount(
    userId: string,
    provider: string,
    content: string,
    accountId?: string
  ) {
    const account = await this.getAccountCredentials(
      userId,
      provider,
      accountId
    );

    if (!account) {
      throw new Error(`No active ${provider} account found`);
    }

    // Use account.accessToken to post content
    return await postToSocialPlatform(provider, account.accessToken, content);
  }

  async postToAllAccounts(userId: string, provider: string, content: string) {
    const accounts = await prisma.social_accounts.findMany({
      where: { userId, provider, isActive: true },
    });

    const results = await Promise.allSettled(
      accounts.map((account) =>
        postToSocialPlatform(provider, account.accessToken, content)
      )
    );

    return results;
  }
}
```

### Phase 4: Testing & Validation

**Timeline:** 1-2 days  
**Risk Level:** Low

#### Test Scenarios

1. **New User Registration**

- [ ] Google OAuth flow works
- [ ] User record created in `users` table
- [ ] Social account linking works

2. **Existing User Migration**

- [ ] Legacy users can still log in
- [ ] Data appears correctly (drafts, campaigns, etc.)
- [ ] Can add additional social accounts

3. **Cross-Platform Features**

- [ ] Content posting to multiple Twitter accounts
- [ ] Campaign management across accounts
- [ ] Analytics aggregation

4. **Edge Cases**

- [ ] Users with temporary emails prompted for Google auth
- [ ] Duplicate email handling
- [ ] Account disconnection/reconnection

### Phase 5: Feature Flag Rollout

**Timeline:** 1 week  
**Risk Level:** Low

#### Gradual Feature Activation

1. **Week 1: Internal Testing**

```typescript
// Feature flag for migration
const isNewAuthEnabled = process.env.NEW_AUTH_ENABLED === "true";

export function shouldUseNewAuth(userId?: string): boolean {
  if (!isNewAuthEnabled) return false;

  // Enable for specific test users first
  const testUsers = ["user1@test.com", "user2@test.com"];
  return testUsers.includes(userId);
}
```

2. **Week 2: 10% of Users**

```typescript
export function shouldUseNewAuth(userId: string): boolean {
  if (!isNewAuthEnabled) return false;

  // Hash-based rollout for consistent experience
  const hash = createHash("md5").update(userId).digest("hex");
  const hashInt = parseInt(hash.substring(0, 8), 16);
  return hashInt % 100 < 10; // 10% rollout
}
```

3. **Week 3: 50% of Users**
4. **Week 4: 100% of Users**

### Phase 6: Legacy Cleanup

**Timeline:** 1 month after 100% rollout  
**Risk Level:** High (irreversible)

⚠️ **IMPORTANT:** Only proceed after confirming stability

#### Cleanup Steps

1. **Remove Legacy Relationships**

```sql
-- Remove legacy foreign key fields
ALTER TABLE draft_threads DROP COLUMN "userId";
ALTER TABLE scheduled_threads DROP COLUMN "userId";
ALTER TABLE published_content DROP COLUMN "userId";
-- ... etc for all tables
```

2. **Rename New Fields**

```sql
-- Rename new fields to clean names
ALTER TABLE draft_threads RENAME COLUMN "usersId" TO "userId";
ALTER TABLE scheduled_threads RENAME COLUMN "usersId" TO "userId";
-- ... etc
```

3. **Drop Legacy Table**

```sql
-- FINAL STEP: Remove legacy table
DROP TABLE user_tokens;
DROP TABLE migration_user_mapping;
```

## Monitoring & Rollback

### Key Metrics to Monitor

- User login success rate
- Social account connection rate
- Content posting success rate
- Database query performance
- Error rates in authentication flows

### Rollback Triggers

- Login success rate drops below 95%
- More than 5% increase in authentication errors
- Critical functionality broken
- User complaints about data loss

### Rollback Procedure

```bash
# Emergency rollback
psql $DATABASE_URL -f migrations/rollback.sql

# Restart application with legacy auth
export NEW_AUTH_ENABLED=false
# Restart your application
```

## Communication Plan

### Internal Team

- **Pre-migration:** Brief all developers on new auth system
- **During migration:** Real-time status updates in Slack
- **Post-migration:** Daily monitoring reports for 1 week

### Users

- **1 week before:** Email about upcoming improvements
- **During migration:** Status page updates (if any downtime)
- **After migration:** Tutorial on new multi-account features

## Success Criteria

### Technical

- [ ] 100% of users migrated successfully
- [ ] All legacy functionality preserved
- [ ] New multi-account features working
- [ ] Performance maintained or improved

### Business

- [ ] User satisfaction maintained
- [ ] Support ticket volume unchanged
- [ ] New platform integrations ready (LinkedIn, TikTok)
- [ ] Foundation for future social features

## Timeline Summary

| Phase | Duration      | Description       |
| ----- | ------------- | ----------------- |
| 1     | ✅ Done       | Schema deployment |
| 2     | 1-2 hours     | Data migration    |
| 3     | 2-3 days      | Code updates      |
| 4     | 1-2 days      | Testing           |
| 5     | 1 week        | Feature rollout   |
| 6     | After 1 month | Legacy cleanup    |

**Total Timeline:** ~2 weeks for core migration + 1 month buffer for cleanup

## Next Steps

1. **Schedule migration window** (recommend low-traffic hours)
2. **Backup production database**
3. **Test migration on staging environment**
4. **Execute Phase 2** (data migration)
5. **Begin Phase 3** (application updates)

Ready to proceed with Phase 2? 🚀

# Team Membership Migration: User-Level → Social Account-Level

## Problem Statement

Currently, team membership is at the **user level**, but we need it at the **social account level** for proper namespacing and separation of concerns.

### Current Structure (User-Level Teams)

```
User A
├── Team Membership: Marketing Team (role: admin)
└── Team Membership: Dev Team (role: member)

Social Accounts under User A:
├── Twitter: @personal_brand
├── Twitter: @business_brand
└── LinkedIn: @professional_profile
```

**Issues:**

- All social accounts inherit the same team memberships
- No way to grant team access to specific social accounts
- Poor separation of concerns for multi-brand management

### Target Structure (Social Account-Level Teams)

```
User A
├── Social Account: @personal_brand (Twitter)
│   ├── Team Membership: Marketing Team (role: admin)
│   └── Team Membership: Content Team (role: member)
├── Social Account: @business_brand (Twitter)
│   └── Team Membership: Enterprise Team (role: admin)
└── Social Account: @professional_profile (LinkedIn)
    └── Team Membership: HR Team (role: member)
```

**Benefits:**

- Granular team access per social account
- Proper brand/account separation
- Multiple accounts of same platform can have different team access
- Better security and permission model

## Schema Changes Required

### 1. Update `team_members` Table

**Before:**

```sql
model team_members {
  id        String   @id
  teamId    String
  userId    String   -- References user directly
  newUserId String?  -- Migration field
  role      TeamRole
  joinedAt  String
}
```

**After:**

```sql
model team_members {
  id               String   @id
  teamId           String
  socialAccountId  String   -- NEW: References social_accounts table
  role             TeamRole
  joinedAt         String

  -- Migration fields (keep during transition)
  userId           String?  -- Legacy field
  newUserId        String?  -- Legacy field

  -- Relationships
  team            teams @relation(fields: [teamId], references: [id], onDelete: Cascade)
  socialAccount   social_accounts @relation(fields: [socialAccountId], references: [id], onDelete: Cascade)

  -- Constraints
  @@unique([teamId, socialAccountId]) -- Unique membership per social account
  @@index([teamId])
  @@index([socialAccountId])
}
```

### 2. Update `team_invites` Table

**Before:**

```sql
model team_invites {
  id       String @id
  teamId   String
  email    String  -- Invites sent to email
  role     TeamRole
  token    String @unique
  status   TeamInviteStatus
}
```

**After:**

```sql
model team_invites {
  id               String @id
  teamId           String
  email            String
  socialAccountId  String?  -- NEW: Specific social account invitation
  provider         String?  -- NEW: Platform type (twitter, linkedin, etc.)
  providerUsername String?  -- NEW: Platform username/handle
  role             TeamRole
  token            String @unique
  status           TeamInviteStatus

  -- Relationships
  team            teams @relation(fields: [teamId], references: [id], onDelete: Cascade)
  socialAccount   social_accounts? @relation(fields: [socialAccountId], references: [id], onDelete: Cascade)

  @@index([teamId])
  @@index([socialAccountId])
  @@index([email])
  @@index([provider, providerUsername])
}
```

### 3. Update `social_accounts` Table

```sql
model social_accounts {
  id              String    @id @default(cuid())
  userId          String
  provider        String
  providerUserId  String
  username        String?
  displayName     String?
  profileImageUrl String?
  accessToken     String
  refreshToken    String?
  expiresAt       DateTime?
  metadata        Json?
  isDefault       Boolean @default(false)
  isActive        Boolean @default(false)
  alias           String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  -- NEW: Team-related relationships
  teamMemberships team_members[]     -- Social account can be in multiple teams
  teamInvites     team_invites[]     -- Invites specific to this social account

  -- Existing relationships
  user users @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerUserId])
  @@index([userId])
  @@index([provider])
  @@index([userId, provider])
}
```

## Migration Strategy

### Phase 1: Schema Updates

1. Add new fields to `team_members` and `team_invites`
2. Update `social_accounts` with team relationships
3. Deploy schema changes

### Phase 2: Data Migration

```sql
-- Create migration mapping table
CREATE TABLE team_membership_migration (
  id SERIAL PRIMARY KEY,
  old_team_member_id VARCHAR,
  user_id VARCHAR,
  team_id VARCHAR,
  role VARCHAR,
  default_social_account_id VARCHAR,
  created_social_memberships VARCHAR[] -- Track created memberships
);

-- For each existing team member, create memberships for all their social accounts
INSERT INTO team_membership_migration (old_team_member_id, user_id, team_id, role, default_social_account_id)
SELECT
  tm.id,
  tm."newUserId",
  tm."teamId",
  tm.role::text,
  sa.id as default_social_account_id
FROM team_members tm
JOIN social_accounts sa ON sa."userId" = tm."newUserId"
WHERE tm."newUserId" IS NOT NULL
  AND sa."isDefault" = true  -- Start with default accounts
  AND tm."socialAccountId" IS NULL;

-- Create new team memberships for default social accounts
INSERT INTO team_members (id, "teamId", "socialAccountId", role, "joinedAt")
SELECT
  'new_' || tmm.old_team_member_id,
  tmm.team_id,
  tmm.default_social_account_id,
  tmm.role::team_role,
  NOW()::text
FROM team_membership_migration tmm;
```

### Phase 3: Application Updates

#### 1. Team Context Updates

```typescript
// Before: User-based team context
interface TeamContext {
  currentTeam: Team;
  userTeams: Team[];
  switchTeam: (teamId: string) => void;
}

// After: Social account-based team context
interface TeamContext {
  currentTeam: Team;
  currentSocialAccount: SocialAccount;
  socialAccountTeams: Map<string, Team[]>; // socialAccountId -> teams
  switchContext: (socialAccountId: string, teamId: string) => void;
}
```

#### 2. Permission Checks

```typescript
// Before: Check user team membership
async function checkTeamPermission(
  userId: string,
  teamId: string,
  permission: string
) {
  const membership = await prisma.team_members.findFirst({
    where: { newUserId: userId, teamId },
  });
  return hasPermission(membership?.role, permission);
}

// After: Check social account team membership
async function checkTeamPermission(
  socialAccountId: string,
  teamId: string,
  permission: string
) {
  const membership = await prisma.team_members.findFirst({
    where: { socialAccountId, teamId },
  });
  return hasPermission(membership?.role, permission);
}
```

#### 3. Team Invitation Flow

```typescript
// Before: Invite user by email
async function inviteToTeam(teamId: string, email: string, role: TeamRole) {
  return prisma.team_invites.create({
    data: { teamId, email, role, token: generateToken() },
  });
}

// After: Invite specific social account
async function inviteToTeam(
  teamId: string,
  email: string,
  role: TeamRole,
  socialAccountId?: string,
  provider?: string,
  providerUsername?: string
) {
  return prisma.team_invites.create({
    data: {
      teamId,
      email,
      role,
      socialAccountId,
      provider,
      providerUsername,
      token: generateToken(),
    },
  });
}
```

## User Experience Changes

### 1. Account Switcher Enhancement

```typescript
// Current account switcher shows social accounts
// New: Show social account + associated teams

interface AccountContext {
  socialAccount: SocialAccount;
  teams: Team[];
  activeTeam?: Team;
}

const AccountSwitcher = () => {
  const { user } = useAuth();
  const [contexts, setContexts] = useState<AccountContext[]>([]);

  useEffect(() => {
    // Load social accounts with their team memberships
    loadSocialAccountContexts();
  }, []);

  return (
    <Dropdown>
      {contexts.map(context => (
        <DropdownSection key={context.socialAccount.id}>
          <AccountHeader account={context.socialAccount} />
          {context.teams.map(team => (
            <TeamOption
              key={team.id}
              team={team}
              onSelect={() => switchContext(context.socialAccount.id, team.id)}
            />
          ))}
        </DropdownSection>
      ))}
    </Dropdown>
  );
};
```

### 2. Team Management Interface

```typescript
const TeamManagement = () => {
  return (
    <div>
      <h2>Team Members</h2>
      {teamMembers.map(member => (
        <MemberCard key={member.id}>
          <SocialAccountInfo account={member.socialAccount} />
          <RoleBadge role={member.role} />
          <TeamActions member={member} />
        </MemberCard>
      ))}

      <InviteForm>
        <EmailInput />
        <SocialAccountSelector /> {/* NEW: Choose specific account to invite */}
        <RoleSelector />
      </InviteForm>
    </div>
  );
};
```

## Benefits of This Approach

1. **Granular Permissions**: Each social account has its own team memberships
2. **Brand Separation**: Personal vs business accounts can have different team access
3. **Multi-Platform Support**: Works consistently across Twitter, LinkedIn, TikTok, etc.
4. **Scalable**: Easy to add new platforms without changing the team model
5. **Security**: Principle of least privilege - only grant access to specific accounts

## Rollback Plan

1. Keep legacy fields during migration period
2. Create feature flag for new team model
3. If issues arise, switch back to user-level teams
4. Legacy data remains intact for rollback

## Testing Strategy

1. **Unit Tests**: Permission checking functions
2. **Integration Tests**: Team invitation and acceptance flows
3. **E2E Tests**: Full user journey with multiple social accounts
4. **Performance Tests**: Query performance with new indexes
5. **Security Tests**: Ensure proper isolation between social accounts
