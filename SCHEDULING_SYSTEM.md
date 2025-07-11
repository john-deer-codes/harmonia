# Database Scheduling Service

A comprehensive scheduling system that handles all types of scheduled content publishing from your `drafts` table.

## Overview

The scheduling system consists of three main components:

1. **ScheduledPostsService** - Handles regular scheduled drafts (non-staggered)
2. **StaggeredPostService** - Handles threaded content with individual post timing
3. **MasterSchedulingService** - Coordinates all scheduling types and provides unified interface

## Features

- 🔄 **Unified Processing**: Handles both regular drafts and staggered posts
- 📊 **Comprehensive Stats**: Detailed analytics on scheduling performance
- 🛡️ **Error Handling**: Robust error tracking and retry logic
- ⚡ **Rate Limiting**: Built-in delays to respect platform rate limits
- 🩺 **Health Monitoring**: Health checks and performance monitoring
- 🔧 **Configuration**: Adjustable settings for different environments

## Database Schema Integration

The system integrates seamlessly with your existing Prisma schema:

### Regular Scheduled Drafts

- Uses `drafts.scheduledFor` field for scheduling
- Updates `drafts.status` to track progress
- Records errors in `drafts.publishError` as JSON array
- Sets `drafts.publishedAt` and `drafts.platformPostIds` on success

### Staggered Posts

- Uses `staggered_posts` table for individual post scheduling
- Links to parent `drafts` record via `draftId`
- Tracks `scheduledFor`, `publishedAt`, `platformPostId` per post
- Handles reply chaining for threaded content

## API Endpoints

### Cron Job (Main Processor)

```
POST /api/cron/schedules/publish-scheduled-content
Authorization: Bearer {CRON_SECRET}
```

Processes all pending scheduled content. Run this every 1-5 minutes.

### Health Check

```
GET /api/cron/schedules/health
```

Returns system health status and configuration.

### Statistics & Management

```
GET /api/cron/schedules/stats?fromDate=2024-01-01&detailed=true
POST /api/cron/schedules/stats
```

**Supported POST actions:**

- `updateConfig` - Update scheduling configuration
- `manualRun` - Manually trigger scheduling run
- `cleanupErrors` - Clean up old error records

## Usage Examples

### Basic Usage (Import in your code)

```typescript
import {
  masterSchedulingService,
  scheduledPostsService,
} from "@/lib/db/services";

// Process all pending scheduled content
const results = await masterSchedulingService.processScheduledContent();

// Get statistics
const stats = await masterSchedulingService.getSchedulingStatistics();

// Schedule a draft
await scheduledPostsService.scheduleDraft(draftId, new Date());
```

### Health Check Example

```bash
curl http://localhost:3000/api/cron/schedules/health
```

### Manual Trigger Example

```bash
curl -X POST http://localhost:3000/api/cron/schedules/stats \
  -H "Authorization: Bearer your_cron_secret" \
  -H "Content-Type: application/json" \
  -d '{"action": "manualRun"}'
```

### Get Detailed Stats

```bash
curl "http://localhost:3000/api/cron/schedules/stats?detailed=true&fromDate=2024-01-01"
```

## Configuration

The master scheduling service accepts configuration options:

```typescript
const config = {
  maxDraftsPerRun: 25, // Max regular drafts to process per run
  maxStaggeredPostsPerRun: 50, // Max staggered posts per run
  prioritizeFailedRetries: true, // Process failed items first
  retryDelayMinutes: 5, // Delay before retrying failed items
  maxRetryAttempts: 3, // Max retry attempts
  rateLimitDelayMs: 1000, // Delay between API calls
};

masterSchedulingService.updateConfig(config);
```

## Error Handling

The system provides comprehensive error handling:

### Error Types

- **Publishing Errors**: Stored in `drafts.publishError` as JSON array
- **Scheduling Errors**: Stored in `drafts.scheduleError` as JSON array
- **Staggered Post Errors**: Stored in `staggered_posts.error` field

### Error Structure

```json
{
  "error": "Rate limit exceeded",
  "timestamp": "2024-03-15T14:30:00Z"
}
```

### Retry Logic

- Failed drafts remain in `scheduled` status with error recorded
- Automatic retry on next cron run (up to `maxRetryAttempts`)
- Exponential backoff for rate limit errors

## Monitoring

### Health Check Response

```json
{
  "status": "healthy",
  "checks": [
    {
      "name": "overdue_drafts",
      "status": "pass",
      "message": "2 drafts overdue by more than 30 minutes",
      "value": 2
    }
  ],
  "statistics": { ... },
  "configuration": { ... }
}
```

### Statistics Response

```json
{
  "regularDrafts": {
    "totalScheduled": 150,
    "published": 142,
    "failed": 3,
    "pending": 5,
    "overdue": 0
  },
  "staggeredPosts": {
    "totalScheduled": 89,
    "published": 85,
    "failed": 1,
    "pending": 3,
    "overdue": 0
  },
  "overall": {
    "successRate": 94.8
  }
}
```

## Deployment

### Environment Variables

```bash
CRON_SECRET=your_secure_secret_here
DATABASE_URL=your_database_connection_string
```

### Cron Setup

Add to your cron scheduler (every 2 minutes recommended):

```bash
*/2 * * * * curl -X POST http://your-domain.com/api/cron/schedules/publish-scheduled-content \
  -H "Authorization: Bearer ${CRON_SECRET}"
```

### Vercel Cron (vercel.json)

```json
{
  "crons": [
    {
      "path": "/api/cron/schedules/publish-scheduled-content",
      "schedule": "*/2 * * * *"
    }
  ]
}
```

## Performance

- Processes 25 regular drafts + 50 staggered posts per run by default
- Average processing time: ~100ms per post
- Built-in rate limiting to respect platform limits
- Efficient database queries with proper indexing

## Files Created

1. `src/lib/db/services/scheduled_posts_service.ts` - Regular draft scheduling
2. `src/lib/db/services/master_scheduling_service.ts` - Main coordinator
3. `src/app/api/cron/schedules/publish-scheduled-content/route.ts` - Updated cron job
4. `src/app/api/cron/schedules/health/route.ts` - Health check endpoint
5. `src/app/api/cron/schedules/stats/route.ts` - Statistics and management
6. Updated `src/lib/db/services/index.ts` - Export new services

## Migration Notes

This system replaces any previous scheduling implementation and provides:

- Better error handling and retry logic
- Comprehensive monitoring and statistics
- Unified interface for all scheduling types
- Health checks and performance monitoring
- Easy configuration and maintenance

The existing `staggered_posts_service.ts` remains unchanged and is integrated into the new master service.
