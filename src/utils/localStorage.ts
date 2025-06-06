// /utils/localStorage.ts 

import Dexie, { Table } from "dexie";
import { draftSync } from "@/lib/sync/draftSync";
import { Tweet, Thread, ThreadWithTweets } from "@/types/drafts";

export interface TwitterUserDetails {
  id: string;
  name: string;
  handle: string;
  profileImageUrl: string;
  verified: boolean;
  verifiedType: string | null;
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

// Database schema interfaces
interface DBTweet extends Tweet {
  userId: string; // Add userId for namespacing
}

interface DBThread extends Thread {
  userId: string; // Add userId for namespacing
}

interface DBUserDetails extends TwitterUserDetails {
  userId: string; // Primary key for user details
}

interface DBCurrentUser {
  id: string; // Always "current"
  userId: string;
}

// Dexie Database class
class TweetDatabase extends Dexie {
  tweets!: Table<DBTweet>;
  threads!: Table<DBThread>;
  userDetails!: Table<DBUserDetails>;
  currentUser!: Table<DBCurrentUser>;

  constructor() {
    super("HelmTweetDatabase");

    this.version(1).stores({
      tweets: "++id, userId, threadId, status, createdAt, teamId, position",
      threads: "++id, userId, status, createdAt, teamId",
      userDetails: "++userId, cachedAt",
      currentUser: "++id",
    });
  }
}

export class TweetStorageService {
  private static instance: TweetStorageService;
  private db: TweetDatabase;
  private lastSave: number = Date.now();
  private operationLocks: Map<string, boolean> = new Map();

  private constructor() {
    this.db = new TweetDatabase();
  }

  static getInstance(): TweetStorageService {
    if (!TweetStorageService.instance) {
      TweetStorageService.instance = new TweetStorageService();
    }
    return TweetStorageService.instance;
  }

  // Helper method to get the current user ID
  async getCurrentUserId(): Promise<string | null> {
    try {
      const currentUser = await this.db.currentUser.get("current");
      return currentUser?.userId || null;
    } catch (error) {
      console.error("Error getting current user ID:", error);
      return null;
    }
  }

  // Helper method to set the current user ID
  public async setCurrentUserId(userId: string): Promise<void> {
    try {
      await this.db.currentUser.put({ id: "current", userId });
    } catch (error) {
      console.error("Error setting current user ID:", error);
    }
  }

  // Helper method to ensure user is logged in
  private async ensureUserLoggedIn(): Promise<string> {
    const userId = await this.getCurrentUserId();
    if (!userId) {
      throw new Error("No user ID found. User must be logged in.");
    }
    return userId;
  }

  // Create a locking mechanism for critical operations
  private async acquireLock(
    operationKey: string,
    timeoutMs: number = 5000
  ): Promise<boolean> {
    // Check if the operation is already locked
    if (this.operationLocks.get(operationKey)) {
      return false;
    }

    // Set the lock
    this.operationLocks.set(operationKey, true);

    // Set a timeout to release the lock
    setTimeout(() => {
      this.operationLocks.delete(operationKey);
    }, timeoutMs);

    return true;
  }

  private releaseLock(operationKey: string): void {
    this.operationLocks.delete(operationKey);
  }

  async getUserDetails(): Promise<TwitterUserDetails | null> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return null;

      const details = await this.db.userDetails.get(userId);
      if (details && Object.keys(details).length > 0) {
        // Remove userId from the returned object
        const { userId: _, ...userDetails } = details;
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

      // Set this user as the current user
      await this.setCurrentUserId(details.id);

      const dataToStore: DBUserDetails = {
        ...details,
        userId: details.id,
        cachedAt: Date.now(),
      };

      await this.db.userDetails.put(dataToStore);
    } catch (error) {
      console.error("Error saving user details:", error);
    }
  }

  /**
   * Logs out the current user without deleting their data
   * This preserves all tweets, threads, and user details for future login
   */
  async logout(): Promise<void> {
    try {
      // Clear only the current user reference
      await this.db.currentUser.where("id").equals("current").delete();

      // Optional: Clear any session-specific data if you have it
      // For example, if you store temporary auth tokens or session state

      console.log("User logged out successfully - data preserved");
    } catch (error) {
      console.error("Error during logout:", error);
      throw error;
    }
  }

  async getTweets(): Promise<Tweet[]> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return [];

