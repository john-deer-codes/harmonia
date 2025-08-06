// /utils/configStorage.ts

import Dexie, { Table } from "dexie";
import { Slot, Tag, SlotManagerConfig } from "./slotStorage";
import {
  DaySlotConfig,
  SlotType,
} from "@/components/calendar/hooks/useSlotTypes";

// ===================== INTERFACES =====================

// User preferences interfaces
export interface UserPreferences {
  selectedTeam?: string;
  isMetadataTabVisible?: boolean;
  isSidebarVisible?: boolean;
  sidebarCollapsed?: boolean;
}

// Collapsible sections interface
export interface CollapsibleSections {
  [sectionId: string]: boolean; // true = collapsed, false = expanded
}

// Onboarding state
export interface OnboardingPreferences {
  emailNotifications: boolean;
  contentTypes: ("tweets" | "threads" | "scheduled")[];
  timezone: string;
}

export interface OnboardingState {
  currentStep: string;
  email?: string;
  isEmailVerified: boolean;
  walletAddress?: string;
  preferences: OnboardingPreferences;
}

// ===================== DATABASE SCHEMA =====================

// Database table interfaces
interface DBSlot extends Slot {
  userId: string;
  teamId: string;
}

interface DBTag extends Tag {
  userId: string;
  teamId: string;
}

interface DBSlotManagerConfig extends SlotManagerConfig {
  userId: string;
  teamId: string;
  id: string; // Always "default"
}

interface DBUserPreferences extends UserPreferences {
  userId: string;
  id: string; // Always "default"
}

interface DBCollapsibleSections {
  userId: string;
  id: string; // Always "default"
  sections: CollapsibleSections;
}

interface DBSlotType extends SlotType {
  userId: string;
  teamId: string;
}

interface DBDaySlotConfig extends DaySlotConfig {
  userId: string;
  teamId: string;
  id: string; // dayOfWeek as string
}

interface DBOnboardingState extends OnboardingState {
  userId: string;
  id: string; // Always "default"
}

interface DBCurrentUser {
  id: string; // Always "current"
  userId: string;
}

// ===================== DEXIE DATABASE CLASS =====================

class ConfigDatabase extends Dexie {
  // Slot management tables
  slots!: Table<DBSlot>;
  tags!: Table<DBTag>;
  slotManagerConfigs!: Table<DBSlotManagerConfig>;

  // User preferences tables
  userPreferences!: Table<DBUserPreferences>;
  collapsibleSections!: Table<DBCollapsibleSections>;

  // Calendar slot types tables
  slotTypes!: Table<DBSlotType>;
  daySlotConfigs!: Table<DBDaySlotConfig>;

  // Onboarding table
  onboardingStates!: Table<DBOnboardingState>;

  // Current user table
  currentUser!: Table<DBCurrentUser>;

  constructor() {
    // super("HelmConfigDatabase");
    super("HelmConfigDatabase");

    this.version(3).stores({
      // Slot management
      slots: "++id, userId, teamId, day, startTime, isRecurring, specificDate",
      tags: "++id, userId, teamId, name, color",
      slotManagerConfigs: "++id, userId, teamId",

      // User preferences
      userPreferences: "++id, userId, [id+userId]",
      collapsibleSections: "++id, userId, [id+userId]",

      // Calendar slot types
      slotTypes: "++id, userId, teamId, name",
      daySlotConfigs: "++id, userId, teamId, dayOfWeek",

      // Onboarding
      onboardingStates: "++id, userId",

      // Current user
      currentUser: "++id",
    });

    // Version 4: Fix team-aware slot/tag storage with proper key handling
    this.version(4).stores({
      // Slot management - use original IDs combined with userId+teamId for uniqueness
      slots:
        "[id+userId+teamId], userId, teamId, day, startTime, isRecurring, specificDate",
      tags: "[id+userId+teamId], userId, teamId, name, color",
      slotManagerConfigs: "[id+userId+teamId], userId, teamId",

      // User preferences
      userPreferences: "++id, userId, [id+userId]",
      collapsibleSections: "++id, userId, [id+userId]",

      // Calendar slot types
      slotTypes: "[id+userId+teamId], userId, teamId, name",
      daySlotConfigs: "[id+userId+teamId], userId, teamId, dayOfWeek",

      // Onboarding
      onboardingStates: "++id, userId",

      // Current user
      currentUser: "++id",
    });
  }
}

// ===================== MAIN SERVICE CLASS =====================

export class ConfigStorageService {
  private static instance: ConfigStorageService;
  private db: ConfigDatabase;

