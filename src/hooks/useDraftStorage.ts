// /hooks/useDraftStorage.ts
import { useState, useEffect, useCallback, useRef } from "react";
import { draftSync } from "@/lib/sync/draftSync";
import { Content, ContentPost } from "@/types/drafts";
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
  contents: Content[];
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
  saveContent: (content: Content, immediate?: boolean) => Promise<void>;
  deleteContent: (contentId: string) => Promise<void>;
  getContent: (contentId: string) => Promise<Content | null>;

  // Filtering
  setTeamFilter: (teamId: string | null) => void;
  teamFilter: string | null;

  // Sync
  syncStatus: SyncStatus;
  forceSyncItem: (id: string) => Promise<void>;
  triggerSync: () => Promise<void>;

  // Utilities
  refresh: () => Promise<void>;
  clearAllData: () => Promise<void>;
}

export function useDraftStorage(): UseDraftStorageReturn {
  const [contents, setContents] = useState<Content[]>([]);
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

  const loadData = useCallback(
    async (forceTeamFilter?: string | null) => {
      try {
        setIsLoading(true);

        // Use the provided team filter or fall back to current state
        const filterToUse =
          forceTeamFilter !== undefined ? forceTeamFilter : teamFilter;

        console.log("🔍 useDraftStorage loadData called with:", {
          forceTeamFilter,
          currentTeamFilter: teamFilter,
          filterToUse,
        });

        const [userId, contentsData, userDetailsData] = await Promise.all([
          draftStorage.getCurrentUserId(),
          draftStorage.getContents(filterToUse),
          draftStorage.getUserDetails(),
        ]);

        console.log("🔍 useDraftStorage loadData results:", {
          userId,
          contentsCount: contentsData.length,
          filterUsed: filterToUse,
        });

        setCurrentUserIdState(userId);
        setContents(contentsData);
        setUserDetails(userDetailsData);
      } catch (error) {
        console.error("Failed to load data:", error);
      } finally {
        setIsLoading(false);
      }
    },
    [teamFilter]
  );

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

  // Listen for storage changes - use fresh loadData call
  useEffect(() => {
    const unsubscribe = draftStorage.onChange(() => {
      console.log("🔍 Storage changed, reloading data...");
      // Force reload with current team filter
      loadData(teamFilter);
    });

    return unsubscribe;
  }, [teamFilter]); // Include teamFilter as dependency

  // Reload data when team filter changes
  useEffect(() => {
    if (currentUserId) {
      console.log("🔍 Team filter changed, reloading data:", teamFilter);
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
    setContents([]);
  }, []);

  // ================== Data Operations ==================

  const saveContent = useCallback(
    async (content: Content, immediate = false) => {
      console.log("🔍 useDraftStorage saveContent called:", {
        contentId: content.id,
        immediate,
        currentTeamFilter: teamFilter,
      });

      await draftStorage.saveContent(content, immediate);

      if (immediate) {
        await draftSync.triggerImmediateSync();
        // Immediately reload data after sync
        await loadData(teamFilter);
      }
    },
    [teamFilter, loadData]
  );

  const deleteContent = useCallback(
    async (contentId: string) => {
      await draftStorage.deleteContent(contentId);
      await draftSync.triggerImmediateSync(); // Deletes are always immediate
      // Immediately reload data after delete
      await loadData(teamFilter);
    },
    [teamFilter, loadData]
  );

  const getContent = useCallback(async (contentId: string) => {
    return await draftStorage.getContent(contentId);
  }, []);

  // ================== Sync Operations ==================

  const forceSyncItem = useCallback(
    async (id: string) => {
      await draftSync.forceSyncItem(id);
      await loadSyncStatus();
      // Reload data after sync
      await loadData(teamFilter);
    },
    [loadSyncStatus, loadData, teamFilter]
  );

  const triggerSync = useCallback(async () => {
    await draftSync.triggerImmediateSync();
    await loadSyncStatus();
    // Reload data after sync
    await loadData(teamFilter);
  }, [loadSyncStatus, loadData, teamFilter]);

  // ================== Utilities ==================

  const refresh = useCallback(async () => {
    console.log("🔍 useDraftStorage refresh called");
    await loadData();
    await loadSyncStatus();
  }, [loadData, loadSyncStatus]);

  const clearAllData = useCallback(async () => {
    await draftStorage.clearUserData();
    setContents([]);
    setCurrentUserIdState(null);
  }, []);

  const setTeamFilterWithRefresh = useCallback((teamId: string | null) => {
    console.log("🔍 Setting team filter:", teamId);
    setTeamFilter(teamId);
  }, []);

  return {
    // Data
    contents,
    isLoading,

    // Current user
    currentUserId,
    userDetails,
    setCurrentUser,
    saveUserDetails,
    logout,

    // Operations
    saveContent,
    deleteContent,
    getContent,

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
