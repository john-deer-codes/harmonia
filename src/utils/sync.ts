import { Content } from "@/types/drafts";
import { draftStorage } from "./draftStorage";

interface PaginatedSyncResponse {
  data: any[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

interface SyncProgress {
  total: number;
  synced: number;
  page: number;
  isComplete: boolean;
}

// Sync service for handling incremental updates and pagination
export class SyncService {
  private static instance: SyncService;
  private isInitialSyncInProgress = false;
  private isSyncInProgress = false;
  private syncListeners: Set<(progress: SyncProgress) => void> = new Set();
  private isIndividualSyncInProgress = false; // Track individual content sync

  static getInstance(): SyncService {
    if (!SyncService.instance) {
      SyncService.instance = new SyncService();
    }
    return SyncService.instance;
  }

  // Method to notify when individual sync starts/stops
  setIndividualSyncStatus(inProgress: boolean): void {
    this.isIndividualSyncInProgress = inProgress;
  }

  // Check if individual sync is in progress
  isIndividualSyncRunning(): boolean {
    return this.isIndividualSyncInProgress;
  }

  // ================== Last Logout Tracking ==================

  async recordLogout(): Promise<void> {
    localStorage.setItem("last_logout_time", new Date().toISOString());
    console.log("🔐 Logout time recorded for sync tracking");
  }

  async getLastLogoutTime(): Promise<string | null> {
    return localStorage.getItem("last_logout_time");
  }

  private async clearLastLogoutTime(): Promise<void> {
    localStorage.removeItem("last_logout_time");
  }

  // ================== Initial Sync ==================

  /**
   * Sync content since last logout (or all content if first time)
   */
  async syncContentSinceLastLogout(): Promise<boolean> {
    if (this.isInitialSyncInProgress) {
      // console.log("📥 Initial sync already in progress, skipping");
      return false;
    }

    this.isInitialSyncInProgress = true;
    console.log("📥 Starting initial content sync...");

    try {
      const lastLogoutTime = await this.getLastLogoutTime();
      const updatedSince = lastLogoutTime ? new Date(lastLogoutTime) : null;

      console.log(
        "📥 Syncing content updated since:",
        updatedSince || "beginning of time"
      );

      // Start with page 1
      let page = 1;
      let hasMore = true;
      let totalSynced = 0;
      let totalItems = 0;

      while (hasMore) {
        const params = new URLSearchParams({
          page: page.toString(),
          limit: "20", // Reasonable batch size
          orderBy: "updatedAt",
          orderDirection: "desc",
          status: "draft,scheduled,published", // Fetch all visible content types
        });

        // Add updatedSince filter if we have a last logout time
        if (updatedSince) {
          params.set("updatedSince", updatedSince.toISOString());
        }

        // Add proper filtering to scope content to user's social accounts and teams
        // This prevents fetching ALL content from the database
        params.set("personalOnly", "true"); // Only fetch user's personal content

        const response = await fetch(`/api/content?${params.toString()}`);

        if (!response.ok) {
          throw new Error(`Failed to fetch content: ${response.statusText}`);
        }

        const data: PaginatedSyncResponse = await response.json();

        // console.log(" content from backend");
        // console.dir(data, { depth: null });

        // Set total on first page
        if (page === 1) {
          totalItems = data.pagination.total;
        }

        // Process and save the content
        if (data.data && Array.isArray(data.data)) {
          for (const contentItem of data.data) {
            // Transform API response to Content format
            const content: Content = {
              id: contentItem.thread.id,
              socialAccountId: contentItem.thread.socialAccountId,
              posts: contentItem.thread.posts,
              status: contentItem.thread.status,
              teamId: contentItem.thread.teamId,
              slotId: contentItem.thread.slotId,
              campaignId: contentItem.thread.campaignId,
              scheduledFor: contentItem.thread.scheduledFor,
              requiresApproval: contentItem.thread.requiresApproval || false,
              checklist: contentItem.thread.checklist || [],
              tags: contentItem.thread.tags || [],
              metadata: contentItem.thread.metadata || {},
              createdAt: contentItem.thread.createdAt,
              updatedAt: contentItem.thread.updatedAt,
              lastSaved: contentItem.thread.updatedAt,
            };

            await draftStorage.saveContent(content, false);
            totalSynced++;
          }
        }

        // Notify progress
        this.notifyProgress({
          total: totalItems,
          synced: totalSynced,
          page,
          isComplete: false,
        });

        hasMore = data.pagination.hasNext;
        page++;

        console.log(
          `📥 Synced page ${page - 1}, total items: ${totalSynced}/${totalItems}`
        );
      }

      // Clear the last logout time since we've now synced everything
      await this.clearLastLogoutTime();

      // Notify completion
      this.notifyProgress({
        total: totalItems,
        synced: totalSynced,
        page: page - 1,
        isComplete: true,
      });

      // console.log(`✅ Initial sync complete: ${totalSynced} items synced`);
      return true;
    } catch (error) {
      console.error("❌ Error during initial sync:", error);
      this.notifyProgress({
        total: 0,
        synced: 0,
        page: 0,
        isComplete: true,
      });
      return false;
    } finally {
      this.isInitialSyncInProgress = false;
    }
  }

  // ================== Incremental Loading ==================

  /**
   * Load more content for infinite scroll
   */
  async loadMoreContent(
    currentCount: number,
    teamId?: string | null
  ): Promise<{
    content: Content[];
    hasMore: boolean;
    total: number;
  }> {
    // Skip bulk fetch if individual sync is in progress
    if (this.isIndividualSyncInProgress) {
      console.log("📥 Individual sync in progress, skipping bulk fetch");
      return { content: [], hasMore: false, total: 0 };
    }

    if (this.isSyncInProgress) {
      console.log("📥 Sync in progress, skipping load more");
      return { content: [], hasMore: false, total: 0 };
    }

    this.isSyncInProgress = true;

    try {
      const page = Math.floor(currentCount / 20) + 1; // Assuming 20 items per page

      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
        orderBy: "updatedAt",
        orderDirection: "desc",
        status: "draft,scheduled,published", // Fetch all visible content types
      });

      // Add proper filtering based on teamId
      if (teamId) {
        if (teamId === "personal") {
          // For personal content, use personalOnly filter
          params.set("personalOnly", "true");
        } else {
          // For team content, use teamId filter
          // The backend will automatically filter by user's social accounts
          // unless the user is a team admin (which is determined server-side)
          params.set("teamId", teamId);
        }
      } else {
        // Default to personal content if no team specified
        params.set("personalOnly", "true");
      }

      console.log(`📥 Loading more content: page ${page}, teamId: ${teamId}`);

      const response = await fetch(`/api/content?${params.toString()}`);

      if (!response.ok) {
        throw new Error(`Failed to fetch content: ${response.statusText}`);
      }

      const data: PaginatedSyncResponse = await response.json();
      const newContent: Content[] = [];

      // Transform and save the content
      if (data.data && Array.isArray(data.data)) {
        for (const contentItem of data.data) {
          if (contentItem.thread && contentItem.posts) {
            // Transform API response to Content format
            const content: Content = {
              id: contentItem.thread.id,
              socialAccountId: contentItem.thread.socialAccountId,
              posts: contentItem.posts.map((post: any) => ({
                id: post.id,
                content: post.content || "",
                media: post.media || { mediaIds: [] },
                metadata: post.metadata || {},
              })),
              status: contentItem.thread.status,
              teamId: contentItem.thread.teamId,
              slotId: contentItem.thread.slotId,
              campaignId: contentItem.thread.campaignId,
              scheduledFor: contentItem.thread.scheduledFor,
              requiresApproval: contentItem.thread.requiresApproval || false,
              checklist: contentItem.thread.checklist || [],
              tags: contentItem.thread.tags || [],
              metadata: contentItem.thread.metadata || {},
              createdAt: contentItem.thread.createdAt,
              updatedAt: contentItem.thread.updatedAt,
              lastSaved: contentItem.thread.updatedAt,
            };

            await draftStorage.saveContent(content, false);
            newContent.push(content);
          }
        }
      }

      console.log(
        `📥 Loaded ${newContent.length} more items, hasMore: ${data.pagination.hasNext}`
      );

      return {
        content: newContent,
        hasMore: data.pagination.hasNext,
        total: data.pagination.total,
      };
    } catch (error) {
      console.error("❌ Error loading more content:", error);
      return { content: [], hasMore: false, total: 0 };
    } finally {
      this.isSyncInProgress = false;
    }
  }

  // ================== Progress Tracking ==================

  onSyncProgress(listener: (progress: SyncProgress) => void): () => void {
    this.syncListeners.add(listener);
    return () => this.syncListeners.delete(listener);
  }

  private notifyProgress(progress: SyncProgress): void {
    this.syncListeners.forEach((listener) => listener(progress));
  }

  // ================== Status Checks ==================

  isInitialSyncRunning(): boolean {
    return this.isInitialSyncInProgress;
  }

  isSyncRunning(): boolean {
    return this.isSyncInProgress;
  }
}

// Export singleton and legacy functions
export const syncService = SyncService.getInstance();

// New function for infinite scroll
export async function loadMoreDrafts(
  currentCount: number,
  teamId?: string | null
) {
  return await syncService.loadMoreContent(currentCount, teamId);
}

// Function to call on logout
export async function recordLogoutForSync(): Promise<void> {
  await syncService.recordLogout();
}
