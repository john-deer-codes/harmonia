// /components/calendar/hooks/useSlotTypes.ts
import { useState, useEffect } from "react";
import { configStorage } from "@/utils/configStorage";

export type SlotType = {
  id: string;
  name: string;
  color: string;
};

export type DaySlotConfig = {
  dayOfWeek: number; // 0-6 for Sunday-Saturday
  slotTypes: string[]; // Array of slot type IDs
};

export const useSlotTypes = (teamId?: string) => {
  const [slotTypes, setSlotTypes] = useState<SlotType[]>([]);
  const [dayConfigs, setDayConfigs] = useState<DaySlotConfig[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load configs from IndexedDB on mount
  useEffect(() => {
    const loadConfigs = async () => {
      if (!teamId) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        const [loadedSlotTypes, loadedDayConfigs] = await Promise.all([
          configStorage.getSlotTypes(teamId),
          configStorage.getDaySlotConfigs(teamId),
        ]);
        setSlotTypes(loadedSlotTypes);
        setDayConfigs(loadedDayConfigs);
      } catch (error) {
        console.error("Error loading slot type configurations:", error);
        // Set defaults on error
        setSlotTypes([
          { id: "tweet", name: "Tweet", color: "#1D9BF0" },
          { id: "thread", name: "Thread", color: "#7856FF" },
          { id: "motivation", name: "Motivation", color: "#F91880" },
          { id: "news", name: "News", color: "#FFD400" },
          { id: "educational", name: "Educational", color: "#00BA7C" },
        ]);
        setDayConfigs(
          Array.from({ length: 7 }, (_, i) => ({
            dayOfWeek: i,
            slotTypes: [],
          }))
        );
      } finally {
        setIsLoading(false);
      }
    };
    loadConfigs();
  }, [teamId]);

  // Save to IndexedDB when configs change
  useEffect(() => {
    if (isLoading || !teamId) return; // Don't save during initial load or without teamId
    const saveConfigs = async () => {
      try {
        await Promise.all([
          configStorage.saveSlotTypes(teamId, slotTypes),
          configStorage.saveDaySlotConfigs(teamId, dayConfigs),
        ]);
      } catch (error) {
        console.error("Error saving slot type configurations:", error);
      }
    };
    saveConfigs();
  }, [slotTypes, dayConfigs, isLoading, teamId]);

  // Add a new slot type
  const addSlotType = async (slotType: Omit<SlotType, "id">) => {
    const newSlotType = {
      ...slotType,
      id: `slot-${Date.now()}`,
    };
    const updatedSlotTypes = [...slotTypes, newSlotType];
    setSlotTypes(updatedSlotTypes);
    return newSlotType.id;
  };

  // Edit a slot type
  const updateSlotType = async (
    id: string,
    updates: Partial<Omit<SlotType, "id">>
  ) => {
    const updatedSlotTypes = slotTypes.map((type) =>
      type.id === id ? { ...type, ...updates } : type
    );
    setSlotTypes(updatedSlotTypes);
  };

  // Delete a slot type
  const deleteSlotType = async (id: string) => {
    const updatedSlotTypes = slotTypes.filter((type) => type.id !== id);
    setSlotTypes(updatedSlotTypes);
    // Also remove this slot type from any day configurations
    const updatedDayConfigs = dayConfigs.map((config) => ({
      ...config,
      slotTypes: config.slotTypes.filter((typeId) => typeId !== id),
    }));
    setDayConfigs(updatedDayConfigs);
  };

  // Set slot types for a specific day of week
  const setDaySlotTypes = async (dayOfWeek: number, slotTypeIds: string[]) => {
    const updatedDayConfigs = dayConfigs.map((config) =>
      config.dayOfWeek === dayOfWeek
        ? { ...config, slotTypes: slotTypeIds.slice(0, 3) } // Max 3 types per day
        : config
    );
    setDayConfigs(updatedDayConfigs);
  };

  // Get slot types for a specific date
  const getSlotTypesForDate = (date: Date) => {
    const dayOfWeek = date.getDay();
    const config = dayConfigs.find((c) => c.dayOfWeek === dayOfWeek);
    if (!config || config.slotTypes.length === 0) {
      return [];
    }
    return config.slotTypes
      .map((typeId) => slotTypes.find((type) => type.id === typeId)!)
      .filter(Boolean);
  };

  // Check if a slot type is valid for a specific date
  const isValidSlotType = (date: Date, slotTypeId: string) => {
    const typesForDate = getSlotTypesForDate(date);
    // If no slot types are configured for this day, any type is valid
    if (typesForDate.length === 0) {
      return true;
    }
    return typesForDate.some((type) => type.id === slotTypeId);
  };

  return {
    slotTypes,
    dayConfigs,
    isLoading,
    addSlotType,
    updateSlotType,
    deleteSlotType,
    setDaySlotTypes,
    getSlotTypesForDate,
    isValidSlotType,
  };
};
