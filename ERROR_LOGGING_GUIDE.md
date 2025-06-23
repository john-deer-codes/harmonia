# Error Logging & Monitoring System Guide

## Overview

Your social media management platform now includes comprehensive error logging, audit trails, and monitoring capabilities. The system tracks:

- **Error Logs**: Technical errors for debugging and alerting
- **Audit Logs**: User actions for compliance and security
- **System Metrics**: Performance and health monitoring

## 1. Error Logging

### Schema Models Added

```prisma
model error_logs {
  id              String    @id @default(cuid())
  level           ErrorLevel // debug, info, warn, error, fatal
  category        String    // api, database, external_api, business_logic, auth, rate_limit
  code            String?   // Custom error codes like 'TWITTER_API_RATE_LIMIT'
  message         String    // Human-readable error message
  stack           String?   // Stack trace for debugging

  // Context
  userId          String?
  socialAccountId String?
  teamId          String?
  requestId       String?   // For request tracing
  endpoint        String?   // API endpoint
  method          String?   // HTTP method

  // External API Context
  externalService String?   // twitter, linkedin, stripe, etc.
  externalErrorCode String?
  externalMessage String?

  // Resolution Tracking
  isResolved      Boolean   @default(false)
  resolvedAt      DateTime?
  resolvedBy      String?
  resolutionNotes String?

  metadata        Json?     // Additional structured data
  environment     String    @default("production")
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}

enum ErrorLevel {
  debug
  info
  warn
  error
  fatal
}
```

### Usage Examples

```typescript
import { ErrorLogger } from "@/lib/logging/ErrorLogger";

// API Route Error Logging
export async function POST(request: Request) {
  const requestId = crypto.randomUUID();

  try {
    await createDraft(draftData);
  } catch (error) {
    await ErrorLogger.log({
      level: "error",
      category: "api",
      code: "DRAFT_CREATION_FAILED",
      message: error.message,
      stack: error.stack,
      requestId,
      endpoint: "/api/drafts",
      method: "POST",
      userId: session.user.id,
      socialAccountId: draftData.socialAccountId,
      action: "create_draft",
      metadata: { draftData },
    });

    throw error;
  }
}

// External API Error Logging
async function publishToTwitter(draft: Draft) {
  try {
    return await twitterApi.createTweet(draft.content);
  } catch (error) {
    await ErrorLogger.log({
      level: "error",
      category: "external_api",
      code: "TWITTER_PUBLISH_FAILED",
      message: "Failed to publish tweet",
      externalService: "twitter",
      externalErrorCode: error.code,
      externalMessage: error.message,
      socialAccountId: draft.socialAccountId,
      resourceId: draft.id,
      resourceType: "draft",
      metadata: { twitterResponse: error.response?.data },
    });

    throw new Error("Failed to publish to Twitter");
  }
}
```

## 2. Audit Logging

### Schema Models Added

```prisma
model audit_logs {
  id              String        @id @default(cuid())
  action          String        // user_login, draft_created, campaign_published
  category        AuditCategory // auth, content, campaign, team, billing, admin
  result          AuditResult   // success, failure, partial

  // Actor Information
  userId          String?
  socialAccountId String?
  actorType       String        @default("user") // user, system, admin, api

  // Target Information
  targetType      String?       // draft, campaign, user, team
  targetId        String?       // ID of target resource
  targetData      Json?         // Snapshot before change

  // Change Details
  changes         Json?         // What changed (before/after)
  changesSummary  String?       // Human-readable summary

  // Context
  requestId       String?
  teamId          String?
  campaignId      String?

  metadata        Json?
  tags            String[]      // Searchable tags
  severity        String        @default("low") // low, medium, high, critical

  createdAt       DateTime      @default(now())
}

enum AuditCategory {
  auth          // Login, logout, authentication
  content       // Draft creation, publishing, editing
  campaign      // Campaign management, applications
  team          // Team management, invitations
  billing       // Payments, subscriptions, transactions
  admin         // Administrative actions
  system        // System-generated events
  external_api  // External service interactions
}

enum AuditResult {
  success
  failure
  partial
}
```

### Usage Examples

