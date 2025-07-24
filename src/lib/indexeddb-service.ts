"use client";
// lib/indexeddb-service.ts
export interface TwitterUser {
  id: string;
  username: string;
  name: string;
  profile_image_url?: string;
  verified: boolean;
  verified_type?: string;
  lastUpdated?: Date;
}

export interface CacheMetadata {
  id: string;
  lastSyncAt: Date;
  userCount: number;
}

const isBrowser = typeof window !== "undefined" && !!window.indexedDB;

class TwitterUserIndexedDBService {
  private dbName = "TwitterUserCache";
  private dbVersion = 1;
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    if (!isBrowser)
      throw new Error("IndexedDB is not available in this environment");
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create users store
        if (!db.objectStoreNames.contains("users")) {
          const usersStore = db.createObjectStore("users", { keyPath: "id" });
          usersStore.createIndex("username", "username", { unique: false });
          usersStore.createIndex("name", "name", { unique: false });
          usersStore.createIndex("verified", "verified", { unique: false });
        }

        // Create metadata store
        if (!db.objectStoreNames.contains("metadata")) {
          db.createObjectStore("metadata", { keyPath: "id" });
        }
      };
    });
  }

  async storeUsers(users: TwitterUser[]): Promise<void> {
    if (!isBrowser)
      throw new Error("IndexedDB is not available in this environment");
    if (!this.db) throw new Error("Database not initialized");

    const transaction = this.db.transaction(["users"], "readwrite");
    const store = transaction.objectStore("users");

    const promises = users.map((user) => {
      return new Promise<void>((resolve, reject) => {
        const request = store.put({ ...user, lastUpdated: new Date() });
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    });

    await Promise.all(promises);
  }

  async getUsers(limit?: number): Promise<TwitterUser[]> {
    if (!isBrowser)
      throw new Error("IndexedDB is not available in this environment");
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["users"], "readonly");
      const store = transaction.objectStore("users");
      const request = store.getAll();

      request.onsuccess = () => {
        let users = request.result || [];
        if (limit) {
          users = users.slice(0, limit);
        }
        resolve(users);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async searchUsers(query: string, limit: number = 50): Promise<TwitterUser[]> {
    if (!isBrowser)
      throw new Error("IndexedDB is not available in this environment");
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["users"], "readonly");
      const store = transaction.objectStore("users");
      const request = store.getAll();

      request.onsuccess = () => {
        const users = request.result || [];
        const filtered = users
          .filter(
            (user) =>
              user.username.toLowerCase().includes(query.toLowerCase()) ||
              user.name.toLowerCase().includes(query.toLowerCase())
          )
          .sort((a, b) => {
            // Verified users first, then by follower count if available
            if (a.verified && !b.verified) return -1;
            if (!a.verified && b.verified) return 1;
            return 0;
          })
          .slice(0, limit);

        resolve(filtered);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async updateCacheMetadata(metadata: CacheMetadata): Promise<void> {
    if (!isBrowser)
      throw new Error("IndexedDB is not available in this environment");
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["metadata"], "readwrite");
      const store = transaction.objectStore("metadata");
      const request = store.put(metadata);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getCacheMetadata(): Promise<CacheMetadata | null> {
    if (!isBrowser)
      throw new Error("IndexedDB is not available in this environment");
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["metadata"], "readonly");
      const store = transaction.objectStore("metadata");
      const request = store.get("cache");

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async clearCache(): Promise<void> {
    if (!isBrowser)
      throw new Error("IndexedDB is not available in this environment");
    if (!this.db) throw new Error("Database not initialized");

    const transaction = this.db.transaction(["users", "metadata"], "readwrite");

    await Promise.all([
      new Promise<void>((resolve, reject) => {
        const request = transaction.objectStore("users").clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      }),
      new Promise<void>((resolve, reject) => {
        const request = transaction.objectStore("metadata").clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      }),
    ]);
  }

  async getUserCount(): Promise<number> {
    if (!isBrowser)
      throw new Error("IndexedDB is not available in this environment");
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(["users"], "readonly");
      const store = transaction.objectStore("users");
      const request = store.count();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}

// Singleton instance
let dbService: TwitterUserIndexedDBService | null = null;

export async function getTwitterUserDBService(): Promise<TwitterUserIndexedDBService> {
  if (!isBrowser)
    throw new Error("IndexedDB is not available in this environment");
  if (!dbService) {
    dbService = new TwitterUserIndexedDBService();
    await dbService.init();
  }
  return dbService;
}
