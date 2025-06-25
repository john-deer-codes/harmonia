// utils/slotApiService.ts
import { Slot, Tag, SlotManagerConfig, SlotManagerData } from "./slotStorage";

export class SlotApiService {
  private static instance: SlotApiService;
  private readonly API_BASE_URL = "/api/users/slots";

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

    // Ensure all slots have required fields and proper structure
    const preparedSlots = data.slots.map((slot) => ({
      id: slot.id,
      day: slot.day,
      startTime: slot.startTime,
      tag: slot.tag || undefined,
      isRecurring: slot.isRecurring !== false, // Default to true
      specificDate: slot.specificDate
        ? slot.specificDate.includes("T")
          ? slot.specificDate.split("T")[0]
          : slot.specificDate
        : undefined,
      createdAt: slot.createdAt || now,
      updatedAt: now,
    }));

    // Ensure all tags have required fields
    const preparedTags = data.tags.map((tag) => ({
      id: tag.id,
      name: tag.name.trim(),
      color: tag.color.toUpperCase(),
      createdAt: tag.createdAt || now,
      updatedAt: now,
    }));

    // Ensure config has proper structure
    const preparedConfig: SlotManagerConfig = {
      timezone: data.config.timezone || "America > New York",
      naturalPosting: Boolean(data.config.naturalPosting),
    };

