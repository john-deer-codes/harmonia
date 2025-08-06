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

  // Google Calendar integration
  googleEventId?: string;

  // Source identification
  eventSource?: 'app' | 'google_calendar' | 'user_calendar';
  isUserCalendarEvent?: boolean; // Quick flag to identify user's personal events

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

// --- Google Calendar Types and Slot Sync Types ---

// Google Calendar Event Attendee
export interface GoogleCalendarEventAttendee {
  id?: string;
  email?: string;
  displayName?: string;
  organizer?: boolean;
  self?: boolean;
  resource?: boolean;
  optional?: boolean;
  responseStatus?: "needsAction" | "declined" | "tentative" | "accepted";
  comment?: string;
  additionalGuests?: number;
}

// Google Calendar Event (full, with recurrence)
export interface GoogleCalendarEvent {
  kind: "calendar#event";
  etag: string;
  id: string;
  status: "confirmed" | "tentative" | "cancelled";
  htmlLink?: string;
  created: string; // ISO date
  updated: string; // ISO date
  summary?: string;
  description?: string;
  location?: string;
  colorId?: string;
  creator?: { email?: string; displayName?: string; self?: boolean };
  organizer?: { email?: string; displayName?: string; self?: boolean };
  start: { date?: string; dateTime?: string; timeZone?: string };
  end: { date?: string; dateTime?: string; timeZone?: string };
  endTimeUnspecified?: boolean;
  recurrence?: string[]; // RRULE, EXRULE, RDATE, EXDATE
  recurringEventId?: string;
  originalStartTime?: { date?: string; dateTime?: string; timeZone?: string };
  transparency?: "opaque" | "transparent";
  visibility?: "default" | "public" | "private" | "confidential";
  iCalUID?: string;
  sequence?: number;
  attendees?: GoogleCalendarEventAttendee[];
  attendeesOmitted?: boolean;
  extendedProperties?: {
    private?: Record<string, string>;
    shared?: Record<string, string>;
  };
  reminders?: {
    useDefault: boolean;
    overrides?: { method: string; minutes: number }[];
  };
  eventType?:
    | "default"
    | "focusTime"
    | "outOfOffice"
    | "workingLocation"
    | "birthday";
  [key: string]: any; // For any extra fields
}

// Sync result type
export interface SlotGoogleSyncResult {
  matchedSlots: Slot[];
  createdEvents: GoogleCalendarEvent[];
  updatedEvents: GoogleCalendarEvent[];
  unmatchedSlots: Slot[];
  unmatchedEvents: GoogleCalendarEvent[];
}

// Function signature for syncing
export async function syncSlotsWithGoogleCalendar(
  slots: Slot[],
  googleEvents: GoogleCalendarEvent[]
): Promise<SlotGoogleSyncResult> {
  // TODO: Implement sync logic
  return {
    matchedSlots: [],
    createdEvents: [],
    updatedEvents: [],
    unmatchedSlots: [],
    unmatchedEvents: [],
  };
}

// --- Slot <-> Google Calendar Conversion Helpers ---

/**
 * Convert a Slot to a GoogleCalendarEvent (for creation/upsert)
 * Handles both recurring and one-off slots
 */
