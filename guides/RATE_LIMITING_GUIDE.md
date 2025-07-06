# 🚦 Comprehensive Rate Limiting System

## 🎯 **Multi-Layer Rate Limiting Strategy**

Your rate limiting system now has **4 levels** of protection:

1. **Subscription Plan Limits** (Monthly/Global)
2. **Team Role Limits** (Daily/Role-based)
3. **Social Account Limits** (Platform-specific)
4. **Burst Protection** (Per-minute/Anti-spam)

## 📊 **Rate Limit Hierarchy**

```
┌─────────────────────────────────────────────────────────────┐
│ 1. SUBSCRIPTION PLAN LIMITS (Highest Priority)             │
│    • Monthly drafts/posts/campaigns                        │
│    • Feature-based limits (team members, social accounts)  │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│ 2. TEAM ROLE LIMITS (Permission-based)                     │
│    • Daily limits per role                                 │
│    • Custom permissions override                           │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│ 3. SOCIAL ACCOUNT LIMITS (Platform-specific)               │
│    • Per-account daily limits                              │
│    • Platform API rate limits                              │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│ 4. BURST PROTECTION (Anti-spam)                            │
│    • Per-minute action limits                              │
│    • IP-based protection                                   │
└─────────────────────────────────────────────────────────────┘
```

## 🛠️ **Implementation Examples**

### **1. Rate Limit Service (TypeScript)**

```typescript
interface RateLimitResult {
  allowed: boolean;
  reason?: string;
  limitType?: string;
  resetAt?: Date;
  remainingQuota?: number;
}

class RateLimitService {
  async checkRateLimit(
    userId: string,
    action: string,
    socialAccountId?: string,
    teamId?: string
  ): Promise<RateLimitResult> {
    // 1. Check subscription plan limits (highest priority)
    const subscriptionCheck = await this.checkSubscriptionLimits(
      userId,
      action
    );
    if (!subscriptionCheck.allowed) return subscriptionCheck;

    // 2. Check team role limits
    if (teamId) {
      const teamCheck = await this.checkTeamRoleLimits(userId, teamId, action);
      if (!teamCheck.allowed) return teamCheck;
    }

    // 3. Check social account limits
    if (socialAccountId) {
      const accountCheck = await this.checkSocialAccountLimits(
        socialAccountId,
        action
      );
      if (!accountCheck.allowed) return accountCheck;
    }

    // 4. Check burst protection
    const burstCheck = await this.checkBurstProtection(userId, action);
    if (!burstCheck.allowed) return burstCheck;

    return { allowed: true };
  }

  private async checkSubscriptionLimits(
    userId: string,
    action: string
  ): Promise<RateLimitResult> {
    // Get user's current subscription plan
    const user = await prisma.users.findUnique({
      where: { id: userId },
      include: {
        subscriptions: {
          where: { status: "active" },
          include: { plan: true },
        },
      },
    });

    const activePlan = user?.subscriptions[0]?.plan;
    if (!activePlan)
      return { allowed: false, reason: "No active subscription" };

    // Get current month usage
    const currentMonth = new Date().toISOString().slice(0, 7); // "2024-03"
    const monthlyUsage = await prisma.usage_tracking.count({
      where: {
        userId,
        action,
        dateMonth: currentMonth,
      },
    });

    // Check specific action limits
    const limit = this.getSubscriptionLimit(activePlan, action);
    if (limit && monthlyUsage >= limit) {
      return {
        allowed: false,
        reason: `Monthly ${action} limit exceeded`,
        limitType: "subscription",
        remainingQuota: 0,
      };
    }

    return {
      allowed: true,
      remainingQuota: limit ? limit - monthlyUsage : undefined,
    };
  }

  private async checkTeamRoleLimits(
    userId: string,
    teamId: string,
    action: string
  ): Promise<RateLimitResult> {
    // Get team member info with role and permissions
    const member = await prisma.team_members.findUnique({
      where: {
        teamId_socialAccountId: { teamId, socialAccountId: userId }, // Adjust this based on your schema
      },
    });

    if (!member) return { allowed: false, reason: "Not a team member" };

    // Get today's usage
    const today = new Date().toISOString().slice(0, 10); // "2024-03-15"
    const dailyUsage = await prisma.usage_tracking.count({
      where: {
        userId,
        teamId,
        action,
        dateDay: today,
      },
    });

    // Check role-based daily limits
    const dailyLimit = this.getRoleLimit(member.role, action);
    if (
      member.maxDraftsPerDay &&
      action === "draft_created" &&
      dailyUsage >= member.maxDraftsPerDay
    ) {
      return {
        allowed: false,
        reason: "Daily draft limit exceeded",
        limitType: "team_role",
        remainingQuota: member.maxDraftsPerDay - dailyUsage,
      };
    }

    return { allowed: true };
  }

  private async checkBurstProtection(
    userId: string,
    action: string
  ): Promise<RateLimitResult> {
    const currentHour = new Date().toISOString().slice(0, 13); // "2024-03-15T14"

    const hourlyUsage = await prisma.usage_tracking.count({
      where: {
        userId,
        action,
        dateHour: currentHour,
      },
    });

    // Burst limits (configurable)
    const burstLimits = {
      draft_created: 20, // 20 drafts per hour
      post_scheduled: 10, // 10 scheduled posts per hour
      shared_draft_created: 5, // 5 shared drafts per hour
      campaign_created: 2, // 2 campaigns per hour
    };

    const limit = burstLimits[action] || 50; // Default 50/hour

    if (hourlyUsage >= limit) {
      const resetAt = new Date();
      resetAt.setHours(resetAt.getHours() + 1, 0, 0, 0);

      return {
        allowed: false,
        reason: "Hourly rate limit exceeded",
        limitType: "burst",
        resetAt,
        remainingQuota: 0,
      };
    }

    return { allowed: true, remainingQuota: limit - hourlyUsage };
  }

  async trackUsage(
    userId: string,
    action: string,
    resourceId: string,
    resourceType: string,
    socialAccountId?: string,
    teamId?: string
  ): Promise<void> {
    const now = new Date();
    const dateHour = now.toISOString().slice(0, 13); // "2024-03-15T14"
    const dateDay = now.toISOString().slice(0, 10); // "2024-03-15"
    const dateMonth = now.toISOString().slice(0, 7); // "2024-03"

    await prisma.usage_tracking.create({
      data: {
        userId,
        socialAccountId,
        teamId,
        action,
        resourceId,
        resourceType,
        dateHour,
        dateDay,
        dateMonth,
        rateLimitKey: `${userId}_${action}_${dateDay}`, // For fast lookups
        metadata: {
          // Add any additional context
          userAgent: "browser",
          ipAddress: "127.0.0.1",
        },
      },
    });
  }

  async recordViolation(
    userId: string,
    action: string,
    limitType: string,
    limitValue: number,
    actualUsage: number,
    timeWindow: string,
    socialAccountId?: string
  ): Promise<void> {
    await prisma.rate_limit_violations.create({
      data: {
        userId,
        socialAccountId,
        action,
        limitType,
        limitValue,
        actualUsage,
        timeWindow,
        blockedUntil: this.calculateBlockDuration(limitType, timeWindow),
        metadata: {
          // Additional context for investigation
        },
      },
    });
  }
}
```