  private constructor() {
    this.db = new ConfigDatabase();
  }

  // Clear slot data to resolve key conflicts (call this manually if needed)
  async clearSlotData(): Promise<void> {
    try {
      console.log("Clearing slot data to resolve conflicts...");
      await this.db.slots.clear();
      await this.db.tags.clear();
      await this.db.slotManagerConfigs.clear();
      console.log("Slot data cleared successfully");
    } catch (error) {
      console.error("Error clearing slot data:", error);
      throw error;
    }
  }

  static getInstance(): ConfigStorageService {
    if (!ConfigStorageService.instance) {
      ConfigStorageService.instance = new ConfigStorageService();
    }
    return ConfigStorageService.instance;
  }

  // ===================== USER MANAGEMENT =====================

  async getCurrentUserId(): Promise<string | null> {
    try {
      const currentUser = await this.db.currentUser.get("current");
      return currentUser?.userId || null;
    } catch (error) {
      console.error("Error getting current user ID:", error);
      return null;
    }
  }

  async setCurrentUserId(userId: string): Promise<void> {
    try {
      await this.db.currentUser.put({ id: "current", userId });
    } catch (error) {
      console.error("Error setting current user ID:", error);
    }
  }

  async ensureUserLoggedIn(): Promise<string> {
    const userId = await this.getCurrentUserId();
    if (!userId) {
      throw new Error("No user ID found. User must be logged in.");
    }
    return userId;
  }

  // ===================== SLOT MANAGEMENT =====================

  async saveSlots(teamId: string, slots: Slot[]): Promise<void> {
    try {
      const userId = await this.ensureUserLoggedIn();
      console.log("💾 [TRACE] configStorage.saveSlots - saving slots:", slots, "for userId:", userId, "teamId:", teamId);
      const validSlots = slots
        .map((slot) => this.validateSlot(slot))
        .filter((slot): slot is Slot => slot !== null);
      console.log("💾 [TRACE] configStorage.saveSlots - valid slots after validation:", validSlots);
      const dbSlots: DBSlot[] = validSlots.map((slot) => ({
        ...slot,
        userId,
        teamId,
      }));
      await this.db.transaction("rw", this.db.slots, async () => {
        // Delete existing slots for this team
        await this.db.slots.where({ userId, teamId }).delete();
        // Use bulkPut to handle potential duplicate keys
        await this.db.slots.bulkPut(dbSlots);
      });
      console.log("💾 [TRACE] configStorage.saveSlots - successfully saved slots");
    } catch (error) {
      console.error("Error saving slots:", error);
      throw error; // Re-throw to handle in calling code
    }
  }

  async getSlots(teamId: string): Promise<Slot[]> {
    try {
      const userId = await this.ensureUserLoggedIn();
      console.log("🔍 [TRACE] configStorage.getSlots - userId:", userId, "teamId:", teamId);
      const dbSlots = await this.db.slots.where({ userId, teamId }).toArray();
      console.log("🔍 [TRACE] configStorage.getSlots - found slots:", dbSlots);
      return dbSlots;
    } catch (error) {
      console.error("Error getting slots:", error);
      return [];
    }
  }

  async saveTags(teamId: string, tags: Tag[]): Promise<void> {
    try {
      const userId = await this.ensureUserLoggedIn();
      const validTags = tags
        .map((tag) => this.validateTag(tag))
        .filter((tag): tag is Tag => tag !== null);
      const dbTags: DBTag[] = validTags.map((tag) => ({
        ...tag,
        userId,
        teamId,
      }));
      await this.db.transaction("rw", this.db.tags, async () => {
        // Delete existing tags for this team
        await this.db.tags.where({ userId, teamId }).delete();
        // Use bulkPut to handle potential duplicate keys
        await this.db.tags.bulkPut(dbTags);
      });
    } catch (error) {
      console.error("Error saving tags:", error);
      throw error; // Re-throw to handle in calling code
    }
  }

  async getTags(teamId: string): Promise<Tag[]> {
    try {
      const userId = await this.ensureUserLoggedIn();
      const dbTags = await this.db.tags.where({ userId, teamId }).toArray();
      return dbTags;
    } catch (error) {
      console.error("Error getting tags:", error);
      return [];
    }
  }

  async saveSlotManagerConfig(
    teamId: string,
    config: SlotManagerConfig
  ): Promise<void> {
    try {
      const userId = await this.ensureUserLoggedIn();
      const dbConfig: DBSlotManagerConfig = {
        ...config,
        userId,
        teamId,
        id: "default",
      };
      await this.db.slotManagerConfigs.put(dbConfig);
    } catch (error) {
      console.error("Error saving slot manager config:", error);
    }
  }

