// hooks/useTwitterUsers.ts
import { useState, useEffect, useCallback } from "react";
import { getTwitterUserDBService, TwitterUser } from "@/lib/indexeddb-service";

interface UseTwitterUsersReturn {
  users: TwitterUser[];
  loading: boolean;
  error: string | null;
  searchUsers: (query: string) => Promise<TwitterUser[]>;
  syncFromServer: () => Promise<void>;
  clearCache: () => Promise<void>;
  cacheStats: {
    userCount: number;
    lastSyncAt: Date | null;
  };
}

export function useTwitterUsers(): UseTwitterUsersReturn {
  const [users, setUsers] = useState<TwitterUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cacheStats, setCacheStats] = useState({
    userCount: 0,
    lastSyncAt: null as Date | null,
  });

  // Load users from IndexedDB on mount
  useEffect(() => {
    loadUsersFromCache();
    loadCacheStats();
  }, []);

  const loadUsersFromCache = async () => {
    try {
      const dbService = await getTwitterUserDBService();
      const cachedUsers = await dbService.getUsers(1000); // Load first 1000
      setUsers(cachedUsers);
    } catch (err) {
      console.error("Failed to load users from cache:", err);
      setError("Failed to load cached users");
    }
  };

  const loadCacheStats = async () => {
    try {
      const dbService = await getTwitterUserDBService();
      const [userCount, metadata] = await Promise.all([
        dbService.getUserCount(),
        dbService.getCacheMetadata(),
      ]);

      setCacheStats({
        userCount,
        lastSyncAt: metadata?.lastSyncAt || null,
      });
    } catch (err) {
      console.error("Failed to load cache stats:", err);
    }
  };

  const searchUsers = useCallback(
    async (query: string): Promise<TwitterUser[]> => {
      try {
        setError(null);

        // First try local cache
        const dbService = await getTwitterUserDBService();
        const localResults = await dbService.searchUsers(query, 50);

        // If we have good local results, return them
        if (localResults.length >= 10) {
          return localResults;
        }

        // Otherwise, fetch from server
        const response = await fetch(
          `/api/twitter-users/search?q=${encodeURIComponent(query)}&limit=50`
        );

        if (!response.ok) {
          throw new Error("Failed to search users");
        }

        const { users: serverUsers } = await response.json();

        // Store new users in cache
        if (serverUsers.length > 0) {
          await dbService.storeUsers(serverUsers);
        }

        // Return combined results (server results take priority)
        const combinedResults = [
          ...serverUsers,
          ...localResults.filter(
            (local) =>
              !serverUsers.some((server: TwitterUser) => server.id === local.id)
          ),
        ];

        return combinedResults.slice(0, 50);
      } catch (err) {
        console.error("Search error:", err);
        setError("Failed to search users");

        // Fallback to local cache only
        const dbService = await getTwitterUserDBService();
        return dbService.searchUsers(query, 50);
      }
    },
    []
  );

  const syncFromServer = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const dbService = await getTwitterUserDBService();
      const metadata = await dbService.getCacheMetadata();

      // Get users updated since last sync
      const params = new URLSearchParams({
        limit: "10000",
      });

      if (metadata?.lastSyncAt) {
        params.append("since", metadata.lastSyncAt.toISOString());
      }

      const response = await fetch(`/api/twitter-users/for-tagging?${params}`);

      if (!response.ok) {
        throw new Error("Failed to sync from server");
      }

      const { users: serverUsers, lastUpdated } = await response.json();

      if (serverUsers.length > 0) {
        // Store new/updated users
        await dbService.storeUsers(serverUsers);

        // Update metadata
        await dbService.updateCacheMetadata({
          id: "cache",
          lastSyncAt: new Date(lastUpdated),
          userCount: await dbService.getUserCount(),
        });

        // Reload local users
        await loadUsersFromCache();
        await loadCacheStats();
      }
    } catch (err) {
      console.error("Sync error:", err);
      setError("Failed to sync with server");
    } finally {
      setLoading(false);
    }
  }, []);

  const clearCache = useCallback(async () => {
    try {
      const dbService = await getTwitterUserDBService();
      await dbService.clearCache();
      setUsers([]);
      setCacheStats({ userCount: 0, lastSyncAt: null });
    } catch (err) {
      console.error("Clear cache error:", err);
      setError("Failed to clear cache");
    }
  }, []);

  return {
    users,
    loading,
    error,
    searchUsers,
    syncFromServer,
    clearCache,
    cacheStats,
  };
}

// Additional hook for managing sync operations
export function useTwitterSync() {
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string>("");

  const syncUserConnections = async (
    userId: string,
    syncType: "followers" | "following" | "both" = "both"
  ) => {
    setSyncing(true);
    setSyncStatus(`Syncing ${syncType}...`);

    try {
      const response = await fetch("/api/twitter-users/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, syncType }),
      });

      if (!response.ok) {
        throw new Error("Sync failed");
      }

      const result = await response.json();
      setSyncStatus(`Sync completed: ${JSON.stringify(result)}`);

      return result;
    } catch (err) {
      setSyncStatus(`Sync failed: ${err}`);
      throw err;
    } finally {
      setSyncing(false);
    }
  };

  const getUserSyncStatus = async (userId: string) => {
    const response = await fetch(`/api/twitter-users/${userId}/sync-status`);
    if (response.ok) {
      return response.json();
    }
    throw new Error("Failed to get sync status");
  };

  return {
    syncing,
    syncStatus,
    syncUserConnections,
    getUserSyncStatus,
  };
}