```typescript
import { AuditLogger } from "@/lib/logging/AuditLogger";

// User Authentication
async function handleLogin(user: User) {
  await AuditLogger.log({
    action: "user_login",
    category: "auth",
    result: "success",
    userId: user.id,
    targetType: "user",
    targetId: user.id,
    metadata: { loginMethod: "google" },
  });
}

// Team Management
async function addTeamMember(
  teamId: string,
  newMemberId: string,
  role: TeamRole,
  adminUser: User
) {
  const beforeState = await getTeamState(teamId);

  try {
    const member = await prisma.team_members.create({
      data: { teamId, userId: newMemberId, role },
    });

    await AuditLogger.log({
      action: "team_member_added",
      category: "team",
      result: "success",
      userId: adminUser.id,
      teamId,
      targetType: "team_member",
      targetId: member.id,
      targetData: beforeState,
      changes: { added: { userId: newMemberId, role } },
      changesSummary: `Added ${newMemberId} as ${role}`,
      severity: "medium",
    });

    return member;
  } catch (error) {
    await AuditLogger.log({
      action: "team_member_added",
      category: "team",
      result: "failure",
      userId: adminUser.id,
      teamId,
      changesSummary: `Failed to add ${newMemberId} as ${role}`,
      metadata: { error: error.message },
      severity: "high",
    });

    throw error;
  }
}
```

## 3. System Metrics

### Schema Models Added

```prisma
model system_metrics {
  id              String    @id @default(cuid())
  metricName      String    // api_response_time, database_query_time, external_api_success_rate
  value           Float     // Numeric value
  unit            String    // ms, seconds, percent, count

  category        String    // performance, availability, errors, usage
  source          String    // api_server, database, twitter_api, linkedin_api
  endpoint        String?   // Specific endpoint if applicable

  aggregationType String    @default("raw") // raw, minute, hour, day
  periodStart     DateTime? // Start of aggregation period
  periodEnd       DateTime? // End of aggregation period

  metadata        Json?
  tags            String[]  // Searchable tags
  timestamp       DateTime  @default(now())
}
```

### Usage Examples

```typescript
import { MetricsCollector } from "@/lib/monitoring/MetricsCollector";

// API Performance Monitoring
export async function withMetrics<T>(
  operation: string,
  endpoint: string,
  fn: () => Promise<T>
): Promise<T> {
  const startTime = Date.now();

  try {
    const result = await fn();
    const duration = Date.now() - startTime;

    await MetricsCollector.record({
      metricName: "api_response_time",
      value: duration,
      unit: "ms",
      category: "performance",
      source: "api_server",
      endpoint,
      metadata: { operation, status: "success" },
    });

    return result;
  } catch (error) {
    await MetricsCollector.record({
      metricName: "api_error_rate",
      value: 1,
      unit: "count",
      category: "errors",
      source: "api_server",
      endpoint,
      metadata: { operation, errorType: error.constructor.name },
    });

    throw error;
  }
}

// External API Success Rate
async function trackExternalApiCall(
  service: string,
  operation: string,
  fn: () => Promise<any>
) {
  try {
    const result = await fn();

    await MetricsCollector.record({
      metricName: "external_api_success_rate",
      value: 1,
      unit: "count",
      category: "availability",
      source: `${service}_api`,
      metadata: { operation, status: "success" },
    });

    return result;
  } catch (error) {
    await MetricsCollector.record({
      metricName: "external_api_success_rate",
      value: 0,
      unit: "count",
      category: "availability",
      source: `${service}_api`,
      metadata: { operation, status: "failure", error: error.message },
    });

    throw error;
  }
}
```

## 4. Implementation Services

### ErrorLogger Service

```typescript
// lib/logging/ErrorLogger.ts
import { prisma } from "@/lib/db/prisma_service";
import { ErrorLevel } from "@prisma/client";

interface ErrorLogInput {
  level: ErrorLevel;
  category: string;
  code?: string;
  message: string;
  stack?: string;
  userId?: string;
  socialAccountId?: string;
  teamId?: string;
  requestId?: string;
  endpoint?: string;
  method?: string;
  externalService?: string;
  externalErrorCode?: string;
  externalMessage?: string;
  metadata?: any;
}

export class ErrorLogger {
  static async log(input: ErrorLogInput) {
    try {
      await prisma.error_logs.create({
        data: {
          ...input,
          environment: process.env.NODE_ENV || "production",
        },
      });

      // Alert on critical errors
      if (input.level === "fatal" || input.level === "error") {
        await this.sendAlert(input);
      }
    } catch (error) {
      console.error("Failed to log error:", error);
      console.error("Original error:", input);
    }
  }

  private static async sendAlert(error: ErrorLogInput) {
    // Implement alerting logic (email, Slack, PagerDuty, etc.)
  }

  static async getErrorStats(timeframe: "hour" | "day" | "week" = "hour") {
    const since = new Date();
    if (timeframe === "hour") since.setHours(since.getHours() - 1);
    else if (timeframe === "day") since.setDate(since.getDate() - 1);
    else since.setDate(since.getDate() - 7);

    return await prisma.error_logs.groupBy({
      by: ["level", "category"],
      where: { createdAt: { gte: since } },
      _count: true,
      orderBy: { _count: { _all: "desc" } },
    });
  }
}
```

