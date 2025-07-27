// /lib/sync/draftSync.ts
import { draftStorage } from "@/utils/localStorage";
import { syncService } from "@/utils/sync";
import { Content } from "@/types/drafts";

export interface SyncResult {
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
  private isRunning = false;
  private syncQueue: Set<string> = new Set();
  private processingQueue = false;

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
    syncService.setIndividualSyncStatus(true); // Notify that individual sync is starting

    try {
      const pendingSyncs = await draftStorage.getPendingSyncs();

      if (pendingSyncs.length === 0 && !this.immediateSyncRequested) {
        return;
      }

      // console.log(`Starting sync: ${pendingSyncs.length} operations pending`);

      // Process syncs in priority order
      for (const syncOp of pendingSyncs) {
        try {
          await this.processSyncOperation(syncOp);
        } catch (error) {
          // console.error(`Sync failed for ${syncOp.type} ${syncOp.id}:`, error);
          await draftStorage.markSyncFailed(syncOp.id, true);
        }
      }

      this.immediateSyncRequested = false;
    } catch (error) {
      // console.error("Sync process failed:", error);
    } finally {
      this.syncInProgress = false;
      syncService.setIndividualSyncStatus(false); // Notify that individual sync is complete
    }
  }

  private async processSyncOperation(syncOp: any): Promise<void> {
    // Skip if too many attempts
    if (syncOp.attempts >= this.MAX_RETRY_ATTEMPTS) {
      // console.warn(`Max attempts reached for ${syncOp.type} ${syncOp.id}`);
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
        result = await this.syncContent(syncOp.id);
        break;

      case "delete":
        result = await this.deleteContent(syncOp.id);
        break;

      default:
        throw new Error(`Unknown sync operation: ${syncOp.operation}`);
    }

    if (result.success) {
      await draftStorage.markSyncComplete(syncOp.id);
      // console.log(`✅ Synced ${syncOp.type} ${syncOp.id}`);
    } else if (result.needsRefresh) {
      // Server has newer version - we should refresh from server
      // console.log(`🔄 Refreshing ${syncOp.type} ${syncOp.id} from server`);
      await this.refreshFromServer(syncOp.id);
      await draftStorage.markSyncComplete(syncOp.id);
    } else {
      await draftStorage.markSyncFailed(syncOp.id, true);
      // console.error(
      //   `❌ Sync failed for ${syncOp.type} ${syncOp.id}:`,
      //   result.error
      // );
    }
  }

  // ================== Individual Sync Operations ==================

  private async syncContent(contentId: string): Promise<SyncResult> {
    try {
      const content = await draftStorage.getContent(contentId);
      if (!content) {
        return { success: true }; // Already deleted locally
      }

      // Don't sync deleted content
      if (content.status === "deleted") {
        // console.log(`Skipping sync for content ${contentId} - status is deleted`);
        return { success: true }; // Skip sync, but don't mark as failed
      }

      // Don't sync content without a valid social account ID
      if (!content.socialAccountId || content.socialAccountId.trim() === "") {
        // console.log(
        //   `Skipping sync for content ${contentId} - no social account ID`
        // );
        return { success: true }; // Skip sync, but don't mark as failed
      }

      // Don't sync content with completely empty posts (unless they have media)
      const allPosts = Object.values(content.posts || {}).flat();
      const hasValidContent = allPosts.some(
        (post: any) =>
          (post.content && post.content.trim()) ||
          (post.media?.mediaIds && post.media.mediaIds.length > 0)
      );

      if (!hasValidContent) {
        // console.log(
        //   `Skipping sync for content ${contentId} - no valid content`
        // );
        return { success: true }; // Skip sync, but don't mark as failed
      }

      // Exclude mediaContent when syncing to server
      const { mediaContent: _, ...contentWithoutMediaContent } = content;
      const response = await this.apiCall("/api/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contentWithoutMediaContent),
      });

      return this.handleSyncResponse(response);
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  private async deleteContent(id: string): Promise<SyncResult> {
    try {
      const response = await this.apiCall(`/api/content/${id}`, {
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

  private async refreshFromServer(id: string): Promise<void> {
    try {
      const response = await this.apiCall(`/api/content/${id}`);

      if (!response.ok) {
        throw new Error(`Failed to fetch from server: ${response.status}`);
      }

      const serverData = await response.json();

      await draftStorage.saveContent(serverData, false);
    } catch (error) {
      // console.error(`Failed to refresh content ${id} from server:`, error);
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
  async forceSyncItem(id: string): Promise<SyncResult> {
    if (!this.isOnline) {
      throw new Error("Cannot sync while offline");
    }

    return await this.syncContent(id);
  }

  async queueSync(
    contentId: string,
    type: "content" | "media",
    operation: "create" | "update" | "delete",
    priority: number = 1
  ): Promise<void> {
    // Add to queue with priority
    this.syncQueue.add(contentId);

    // Process queue if not already processing
    if (!this.processingQueue) {
      this.processSyncQueue();
    }
  }

  // ================== Queue Processing ==================

  private async processSyncQueue(): Promise<void> {
    if (this.processingQueue || this.syncQueue.size === 0) {
      return;
    }

    this.processingQueue = true;
    syncService.setIndividualSyncStatus(true); // Notify that individual sync is starting

    try {
      const itemsToProcess = Array.from(this.syncQueue);
      this.syncQueue.clear();

      console.log(`🔄 Processing ${itemsToProcess.length} sync items`);

      for (const contentId of itemsToProcess) {
        try {
          const result = await this.syncContent(contentId);
          if (!result.success) {
            console.error(
              `❌ Failed to sync content ${contentId}:`,
              result.error
            );
            // Re-add to queue for retry
            this.syncQueue.add(contentId);
          }
        } catch (error) {
          console.error(`❌ Error syncing content ${contentId}:`, error);
          // Re-add to queue for retry
          this.syncQueue.add(contentId);
        }
      }
    } finally {
      this.processingQueue = false;
      syncService.setIndividualSyncStatus(false); // Notify that individual sync is complete
    }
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