      const dbTweets = await this.db.tweets
        .where("userId")
        .equals(userId)
        .toArray();

      // Remove userId from the returned objects
      return dbTweets.map(({ userId: _, ...tweet }) => tweet);
    } catch (error) {
      console.error("Error getting tweets:", error);
      return [];
    }
  }

  async getThreads(): Promise<Thread[]> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return [];

      const dbThreads = await this.db.threads
        .where("userId")
        .equals(userId)
        .toArray();

      // Remove userId from the returned objects
      return dbThreads.map(({ userId: _, ...thread }) => thread);
    } catch (error) {
      console.error("Error getting threads:", error);
      return [];
    }
  }

  async getThreadWithTweets(
    threadId: string
  ): Promise<ThreadWithTweets | null> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return null;

      const dbThread = await this.db.threads
        .where({ id: threadId, userId })
        .first();
      if (!dbThread) return null;

      const dbTweets = await this.db.tweets
        .where({ threadId, userId })
        .sortBy("position");

      // Remove userId from the returned objects
      const { userId: _, ...thread } = dbThread;
      const tweets = dbTweets.map(({ userId: __, ...tweet }) => tweet);

      return {
        ...thread,
        tweets,
      };
    } catch (error) {
      console.error("Error getting thread with tweets:", error);
      return null;
    }
  }

  async getThreadPreview(threadId: string): Promise<Tweet | null> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return null;

      const dbTweets = await this.db.tweets
        .where({ threadId, userId })
        .sortBy("position");

      if (!dbTweets || dbTweets.length === 0) return null;

      // Remove userId from the returned object
      const { userId: _, ...tweet } = dbTweets[0];
      return tweet;
    } catch (error) {
      console.error("Error getting thread preview:", error);
      return null;
    }
  }

  public async saveTweet(
    tweet: Tweet,
    immediate: boolean = false
  ): Promise<boolean> {
    const lockKey = `save_tweet_${tweet.id}`;

    try {
      // Acquire a lock for this operation
      const lockAcquired = await this.acquireLock(lockKey);
      if (!lockAcquired) {
        console.warn(
          `Concurrent operation detected for tweet ${tweet.id}, retrying...`
        );
        // Wait a bit and retry
        await new Promise((resolve) => setTimeout(resolve, 100));
        return this.saveTweet(tweet, immediate);
      }

      const userId = await this.ensureUserLoggedIn();
      const existingTweet = await this.db.tweets
        .where({ id: tweet.id, userId })
        .first();

      const tweetToSave: DBTweet = {
        ...tweet,
        userId,
        // Make sure media is properly preserved and merged
        media: tweet.media || existingTweet?.media,
      };

      await this.db.tweets.put(tweetToSave);
      this.lastSave = Date.now();

      // Queue for backend sync if it's a draft or if we need immediate sync
      if (tweet.status === "draft" || immediate) {
        await draftSync.queueForSync(tweet.id, "tweet", 0, immediate);

        // Only force immediate sync if explicitly requested
        if (immediate) {
          await draftSync.forceSyncNow();
        }
      }

      return true;
    } catch (error) {
      console.error("Error saving tweet:", error);
      return false;
    } finally {
      // Always release the lock
      this.releaseLock(lockKey);
    }
  }

  public async saveThread(
    thread: Thread,
    tweets: Tweet[],
    immediate: boolean = false
  ): Promise<boolean> {
    const lockKey = `save_thread_${thread.id}`;
    let lockAcquired = false;

    try {
      // Acquire a lock for this operation with extended timeout for complex operations
      const lockTimeout = Math.max(10000, tweets.length * 1000); // Minimum 10s, +1s per tweet
      lockAcquired = await this.acquireLock(lockKey, lockTimeout);

      if (!lockAcquired) {
        console.warn(
          `Concurrent operation detected for thread ${thread.id}, retrying...`
        );
        // Wait a bit and retry once
        await new Promise((resolve) => setTimeout(resolve, 200));
        return this.saveThread(thread, tweets, immediate);
      }

      // Validate input data
      if (!thread.id || !Array.isArray(tweets)) {
        throw new Error("Invalid thread data: missing id or tweets array");
      }

      const userId = await this.ensureUserLoggedIn();
      const existingThread = await this.db.threads
        .where({ id: thread.id, userId })
        .first();

      // Improved teamId resolution with clear precedence
      const determineTeamId = (): string | undefined => {
        // 1. Explicit thread teamId takes highest precedence
        if (thread.teamId) {
          return thread.teamId;
        }

        // 2. Existing thread teamId (preserve existing state)
        if (existingThread?.teamId) {
          console.log(`Using existing thread teamId: ${existingThread.teamId}`);
          return existingThread.teamId;
        }

        // 3. Check for consistent teamId across all tweets
        const tweetTeamIds = tweets
          .map((t) => t.teamId)
          .filter(Boolean)
          .filter((id, index, arr) => arr.indexOf(id) === index); // unique values

        if (tweetTeamIds.length === 1) {
          console.log(`Using consistent tweet teamId: ${tweetTeamIds[0]}`);
          return tweetTeamIds[0];
        }

        // 4. If multiple different teamIds in tweets, log warning and use thread's original
        if (tweetTeamIds.length > 1) {
          console.warn(
            `Inconsistent teamIds in tweets: ${tweetTeamIds.join(", ")}`
          );
          return existingThread?.teamId;
        }

        // 5. No teamId found anywhere
        return undefined;
      };

      // Get consistent teamId
      const consistentTeamId = determineTeamId();

      // Update thread with consistent teamId and validation
      const updatedThread: DBThread = {
        ...thread,
        userId,
        teamId: consistentTeamId,
        tweetIds: tweets.map((t) => t.id), // Ensure tweetIds are consistent
        createdAt: thread.createdAt || new Date(),
        lastSaved: new Date().toISOString(),
      };

      // Use transaction for atomic operation
      await this.db.transaction(
        "rw",
        this.db.threads,
        this.db.tweets,
        async () => {
          // Save thread
          await this.db.threads.put(updatedThread);

          // Create tweets with consistent teamId and proper media handling
          const updatedTweets = tweets.map((tweet, index) => {
            // Get existing tweet for media preservation
            const existingTweet = this.db.tweets
              .where({ id: tweet.id, userId })
              .first();

            return {
              ...tweet,
              userId,
              threadId: thread.id,
              position: tweet.position ?? index, // Ensure position is set
              status: tweet.status || "draft",
              teamId: consistentTeamId,
              createdAt: tweet.createdAt || new Date(),
              lastSaved: new Date().toISOString(),
              // Proper media preservation will be handled by individual tweet saves
            };
          });

          // Validate tweet positions are unique and sequential
          const positions = updatedTweets
            .map((t) => t.position)
            .filter((p) => p !== undefined);
          if (new Set(positions).size !== positions.length) {
            console.warn(
              "Duplicate tweet positions detected, auto-correcting..."
            );
            updatedTweets.forEach((tweet, index) => {
              tweet.position = index;
            });
          }

          // Save all tweets
          for (const tweet of updatedTweets) {
            const existingTweet = await this.db.tweets
              .where({ id: tweet.id, userId })
              .first();

            const tweetToSave: DBTweet = {
              ...tweet,
              // Preserve existing media if new tweet doesn't have media
              media:
                tweet.media ||
                (existingTweet?.media &&
                Object.keys(existingTweet.media).length > 0
                  ? existingTweet.media
                  : undefined),
            };

            await this.db.tweets.put(tweetToSave);
          }
        }
      );

      this.lastSave = Date.now();

      // Backend sync with improved error handling
      if (thread.status === "draft" || immediate) {
        try {
          // Queue thread for sync
          await draftSync.queueForSync(thread.id, "thread", 0, immediate);

          // Queue individual tweets for sync (with slight delay to ensure order)
          tweets.forEach(async (tweet, index) => {
            await draftSync.queueForSync(tweet.id, "tweet", index * 100, false);
          });

          // Force immediate sync if requested
          if (immediate) {
            console.log("Forcing immediate sync for thread:", thread.id);
            await draftSync.forceSyncNow();
            console.log("Immediate sync completed for thread:", thread.id);
          }
        } catch (syncError) {
          console.error(
            "Backend sync failed, but local save succeeded:",
            syncError
          );
          // Don't fail the entire operation for sync errors
          // The data is safely stored locally
        }
      }

      return true;
    } catch (error) {
      console.error("Error saving thread:", error);
      return false;
    } finally {
      // Always release the lock
      if (lockAcquired) {
        this.releaseLock(lockKey);
      }
    }
  }

  async getTweetsByTeam(teamId: string | null): Promise<Tweet[]> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return [];

      let dbTweets: DBTweet[];

      if (!teamId || teamId === "all" || teamId === userId) {
        dbTweets = await this.db.tweets
          .where("userId")
          .equals(userId)
          .toArray();
      } else {
        // Only return tweets that explicitly belong to the team
        dbTweets = await this.db.tweets.where({ userId, teamId }).toArray();
      }

      // Remove userId from the returned objects
      return dbTweets.map(({ userId: _, ...tweet }) => tweet);
    } catch (error) {
      console.error("Error getting tweets by team:", error);
      return [];
    }
  }

  async getThreadsByTeam(teamId: string | null): Promise<Thread[]> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return [];

      let dbThreads: DBThread[];

      if (!teamId || teamId === "all" || teamId === userId) {
        dbThreads = await this.db.threads
          .where("userId")
          .equals(userId)
          .toArray();
      } else {
        // Only return threads that explicitly belong to the team
        dbThreads = await this.db.threads.where({ userId, teamId }).toArray();
      }

      // Remove userId from the returned objects
      return dbThreads.map(({ userId: _, ...thread }) => thread);
    } catch (error) {
      console.error("Error getting threads by team:", error);
      return [];
    }
  }

  async deleteTweet(tweetId: string): Promise<boolean> {
    const lockKey = `delete_tweet_${tweetId}`;

    try {
      // Acquire a lock for this operation
      const lockAcquired = await this.acquireLock(lockKey);
      if (!lockAcquired) {
        console.warn(
          `Concurrent operation detected for tweet deletion ${tweetId}, retrying...`
        );
        // Wait a bit and retry
        await new Promise((resolve) => setTimeout(resolve, 100));
        return this.deleteTweet(tweetId);
      }

      const userId = await this.ensureUserLoggedIn();
      await this.db.tweets.where({ id: tweetId, userId }).delete();

      // Send delete request to backend immediately
      try {
        await fetch(`/api/drafts?type=tweet&id=${tweetId}&cleanup=true`, {
          method: "DELETE",
        });
      } catch (error) {
        console.error("Error deleting tweet from backend:", error);
        // Continue anyway since we've already removed it locally
      }

      return true;
    } catch (error) {
      console.error("Error deleting tweet:", error);
      return false;
    } finally {
      // Always release the lock
      this.releaseLock(lockKey);
    }
  }

  async deleteThread(threadId: string): Promise<boolean> {
    const lockKey = `delete_thread_${threadId}`;

    try {
      // Acquire a lock for this operation
      const lockAcquired = await this.acquireLock(lockKey);
      if (!lockAcquired) {
        console.warn(
          `Concurrent operation detected for thread deletion ${threadId}, retrying...`
        );
        // Wait a bit and retry
        await new Promise((resolve) => setTimeout(resolve, 100));
        return this.deleteThread(threadId);
      }

      const userId = await this.ensureUserLoggedIn();

      // Use transaction for atomic operation
      await this.db.transaction(
        "rw",
        this.db.threads,
        this.db.tweets,
        async () => {
          await this.db.threads.where({ id: threadId, userId }).delete();
          await this.db.tweets.where({ threadId, userId }).delete();
        }
      );

      // Send delete request to backend immediately
      try {
        await fetch(`/api/drafts?type=thread&id=${threadId}&cleanup=true`, {
          method: "DELETE",
        });
      } catch (error) {
        console.error("Error deleting thread from backend:", error);
        // Continue anyway since we've already removed it locally
      }

      return true;
    } catch (error) {
      console.error("Error deleting thread:", error);
      return false;
    } finally {
      // Always release the lock
      this.releaseLock(lockKey);
    }
  }

  // Clear all data for the current user
  async clearUserData(): Promise<void> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return;

      // Use transaction for atomic operation
      await this.db.transaction(
        "rw",
        this.db.tweets,
        this.db.threads,
        this.db.userDetails,
        this.db.currentUser,
        async () => {
          // Clear all namespaced data
          await this.db.tweets.where("userId").equals(userId).delete();
          await this.db.threads.where("userId").equals(userId).delete();
          await this.db.userDetails.where("userId").equals(userId).delete();

          // Clear current user reference
          await this.db.currentUser.where("id").equals("current").delete();
        }
      );
    } catch (error) {
      console.error("Error clearing user data:", error);
    }
  }

  getLastSaveTime(): number {
    return this.lastSave;
  }
}

export const tweetStorage = TweetStorageService.getInstance();