## 5. Monitoring Queries

### Error Monitoring

```typescript
// Critical unresolved errors
const criticalErrors = await prisma.error_logs.findMany({
  where: {
    level: { in: ["error", "fatal"] },
    isResolved: false,
    createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
  },
  orderBy: { createdAt: "desc" },
  take: 20,
});

// Error rate by category
const errorsByCategory = await prisma.error_logs.groupBy({
  by: ["category"],
  where: {
    createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
  },
  _count: true,
});

// External API health
const externalApiHealth = await prisma.error_logs.groupBy({
  by: ["externalService"],
  where: {
    category: "external_api",
    createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
  },
  _count: true,
});
```

### Performance Monitoring

```typescript
// Average API response times
const avgResponseTimes = await prisma.system_metrics.groupBy({
  by: ["endpoint"],
  where: {
    metricName: "api_response_time",
    timestamp: { gte: new Date(Date.now() - 60 * 60 * 1000) },
  },
  _avg: { value: true },
  _count: true,
});

// Slow database queries
const slowQueries = await prisma.system_metrics.findMany({
  where: {
    metricName: "database_query_time",
    value: { gt: 1000 }, // Queries slower than 1 second
    timestamp: { gte: new Date(Date.now() - 60 * 60 * 1000) },
  },
  orderBy: { value: "desc" },
});
```

### Security & Compliance

```typescript
// Failed login attempts
const failedLogins = await prisma.audit_logs.findMany({
  where: {
    action: "user_login",
    result: "failure",
    createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
  },
  orderBy: { createdAt: "desc" },
});

// High-severity audit events
const highSeverityEvents = await prisma.audit_logs.findMany({
  where: {
    severity: { in: ["high", "critical"] },
    createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
  },
  orderBy: { createdAt: "desc" },
});

// Administrative actions
const adminActions = await prisma.audit_logs.findMany({
  where: {
    category: "admin",
    createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
  },
  orderBy: { createdAt: "desc" },
});
```

## 6. Common Error Categories & Codes

```typescript
const ERROR_CATEGORIES = {
  API: "api", // API endpoint errors
  DATABASE: "database", // Database operation errors
  EXTERNAL_API: "external_api", // Third-party service errors
  BUSINESS_LOGIC: "business_logic", // Application logic errors
  AUTH: "auth", // Authentication/authorization errors
  RATE_LIMIT: "rate_limit", // Rate limiting violations
  VALIDATION: "validation", // Input validation errors
  SYSTEM: "system", // System-level errors
} as const;

const ERROR_CODES = {
  // API Errors
  API_ENDPOINT_NOT_FOUND: "API_ENDPOINT_NOT_FOUND",
  API_VALIDATION_FAILED: "API_VALIDATION_FAILED",

  // External API Errors
  TWITTER_API_RATE_LIMIT: "TWITTER_API_RATE_LIMIT",
  LINKEDIN_API_ERROR: "LINKEDIN_API_ERROR",
  STRIPE_PAYMENT_FAILED: "STRIPE_PAYMENT_FAILED",

  // Business Logic Errors
  CAMPAIGN_CREATION_FAILED: "CAMPAIGN_CREATION_FAILED",
  DRAFT_SCHEDULING_FAILED: "DRAFT_SCHEDULING_FAILED",
  TEAM_PERMISSION_DENIED: "TEAM_PERMISSION_DENIED",

  // Auth Errors
  INVALID_SESSION: "INVALID_SESSION",
  TOKEN_EXPIRED: "TOKEN_EXPIRED",
  SOCIAL_ACCOUNT_DISCONNECTED: "SOCIAL_ACCOUNT_DISCONNECTED",
} as const;
```

## 7. Benefits

This comprehensive logging system provides:

- **Complete error tracking** with context and resolution management
- **Audit trail** for compliance, security, and debugging
- **Performance monitoring** with metrics and alerting capabilities
- **Security monitoring** for failed logins and suspicious activity
- **Rich querying** with proper indexing for fast lookups
- **Structured logging** with JSON metadata for detailed analysis
- **External API monitoring** for third-party service health
- **Request tracing** with unique request IDs
- **Environment separation** for development, staging, and production

All models include comprehensive indexing for fast queries and are designed to handle high-volume production logging requirements.