### **2. Action Wrapper with Rate Limiting**

```typescript
async function createDraftWithRateLimit(
  userId: string,
  draftData: CreateDraftInput,
  socialAccountId: string,
  teamId?: string
): Promise<{ success: boolean; draft?: Draft; error?: string }> {
  const rateLimitService = new RateLimitService();

  // 1. Check rate limits before action
  const rateCheck = await rateLimitService.checkRateLimit(
    userId,
    "draft_created",
    socialAccountId,
    teamId
  );

  if (!rateCheck.allowed) {
    // Record violation
    await rateLimitService.recordViolation(
      userId,
      "draft_created",
      rateCheck.limitType!,
      0, // We don't know the exact limit here
      1, // They tried to create 1 draft
      "day",
      socialAccountId
    );

    return {
      success: false,
      error: `Rate limited: ${rateCheck.reason}. Try again ${rateCheck.resetAt ? "at " + rateCheck.resetAt.toLocaleString() : "later"}`,
    };
  }

  // 2. Perform the action
  try {
    const draft = await prisma.drafts.create({
      data: {
        ...draftData,
        socialAccountId,
        teamId,
      },
    });

    // 3. Track successful usage
    await rateLimitService.trackUsage(
      userId,
      "draft_created",
      draft.id,
      "draft",
      socialAccountId,
      teamId
    );

    return { success: true, draft };
  } catch (error) {
    console.error("Failed to create draft:", error);
    return { success: false, error: "Failed to create draft" };
  }
}
```

### **3. Middleware for API Protection**

