// /lib/storage/draftStorage.ts
import Dexie, { Table } from "dexie";
import { Tweet, Thread, ThreadWithTweets } from "@/types/drafts";

// Import the original interface
export interface TwitterUserDetails {
  id: string;
  name: string;
  handle: string;
  profileImageUrl: string;
  verified: boolean;
  verifiedType: string | null;
  subscriptionType?: string;
  email?: string;
  emailVerified?: boolean;
  walletAddress?: string;
  timezone?: string;
  contentPreferences?: any;
  teamMemberships?: any[];
  followerCount: number;
  engagementRate: number;
  cachedAt?: number;
}

// Core data structures with proper versioning
interface StoredTweet extends Tweet {
  version: number;
  lastModified: number; // Unix timestamp for precise comparison
  isDirty: boolean; // Tracks if local changes exist
  syncStatus: "synced" | "pending" | "failed" | "conflict";
}

interface StoredThread extends Thread {
  userId: string;
  version: number;
  lastModified: number;
  isDirty: boolean;
  syncStatus: "synced" | "pending" | "failed" | "conflict";
}

interface StoredUserDetails extends TwitterUserDetails {
  userId: string; // Primary key (same as id, but for indexing)
  cachedAt: number; // When this data was cached
}

interface CurrentUser {
  id: string; // Always "current"
  userId: string; // Points to the current user
}

interface SyncOperation {
  id: string; // tweet or thread id
  type: "tweet" | "thread";
  operation: "create" | "update" | "delete";
  timestamp: number;
  attempts: number;
  lastAttempt?: number;
  priority: number; // Higher = more important
}

// Database class
class DraftDatabase extends Dexie {
  tweets!: Table<StoredTweet>;
  threads!: Table<StoredThread>;
  userDetails!: Table<StoredUserDetails>;
  currentUser!: Table<CurrentUser>;
  syncQueue!: Table<SyncOperation>;

  constructor() {
    super("HelmDraftDatabase");

    this.version(6).stores({
      tweets:
        "id, threadId, userId, [threadId+userId], lastModified, isDirty, syncStatus",
      threads:
        "id, userId, [id+userId], status, lastModified, isDirty, syncStatus, teamId",
      userDetails: "userId, cachedAt",
      currentUser: "id",
      syncQueue: "id, timestamp, priority, attempts",
    });
  }
}

// Main storage service - single source of truth
export class DraftStorage {
  private static instance: DraftStorage;
  private db: DraftDatabase;
  private currentUserId: string | null = null;
  private changeListeners: Set<() => void> = new Set();

  private constructor() {
    this.db = new DraftDatabase();
    this.initialize();
  }

  static getInstance(): DraftStorage {
    if (!DraftStorage.instance) {
      DraftStorage.instance = new DraftStorage();
    }
    return DraftStorage.instance;
  }

  private async initialize() {
    // Load current user on startup
    const currentUser = await this.db.currentUser.get("current");
    this.currentUserId = currentUser?.userId || null;
  }

  // ================== User Management ==================

  async setCurrentUser(
    userId: string,
    userDetails: TwitterUserDetails
  ): Promise<void> {
    await this.db.transaction(
      "rw",
      this.db.userDetails,
      this.db.currentUser,
      async () => {
        // Save user details
        const storedDetails: StoredUserDetails = {
          ...userDetails,
          userId: userDetails.id, // Ensure userId matches the id
          cachedAt: Date.now(),
        };
        await this.db.userDetails.put(storedDetails);

        // Set as current user
        await this.db.currentUser.put({
          id: "current",
          userId: userDetails.id,
        });
      }
    );

    this.currentUserId = userId;
    this.notifyListeners();
  }

  async getCurrentUserId(): Promise<string | null> {
    if (!this.currentUserId) {
      const user = await this.db.currentUser.get("current");
      this.currentUserId = user?.userId || null;
    }
    return this.currentUserId;
  }

  async getUserDetails(): Promise<TwitterUserDetails | null> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return null;