  async getSlotManagerConfig(teamId: string): Promise<SlotManagerConfig> {
    try {
      const userId = await this.ensureUserLoggedIn();
      const dbConfig = await this.db.slotManagerConfigs.get({
        userId,
        teamId,
        id: "default",
      });
      if (!dbConfig) {
        return { timezone: "America > New York", naturalPosting: false };
      }
      return dbConfig;
    } catch (error) {
      console.error("Error getting slot manager config:", error);
      return { timezone: "America > New York", naturalPosting: false };
    }
  }

  // ===================== USER PREFERENCES =====================

  async setSelectedTeam(teamId: string): Promise<void> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) {
        // If no user is logged in, just return without saving
        // This prevents errors when components load before user data is available
        return;
      }

      const existing = await this.db.userPreferences
        .where({ id: "default", userId })
        .first();

      await this.db.userPreferences.put({
        id: "default",
        userId,
        selectedTeam: teamId,
        isMetadataTabVisible: existing?.isMetadataTabVisible,
        isSidebarVisible: existing?.isSidebarVisible,
        sidebarCollapsed: existing?.sidebarCollapsed,
      });
    } catch (error) {
      console.error("Error saving selected team:", error);
    }
  }

  async getSelectedTeam(): Promise<string | null> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return null;

      const prefs = await this.db.userPreferences
        .where({ id: "default", userId })
        .first();
      return prefs?.selectedTeam || null;
    } catch (error) {
      console.error("Error getting selected team:", error);
      return null;
    }
  }

  async setMetadataTabVisible(isVisible: boolean): Promise<void> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) {
        // If no user is logged in, just return without saving
        // This prevents errors when components load before user data is available
        return;
      }

      const existing = await this.db.userPreferences
        .where({ id: "default", userId })
        .first();

      await this.db.userPreferences.put({
        id: "default",
        userId,
        selectedTeam: existing?.selectedTeam,
        isMetadataTabVisible: isVisible,
        isSidebarVisible: existing?.isSidebarVisible,
        sidebarCollapsed: existing?.sidebarCollapsed,
      });
    } catch (error) {
      console.error("Error saving metadata tab visibility:", error);
    }
  }

  async getMetadataTabVisible(): Promise<boolean> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return false;

      const prefs = await this.db.userPreferences
        .where({ id: "default", userId })
        .first();
      return prefs?.isMetadataTabVisible === true;
    } catch (error) {
      console.error("Error getting metadata tab visibility:", error);
      return false;
    }
  }

  async setSidebarVisible(isVisible: boolean): Promise<void> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) {
        // If no user is logged in, just return without saving
        // This prevents errors when the sidebar loads before user data is available
        return;
      }

      const existing = await this.db.userPreferences
        .where({ id: "default", userId })
        .first();

      await this.db.userPreferences.put({
        id: "default",
        userId,
        selectedTeam: existing?.selectedTeam,
        isMetadataTabVisible: existing?.isMetadataTabVisible,
        isSidebarVisible: isVisible,
        sidebarCollapsed: existing?.sidebarCollapsed,
      });
    } catch (error) {
      console.error("Error saving sidebar visibility:", error);
    }
  }

  async getSidebarVisible(): Promise<boolean> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return true; // Default to visible

      const prefs = await this.db.userPreferences
        .where({ id: "default", userId })
        .first();
      return prefs?.isSidebarVisible !== false; // Default to true if undefined
    } catch (error) {
      console.error("Error getting sidebar visibility:", error);
      return true;
    }
  }

  async setSidebarCollapsed(collapsed: boolean): Promise<void> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) {
        // If no user is logged in, just return without saving
        // This prevents errors when the sidebar loads before user data is available
        return;
      }

      const existing = await this.db.userPreferences
        .where({ id: "default", userId })
        .first();

      await this.db.userPreferences.put({
        id: "default",
        userId,
        selectedTeam: existing?.selectedTeam,
        isMetadataTabVisible: existing?.isMetadataTabVisible,
        isSidebarVisible: existing?.isSidebarVisible,
        sidebarCollapsed: collapsed,
      });
    } catch (error) {
      console.error("Error saving sidebar collapsed state:", error);
    }
  }

  async getSidebarCollapsed(): Promise<boolean> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return false;

      const prefs = await this.db.userPreferences
        .where({ id: "default", userId })
        .first();
      return prefs?.sidebarCollapsed === true;
    } catch (error) {
      console.error("Error getting sidebar collapsed state:", error);
      return false;
    }
  }

  // ===================== COLLAPSIBLE SECTIONS =====================

  async getAllCollapsibleSections(): Promise<CollapsibleSections> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return {};

      const data = await this.db.collapsibleSections
        .where({ id: "default", userId })
        .first();
      return data?.sections || {};
    } catch (error) {
      console.error("Error getting collapsible sections:", error);
      return {};
    }
  }

  async getSectionExpanded(
    sectionId: string,
    defaultExpanded: boolean
  ): Promise<boolean> {
    const sections = await this.getAllCollapsibleSections();
    return sections.hasOwnProperty(sectionId)
      ? !sections[sectionId]
      : defaultExpanded;
  }

  async setSectionExpanded(
    sectionId: string,
    expanded: boolean
  ): Promise<void> {
    try {
      const userId = await this.ensureUserLoggedIn();
      const sections = await this.getAllCollapsibleSections();
      sections[sectionId] = !expanded; // Store as collapsed (inverse of expanded)

      await this.db.collapsibleSections.put({
        id: "default",
        userId,
        sections,
      });
    } catch (error) {
      console.error("Error saving collapsible section:", error);
    }
  }

  // ===================== SLOT TYPES (CALENDAR) =====================

  async saveSlotTypes(teamId: string, slotTypes: SlotType[]): Promise<void> {
    try {
      const userId = await this.ensureUserLoggedIn();
      const dbSlotTypes: DBSlotType[] = slotTypes.map((type) => ({
        ...type,
        userId,
        teamId,
      }));
      await this.db.transaction("rw", this.db.slotTypes, async () => {
        await this.db.slotTypes.where({ userId, teamId }).delete();
        await this.db.slotTypes.bulkPut(dbSlotTypes);
      });
    } catch (error) {
      console.error("Error saving slot types:", error);
      // If there's still a key conflict, try clearing and retrying
      if (
        error &&
        typeof error === "object" &&
        "name" in error &&
        error.name === "BulkError"
      ) {
        try {
          console.log(
            "Attempting to recover from BulkError by clearing slotTypes..."
          );
          const userId = await this.ensureUserLoggedIn();
          await this.db.slotTypes.where({ userId, teamId }).delete();
          const dbSlotTypes: DBSlotType[] = slotTypes.map((type) => ({
            ...type,
            userId,
            teamId,
          }));
          await this.db.slotTypes.bulkPut(dbSlotTypes);
          console.log("Successfully recovered from BulkError");
        } catch (retryError) {
          console.error("Failed to recover from BulkError:", retryError);
        }
      }
    }
  }

  async getSlotTypes(teamId: string): Promise<SlotType[]> {
    try {
      const userId = await this.ensureUserLoggedIn();
      const dbSlotTypes = await this.db.slotTypes
        .where({ userId, teamId })
        .toArray();
      if (dbSlotTypes.length === 0) {
        return this.getDefaultSlotTypes();
      }
      return dbSlotTypes;
    } catch (error) {
      console.error("Error getting slot types:", error);
      return this.getDefaultSlotTypes();
    }
  }

  async saveDaySlotConfigs(
    teamId: string,
    dayConfigs: DaySlotConfig[]
  ): Promise<void> {
    try {
      const userId = await this.ensureUserLoggedIn();
      const dbDayConfigs: DBDaySlotConfig[] = dayConfigs.map((config) => ({
        ...config,
        userId,
        teamId,
        id: config.dayOfWeek.toString(),
      }));
      await this.db.transaction("rw", this.db.daySlotConfigs, async () => {
        await this.db.daySlotConfigs.where({ userId, teamId }).delete();
        await this.db.daySlotConfigs.bulkPut(dbDayConfigs);
      });
    } catch (error) {
      console.error("Error saving day slot configs:", error);
      // If there's still a key conflict, try clearing and retrying
      if (
        error &&
        typeof error === "object" &&
        "name" in error &&
        error.name === "BulkError"
      ) {
        try {
          console.log(
            "Attempting to recover from BulkError by clearing daySlotConfigs..."
          );
          const userId = await this.ensureUserLoggedIn();
          await this.db.daySlotConfigs.where({ userId, teamId }).delete();
          const dbDayConfigs: DBDaySlotConfig[] = dayConfigs.map((config) => ({
            ...config,
            userId,
            teamId,
            id: config.dayOfWeek.toString(),
          }));
          await this.db.daySlotConfigs.bulkPut(dbDayConfigs);
          console.log("Successfully recovered from BulkError");
        } catch (retryError) {
          console.error("Failed to recover from BulkError:", retryError);
        }
      }
    }
  }

  async getDaySlotConfigs(teamId: string): Promise<DaySlotConfig[]> {
    try {
      const userId = await this.ensureUserLoggedIn();
      const dbDayConfigs = await this.db.daySlotConfigs
        .where({ userId, teamId })
        .toArray();
      if (dbDayConfigs.length === 0) {
        return Array.from({ length: 7 }, (_, i) => ({
          dayOfWeek: i,
          slotTypes: [],
        }));
      }
      return dbDayConfigs.map(
        ({ userId: _, teamId: __, id: ___, ...config }) => config
      );
    } catch (error) {
      console.error("Error getting day slot configs:", error);
      return Array.from({ length: 7 }, (_, i) => ({
        dayOfWeek: i,
        slotTypes: [],
      }));
    }
  }

  // ===================== ONBOARDING STATE =====================

  async saveOnboardingState(state: OnboardingState): Promise<void> {
    try {
      const userId = await this.ensureUserLoggedIn();

      await this.db.onboardingStates.put({
        id: "default",
        userId,
        ...state,
      });
    } catch (error) {
      console.error("Error saving onboarding state:", error);
    }
  }

  async getOnboardingState(): Promise<OnboardingState | null> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return null;

      const data = await this.db.onboardingStates
        .where({ id: "default", userId })
        .first();
      if (!data) return null;

      const { userId: _, id: __, ...state } = data;
      return state;
    } catch (error) {
      console.error("Error getting onboarding state:", error);
      return null;
    }
  }

  async clearOnboardingState(): Promise<void> {
    try {
      const userId = await this.ensureUserLoggedIn();
      await this.db.onboardingStates.where({ id: "default", userId }).delete();
    } catch (error) {
      console.error("Error clearing onboarding state:", error);
    }
  }

  // ===================== UTILITY METHODS =====================

  async clearAllUserData(): Promise<void> {
    try {
      const userId = await this.getCurrentUserId();
      if (!userId) return;

      await this.db.transaction(
        "rw",
        [
          this.db.slots,
          this.db.tags,
          this.db.slotManagerConfigs,
          this.db.userPreferences,
          this.db.collapsibleSections,
          this.db.slotTypes,
          this.db.daySlotConfigs,
          this.db.onboardingStates,
          this.db.currentUser,
        ],
        async () => {
          await this.db.slots.where("userId").equals(userId).delete();
          await this.db.tags.where("userId").equals(userId).delete();
          await this.db.slotManagerConfigs
            .where("userId")
            .equals(userId)
            .delete();
          await this.db.userPreferences.where("userId").equals(userId).delete();
          await this.db.collapsibleSections
            .where("userId")
            .equals(userId)
            .delete();
          await this.db.slotTypes.where("userId").equals(userId).delete();
          await this.db.daySlotConfigs.where("userId").equals(userId).delete();
          await this.db.onboardingStates
            .where("userId")
            .equals(userId)
            .delete();
          await this.db.currentUser.where("id").equals("current").delete();
        }
      );
    } catch (error) {
      console.error("Error clearing all user data:", error);
    }
  }

  // ===================== VALIDATION HELPERS =====================

  private validateSlot(slot: any): Slot | null {
    try {
      const now = new Date().toISOString();

      if (!slot.id || !slot.day || !slot.startTime) {
        console.warn("Invalid slot missing required fields:", slot);
        return null;
      }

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

      const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
      if (!timeRegex.test(slot.startTime)) {
        console.warn("Invalid time format:", slot.startTime);
        return null;
      }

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
        isRecurring: slot.isRecurring !== false,
        specificDate: slot.specificDate || undefined,
        createdAt: slot.createdAt || now,
        updatedAt: now,
      };
    } catch (error) {
      console.error("Error validating slot:", error);
      return null;
    }
  }

  private validateTag(tag: any): Tag | null {
    try {
      const now = new Date().toISOString();

      if (!tag.id || !tag.name || !tag.color) {
        console.warn("Invalid tag missing required fields:", tag);
        return null;
      }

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

  private getDefaultSlotTypes(): SlotType[] {
    return [
      { id: "tweet", name: "Tweet", color: "#1D9BF0" },
      { id: "thread", name: "Thread", color: "#7856FF" },
      { id: "motivation", name: "Motivation", color: "#F91880" },
      { id: "news", name: "News", color: "#FFD400" },
      { id: "educational", name: "Educational", color: "#00BA7C" },
    ];
  }
}

// Export singleton instance
export const configStorage = ConfigStorageService.getInstance();