```typescript
export const rateLimitMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const userId = req.user?.id;
  const action = getActionFromRoute(req.route.path, req.method);
  const socialAccountId = req.headers["x-social-account-id"] as string;
  const teamId = req.headers["x-team-id"] as string;

  if (!userId) return next();

  const rateLimitService = new RateLimitService();
  const result = await rateLimitService.checkRateLimit(
    userId,
    action,
    socialAccountId,
    teamId
  );

  if (!result.allowed) {
    return res.status(429).json({
      error: "Rate limit exceeded",
      message: result.reason,
      type: result.limitType,
      resetAt: result.resetAt,
      remainingQuota: result.remainingQuota,
    });
  }

  // Add rate limit info to response headers
  res.set({
    "X-RateLimit-Remaining": result.remainingQuota?.toString() || "unlimited",
    "X-RateLimit-Reset": result.resetAt?.getTime().toString() || "",
    "X-RateLimit-Type": result.limitType || "none",
  });

  next();
};

function getActionFromRoute(path: string, method: string): string {
  // Map API routes to actions
  const routeMap = {
    "POST /api/drafts": "draft_created",
    "POST /api/scheduled-posts": "post_scheduled",
    "POST /api/shared-drafts": "shared_draft_created",
    "POST /api/campaigns": "campaign_created",
    "POST /api/auctions": "auction_created",
    "POST /api/team/invites": "team_invite_sent",
  };

  return routeMap[`${method} ${path}`] || "api_call";
}
```

## 📋 **Sample Subscription Plan Configurations**

```sql
-- Free Plan
INSERT INTO subscription_plans (id, name, price, monthlyDrafts, monthlyScheduledPosts, maxSocialAccounts, maxTeamMembers)
VALUES ('free', 'Free', 0, 10, 5, 1, 1);

-- Basic Plan
INSERT INTO subscription_plans (id, name, price, monthlyDrafts, monthlyScheduledPosts, maxSocialAccounts, maxTeamMembers)
VALUES ('basic', 'Basic', 9.99, 100, 50, 3, 5);

-- Pro Plan
INSERT INTO subscription_plans (id, name, price, monthlyDrafts, monthlyScheduledPosts, maxSocialAccounts, maxTeamMembers)
VALUES ('pro', 'Pro', 29.99, 500, 250, 10, 25);

-- Enterprise Plan (unlimited)
INSERT INTO subscription_plans (id, name, price, monthlyDrafts, monthlyScheduledPosts, maxSocialAccounts, maxTeamMembers)
VALUES ('enterprise', 'Enterprise', 99.99, NULL, NULL, NULL, NULL);
```

## 🔍 **Monitoring & Analytics Queries**

### **Check Current Usage**

```sql
-- Monthly usage by user
SELECT
  u.email,
  ut.action,
  COUNT(*) as usage_count,
  ut.dateMonth
FROM usage_tracking ut
JOIN users u ON ut.userId = u.id
WHERE ut.dateMonth = '2024-03'
GROUP BY u.email, ut.action, ut.dateMonth
ORDER BY usage_count DESC;
```

### **Rate Limit Violations**

```sql
-- Top rate limit violators
SELECT
  u.email,
  rlv.action,
  rlv.limitType,
  COUNT(*) as violation_count,
  MAX(rlv.createdAt) as last_violation
FROM rate_limit_violations rlv
JOIN users u ON rlv.userId = u.id
WHERE rlv.createdAt >= NOW() - INTERVAL '7 days'
GROUP BY u.email, rlv.action, rlv.limitType
ORDER BY violation_count DESC;
```

### **Usage Trends**

```sql
-- Daily usage trends
SELECT
  dateDay,
  action,
  COUNT(*) as total_actions
FROM usage_tracking
WHERE dateDay >= '2024-03-01'
GROUP BY dateDay, action
ORDER BY dateDay DESC, total_actions DESC;
```

## 🚀 **Deployment Tips**

1. **Redis Integration**: For production, consider Redis for short-term rate limits (burst protection)
2. **Background Cleanup**: Clean old usage_tracking records to keep DB performant
3. **Progressive Enforcement**: Start with warnings, then soft limits, then hard blocks
4. **A/B Testing**: Test different rate limits with user cohorts
5. **Admin Override**: Always include admin bypass for support scenarios

## 🔧 **Configuration Management**

```typescript
// Environment-based rate limit configs
const RATE_LIMITS = {
  development: {
    draft_created: { daily: 1000, hourly: 100 },
    post_scheduled: { daily: 500, hourly: 50 },
  },
  production: {
    draft_created: { daily: 50, hourly: 10 },
    post_scheduled: { daily: 25, hourly: 5 },
  },
};
```

This comprehensive rate limiting system gives you **enterprise-grade protection** while maintaining flexibility for different use cases! 🎯
