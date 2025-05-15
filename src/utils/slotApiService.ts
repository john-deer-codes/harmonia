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

  // Fetch a single slot
  async fetchSlot(slotId: string): Promise<Slot | null> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/${slotId}`);

      if (!response.ok) {
        throw new Error(`Failed to fetch slot: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Error fetching slot ${slotId}:`, error);
      return null;
    }
  }

  // Update a single slot
  async updateSlot(slotId: string, slotData: Partial<Slot>): Promise<boolean> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/${slotId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(slotData),
      });

      if (!response.ok) {
        throw new Error(`Failed to update slot: ${response.statusText}`);
      }

      return true;
    } catch (error) {
      console.error(`Error updating slot ${slotId}:`, error);
      return false;
    }
  }

  // Delete a single slot
  async deleteSlot(slotId: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/${slotId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error(`Failed to delete slot: ${response.statusText}`);
      }

      return true;
    } catch (error) {
      console.error(`Error deleting slot ${slotId}:`, error);
      return false;
    }
  }

  // Create a new slot
  async createSlot(
    slotData: Omit<Slot, "id" | "createdAt" | "updatedAt">
  ): Promise<Slot | null> {
    try {
      const response = await fetch(`${this.API_BASE_URL}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          slots: [slotData],
          tags: [],
          config: {},
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to create slot: ${response.statusText}`);
      }

      const result = await response.json();
      return result.slots?.[0] || null;
    } catch (error) {
      console.error(`Error creating slot:`, error);
      return null;
    }
  }

  // Similar methods for tags
  async fetchTag(tagId: string): Promise<Tag | null> {
    try {
      const response = await fetch(
        `${this.API_BASE_URL.replace("slots", "tags")}/${tagId}`
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch tag: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Error fetching tag ${tagId}:`, error);
      return null;
    }
  }

  // Create a new tag
  async createTag(
    tagData: Omit<Tag, "id" | "createdAt" | "updatedAt">
  ): Promise<Tag | null> {
    try {
      const response = await fetch(
        `${this.API_BASE_URL.replace("slots", "tags")}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(tagData),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to create tag: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Error creating tag:`, error);
      return null;
    }
  }

  async updateTag(tagId: string, tagData: Partial<Tag>): Promise<boolean> {
    try {
      const response = await fetch(
        `${this.API_BASE_URL.replace("slots", "tags")}/${tagId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(tagData),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to update tag: ${response.statusText}`);
      }

      return true;
    } catch (error) {
      console.error(`Error updating tag ${tagId}:`, error);
      return false;
    }
  }

  async deleteTag(tagId: string): Promise<boolean> {
    try {
      const response = await fetch(
        `${this.API_BASE_URL.replace("slots", "tags")}/${tagId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to delete tag: ${response.statusText}`);
      }

      return true;
    } catch (error) {
      console.error(`Error deleting tag ${tagId}:`, error);
      return false;
    }
  }

  // Save configuration only
  async saveConfig(config: SlotManagerConfig): Promise<boolean> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/config`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(config),
      });

      if (!response.ok) {
        throw new Error(`Failed to save config: ${response.statusText}`);
      }

      return true;
    } catch (error) {
      console.error("Error saving config:", error);
      return false;
    }
  }
}

// Export a singleton instance
export const slotApiService = SlotApiService.getInstance();
