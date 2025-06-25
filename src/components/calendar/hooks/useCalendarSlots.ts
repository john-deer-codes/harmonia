// /components/calendar/hooks/useCalendarSlots.ts
import { useState, useEffect, useCallback } from "react";
import { slotStorage, Slot, Tag } from "@/utils/slotStorage";
import { slotApiService } from "@/utils/slotApiService";
import { isSameDay, format } from "date-fns";

export type CalendarSlot = {
  id: string;
  day: string;
  startTime: string;
  isRecurring: boolean;
  specificDate?: string;
  tag?: string;
  tagId?: string; // Add tagId for new API
  createdAt: string;
  updatedAt: string;
};

export type CalendarTag = {
  id: string;
  name: string;
  color: string;
};

export type SlotWithTag = CalendarSlot & {
  tagInfo?: CalendarTag;
};

// Helper function to convert Slot to CalendarSlot
const convertSlotToCalendarSlot = (slot: Slot): CalendarSlot => {
  const now = new Date().toISOString();
  return {
    ...slot,
    createdAt: slot.createdAt || now,
    updatedAt: slot.updatedAt || now,
  };
};

// Helper function to convert Tag to CalendarTag
const convertTagToCalendarTag = (tag: Tag): CalendarTag => {
  return {
    id: tag.id,
    name: tag.name,
    color: tag.color,
  };
};

export const useCalendarSlots = (teamId?: string) => {
  const [slots, setSlots] = useState<CalendarSlot[]>([]);
  const [tags, setTags] = useState<CalendarTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load slots and tags for a specific team
  const loadSlotsAndTags = useCallback(async () => {
    if (!teamId) {
      setSlots([]);
      setTags([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // First try localStorage for immediate display
      const storedSlots = await slotStorage.getSlots(teamId);
      const storedTags = await slotStorage.getTags(teamId);

      if (storedSlots.length > 0 || storedTags.length > 0) {
        setSlots(storedSlots.map(convertSlotToCalendarSlot));
        setTags(storedTags.map(convertTagToCalendarTag));
      }

      // Then try to fetch from server
      const serverData = await slotApiService.fetchSlotData(teamId);

      if (serverData) {
        setSlots(serverData.slots.map(convertSlotToCalendarSlot));
        setTags(serverData.tags.map(convertTagToCalendarTag));

        // Update localStorage with server data
        slotStorage.saveAll(teamId, {
          slots: serverData.slots,
          tags: serverData.tags,
          config: serverData.config,
        });
      }
    } catch (err) {
      console.error("Error loading slots and tags:", err);
      setError("Failed to load slot configuration");
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  // Get slots for a specific date
  const getSlotsForDate = useCallback(
    (date: Date): SlotWithTag[] => {
      const dayName = format(date, "EEEE"); // Full day name like "Monday"
      const dateString = format(date, "yyyy-MM-dd");

      // Get recurring slots for this day of week
      const recurringSlots = slots.filter(
        (slot) => slot.isRecurring && slot.day === dayName
      );

      // Get one-off slots for this specific date
      const oneOffSlots = slots.filter(
        (slot) => !slot.isRecurring && slot.specificDate === dateString
      );

      // Combine and add tag information
      const allSlots = [...recurringSlots, ...oneOffSlots];

      return allSlots
        .map((slot) => ({
          ...slot,
          tagInfo:
            slot.tag || slot.tagId
              ? tags.find((tag) => tag.id === (slot.tag || slot.tagId))
              : undefined,
        }))
        .sort((a, b) => {
          // Sort by time
          const [hourA, minA] = a.startTime.split(":").map(Number);
          const [hourB, minB] = b.startTime.split(":").map(Number);
          const timeA = hourA * 60 + minA;
          const timeB = hourB * 60 + minB;
          return timeA - timeB;
        });
    },
    [slots, tags]
  );

  // Get all unique times used in slots
  const getAllSlotTimes = useCallback((): string[] => {
    const times = new Set(slots.map((slot) => slot.startTime));
    return Array.from(times).sort((a, b) => {
      const [hourA, minA] = a.split(":").map(Number);
      const [hourB, minB] = b.split(":").map(Number);
      const timeA = hourA * 60 + minA;
      const timeB = hourB * 60 + minB;
      return timeA - timeB;
    });
  }, [slots]);

  // Check if a specific time has any slots configured
  const hasSlotAtTime = useCallback(
    (date: Date, time: string): boolean => {
      const slotsForDate = getSlotsForDate(date);
      return slotsForDate.some((slot) => slot.startTime === time);
    },
    [getSlotsForDate]
  );

  // Get slot for specific date and time
  const getSlotForDateTime = useCallback(
    (date: Date, time: string): SlotWithTag | null => {
      const slotsForDate = getSlotsForDate(date);
      return slotsForDate.find((slot) => slot.startTime === time) || null;
    },
    [getSlotsForDate]
  );

  // Initialize on mount and when teamId changes
  useEffect(() => {
    loadSlotsAndTags();
  }, [loadSlotsAndTags]);

  return {
    slots,
    tags,
    loading,
    error,
    getSlotsForDate,
    getAllSlotTimes,
    hasSlotAtTime,
    getSlotForDateTime,
    refreshSlots: loadSlotsAndTags,
  };
};
