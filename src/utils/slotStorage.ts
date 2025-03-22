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
  startTime: string;
  tag?: string;
  isRecurring: boolean;
  specificDate?: string; // For one-off slots
  createdAt?: string;
  updatedAt?: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SlotManagerConfig {
  timezone: string;
  naturalPosting: boolean;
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
      // Fall back to a non-user-specific key if no user is logged in
      return `${this.BASE_KEY}_anonymous_${key}`;
    }
    return `${this.BASE_KEY}_${userId}_${key}`;
  }

  // Save slots to localStorage
  saveSlots(slots: Slot[]): void {
    if (typeof window === "undefined") return;

    // Ensure all slots have timestamp fields
    const now = new Date().toISOString();
    const slotsWithTimestamps = slots.map((slot) => ({
      ...slot,
      createdAt: slot.createdAt || now,
      updatedAt: now,
    }));

    try {
      localStorage.setItem(
        this.getNamespacedKey("slots"),
        JSON.stringify(slotsWithTimestamps)
      );
    } catch (error) {
      console.error("Error saving slots to localStorage:", error);
    }
  }

  // Get slots from localStorage
  getSlots(): Slot[] {
    if (typeof window === "undefined") return [];
    try {
      const slots = localStorage.getItem(this.getNamespacedKey("slots"));
      return slots ? JSON.parse(slots) : [];
    } catch (error) {
      console.error("Error getting slots from localStorage:", error);
      return [];
    }
  }

  // Save tags to localStorage
  saveTags(tags: Tag[]): void {
    if (typeof window === "undefined") return;

    // Ensure all tags have timestamp fields
    const now = new Date().toISOString();
    const tagsWithTimestamps = tags.map((tag) => ({
      ...tag,
      createdAt: tag.createdAt || now,
      updatedAt: now,
    }));

    try {
      localStorage.setItem(
        this.getNamespacedKey("tags"),
        JSON.stringify(tagsWithTimestamps)
      );
    } catch (error) {
      console.error("Error saving tags to localStorage:", error);
    }
  }

  // Get tags from localStorage
  getTags(): Tag[] {
    if (typeof window === "undefined") return [];
    try {
      const tags = localStorage.getItem(this.getNamespacedKey("tags"));
      return tags ? JSON.parse(tags) : [];
    } catch (error) {
      console.error("Error getting tags from localStorage:", error);
      return [];
    }
  }

  // Save config to localStorage
  saveConfig(config: SlotManagerConfig): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(
        this.getNamespacedKey("config"),
        JSON.stringify(config)
      );
    } catch (error) {
      console.error("Error saving config to localStorage:", error);
    }
  }

  // Get config from localStorage
  getConfig(): SlotManagerConfig {
    if (typeof window === "undefined")
      return { timezone: "", naturalPosting: false };

    try {
      const config = localStorage.getItem(this.getNamespacedKey("config"));
      return config
        ? JSON.parse(config)
        : { timezone: "", naturalPosting: false };
    } catch (error) {
      console.error("Error getting config from localStorage:", error);
      return { timezone: "", naturalPosting: false };
    }
  }

  // Save everything at once
  saveAll(data: {
    slots: Slot[];
    tags: Tag[];
    config: SlotManagerConfig;
  }): void {
    this.saveSlots(data.slots);
    this.saveTags(data.tags);
    this.saveConfig(data.config);
  }
}

// Export a singleton instance
export const slotStorage = SlotStorageService.getInstance();
