// // src/lib/storage/indexedDB.ts

"use client";

import Dexie, { Table } from "dexie";
import { v4 as uuidv4 } from "uuid";

// Check if we're in a browser environment
const isBrowser = typeof window !== "undefined" && window.indexedDB;

interface StoredMedia {
  id: string;
  data: string; // base64 encoded file data
  type: string; // mime type
  lastModified: string;
  size: number;
}

class TweetMediaDB extends Dexie {
  mediaFiles!: Table<StoredMedia>;

  constructor() {
    super("HelmDraftDatabase");

    this.version(1).stores({
      mediaFiles: "id, lastModified",
    });
  }
}

class MediaStorageService {
  private db: TweetMediaDB | null = null;

  constructor() {
    if (isBrowser) {
      try {
        this.db = new TweetMediaDB();
        console.log("[MediaStorage] Database initialized successfully");
      } catch (error) {
        console.error("[MediaStorage] Failed to initialize database:", error);
        throw error;
      }
    }
  }

  private getDB(): TweetMediaDB {
    if (!isBrowser) {
      throw new Error("IndexedDB is not available in this environment");
    }

    if (!this.db) {
      throw new Error("Database not initialized");
    }

    return this.db;
  }

  async storeMediaFile(mediaId: string, file: File): Promise<string> {
    console.log("[MediaStorage] Starting to store file:", {
      name: file.name,
      type: file.type,
      size: file.size,
    });

    if (!isBrowser) {
      console.warn(
        "[MediaStorage] Not in browser environment, returning dummy ID"
      );
      return Promise.resolve(uuidv4());
    }

    try {
      const db = this.getDB();

      // Check if already exists (deduplication case)
      const existing = await db.mediaFiles.get(mediaId);
      if (existing) {
        console.log(
          "[MediaStorage] File already exists in IndexedDB, skipping add:",
          mediaId
        );
        return mediaId;
      }

      // Convert file to base64
      const dataUrl = await this.fileToDataUrl(file);

      const mediaData: StoredMedia = {
        id: mediaId,
        data: dataUrl,
        type: file.type,
        lastModified: new Date().toISOString(),
        size: file.size,
      };

      await db.mediaFiles.add(mediaData);

      console.log("[MediaStorage] File stored successfully with ID:", mediaId);
      return mediaId;
    } catch (error) {
      console.error("[MediaStorage] Error in storeMediaFile:", error);
      throw error;
    }
  }

  async getMediaFile(mediaId: string): Promise<string | null> {
    if (!isBrowser) {
      console.warn("[MediaStorage] Not in browser environment");
      return Promise.resolve(null);
    }

    try {
      const db = this.getDB();
      const media = await db.mediaFiles.get(mediaId);

      if (media) {
        console.log("[MediaStorage] Media file retrieved successfully");
        return media.data;
      } else {
        console.log("[MediaStorage] Media file not found:", mediaId);
        return null;
      }
    } catch (error) {
      console.error("[MediaStorage] Error in getMediaFile:", error);
      throw error;
    }
  }

  async removeMediaFile(mediaId: string): Promise<void> {
    console.log("[MediaStorage] Removing media file:", mediaId);

    if (!isBrowser) {
      console.warn("[MediaStorage] Not in browser environment");
      return Promise.resolve();
    }

    try {
      const db = this.getDB();
      await db.mediaFiles.delete(mediaId);
      console.log("[MediaStorage] Media file removed successfully");
    } catch (error) {
      console.error("[MediaStorage] Error in removeMediaFile:", error);
      throw error;
    }
  }

  async cleanupOldMedia(maxFiles = 50): Promise<void> {
    console.log("[MediaStorage] Starting media cleanup, max files:", maxFiles);

    if (!isBrowser) {
      console.warn("[MediaStorage] Not in browser environment");
      return Promise.resolve();
    }

    try {
      const db = this.getDB();

      // Get all files ordered by lastModified (newest first)
      const allFiles = await db.mediaFiles
        .orderBy("lastModified")
        .reverse()
        .toArray();

      console.log(`[MediaStorage] Found ${allFiles.length} files`);

      // If we have more than maxFiles, delete the oldest ones
      if (allFiles.length > maxFiles) {
        const filesToDelete = allFiles.slice(maxFiles);
        const idsToDelete = filesToDelete.map((file) => file.id);

        console.log(
          `[MediaStorage] Removing ${filesToDelete.length} old media files`
        );
        await db.mediaFiles.bulkDelete(idsToDelete);
      }

      console.log("[MediaStorage] Cleanup complete");
    } catch (error) {
      console.error("[MediaStorage] Error in cleanupOldMedia:", error);
      throw error;
    }
  }

  async getMediaType(mediaId: string): Promise<string | null> {
    if (!isBrowser) {
      console.warn("[MediaStorage] Not in browser environment");
      return Promise.resolve(null);
    }
    try {
      const db = this.getDB();
      const media = await db.mediaFiles.get(mediaId);
      return media ? media.type : null;
    } catch (error) {
      console.error("[MediaStorage] Error in getMediaType:", error);
      throw error;
    }
  }

  private fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onloadstart = () => {
        console.log("[MediaStorage] Started reading file");
      };

      reader.onprogress = (event) => {
        if (event.lengthComputable) {
          const progress = Math.round((event.loaded / event.total) * 100);
          console.log(`[MediaStorage] Reading progress: ${progress}%`);
        }
      };

      reader.onload = () => {
        console.log("[MediaStorage] File read complete");
        resolve(reader.result as string);
      };

      reader.onerror = (error) => {
        console.error("[MediaStorage] Error reading file:", error);
        reject(error);
      };

      reader.readAsDataURL(file);
    });
  }
}

// Create a singleton instance
export const mediaStorage = new MediaStorageService();

// Export the individual methods bound to the singleton
export const storeMediaFile = mediaStorage.storeMediaFile.bind(mediaStorage);
export const getMediaFile = mediaStorage.getMediaFile.bind(mediaStorage);
export const removeMediaFile = mediaStorage.removeMediaFile.bind(mediaStorage);
export const getMediaType = mediaStorage.getMediaType.bind(mediaStorage);
