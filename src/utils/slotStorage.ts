// utils/slotStorage.ts

import { configStorage } from "./configStorage";

export interface Slot {
  id: string;
  day:
    | "Sunday"
    | "Monday"
    | "Tuesday"
    | "Wednesday"
    | "Thursday"
    | "Friday"
    | "Saturday";
  startTime: string; // 24-hour format like "09:00"
  tag?: string; // Tag ID reference
  isRecurring: boolean; // New field to distinguish recurring vs one-off
  specificDate?: string; // ISO date string for one-off slots (YYYY-MM-DD)
  status?: "available" | "auctioned" | "filled" | "completed" | "deleted"; // Slot status

  // Evergreen post configuration
  slotBehavior?: "regular_only" | "evergreen_only" | "regular_or_evergreen";
  evergreenPoolId?: string;

  createdAt?: string;
  updatedAt?: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string; // Hex color code
  createdAt?: string;
  updatedAt?: string;
}

export interface SlotManagerConfig {
  timezone: string; // Display format like "Africa > Lagos"
  naturalPosting: boolean;
}

export interface SlotManagerData {
  slots: Slot[];
  tags: Tag[];
  config: SlotManagerConfig;
}

export class SlotStorageService {
  private static instance: SlotStorageService;

  private constructor() {}

  static getInstance(): SlotStorageService {
    if (!SlotStorageService.instance) {
      SlotStorageService.instance = new SlotStorageService();
    }
    return SlotStorageService.instance;
  }

  // Set the current user ID
  async setCurrentUserId(userId: string): Promise<void> {
    await configStorage.setCurrentUserId(userId);
  }

  // Get the current user ID
  async getCurrentUserId(): Promise<string | null> {
    return await configStorage.getCurrentUserId();
  }

  // Save slots to IndexedDB with validation, keyed by teamId
  async saveSlots(teamId: string, slots: Slot[]): Promise<void> {
    await configStorage.saveSlots(teamId, slots);
  }

  // Get slots from IndexedDB with validation, keyed by teamId
  async getSlots(teamId: string): Promise<Slot[]> {
    return await configStorage.getSlots(teamId);
  }

  // Save tags to IndexedDB with validation, keyed by teamId
  async saveTags(teamId: string, tags: Tag[]): Promise<void> {
    await configStorage.saveTags(teamId, tags);
  }

  // Get tags from IndexedDB with validation, keyed by teamId
  async getTags(teamId: string): Promise<Tag[]> {
    return await configStorage.getTags(teamId);
  }

  // Save config to IndexedDB, keyed by teamId
  async saveConfig(teamId: string, config: SlotManagerConfig): Promise<void> {
    await configStorage.saveSlotManagerConfig(teamId, config);
  }

  // Get config from IndexedDB, keyed by teamId
  async getConfig(teamId: string): Promise<SlotManagerConfig> {
    return await configStorage.getSlotManagerConfig(teamId);
  }

  // Save everything at once with validation, keyed by teamId
  async saveAll(teamId: string, data: SlotManagerData): Promise<void> {
    if (!data || !data.slots || !data.tags || !data.config) {
      console.error("Invalid data provided to saveAll:", data);
      throw new Error("Invalid data: missing slots, tags, or config");
    }

    try {
      await Promise.all([
        this.saveSlots(teamId, data.slots),
        this.saveTags(teamId, data.tags),
        this.saveConfig(teamId, data.config),
      ]);
    } catch (error) {
      // Handle IndexedDB key conflicts by clearing and retrying
      if (
        error &&
        typeof error === "object" &&
        "name" in error &&
        error.name === "BulkError" &&
        "message" in error &&
        typeof error.message === "string" &&
        error.message.includes("Key already exists")
      ) {
        console.log(
          "Detected IndexedDB key conflict, clearing data and retrying..."
        );
        try {
          await this.clearAllSlotData();
          await Promise.all([
            this.saveSlots(teamId, data.slots),
            this.saveTags(teamId, data.tags),
            this.saveConfig(teamId, data.config),
          ]);
          console.log("Successfully recovered from key conflict");
          return;
        } catch (retryError) {
          console.error("Failed to recover from key conflict:", retryError);
          throw retryError;
        }
      }

      console.error("Error in saveAll:", error);
      throw error;
    }
  }

  // Get everything at once, keyed by teamId
  async getAll(teamId: string): Promise<SlotManagerData> {
    const [slots, tags, config] = await Promise.all([
      this.getSlots(teamId),
      this.getTags(teamId),
      this.getConfig(teamId),
    ]);
    return { slots, tags, config };
  }

  // Clear all data for current team
  async clearAll(teamId: string): Promise<void> {
    await Promise.all([
      configStorage.saveSlots(teamId, []),
      configStorage.saveTags(teamId, []),
      configStorage.saveSlotManagerConfig(teamId, {
        timezone: "America > New York",
        naturalPosting: false,
      }),
    ]);
  }

  // Migrate old data format to new format (per team)
  async migrateData(teamId: string): Promise<void> {
    try {
      const slots = await this.getSlots(teamId);
      const migratedSlots = slots.map((slot) => ({
        ...slot,
        isRecurring: slot.isRecurring !== false,
        specificDate: slot.specificDate || undefined,
      }));
      await this.saveSlots(teamId, migratedSlots);
    } catch (error) {
      console.error("Error migrating slot data:", error);
    }
  }

  // Clear all slot data to resolve IndexedDB key conflicts
  async clearAllSlotData(): Promise<void> {
    await configStorage.clearSlotData();
  }
}

export const slotStorage = SlotStorageService.getInstance();