      const details = await this.db.userDetails.get(userId);
      if (details && Object.keys(details).length > 0) {
        // Remove storage-specific fields from the returned object
        const { userId: _, cachedAt: __, ...userDetails } = details;
        return userDetails;
      }
      return null;
    } catch (error) {
      console.error("Error getting user details:", error);
      return null;
    }
  }

  async saveUserDetails(details: TwitterUserDetails): Promise<void> {
    try {
      if (!details.id) {
        throw new Error("User ID is required");
      }

      // Set this user as the current user and save details
      await this.setCurrentUser(details.id, details);
    } catch (error) {
      console.error("Error saving user details:", error);
      throw error;
    }
  }

  async logout(): Promise<void> {
    await this.db.currentUser.where("id").equals("current").delete();
    this.currentUserId = null;
    this.notifyListeners();
  }

  // ================== Core Data Operations ==================

  private createVersion(): number {
    return Date.now(); // Use timestamp as version for simplicity
  }

  // Get all tweets for current user
  async getTweets(teamId?: string | null): Promise<Tweet[]> {
    const userId = this.currentUserId || "guest-user";
    if (!userId) return [];

    if (teamId && teamId !== "all") {
      // Get threads for this team first
      const threads = await this.db.threads
        .where("userId")
        .equals(userId)
        .and((thread) => thread.teamId === teamId)
        .toArray();

      const threadIds = threads.map((t) => t.id);

      // Get tweets that belong to these threads
      const tweets = await this.db.tweets
        .where("threadId")
        .anyOf(threadIds)
        .toArray();

      return tweets.map(this.stripStorageFields);
    }

    // Get all threads for user
    const threads = await this.db.threads
      .where("userId")
      .equals(userId)
      .toArray();
    const threadIds = threads.map((t) => t.id);
    const tweets = await this.db.tweets
      .where("threadId")
      .anyOf(threadIds)
      .toArray();
    return tweets.map(this.stripStorageFields);
  }

  // Get all threads for current user
  async getThreads(teamId?: string | null): Promise<Thread[]> {
    const userId = this.currentUserId || "guest-user";
    if (!userId) return [];

    let query = this.db.threads.where("userId").equals(userId);

    if (teamId && teamId !== "all") {
      const threads = await query.toArray();
      return threads
        .filter((thread) => thread.teamId === teamId)
        .map(this.stripStorageFields);
    }

    return (await query.toArray()).map(this.stripStorageFields);
  }

  // Get single tweet
  async getTweet(tweetId: string): Promise<Tweet | null> {
    // Only use id for lookup
    const stored = await this.db.tweets.get({ id: tweetId });
    return stored ? this.stripStorageFields(stored) : null;
  }

  // Get thread with tweets
  async getThreadWithTweets(
    threadId: string
  ): Promise<ThreadWithTweets | null> {
    const userId = this.currentUserId || "guest-user";
    if (!userId) return null;

    const [storedThread, storedTweets] = await Promise.all([
      this.db.threads.where({ id: threadId, userId }).first(),
      this.db.tweets.where({ threadId }).sortBy("position"),
    ]);

    if (!storedThread) return null;

    return {
      ...this.stripStorageFields(storedThread),
      tweets: storedTweets.map(this.stripStorageFields),
    };
  }

  async getThreadPreview(threadId: string): Promise<Tweet | null> {
    // Only use threadId for lookup
    const tweets = await this.db.tweets.where({ threadId }).sortBy("position");

    if (!tweets || tweets.length === 0) return null;

    // Return the first tweet (position 0) as the preview
    return this.stripStorageFields(tweets[0]);
  }

  // ================== Write Operations ==================

  /**
   * Diff two arrays of tweets by id, returning { toUpdate, toInsert, toDelete }
   */
  private diffTweets(
    existing: StoredTweet[],
    incoming: Tweet[],
    threadId: string,
    userId: string
  ) {
    const existingMap = new Map(existing.map((t) => [t.id, t]));
    const incomingMap = new Map(incoming.map((t) => [t.id, t]));
    const toUpdate: StoredTweet[] = [];
    const toInsert: StoredTweet[] = [];
    const toDelete: string[] = [];
    const now = Date.now();
    const version = this.createVersion();
    const lastSavedTime = new Date().toISOString();

    // Find updates and inserts
    incoming.forEach((tweet, idx) => {
      const existing = existingMap.get(tweet.id);
      const stored: StoredTweet = {
        ...tweet,
        lastSaved: lastSavedTime,
        threadId,
        position: idx,
        version,
        lastModified: now,
        isDirty: true,
        syncStatus: "pending",
      };
      if (existing) {
        // Only update if changed
        const fieldsToCompare = [
          "content",
          "media",
          "tags",
          "status",
          "scheduledFor",
          "threadId",
          "position",
          "teamId",
          "checklist",
          "slotId",
          "campaignId",
        ];
        const changed = fieldsToCompare.some(
          (field) =>
            JSON.stringify((existing as any)[field]) !==
            JSON.stringify((tweet as any)[field])
        );
        if (changed) toUpdate.push(stored);
      } else {
        toInsert.push(stored);
      }
    });
    // Find deletes
    existing.forEach((t) => {
      if (!incomingMap.has(t.id)) toDelete.push(t.id);
    });
    return { toUpdate, toInsert, toDelete };
  }

  async saveTweet(tweet: Tweet, immediate = false): Promise<void> {
    console.log("🔍 saveTweet called with:", {
      tweetId: tweet.id,
      immediate,
      currentLastSaved: tweet.lastSaved,
      stackTrace: new Error().stack?.split("\n")[1], // Show where this was called from
    });

    const userId = this.currentUserId || "guest-user";
    if (!userId) return;
    const now = Date.now();

    // Fetch existing tweet (if any)
    const existing = await this.db.tweets.get({ id: tweet.id });
    let shouldUpdateLastSaved = immediate;
    if (!immediate && existing) {
      // Compare content fields (excluding lastSaved, version, etc.)
      const fieldsToCompare = [
        "content",
        "media",
        "tags",
        "status",
        "scheduledFor",
        "threadId",
        "position",
        "teamId",
        "checklist",
        "slotId",
        "campaignId",
      ];
      shouldUpdateLastSaved = fieldsToCompare.some(
        (field) =>
          JSON.stringify((existing as any)[field]) !==
          JSON.stringify((tweet as any)[field])
      );
    }

    const updatedTweet: Tweet = {
      ...tweet,
      lastSaved: shouldUpdateLastSaved
        ? new Date().toISOString()
        : tweet.lastSaved || existing?.lastSaved || new Date().toISOString(),
    };

    const stored: StoredTweet = {
      ...updatedTweet,
      version: this.createVersion(),
      lastModified: now,
      isDirty: true,
      syncStatus: "pending",
    };

    await this.db.transaction(
      "rw",
      this.db.tweets,
      this.db.syncQueue,
      async () => {
        await this.db.tweets.put(stored);
        // Queue for sync
        await this.queueSync(tweet.id, "tweet", "update", immediate ? 10 : 1);
      }
    );

    this.notifyListeners();
  }

  async saveThread(
    thread: Thread,
    tweets: Tweet[],
    immediate = false
  ): Promise<void> {
    const userId = this.currentUserId || "guest-user";
    if (!userId) return;
    const now = Date.now();
    const version = this.createVersion();
    // Fetch existing thread (if any)
    const existingThread = await this.db.threads.get({ id: thread.id, userId });
    let shouldUpdateLastSaved = immediate;
    if (!immediate && existingThread) {
      const fieldsToCompare = [
        "tweetIds",
        "tags",
        "status",
        "scheduledFor",
        "teamId",
        "checklist",
        "slotId",
        "campaignId",
      ];
      shouldUpdateLastSaved = fieldsToCompare.some(
        (field) =>
          JSON.stringify((existingThread as any)[field]) !==
          JSON.stringify((thread as any)[field])
      );
    }
    const lastSavedTime = shouldUpdateLastSaved
      ? new Date().toISOString()
      : thread.lastSaved ||
        existingThread?.lastSaved ||
        new Date().toISOString();

    // Update the thread's lastSaved field
    const updatedThread: Thread = {
      ...thread,
      lastSaved: lastSavedTime,
    };

    const storedThread: StoredThread = {
      ...updatedThread,
      userId,
      version,
      lastModified: now,
      isDirty: true,
      syncStatus: "pending",
    };

    // Only update/insert/delete changed tweets
    const existingTweets = await this.db.tweets
      .where({ threadId: thread.id, userId })
      .toArray();
    const { toUpdate, toInsert, toDelete } = this.diffTweets(
      existingTweets,
      tweets,
      thread.id,
      userId
    );

    await this.db.transaction(
      "rw",
      this.db.tweets,
      this.db.threads,
      this.db.syncQueue,
      async () => {
        // Save thread
        await this.db.threads.put(storedThread);
        // Delete removed tweets
        if (toDelete.length > 0) {
          await this.db.tweets.bulkDelete(toDelete.map((id) => [id, userId]));
        }
        // Update changed tweets
        if (toUpdate.length > 0) {
          await this.db.tweets.bulkPut(toUpdate);
        }
        // Insert new tweets
        if (toInsert.length > 0) {
          await this.db.tweets.bulkPut(toInsert);
        }
        // Queue thread for sync (high priority)
        await this.queueSync(thread.id, "thread", "update", immediate ? 10 : 5);
      }
    );

    this.notifyListeners();
  }

  async deleteTweet(tweetId: string): Promise<void> {
    // Only use id for lookup
    await this.db.transaction(
      "rw",
      this.db.tweets,
      this.db.syncQueue,
      async () => {
        await this.db.tweets.where({ id: tweetId }).delete();
        await this.queueSync(tweetId, "tweet", "delete", 10); // High priority
      }
    );

    this.notifyListeners();
  }

  async deleteThread(threadId: string): Promise<void> {
    const userId = this.currentUserId;
    if (!userId) return;

    await this.db.transaction(
      "rw",
      this.db.tweets,
      this.db.threads,
      this.db.syncQueue,
      async () => {
        await this.db.threads.where({ id: threadId, userId }).delete();
        await this.db.tweets.where({ threadId }).delete();
        await this.queueSync(threadId, "thread", "delete", 10); // High priority
      }
    );

    this.notifyListeners();
  }

  // ================== Sync Management ==================

  private async queueSync(
    id: string,
    type: "tweet" | "thread",
    operation: "create" | "update" | "delete",
    priority: number = 1
  ): Promise<void> {
    const syncOp: SyncOperation = {
      id,
      type,
      operation,
      timestamp: Date.now(),
      attempts: 0,
      priority,
    };

    // Replace existing sync operation for same item
    await this.db.syncQueue.where({ id }).delete();
    await this.db.syncQueue.put(syncOp);
  }

  async getPendingSyncs(): Promise<SyncOperation[]> {
    return await this.db.syncQueue
      .orderBy("priority")
      .reverse() // Higher priority first
      .toArray();
  }

  async markSyncComplete(id: string): Promise<void> {
    const userId = this.currentUserId;
    if (!userId) return;

    await this.db.transaction(
      "rw",
      this.db.tweets,
      this.db.threads,
      this.db.syncQueue,
      async () => {
        // Remove from sync queue
        await this.db.syncQueue.where({ id }).delete();

        // Mark thread as synced and clean
        await this.db.threads.where({ id, userId }).modify({
          isDirty: false,
          syncStatus: "synced",
        });
        // Mark all tweets in this thread as synced and clean
        await this.db.tweets.where({ threadId: id }).modify({
          isDirty: false,
          syncStatus: "synced",
        });
      }
    );
  }

  async markSyncFailed(id: string, incrementAttempts = true): Promise<void> {
    const userId = this.currentUserId;
    if (!userId) return;
    const now = Date.now();

    await this.db.transaction(
      "rw",
      this.db.tweets,
      this.db.threads,
      this.db.syncQueue,
      async () => {
        if (incrementAttempts) {
          await this.db.syncQueue.where({ id }).modify((op) => {
            op.attempts += 1;
            op.lastAttempt = now;
          });
        }

        await this.db.tweets
          .where({ id, userId })
          .modify({ syncStatus: "failed" });
        await this.db.threads
          .where({ id, userId })
          .modify({ syncStatus: "failed" });
      }
    );
  }

  // ================== Utility Methods ==================

  private stripStorageFields<T extends StoredTweet | StoredThread>(
    stored: T
  ): T extends StoredTweet ? Tweet : Thread {
    const { version, lastModified, isDirty, syncStatus, ...clean } = stored;
    return clean as any;
  }

  // Subscribe to data changes
  onChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  private notifyListeners(): void {
    this.changeListeners.forEach((listener) => listener());
  }

  // Get sync status for UI
  async getSyncStatus(): Promise<{
    pending: number;
    failed: number;
    lastSync?: number;
  }> {
    const pending = await this.db.syncQueue.count();
    const failed = await this.db.syncQueue.where("attempts").above(0).count();

    // Get most recent successful sync
    const recentSynced = await this.db.tweets
      .where("syncStatus")
      .equals("synced")
      .reverse()
      .sortBy("lastModified");

    const lastSync = recentSynced[0]?.lastModified;

    return { pending, failed, lastSync };
  }

  async clearUserData(): Promise<void> {
    const userId = this.currentUserId;
    if (!userId) return;

    await this.db.transaction(
      "rw",
      [
        this.db.tweets,
        this.db.threads,
        this.db.userDetails,
        this.db.currentUser,
        this.db.syncQueue,
      ],
      async () => {
        // Remove all tweets for threads owned by this user
        const threads = await this.db.threads
          .where("userId")
          .equals(userId)
          .toArray();
        const threadIds = threads.map((t) => t.id);
        await this.db.tweets.where("threadId").anyOf(threadIds).delete();
        await this.db.threads.where("userId").equals(userId).delete();
        await this.db.userDetails.where("userId").equals(userId).delete();

        // Clear current user reference
        await this.db.currentUser.where("id").equals("current").delete();

        // Clear sync queue for this user's content
        const userSyncs = await this.db.syncQueue.toArray();
        const userItems = new Set([
          ...threadIds,
          ...(await this.db.threads
            .where("userId")
            .equals(userId)
            .primaryKeys()),
        ]);

        await this.db.syncQueue
          .where("id")
          .anyOf([...userItems])
          .delete();
      }
    );

    this.currentUserId = null;
    this.notifyListeners();
  }
}

// Export singleton instance
export const draftStorage = DraftStorage.getInstance();
