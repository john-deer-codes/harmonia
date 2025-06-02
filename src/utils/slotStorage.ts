// utils/slotStorage.ts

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

// Main storage class
export class SlotStorageService {
  private static instance: SlotStorageService;
  private readonly BASE_KEY = "helm_app";
  private readonly USER_KEY = `${this.BASE_KEY}_current_user_id`;

  private constructor() {}

  static getInstance(): SlotStorageService {
    if (!SlotStorageService.instance) {
      SlotStorageService.instance = new SlotStorageService();
    }
    return SlotStorageService.instance;
  }

  // Set the current user ID
  setCurrentUserId(userId: string): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(this.USER_KEY, userId);
  }

  // Get the current user ID
  getCurrentUserId(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(this.USER_KEY);
  }

  // Generate namespaced keys for user data
  private getNamespacedKey(key: string): string {
    const userId = this.getCurrentUserId();
    if (!userId) {
      return `${this.BASE_KEY}_anonymous_${key}`;
    }
    return `${this.BASE_KEY}_${userId}_${key}`;
  }

  // Validate and clean slot data
  private validateSlot(slot: any): Slot | null {
    try {
      const now = new Date().toISOString();

      // Ensure required fields exist
      if (!slot.id || !slot.day || !slot.startTime) {
        console.warn("Invalid slot missing required fields:", slot);
        return null;
      }

      // Validate day
      const validDays = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ];
      if (!validDays.includes(slot.day)) {
        console.warn("Invalid day value:", slot.day);
        return null;
      }

      // Validate time format (HH:MM)
      const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
      if (!timeRegex.test(slot.startTime)) {
        console.warn("Invalid time format:", slot.startTime);
        return null;
      }

      // Validate specificDate format if provided (YYYY-MM-DD)
      if (slot.specificDate) {
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(slot.specificDate)) {
          console.warn("Invalid date format:", slot.specificDate);
          return null;
        }
      }

      return {
        id: slot.id,
        day: slot.day,
        startTime: slot.startTime,
        tag: slot.tag || undefined,
        isRecurring: slot.isRecurring !== false, // Default to true for backward compatibility
        specificDate: slot.specificDate || undefined,
        createdAt: slot.createdAt || now,
        updatedAt: now,
      };
    } catch (error) {
      console.error("Error validating slot:", error);
      return null;
    }
  }

  // Validate and clean tag data
  private validateTag(tag: any): Tag | null {
    try {
      const now = new Date().toISOString();

      if (!tag.id || !tag.name || !tag.color) {
        console.warn("Invalid tag missing required fields:", tag);
        return null;
      }

      // Validate color format (hex)
      const colorRegex = /^#[0-9A-F]{6}$/i;
      if (!colorRegex.test(tag.color)) {
        console.warn("Invalid color format:", tag.color);
        return null;
      }

      return {
        id: tag.id,
        name: tag.name.trim(),
        color: tag.color.toUpperCase(),
        createdAt: tag.createdAt || now,
        updatedAt: now,
      };
    } catch (error) {
      console.error("Error validating tag:", error);
      return null;
    }
  }

  // Save slots to localStorage with validation
  saveSlots(slots: Slot[]): void {
    if (typeof window === "undefined") return;

    try {
      const validSlots = slots
        .map((slot) => this.validateSlot(slot))
        .filter((slot): slot is Slot => slot !== null);

      localStorage.setItem(
        this.getNamespacedKey("slots"),
        JSON.stringify(validSlots)
      );
    } catch (error) {
      console.error("Error saving slots to localStorage:", error);
    }
  }

  // Get slots from localStorage with validation
  getSlots(): Slot[] {
    if (typeof window === "undefined") return [];

    try {
      const slotsJson = localStorage.getItem(this.getNamespacedKey("slots"));
      if (!slotsJson) return [];

      const slots = JSON.parse(slotsJson);
      if (!Array.isArray(slots)) return [];

      return slots
        .map((slot) => this.validateSlot(slot))
        .filter((slot): slot is Slot => slot !== null);
    } catch (error) {
      console.error("Error getting slots from localStorage:", error);
      return [];
    }
  }

  // Save tags to localStorage with validation
  saveTags(tags: Tag[]): void {
    if (typeof window === "undefined") return;

    try {
      const validTags = tags
        .map((tag) => this.validateTag(tag))
        .filter((tag): tag is Tag => tag !== null);

      localStorage.setItem(
        this.getNamespacedKey("tags"),
        JSON.stringify(validTags)
      );
    } catch (error) {
      console.error("Error saving tags to localStorage:", error);
    }
  }

  // Get tags from localStorage with validation
  getTags(): Tag[] {
    if (typeof window === "undefined") return [];

    try {
      const tagsJson = localStorage.getItem(this.getNamespacedKey("tags"));
      if (!tagsJson) return [];

      const tags = JSON.parse(tagsJson);
      if (!Array.isArray(tags)) return [];

      return tags
        .map((tag) => this.validateTag(tag))
        .filter((tag): tag is Tag => tag !== null);
    } catch (error) {
      console.error("Error getting tags from localStorage:", error);
      return [];
    }
  }

  // Save config to localStorage
  saveConfig(config: SlotManagerConfig): void {
    if (typeof window === "undefined") return;

    try {
      // Validate config
      const validConfig: SlotManagerConfig = {
        timezone: config.timezone || "America > New York",
        naturalPosting: Boolean(config.naturalPosting),
      };

      localStorage.setItem(
        this.getNamespacedKey("config"),
        JSON.stringify(validConfig)
      );
    } catch (error) {
      console.error("Error saving config to localStorage:", error);
    }
  }

  // Get config from localStorage
  getConfig(): SlotManagerConfig {
    if (typeof window === "undefined") {
      return { timezone: "America > New York", naturalPosting: false };
    }

    try {
      const configJson = localStorage.getItem(this.getNamespacedKey("config"));
      if (!configJson) {
        return { timezone: "America > New York", naturalPosting: false };
      }

      const config = JSON.parse(configJson);
      return {
        timezone: config.timezone || "America > New York",
        naturalPosting: Boolean(config.naturalPosting),
      };
    } catch (error) {
      console.error("Error getting config from localStorage:", error);
      return { timezone: "America > New York", naturalPosting: false };
    }
  }

  // Save everything at once with validation
  saveAll(data: SlotManagerData): void {
    this.saveSlots(data.slots);
    this.saveTags(data.tags);
    this.saveConfig(data.config);
  }

  // Get everything at once
  getAll(): SlotManagerData {
    return {
      slots: this.getSlots(),
      tags: this.getTags(),
      config: this.getConfig(),
    };
  }

  // Clear all data for current user
  clearAll(): void {
    if (typeof window === "undefined") return;

    try {
      localStorage.removeItem(this.getNamespacedKey("slots"));
      localStorage.removeItem(this.getNamespacedKey("tags"));
      localStorage.removeItem(this.getNamespacedKey("config"));
    } catch (error) {
      console.error("Error clearing localStorage:", error);
    }
  }

  // Migrate old data format to new format
  migrateData(): void {
    try {
      const slots = this.getSlots();
      const migratedSlots = slots.map((slot) => ({
        ...slot,
        isRecurring: slot.isRecurring !== false, // Default to true if undefined
        specificDate: slot.specificDate || undefined,
      }));

      this.saveSlots(migratedSlots);
    } catch (error) {
      console.error("Error migrating slot data:", error);
    }
  }
}

// Export a singleton instance
export const slotStorage = SlotStorageService.getInstance();