export function slotToGoogleEvent(
  slot: Slot,
  calendarTimeZone: string
): Partial<GoogleCalendarEvent> {
  // Determine start/end time (assume 1 hour duration if not specified)
  let startDateTime: string;
  let endDateTime: string;
  if (slot.specificDate) {
    // One-off slot
    startDateTime = `${slot.specificDate}T${slot.startTime}:00`;
  } else {
    // Recurring slot: pick next occurrence as start
    // (for event creation, Google only needs the first instance)
    // We'll use the next occurrence of the slot's day from today
    const today = new Date();
    const targetDay = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ].indexOf(slot.day);
    const daysUntil = (targetDay - today.getDay() + 7) % 7;
    const nextDate = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + daysUntil
    );
    const [hour, minute] = slot.startTime.split(":").map(Number);
    nextDate.setHours(hour, minute, 0, 0);
    startDateTime = nextDate.toISOString().slice(0, 19); // YYYY-MM-DDTHH:MM:SS
  }
  // Default to 1 hour duration
  const end = new Date(startDateTime);
  end.setHours(end.getHours() + 1);
  endDateTime = end.toISOString().slice(0, 19);

  // Recurrence rule (if recurring)
  let recurrence: string[] | undefined = undefined;
  if (slot.isRecurring && !slot.specificDate) {
    // Map slot.day to BYDAY
    const byDayMap = {
      Sunday: "SU",
      Monday: "MO",
      Tuesday: "TU",
      Wednesday: "WE",
      Thursday: "TH",
      Friday: "FR",
      Saturday: "SA",
    };
    recurrence = [`RRULE:FREQ=WEEKLY;BYDAY=${byDayMap[slot.day]}`];
  }

  return {
    summary: `Slot: ${slot.day} ${slot.startTime}`,
    description: slot.status ? `Status: ${slot.status}` : undefined,
    start: { dateTime: startDateTime, timeZone: calendarTimeZone },
    end: { dateTime: endDateTime, timeZone: calendarTimeZone },
    recurrence,
    // Set a distinctive color for app-generated slots (Tangerine - colorId: 6)
    colorId: '6', // Warm orange/tangerine color to distinguish from regular calendar events
    // Optionally, add custom metadata in extendedProperties
    extendedProperties: {
      private: {
        slotId: slot.id,
        isRecurring: String(slot.isRecurring),
        ...(slot.tag ? { tag: slot.tag } : {}),
      },
    },
    // If updating, include the event id
    ...(slot.googleEventId ? { id: slot.googleEventId } : {}),
  };
}

/**
 * Convert a GoogleCalendarEvent to a Slot (best effort)
 * Handles both recurring and one-off events
 */
export function googleEventToSlot(event: GoogleCalendarEvent): Slot {
  // Check if this is an app-generated slot or a user calendar event
  const isAppSlot = event.extendedProperties?.private?.slotId || 
    (event.summary && event.summary.startsWith('Slot:'));
  
  // Determine if recurring - different logic for app slots vs user events
  let isRecurring: boolean;
  if (isAppSlot && event.extendedProperties?.private?.isRecurring) {
    // For app slots, use the stored isRecurring value
    isRecurring = event.extendedProperties.private.isRecurring === 'true';
  } else {
    // For user calendar events or app events without stored data,
    // detect based on Google Calendar properties
    isRecurring = !!(event.recurrence && event.recurrence.length > 0) || !!event.recurringEventId;
  }
  
  // Parse start time
  let day: Slot["day"] = "Monday";
  let startTime = "09:00";
  let specificDate: string | undefined = undefined;
  
  if (event.start?.dateTime) {
    const date = new Date(event.start.dateTime);
    day = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ][date.getDay()] as Slot["day"];
    startTime = date.toISOString().slice(11, 16); // HH:MM
    
    // For recurring events, don't set specificDate (they should be pattern-based)
    // For one-off events, set the specific date
    if (!isRecurring) {
      specificDate = date.toISOString().slice(0, 10); // YYYY-MM-DD
    }
  } else if (event.start?.date) {
    // All-day event
    if (!isRecurring) {
      specificDate = event.start.date;
    }
  }
  
  // For recurring events from Google Calendar that are app slots, 
  // use the stored slot ID, otherwise use the master event ID if available
  const slotId = event.extendedProperties?.private?.slotId || 
    (isRecurring && event.recurringEventId ? event.recurringEventId : event.id);
  
  return {
    id: slotId,
    day,
    startTime,
    tag: event.extendedProperties?.private?.tag,
    isRecurring,
    specificDate,
    status: event.status as Slot["status"],
    slotBehavior: undefined,
    evergreenPoolId: undefined,
    createdAt: event.created,
    updatedAt: event.updated,
    googleEventId: event.id,
    // Mark the event source
    eventSource: isAppSlot ? 'app' : 'user_calendar',
    isUserCalendarEvent: !isAppSlot,
  };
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