    return {
      slots: preparedSlots,
      tags: preparedTags,
      config: preparedConfig,
    };
  }

  /**
   * Validates and formats a single slot object from the API
   */
  private _validateAndFormatSlot(slot: any): Slot | null {
    if (!slot || typeof slot !== "object") {
      return null;
    }

    const validatedSlot: Slot = {
      id: slot.id || "",
      day: slot.day || "Monday",
      startTime: slot.startTime || "09:00",
      tag: slot.tagId || undefined,
      isRecurring: slot.isRecurring !== false,
      specificDate: slot.specificDate
        ? slot.specificDate.includes("T")
          ? slot.specificDate.split("T")[0]
          : slot.specificDate
        : undefined,
      createdAt: slot.createdAt || new Date().toISOString(),
      updatedAt: slot.updatedAt || new Date().toISOString(),
      status: slot.status,
    };

    if (validatedSlot.id && validatedSlot.day && validatedSlot.startTime) {
      return validatedSlot;
    }

    return null;
  }

  /**
   * Validate response data from API
   */
  private validateResponseData(data: any): SlotManagerData | null {
    try {
      if (!data || typeof data !== "object") {
        console.error("Invalid response data structure");
        return null;
      }

      // Validate slots array
      const slots = Array.isArray(data.slots) ? data.slots : [];
      const validSlots: Slot[] = slots
        .map((slot: any) => this._validateAndFormatSlot(slot))
        .filter((s: Slot | null): s is Slot => s !== null);

      // Validate tags array
      const tags = Array.isArray(data.tags) ? data.tags : [];
      const validTags: Tag[] = tags
        .filter((tag: Tag) => tag && typeof tag === "object")
        .map((tag: Tag) => ({
          id: tag.id || "",
          name: tag.name || "Untitled",
          color: tag.color || "#1D9BF0",
          createdAt: tag.createdAt || new Date().toISOString(),
          updatedAt: tag.updatedAt || new Date().toISOString(),
        }))
        .filter((tag: Tag) => tag.id && tag.name && tag.color);

      // Validate config
      const config: SlotManagerConfig = {
        timezone: data.config?.timezone || "America > New York",
        naturalPosting: Boolean(data.config?.naturalPosting),
      };

      return {
        slots: validSlots,
        tags: validTags,
        config,
      };
    } catch (error) {
      console.error("Error validating response data:", error);
      return null;
    }
  }

  // Fetch all slot data from the server
  async fetchSlotData(teamId: string): Promise<SlotManagerData | null> {
    try {
      const response = await fetch(
        `${this.API_BASE_URL}?teamId=${encodeURIComponent(teamId)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        if (response.status === 404) {
          // No data found, return empty structure
          return {
            slots: [],
            tags: [],
            config: { timezone: "America > New York", naturalPosting: false },
          };
        }
        throw new Error(`Failed to fetch slot data: ${response.statusText}`);
      }

      const data = await response.json();
      return this.validateResponseData(data);
    } catch (error) {
      console.error("Error fetching slot data:", error);
      return null;
    }
  }

  // Save all slot data to the server
  async saveSlotData(teamId: string, data: SlotManagerData): Promise<boolean> {
    try {
      // Prepare data with all required fields
      const preparedData = this.prepareDataForSubmission(data);
      const response = await fetch(`${this.API_BASE_URL}/all`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...preparedData, teamId }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Failed to save slot data: ${response.statusText} - ${errorText}`
        );
      }

      return true;
    } catch (error) {
      console.error("Error saving slot data:", error);
      return false;
    }
  }

  // Fetch a single slot
  async fetchSlot(teamId: string, slotId: string): Promise<Slot | null> {
    try {
      const response = await fetch(
        `${this.API_BASE_URL}/${slotId}?teamId=${encodeURIComponent(teamId)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch slot: ${response.statusText}`);
      }

      const slot = await response.json();

      // Validate single slot
      if (!slot || !slot.id) {
        return null;
      }

      return {
        id: slot.id,
        day: slot.day,
        startTime: slot.startTime,
        tag: slot.tag || undefined,
        isRecurring: slot.isRecurring !== false,
        specificDate: slot.specificDate
          ? slot.specificDate.includes("T")
            ? slot.specificDate.split("T")[0]
            : slot.specificDate
          : undefined,
        createdAt: slot.createdAt || new Date().toISOString(),
        updatedAt: slot.updatedAt || new Date().toISOString(),
      };
    } catch (error) {
      console.error(`Error fetching slot ${slotId}:`, error);
      return null;
    }
  }

  // Update a slot
  async updateSlot(
    teamId: string,
    slotId: string,
    slotData: Partial<Slot>
  ): Promise<boolean> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/${slotId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...slotData, teamId }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Failed to update slot: ${response.statusText} - ${errorText}`
        );
      }

      return true;
    } catch (error) {
      console.error(`Error updating slot ${slotId}:`, error);
      return false;
    }
  }

  // Delete a slot
  async deleteSlot(teamId: string, slotId: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/${slotId}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ teamId }),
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

  // Create a slot
  async createSlot(
    teamId: string,
    slotData: Omit<Slot, "id" | "createdAt" | "updatedAt">
  ): Promise<Slot | null> {
    try {
      const now = new Date().toISOString();
      const newSlot = {
        ...slotData,
        id: `slot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        createdAt: now,
        updatedAt: now,
      };

      const response = await fetch(`${this.API_BASE_URL}/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...newSlot, teamId }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Failed to create slot: ${response.statusText} - ${errorText}`
        );
      }

      const result = await response.json();
      return this._validateAndFormatSlot(result);
    } catch (error) {
      console.error(`Error creating slot:`, error);
      return null;
    }
  }

  // Tag-related methods
  async fetchTag(teamId: string, tagId: string): Promise<Tag | null> {
    try {
      const response = await fetch(
        `${this.API_BASE_URL}/tag/${tagId}?teamId=${encodeURIComponent(teamId)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch tag: ${response.statusText}`);
      }

      const tag = await response.json();

      if (!tag || !tag.id) {
        return null;
      }

      return {
        id: tag.id,
        name: tag.name,
        color: tag.color,
        createdAt: tag.createdAt || new Date().toISOString(),
        updatedAt: tag.updatedAt || new Date().toISOString(),
      };
    } catch (error) {
      console.error(`Error fetching tag ${tagId}:`, error);
      return null;
    }
  }

  // Create a new tag
  async createTag(
    teamId: string,
    tagData: Omit<Tag, "id" | "createdAt" | "updatedAt">
  ): Promise<Tag | null> {
    try {
      const now = new Date().toISOString();
      const newTag = {
        ...tagData,
        teamId, // Include teamId in the request body
        id: `tag_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        createdAt: now,
        updatedAt: now,
      };

      const response = await fetch(`${this.API_BASE_URL}/tag`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(newTag),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Failed to create tag: ${response.statusText} - ${errorText}`
        );
      }

      const result = await response.json();
      return result || newTag;
    } catch (error) {
      console.error(`Error creating tag:`, error);
      return null;
    }
  }

  async updateTag(
    teamId: string,
    tagId: string,
    tagData: Partial<Tag>
  ): Promise<boolean> {
    try {
      const updateData = {
        ...tagData,
        updatedAt: tagData.updatedAt || new Date().toISOString(),
      };

      const response = await fetch(
        `${this.API_BASE_URL}/tag/${tagId}?teamId=${encodeURIComponent(teamId)}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(updateData),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Failed to update tag: ${response.statusText} - ${errorText}`
        );
      }

      return true;
    } catch (error) {
      console.error(`Error updating tag ${tagId}:`, error);
      return false;
    }
  }

  async deleteTag(teamId: string, tagId: string): Promise<boolean> {
    try {
      const response = await fetch(
        `${this.API_BASE_URL}/tag/${tagId}?teamId=${encodeURIComponent(teamId)}`,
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
  async saveConfig(
    teamId: string,
    config: SlotManagerConfig
  ): Promise<boolean> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/config`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          teamId,
          ...config,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Failed to save config: ${response.statusText} - ${errorText}`
        );
      }

      return true;
    } catch (error) {
      console.error("Error saving config:", error);
      return false;
    }
  }

  // Bulk operations for efficiency
  async bulkUpdateSlots(teamId: string, slots: Slot[]): Promise<boolean> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/bulk`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ teamId, slots }),
      });

      if (!response.ok) {
        throw new Error(`Failed to bulk update slots: ${response.statusText}`);
      }

      return true;
    } catch (error) {
      console.error("Error bulk updating slots:", error);
      return false;
    }
  }

  async bulkDeleteSlots(teamId: string, slotIds: string[]): Promise<boolean> {
    try {
      const response = await fetch(`${this.API_BASE_URL}/bulk`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ teamId, slotIds }),
      });

      if (!response.ok) {
        throw new Error(`Failed to bulk delete slots: ${response.statusText}`);
      }

      return true;
    } catch (error) {
      console.error("Error bulk deleting slots:", error);
      return false;
    }
  }
}

// Export a singleton instance
export const slotApiService = SlotApiService.getInstance();
