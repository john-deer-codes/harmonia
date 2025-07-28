# Enhanced Sync System with Pagination

## Overview

The sync system has been completely rewritten to support:

1. **Last Logout Tracking** - Only syncs content updated since the user last logged out
2. **Pagination** - Loads content in batches of 20 items at a time
3. **Infinite Scroll** - Automatically loads more content when scrolling in the sidebar
4. **Incremental Updates** - Efficient syncing that only fetches what's needed

## Architecture

### Core Components

1. **`SyncService`** (`src/utils/sync.ts`) - Manages pagination and incremental sync
2. **`useDraftStorage` Hook** - Enhanced with pagination support and initial sync
3. **`EditorSidebar`** - Now supports infinite scroll with Intersection Observer
4. **API Updates** - `/api/content` now supports `updatedSince` parameter

### Data Flow

```
User Login
  ↓
Initial Sync (sync content since last logout)
  ↓
Load 20 most recent items
  ↓
User scrolls to bottom
  ↓
Intersection Observer triggers loadMore()
  ↓
Load next 20 items
  ↓
Repeat until all content is loaded
```

## Key Features

### 1. Last Logout Tracking

```typescript
// When user logs out
await recordLogoutForSync();

// On next login, only sync content updated since logout
const lastLogoutTime = await syncService.getLastLogoutTime();
// API call: /api/content?updatedSince=2024-01-15T10:30:00Z
```

### 2. Infinite Scroll

The sidebar automatically loads more content when scrolling near the bottom:

```typescript
// EditorSidebar.tsx
useEffect(() => {
  const observer = new IntersectionObserver((entries) => {
    if (entry.isIntersecting && pagination.hasMore && !pagination.isLoading) {
      loadMore(); // Load next 20 items
    }
  });

  observer.observe(loadingRef.current);
}, [pagination.hasMore, pagination.isLoading, loadMore]);
```

### 3. Progress Tracking

```typescript
// Monitor sync progress
syncService.onSyncProgress((progress) => {
  console.log(`Synced ${progress.synced}/${progress.total} items`);
  console.log(`Page ${progress.page}, Complete: ${progress.isComplete}`);
});
```

### 4. API Enhancements

The `/api/content` route now supports:

```typescript
// Incremental sync
GET /api/content?updatedSince=2024-01-15T10:30:00Z&page=1&limit=20

// Pagination with team filtering
GET /api/content?teamId=team123&page=2&limit=20&orderBy=updatedAt&orderDirection=desc
```

## Usage Examples

### Basic Usage

The sync system works automatically once implemented:

```typescript
// In your component
const { contents, pagination, loadMore } = useDraftStorage();

// Contents are automatically synced on mount
// Infinite scroll works automatically in EditorSidebar
// Manual load more if needed:
if (pagination.hasMore && !pagination.isLoading) {
  await loadMore();
}
```

### Manual Sync

```typescript
// Force initial sync
await syncService.syncContentSinceLastLogout();

// Load more content manually
const result = await syncService.loadMoreContent(currentCount, teamId);
console.log(`Loaded ${result.content.length} more items`);
console.log(`Has more: ${result.hasMore}`);
```

### Logout Integration

```typescript
// In logout functions (already implemented)
await recordLogoutForSync(); // Records timestamp
await draftStorage.logout(); // Clears local data
```

## Performance Benefits

1. **Reduced Initial Load** - Only syncs recent changes instead of all content
2. **Lazy Loading** - Content loads as needed during scroll
3. **Efficient API Usage** - Batched requests with proper pagination
4. **Smooth UX** - Loading indicators and seamless scroll experience

## Error Handling

The system gracefully handles:

- Network failures during sync
- Partial page loads
- API rate limits
- Invalid dates or parameters

## Monitoring

Check sync status:

```typescript
const status = await syncService.getCurrentSyncStatus();
console.log({
  isOnline: status.isOnline,
  syncInProgress: status.syncInProgress,
  pending: status.pending,
  failed: status.failed,
  lastSync: status.lastSync,
});
```

## Migration Notes

- **Backward Compatibility**: Old `syncAllDraftsFromServer()` calls still work
- **Automatic**: Existing users will get incremental sync automatically
- **No Breaking Changes**: All existing functionality preserved
- **Enhanced**: Better performance and user experience

## Future Enhancements

Potential improvements:

1. **Smart Pagination** - Adjust batch size based on content complexity
2. **Selective Sync** - Only sync specific content types or statuses
3. **Background Sync** - Periodic updates without user interaction
4. **Conflict Resolution** - Handle concurrent edits across devices
5. **Offline Support** - Queue changes when offline, sync when online
