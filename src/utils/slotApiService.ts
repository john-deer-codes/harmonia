// utils/slotApiService.ts
import { Slot, Tag, SlotManagerConfig } from "./slotStorage";

// Complete data structure to save
export interface SlotManagerData {
  slots: Slot[];
  tags: Tag[];
  config: SlotManagerConfig;
}

export class SlotApiService {
  private static instance: SlotApiService;
  private readonly API_BASE_URL = "/api/slots";

  private constructor() {}

  static getInstance(): SlotApiService {
    if (!SlotApiService.instance) {
      SlotApiService.instance = new SlotApiService();
    }
    return SlotApiService.instance;
  }

  /**
   * Prepare data for API submission to ensure all required fields are present
   */
  private prepareDataForSubmission(data: SlotManagerData): SlotManagerData {
    const now = new Date().toISOString();

    // Ensure all slots have createdAt and updatedAt
    const preparedSlots = data.slots.map((slot) => ({
      ...slot,
      createdAt: slot.createdAt || now,
      updatedAt: now,
    }));

    // Ensure all tags have createdAt and updatedAt
    const preparedTags = data.tags.map((tag) => ({
      ...tag,
      createdAt: tag.createdAt || now,
      updatedAt: now,
    }));

    return {
      slots: preparedSlots,
      tags: preparedTags,
      config: data.config,
    };
  }

  // Fetch all slot data from the server
  async fetchSlotData(): Promise<SlotManagerData | null> {
    try {
      const response = await fetch(`${this.API_BASE_URL}`);

      if (!response.ok) {
        throw new Error(`Failed to fetch slot data: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error("Error fetching slot data:", error);
      return null;
    }
  }

  // Save all slot data to the server
  async saveSlotData(data: SlotManagerData): Promise<boolean> {
    try {
      // Prepare data with all required fields
      const preparedData = this.prepareDataForSubmission(data);

      const response = await fetch(`${this.API_BASE_URL}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(preparedData),
      });

      if (!response.ok) {
        throw new Error(`Failed to save slot data: ${response.statusText}`);
      }

      return true;
    } catch (error) {
      console.error("Error saving slot data:", error);
      return false;
    }
  }
}

// Export a singleton instance
export const slotApiService = SlotApiService.getInstance();
