// /utils/localStorage.ts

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

export class TweetStorageService {
  private static instance: TweetStorageService;
  private readonly BASE_KEY = "helm_app";
  private readonly USER_KEY = `${this.BASE_KEY}_current_user_id`;
  private readonly LOCK_KEY = `${this.BASE_KEY}_operation_lock`;
  private lastSave: number = Date.now();
  private operationLocks: Map<string, boolean> = new Map();

  private constructor() {}

  static getInstance(): TweetStorageService {
    if (!TweetStorageService.instance) {
      TweetStorageService.instance = new TweetStorageService();
    }
    return TweetStorageService.instance;
  }

  // Helper method to get the current user ID
  private getCurrentUserId(): string | null {
    return localStorage.getItem(this.USER_KEY);
  }

  // Helper method to set the current user ID
  public setCurrentUserId(userId: string): void {
    localStorage.setItem(this.USER_KEY, userId);
  }

  // Generate namespaced keys for user data
  private getNamespacedKey(key: string): string {
    const userId = this.getCurrentUserId();
    if (!userId) {
      throw new Error("No user ID found. User must be logged in.");
    }
    return `${this.BASE_KEY}_${userId}_${key}`;
  }

  // Create a locking mechanism for critical operations
  private async acquireLock(
    operationKey: string,
    timeoutMs: number = 5000
  ): Promise<boolean> {
    const lockKey = `${this.LOCK_KEY}_${operationKey}`;

    // Check if the operation is already locked
    if (this.operationLocks.get(lockKey)) {
      return false;
    }

    // Set the lock
    this.operationLocks.set(lockKey, true);

    // Set a timeout to release the lock
    setTimeout(() => {
      this.operationLocks.delete(lockKey);
    }, timeoutMs);

    return true;
  }

  private releaseLock(operationKey: string): void {
    const lockKey = `${this.LOCK_KEY}_${operationKey}`;
    this.operationLocks.delete(lockKey);
  }

  getUserDetails(): TwitterUserDetails | null {
    try {
      const userId = this.getCurrentUserId();
      if (!userId) return null;

      const details = localStorage.getItem(
        this.getNamespacedKey("user_details")
      );
      if (details) {
        const parsedDetails = JSON.parse(details);
        if (parsedDetails && Object.keys(parsedDetails).length > 0) {
          return parsedDetails;
        }
      }
      return null;
    } catch (error) {
      console.error("Error getting user details:", error);
      return null;
    }
  }

  saveUserDetails(details: TwitterUserDetails) {
    try {
      if (!details.id) {
        throw new Error("User ID is required");
      }

      // Set this user as the current user
      this.setCurrentUserId(details.id);

      const dataToStore = {
        ...details,
        cachedAt: Date.now(),
      };

      localStorage.setItem(
        this.getNamespacedKey("user_details"),
        JSON.stringify(dataToStore)
      );
    } catch (error) {
      console.error("Error saving user details:", error);
    }
  }

  getTweets(): Tweet[] {
    try {
      const tweets = localStorage.getItem(this.getNamespacedKey("tweets"));
      return tweets ? JSON.parse(tweets) : [];
    } catch (error) {
      console.error("Error getting tweets:", error);
      return [];
    }
  }

  getThreads(): Thread[] {
    try {
      const threads = localStorage.getItem(this.getNamespacedKey("threads"));
      return threads ? JSON.parse(threads) : [];
    } catch (error) {
      console.error("Error getting threads:", error);
      return [];
    }
  }

  getThreadWithTweets(threadId: string): ThreadWithTweets | null {
    const thread = this.getThreads().find((t) => t.id === threadId);
    if (!thread) return null;

    const tweets = this.getTweets()
      .filter((t) => t.threadId === threadId)
      .sort((a, b) => (a.position || 0) - (b.position || 0));

    return {
      ...thread,
      tweets,
    };
  }

