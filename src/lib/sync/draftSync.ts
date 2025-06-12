// /lib/sync/draftSync.ts
import { draftStorage } from "@/utils/localStorage";

interface SyncResult {
  success: boolean;
  error?: string;
  needsRefresh?: boolean; // Server has newer version
}

interface BackendResponse {
  success: boolean;
  data?: any;
  conflict?: boolean; // Server version is newer
  serverVersion?: number;
  error?: string;
}

export class DraftSyncService {
  private static instance: DraftSyncService;
  private isOnline = true;
  private syncInProgress = false;
  private syncTimer: NodeJS.Timeout | null = null;
  private immediateSyncRequested = false;

  // Configurable intervals
  private readonly SYNC_INTERVAL = 30000; // 30 seconds
  private readonly RETRY_DELAYS = [1000, 5000, 15000, 60000]; // Exponential backoff
  private readonly MAX_RETRY_ATTEMPTS = 4;

  private constructor() {
    this.initializeNetworkListener();
    this.startPeriodicSync();
  }

  static getInstance(): DraftSyncService {
    if (!DraftSyncService.instance) {
      DraftSyncService.instance = new DraftSyncService();
    }
    return DraftSyncService.instance;
  }

  // ================== Network Management ==================

  private initializeNetworkListener(): void {
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        this.isOnline = true;
        this.triggerImmediateSync();
      });

      window.addEventListener("offline", () => {
        this.isOnline = false;
      });

      this.isOnline = navigator.onLine;
    }
  }

  // ================== Sync Orchestration ==================

  private startPeriodicSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }

    this.syncTimer = setInterval(() => {
      this.performSync();
    }, this.SYNC_INTERVAL);
  }

  async triggerImmediateSync(): Promise<void> {
    this.immediateSyncRequested = true;

    if (!this.syncInProgress) {
      await this.performSync();
    }
  }

  private async performSync(): Promise<void> {
    if (!this.isOnline || this.syncInProgress) {
      return;
    }

    this.syncInProgress = true;

    try {
      const pendingSyncs = await draftStorage.getPendingSyncs();

      if (pendingSyncs.length === 0 && !this.immediateSyncRequested) {
        return;
      }

      console.log(`Starting sync: ${pendingSyncs.length} operations pending`);

      // Process syncs in priority order
      for (const syncOp of pendingSyncs) {
        try {
          await this.processSyncOperation(syncOp);
        } catch (error) {
          console.error(`Sync failed for ${syncOp.type} ${syncOp.id}:`, error);
          await draftStorage.markSyncFailed(syncOp.id, true);
        }
      }

      this.immediateSyncRequested = false;
    } catch (error) {
      console.error("Sync process failed:", error);
    } finally {
      this.syncInProgress = false;
    }
  }

  private async processSyncOperation(syncOp: any): Promise<void> {
    // Skip if too many attempts
    if (syncOp.attempts >= this.MAX_RETRY_ATTEMPTS) {
      console.warn(`Max attempts reached for ${syncOp.type} ${syncOp.id}`);
      return;
    }

    // Apply exponential backoff for retries
    if (syncOp.attempts > 0 && syncOp.lastAttempt) {
      const timeSinceLastAttempt = Date.now() - syncOp.lastAttempt;
      const requiredDelay =
        this.RETRY_DELAYS[syncOp.attempts - 1] ||
        this.RETRY_DELAYS[this.RETRY_DELAYS.length - 1];

      if (timeSinceLastAttempt < requiredDelay) {
        return; // Too soon to retry
      }
    }

    let result: SyncResult;

    switch (syncOp.operation) {
      case "create":
      case "update":
        if (syncOp.type === "tweet") {
          result = await this.syncTweet(syncOp.id);
        } else {
          result = await this.syncThread(syncOp.id);
        }
        break;

      case "delete":
        result = await this.deleteDraft(syncOp.id, syncOp.type);
        break;

      default:
        throw new Error(`Unknown sync operation: ${syncOp.operation}`);
    }

    if (result.success) {
      await draftStorage.markSyncComplete(syncOp.id);
      console.log(`✅ Synced ${syncOp.type} ${syncOp.id}`);
    } else if (result.needsRefresh) {
      // Server has newer version - we should refresh from server
      console.log(`🔄 Refreshing ${syncOp.type} ${syncOp.id} from server`);
      await this.refreshFromServer(syncOp.id, syncOp.type);
      await draftStorage.markSyncComplete(syncOp.id);
    } else {
      await draftStorage.markSyncFailed(syncOp.id, true);
      console.error(
        `❌ Sync failed for ${syncOp.type} ${syncOp.id}:`,
        result.error
      );
    }
  }

  // ================== Individual Sync Operations ==================

  private async syncTweet(tweetId: string): Promise<SyncResult> {
    try {
      const tweet = await draftStorage.getTweet(tweetId);
      if (!tweet) {
        return { success: true }; // Already deleted locally
      }

      const response = await this.apiCall("/api/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "tweet",
          data: tweet,
          clientVersion: Date.now(), // Send our version
        }),
      });

      return this.handleSyncResponse(response);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  private async syncThread(threadId: string): Promise<SyncResult> {
    try {
      const threadWithTweets = await draftStorage.getThreadWithTweets(threadId);
      if (!threadWithTweets) {
        return { success: true }; // Already deleted locally
      }

      const response = await this.apiCall("/api/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "thread",
          data: {
            id: threadWithTweets.id,
            tweetIds: threadWithTweets.tweetIds,
            createdAt: threadWithTweets.createdAt,
            updatedAt: threadWithTweets.lastSaved || new Date().toISOString(),
            status: threadWithTweets.status,
            scheduledFor: threadWithTweets.scheduledFor,
            tags: threadWithTweets.tags,
            tweets: threadWithTweets.tweets,
            teamId: threadWithTweets.teamId,
            checklist: threadWithTweets.checklist,
          },
          clientVersion: Date.now(),
        }),
      });

      return this.handleSyncResponse(response);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  private async deleteDraft(
    id: string,
    type: "tweet" | "thread"
  ): Promise<SyncResult> {
    try {
      const response = await this.apiCall(`/api/drafts?type=${type}&id=${id}`, {
        method: "DELETE",
      });

      // For deletes, any 2xx or 404 is considered success
      if (response.ok || response.status === 404) {
        return { success: true };
      }

      const data = await response.json().catch(() => ({}));
      return {
        success: false,
        error: data.error || `HTTP ${response.status}`,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  // ================== Response Handling ==================

  private async handleSyncResponse(response: Response): Promise<SyncResult> {
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.error || `HTTP ${response.status}`,
      };
    }

    return { success: true };

    const data: BackendResponse = await response.json();

    if (data.conflict) {
      // Server has a newer version
      return {
        success: false,
        needsRefresh: true,
      };
    }

    return { success: data.success };
  }

  private async refreshFromServer(
    id: string,
    type: "tweet" | "thread"
  ): Promise<void> {
    try {
      const response = await this.apiCall(`/api/drafts?type=${type}&id=${id}`);

      if (!response.ok) {
        throw new Error(`Failed to fetch from server: ${response.status}`);
      }

      const serverData = await response.json();

      if (type === "tweet") {
        await draftStorage.saveTweet(serverData, false);
      } else {
        await draftStorage.saveThread(
          serverData.thread,
          serverData.tweets,
          false
        );
      }
    } catch (error) {
      console.error(`Failed to refresh ${type} ${id} from server:`, error);
      throw error;
    }
  }

  // ================== Utility Methods ==================

  private async apiCall(url: string, options?: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      return response;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // ================== Public Interface ==================

  async getCurrentSyncStatus(): Promise<{
    isOnline: boolean;
    syncInProgress: boolean;
    pending: number;
    failed: number;
    lastSync?: number;
  }> {
    const stats = await draftStorage.getSyncStatus();

    return {
      isOnline: this.isOnline,
      syncInProgress: this.syncInProgress,
      ...stats,
    };
  }

  // Force sync specific item
  async forceSyncItem(id: string, type: "tweet" | "thread"): Promise<void> {
    if (!this.isOnline) {
      throw new Error("Cannot sync while offline");
    }

    const syncOp = {
      id,
      type,
      operation: "update" as const,
      timestamp: Date.now(),
      attempts: 0,
      priority: 10, // Highest priority
    };

    await this.processSyncOperation(syncOp);
  }

  // Clean up resources
  destroy(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }
}

// Export singleton
export const draftSync = DraftSyncService.getInstance();
