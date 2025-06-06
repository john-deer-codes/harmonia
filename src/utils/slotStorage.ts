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

  // Save slots to IndexedDB with validation
  async saveSlots(slots: Slot[]): Promise<void> {
    await configStorage.saveSlots(slots);
  }

  // Get slots from IndexedDB with validation
  async getSlots(): Promise<Slot[]> {
    return await configStorage.getSlots();
  }

  // Save tags to IndexedDB with validation
  async saveTags(tags: Tag[]): Promise<void> {
    await configStorage.saveTags(tags);
  }

  // Get tags from IndexedDB with validation
  async getTags(): Promise<Tag[]> {
    return await configStorage.getTags();
  }

  // Save config to IndexedDB
  async saveConfig(config: SlotManagerConfig): Promise<void> {
    await configStorage.saveSlotManagerConfig(config);
  }

  // Get config from IndexedDB
  async getConfig(): Promise<SlotManagerConfig> {
    return await configStorage.getSlotManagerConfig();
  }

  // Save everything at once with validation
  async saveAll(data: SlotManagerData): Promise<void> {
    await Promise.all([
      this.saveSlots(data.slots),
      this.saveTags(data.tags),
      this.saveConfig(data.config),
    ]);
  }

  // Get everything at once
  async getAll(): Promise<SlotManagerData> {
    const [slots, tags, config] = await Promise.all([
      this.getSlots(),
      this.getTags(),
      this.getConfig(),
    ]);

    return { slots, tags, config };
  }

  // Clear all data for current user
  async clearAll(): Promise<void> {
    const userId = await this.getCurrentUserId();
    if (!userId) return;

    await Promise.all([
      configStorage.saveSlots([]),
      configStorage.saveTags([]),
      configStorage.saveSlotManagerConfig({
        timezone: "America > New York",
        naturalPosting: false,
      }),
    ]);
  }

  // Migrate old data format to new format
  async migrateData(): Promise<void> {
    try {
      const slots = await this.getSlots();
      const migratedSlots = slots.map((slot) => ({
        ...slot,
        isRecurring: slot.isRecurring !== false,
        specificDate: slot.specificDate || undefined,
      }));

      await this.saveSlots(migratedSlots);
    } catch (error) {
      console.error("Error migrating slot data:", error);
    }
  }
}

export const slotStorage = SlotStorageService.getInstance();