  getThreadPreview(threadId: string): Tweet | null {
    const tweets = this.getTweets()
      .filter((t) => t.threadId === threadId)
      .sort((a, b) => (a.position || 0) - (b.position || 0));

    return tweets[0] || null;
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

      const tweets = this.getTweets();
      const index = tweets.findIndex((t) => t.id === tweet.id);

      if (index >= 0) {
        tweets[index] = {
          ...tweets[index],
          ...tweet,
          // Make sure media is properly preserved and merged
          media: tweet.media || tweets[index].media,
        };
      } else {
        tweets.push(tweet);
      }

      // Always save to localStorage with namespace
      localStorage.setItem(
        this.getNamespacedKey("tweets"),
        JSON.stringify(tweets)
      );
      this.lastSave = Date.now();

      // Queue for backend sync if it's a draft or if we need immediate sync
      if (tweet.status === "draft" || immediate) {
        // draftSync.queueForSync(tweet.id, "tweet");
        draftSync.queueForSync(tweet.id, "tweet", 0, immediate);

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
      // console.log(" hey, finally release this lock");
    }
  }

  public async saveThread(
    thread: Thread,
    tweets: Tweet[],
    immediate: boolean = false
  ): Promise<boolean> {
    const lockKey = `save_thread_${thread.id}`;
    let lockAcquired = false;

    // Store original state for potential rollback
    let originalThreads: Thread[] = [];
    let originalTweets: Tweet[] = [];
    let rollbackNeeded = false;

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

      // Check localStorage quota before proceeding
      const estimatedSize = JSON.stringify({ thread, tweets }).length;
      if (estimatedSize > 5 * 1024 * 1024) {
        // 5MB limit
        throw new Error("Thread data too large for localStorage");
      }

      // Store original state for rollback
      originalThreads = [...this.getThreads()];
      originalTweets = [...this.getTweets()];

      const threads = [...originalThreads]; // Work with copies
      const existingTweets = [...originalTweets];
      const threadIndex = threads.findIndex((t) => t.id === thread.id);

      // Improved teamId resolution with clear precedence
      const determineTeamId = (): string | undefined => {
        // 1. Explicit thread teamId takes highest precedence
        if (thread.teamId) {
          console.log(`Using thread teamId: ${thread.teamId}`);
          return thread.teamId;
        }

        // 2. Existing thread teamId (preserve existing state)
        if (threadIndex >= 0 && threads[threadIndex].teamId) {
          console.log(
            `Using existing thread teamId: ${threads[threadIndex].teamId}`
          );
          return threads[threadIndex].teamId;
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
          return threadIndex >= 0 ? threads[threadIndex].teamId : undefined;
        }

        // 5. No teamId found anywhere
        return undefined;
      };

      // Get consistent teamId
      const consistentTeamId = determineTeamId();

      // Update thread with consistent teamId and validation
      const updatedThread: Thread = {
        ...thread,
        teamId: consistentTeamId,
        tweetIds: tweets.map((t) => t.id), // Ensure tweetIds are consistent
        createdAt: thread.createdAt || new Date(),
        lastSaved: new Date().toISOString(),
      };

      // Update or add thread
      if (threadIndex >= 0) {
        threads[threadIndex] = {
          ...threads[threadIndex],
          ...updatedThread,
        };
      } else {
        threads.push(updatedThread);
      }

      // Create tweets with consistent teamId and proper media handling
      const updatedTweets = tweets.map((tweet, index) => {
        const existingTweet = existingTweets.find((t) => t.id === tweet.id);

        // Proper media preservation - check for actual content, not just truthiness
        const preservedMedia =
          tweet.media ||
          (existingTweet?.media && Object.keys(existingTweet.media).length > 0
            ? existingTweet.media
            : undefined);

        return {
          ...tweet,
          threadId: thread.id,
          position: tweet.position ?? index, // Ensure position is set
          status: tweet.status || "draft",
          teamId: consistentTeamId,
          createdAt: tweet.createdAt || new Date(),
          lastSaved: new Date().toISOString(),
          media: preservedMedia,
        };
      });

      // Validate tweet positions are unique and sequential
      const positions = updatedTweets
        .map((t) => t.position)
        .filter((p) => p !== undefined);
      if (new Set(positions).size !== positions.length) {
        console.warn("Duplicate tweet positions detected, auto-correcting...");
        updatedTweets.forEach((tweet, index) => {
          tweet.position = index;
        });
      }

      // ATOMIC OPERATION: Save thread first
      try {
        const threadsJson = JSON.stringify(threads);
        localStorage.setItem(this.getNamespacedKey("threads"), threadsJson);
        rollbackNeeded = true; // Mark that we need to rollback if tweets fail
      } catch (error) {
        throw new Error(`Failed to save thread to localStorage: ${error}`);
      }

      // Update tweets in the main tweets array
      let updatedAllTweets = [...existingTweets];

      for (const tweet of updatedTweets) {
        const existingIndex = updatedAllTweets.findIndex(
          (t) => t.id === tweet.id
        );
        if (existingIndex >= 0) {
          updatedAllTweets[existingIndex] = tweet;
        } else {
          updatedAllTweets.push(tweet);
        }
      }

      // ATOMIC OPERATION: Save all tweets
      try {
        const tweetsJson = JSON.stringify(updatedAllTweets);
        localStorage.setItem(this.getNamespacedKey("tweets"), tweetsJson);
        rollbackNeeded = false; // Success, no rollback needed
      } catch (error) {
        // Rollback thread save
        localStorage.setItem(
          this.getNamespacedKey("threads"),
          JSON.stringify(originalThreads)
        );
        throw new Error(`Failed to save tweets to localStorage: ${error}`);
      }

      this.lastSave = Date.now();

      // Backend sync with improved error handling
      if (thread.status === "draft" || immediate) {
        try {
          // Queue thread for sync
          draftSync.queueForSync(thread.id, "thread", 0, immediate);

          // Queue individual tweets for sync (with slight delay to ensure order)
          updatedTweets.forEach((tweet, index) => {
            draftSync.queueForSync(tweet.id, "tweet", index * 100, false);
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

      console.log(
        `Successfully saved thread ${thread.id} with ${updatedTweets.length} tweets`
      );
      return true;
    } catch (error) {
      console.error("Error saving thread:", error);

      // Attempt rollback if needed
      if (rollbackNeeded) {
        try {
          localStorage.setItem(
            this.getNamespacedKey("threads"),
            JSON.stringify(originalThreads)
          );
          localStorage.setItem(
            this.getNamespacedKey("tweets"),
            JSON.stringify(originalTweets)
          );
          console.log("Rollback completed successfully");
        } catch (rollbackError) {
          console.error("Rollback failed:", rollbackError);
        }
      }

      return false;
    } finally {
      // Always release the lock
      if (lockAcquired) {
        this.releaseLock(lockKey);
      }
    }
  }
  // public async saveThread(
  //   thread: Thread,
  //   tweets: Tweet[],
  //   immediate: boolean = false
  // ): Promise<boolean> {
  //   const lockKey = `save_thread_${thread.id}`;

  //   try {
  //     // Acquire a lock for this operation
  //     const lockAcquired = await this.acquireLock(lockKey);
  //     if (!lockAcquired) {
  //       console.warn(
  //         `Concurrent operation detected for thread ${thread.id}, retrying...`
  //       );
  //       // Wait a bit and retry
  //       await new Promise((resolve) => setTimeout(resolve, 100));
  //       return this.saveThread(thread, tweets, immediate);
  //     }

  //     const threads = this.getThreads();
  //     const threadIndex = threads.findIndex((t) => t.id === thread.id);

  //     // Ensure consistent teamId across thread and tweets
  //     const determineTeamId = () => {
  //       // First check if thread has a teamId
  //       if (thread.teamId) return thread.teamId;

  //       // Then check if existing thread has a teamId
  //       if (threadIndex >= 0 && threads[threadIndex].teamId)
  //         return threads[threadIndex].teamId;

  //       // Then check if any tweets have a teamId
  //       const tweetsWithTeamId = tweets.filter((t) => t.teamId);
  //       if (tweetsWithTeamId.length > 0) return tweetsWithTeamId[0].teamId;

  //       // No teamId found anywhere
  //       return undefined;
  //     };

  //     // Get consistent teamId
  //     const consistentTeamId = determineTeamId();

  //     // Update thread with consistent teamId
  //     const updatedThread = {
  //       ...thread,
  //       teamId: consistentTeamId,
  //     };

  //     if (threadIndex >= 0) {
  //       threads[threadIndex] = {
  //         ...threads[threadIndex],
  //         ...updatedThread,
  //       };
  //     } else {
  //       threads.push(updatedThread);
  //     }

  //     // Save thread to localStorage with namespace
  //     localStorage.setItem(
  //       this.getNamespacedKey("threads"),
  //       JSON.stringify(threads)
  //     );
  //     this.lastSave = Date.now();

  //     // Create tweets with consistent teamId
  //     const updatedTweets = tweets.map((tweet) => ({
  //       ...tweet,
  //       threadId: thread.id,
  //       status: tweet.status,
  //       teamId: consistentTeamId,
  //     }));

  //     // Save associated tweets to localStorage,
  //     // preserving media metadata
  //     const savePromises = updatedTweets.map(async (tweet) => {
  //       // Get existing tweet to preserve any media metadata
  //       const existingTweets = this.getTweets();
  //       const existingTweet = existingTweets.find((t) => t.id === tweet.id);

  //       return this.saveTweet(
  //         {
  //           ...tweet,
  //           media: tweet.media || existingTweet?.media,
  //         },
  //         false // Don't force immediate sync for individual tweets
  //       );
  //     });
  //     await Promise.all(savePromises);

  //     // Queue thread for backend sync if needed
  //     if (thread.status === "draft" || immediate) {
  //       // draftSync.queueForSync(thread.id, "thread");
  //       draftSync.queueForSync(thread.id, "thread", 0, immediate);

  //       // Only force immediate sync if explicitly requested
  //       if (immediate) {
  //         console.log(" forcing sync right now");
  //         console.log(" ehm, this is crazy", thread.status);
  //         await draftSync.forceSyncNow();
  //       }
  //     }

  //     return true;
  //   } catch (error) {
  //     console.error("Error saving thread:", error);
  //     return false;
  //   } finally {
  //     // Always release the lock
  //     this.releaseLock(lockKey);
  //   }
  // }

  // Add methods to filter by team

  getTweetsByTeam(teamId: string | null): Tweet[] {
    try {
      const tweets = this.getTweets();

      if (!teamId || teamId === "all") {
        return tweets; // Return all tweets
      }

      // Only return tweets that explicitly belong to the team
      return tweets.filter((tweet) => tweet.teamId === teamId);
    } catch (error) {
      console.error("Error getting tweets by team:", error);
      return [];
    }
  }

  getThreadsByTeam(teamId: string | null): Thread[] {
    try {
      const threads = this.getThreads();

      // Return all if no teamId specified
      if (!teamId || teamId === "all") {
        return threads; // Return all threads
      }

      // Only return threads that explicitly belong to the team

      return threads.filter((thread) => thread.teamId === teamId);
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

      const tweets = this.getTweets().filter((t) => t.id !== tweetId);
      localStorage.setItem(
        this.getNamespacedKey("tweets"),
        JSON.stringify(tweets)
      );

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

      const threads = this.getThreads().filter((t) => t.id !== threadId);
      localStorage.setItem(
        this.getNamespacedKey("threads"),
        JSON.stringify(threads)
      );

      const tweets = this.getTweets().filter((t) => t.threadId !== threadId);
      localStorage.setItem(
        this.getNamespacedKey("tweets"),
        JSON.stringify(tweets)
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
  clearUserData() {
    try {
      const userId = this.getCurrentUserId();
      if (!userId) return;

      // Clear all namespaced data
      localStorage.removeItem(this.getNamespacedKey("user_details"));
      localStorage.removeItem(this.getNamespacedKey("tweets"));
      localStorage.removeItem(this.getNamespacedKey("threads"));

      // Clear current user reference
      localStorage.removeItem(this.USER_KEY);
    } catch (error) {
      console.error("Error clearing user data:", error);
    }
  }

  getLastSaveTime(): number {
    return this.lastSave;
  }
}

export const tweetStorage = TweetStorageService.getInstance();
