// /hooks/useDraftStorage.ts
import { useState, useEffect, useCallback, useRef } from "react";
import { draftSync } from "@/lib/sync/draftSync";
import { Tweet, Thread, ThreadWithTweets } from "@/types/drafts";
import { TwitterUserDetails, draftStorage } from "@/utils/localStorage";

interface SyncStatus {
  isOnline: boolean;
  syncInProgress: boolean;
  pending: number;
  failed: number;
  lastSync?: number;
}

interface UseDraftStorageReturn {
  // Data
  tweets: Tweet[];
  threads: Thread[];
  isLoading: boolean;

  // Current user
  currentUserId: string | null;
  userDetails: TwitterUserDetails | null;
  setCurrentUser: (
    userId: string,
    userDetails: TwitterUserDetails
  ) => Promise<void>;
  saveUserDetails: (details: TwitterUserDetails) => Promise<void>;
  logout: () => Promise<void>;

  // Operations
  saveTweet: (tweet: Tweet, immediate?: boolean) => Promise<void>;
  saveThread: (
    thread: Thread,
    tweets: Tweet[],
    immediate?: boolean
  ) => Promise<void>;
  deleteTweet: (tweetId: string) => Promise<void>;
  deleteThread: (threadId: string) => Promise<void>;
  getTweet: (tweetId: string) => Promise<Tweet | null>;
  getThreadWithTweets: (threadId: string) => Promise<ThreadWithTweets | null>;

  // Filtering
  setTeamFilter: (teamId: string | null) => void;
  teamFilter: string | null;

  // Sync
  syncStatus: SyncStatus;
  forceSyncItem: (id: string, type: "tweet" | "thread") => Promise<void>;
  triggerSync: () => Promise<void>;

  // Utilities
  refresh: () => Promise<void>;
  clearAllData: () => Promise<void>;
}

export function useDraftStorage(): UseDraftStorageReturn {
  const [tweets, setTweets] = useState<Tweet[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUserId, setCurrentUserIdState] = useState<string | null>(null);
  const [userDetails, setUserDetails] = useState<TwitterUserDetails | null>(
    null
  );
  const [teamFilter, setTeamFilter] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    isOnline: true,
    syncInProgress: false,
    pending: 0,
    failed: 0,
  });

  // Use ref to prevent stale closures in event handlers
  const teamFilterRef = useRef(teamFilter);
  teamFilterRef.current = teamFilter;

  // ================== Data Loading ==================

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);

      const [userId, tweetsData, threadsData, userDetailsData] =
        await Promise.all([
          draftStorage.getCurrentUserId(),
          draftStorage.getTweets(teamFilterRef.current),
          draftStorage.getThreads(teamFilterRef.current),
          draftStorage.getUserDetails(),
        ]);

      setCurrentUserIdState(userId);
      setTweets(tweetsData);
      setThreads(threadsData);
      setUserDetails(userDetailsData);
    } catch (error) {
      console.error("Failed to load data:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadSyncStatus = useCallback(async () => {
    try {
      const status = await draftSync.getCurrentSyncStatus();
      setSyncStatus(status);
    } catch (error) {
      console.error("Failed to load sync status:", error);
    }
  }, []);

  // ================== Effects ==================

  // Initial load
  useEffect(() => {
    loadData();
    loadSyncStatus();
  }, [loadData, loadSyncStatus]);

  // Listen for storage changes
  useEffect(() => {
    const unsubscribe = draftStorage.onChange(() => {
      loadData();
    });

    return unsubscribe;
  }, [loadData]);

  // Reload data when team filter changes
  useEffect(() => {
    if (currentUserId) {
      loadData();
    }
  }, [teamFilter, loadData, currentUserId]);

  // Periodic sync status updates
  useEffect(() => {
    const interval = setInterval(loadSyncStatus, 5000); // Every 5 seconds
    return () => clearInterval(interval);
  }, [loadSyncStatus]);

  // ================== User Management ==================

  const setCurrentUser = useCallback(
    async (userId: string, userDetails: TwitterUserDetails) => {
      await draftStorage.setCurrentUser(userId, userDetails);
      setCurrentUserIdState(userId);
      setUserDetails(userDetails);
      await loadData();
    },
    [loadData]
  );

  const saveUserDetails = useCallback(
    async (details: TwitterUserDetails) => {
      await draftStorage.saveUserDetails(details);
      setUserDetails(details);
      if (details.id !== currentUserId) {
        setCurrentUserIdState(details.id);
        await loadData();
      }
    },
    [currentUserId, loadData]
  );

  const logout = useCallback(async () => {
    await draftStorage.logout();
    setCurrentUserIdState(null);
    setUserDetails(null);
    setTweets([]);
    setThreads([]);
  }, []);

  // ================== Data Operations ==================

  const saveTweet = useCallback(async (tweet: Tweet, immediate = false) => {
    await draftStorage.saveTweet(tweet, immediate);

    if (immediate) {
      await draftSync.triggerImmediateSync();
    }
  }, []);

  const saveThread = useCallback(
    async (thread: Thread, tweets: Tweet[], immediate = false) => {
      await draftStorage.saveThread(thread, tweets, immediate);

      if (immediate) {
        await draftSync.triggerImmediateSync();
      }
    },
    []
  );

  const deleteTweet = useCallback(async (tweetId: string) => {
    await draftStorage.deleteTweet(tweetId);
    await draftSync.triggerImmediateSync(); // Deletes are always immediate
  }, []);

  const deleteThread = useCallback(async (threadId: string) => {
    await draftStorage.deleteThread(threadId);
    await draftSync.triggerImmediateSync(); // Deletes are always immediate
  }, []);

  const getTweet = useCallback(async (tweetId: string) => {
    return await draftStorage.getTweet(tweetId);
  }, []);

  const getThreadWithTweets = useCallback(async (threadId: string) => {
    return await draftStorage.getThreadWithTweets(threadId);
  }, []);

  // ================== Sync Operations ==================

  const forceSyncItem = useCallback(
    async (id: string, type: "tweet" | "thread") => {
      await draftSync.forceSyncItem(id, type);
      await loadSyncStatus();
    },
    [loadSyncStatus]
  );

  const triggerSync = useCallback(async () => {
    await draftSync.triggerImmediateSync();
    await loadSyncStatus();
  }, [loadSyncStatus]);

  // ================== Utilities ==================

  const refresh = useCallback(async () => {
    await loadData();
    await loadSyncStatus();
  }, [loadData, loadSyncStatus]);

  const clearAllData = useCallback(async () => {
    await draftStorage.clearUserData();
    setTweets([]);
    setThreads([]);
    setCurrentUserIdState(null);
  }, []);

  const setTeamFilterWithRefresh = useCallback((teamId: string | null) => {
    setTeamFilter(teamId);
  }, []);

  return {
    // Data
    tweets,
    threads,
    isLoading,

    // Current user
    currentUserId,
    userDetails,
    setCurrentUser,
    saveUserDetails,
    logout,

    // Operations
    saveTweet,
    saveThread,
    deleteTweet,
    deleteThread,
    getTweet,
    getThreadWithTweets,

    // Filtering
    setTeamFilter: setTeamFilterWithRefresh,
    teamFilter,

    // Sync
    syncStatus,
    forceSyncItem,
    triggerSync,

    // Utilities
    refresh,
    clearAllData,
  };
}
