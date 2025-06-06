// // app/content/calendar/slot/page.tsx

"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  ChevronDown,
  X,
  Clock,
  Plus,
  Copy,
  Trash2,
  Check,
  MapPin,
  Search,
  ChevronUp,
  Save,
  Calendar,
  Repeat,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { slotStorage, Slot, Tag, SlotManagerConfig } from "@/utils/slotStorage";
import { slotApiService } from "@/utils/slotApiService";
import debounce from "lodash/debounce";

const MAX_TAB_LENGTH = 10;

const getTimezoneInfo = (timezoneName: string) => {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en", {
      timeZone: timezoneName,
      timeZoneName: "longOffset",
    });

    const parts = formatter.formatToParts(now);
    const offsetPart = parts.find((part) => part.type === "timeZoneName");
    const offset = offsetPart ? offsetPart.value : "GMT+00:00";

    // Format the timezone name for display
    const [region, ...cityParts] = timezoneName.split("/");
    const city = cityParts.join("/").replace(/_/g, " ");

    return {
      id: timezoneName,
      region: region,
      city: city,
      offset: offset,
      displayName: `${region} > ${city}`,
      fullDisplay: `${region} > ${city} ${offset}`,
    };
  } catch (error) {
    console.error(`Error processing timezone ${timezoneName}:`, error);
    return null;
  }
};

// Add this function to get all available timezones
const getAllTimezones = () => {
  const timezones = Intl.supportedValuesOf("timeZone");
  return timezones
    .map((tz) => getTimezoneInfo(tz))
    .filter((tz) => tz !== null)
    .sort((a, b) => {
      // Sort by region first, then by city
      if (a.region !== b.region) {
        return a.region.localeCompare(b.region);
      }
      return a.city.localeCompare(b.city);
    });
};

const SchedulingPage: React.FC = () => {
  // State
  const [timezone, setTimezone] = useState<string>("");
  const [detectingTimezone, setDetectingTimezone] = useState<boolean>(false);
  const [naturalPosting, setNaturalPosting] = useState<boolean>(false);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [newTagName, setNewTagName] = useState<string>("");
  const [newTagColor, setNewTagColor] = useState<string>("#1D9BF0");
  const [showTagForm, setShowTagForm] = useState<boolean>(false);
  const [showTimezoneDropdown, setShowTimezoneDropdown] =
    useState<boolean>(false);
  const [timezoneSearch, setTimezoneSearch] = useState<string>("");
  const [showCalendarPreview, setShowCalendarPreview] =
    useState<boolean>(false);
  const [showRecurringSlots, setShowRecurringSlots] = useState<boolean>(true);
  const [showOneOffSlots, setShowOneOffSlots] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showTagDeleteModal, setShowTagDeleteModal] = useState<boolean>(false);
  const [tagToDelete, setTagToDelete] = useState<Tag | null>(null);
  const [showOneOffForm, setShowOneOffForm] = useState<boolean>(false);
  const [newOneOffDate, setNewOneOffDate] = useState<string>("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">(
    "idle"
  );
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Grid-specific state
  const [timeSlots, setTimeSlots] = useState<string[]>([]);
  const [selectedSlots, setSelectedSlots] = useState<Set<string>>(new Set());
  const [newTimeInput, setNewTimeInput] = useState<string>("");

  // Color palette for new tags - pastel colors
  const tagColorPalette: string[] = [
    "#FFB6C1", // Light Pink
    "#ADD8E6", // Light Blue
    "#98FB98", // Pale Green
    "#FFFFE0", // Light Yellow
    "#E6E6FA", // Lavender
    "#FFDAB9", // Peach
    "#D8BFD8", // Thistle
    "#B0E0E6", // Powder Blue
    "#FFDEAD", // Navajo White
    "#FFE4E1", // Misty Rose
  ];

  // Days of the week (short form for grid)
  const gridDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const fullDays = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];

  // Generate time options (24-hour format, 15-minute intervals)
  const generateTimeOptions = (): string[] => {
    const options = [];
    for (let hour = 0; hour < 24; hour++) {
      for (let minute = 0; minute < 60; minute += 15) {
        const formattedHour = hour.toString().padStart(2, "0");
        const formattedMinute = minute.toString().padStart(2, "0");
        options.push(`${formattedHour}:${formattedMinute}`);
      }
    }
    return options;
  };

  const timeOptions = generateTimeOptions();

  // Auto-save debounced functions
  const debouncedSaveSlot = useCallback(
    debounce(async (slot: Slot) => {
      setSaveStatus("idle");
      try {
        const success = await slotApiService.updateSlot(slot.id, slot);
        if (success) {
          setSaveStatus("success");
          setTimeout(() => setSaveStatus("idle"), 3000);
        } else {
          setSaveStatus("error");
          setTimeout(() => setSaveStatus("idle"), 3000);
        }
      } catch (error) {
        console.error("Error saving slot:", error);
        setSaveStatus("error");
        setTimeout(() => setSaveStatus("idle"), 3000);
      }
    }, 2000),
    []
  );

  const debouncedSaveConfig = useCallback(
    debounce(async (config: SlotManagerConfig) => {
      setSaveStatus("idle");
      try {
        const success = await slotApiService.saveConfig(config);
        if (success) {
          setSaveStatus("success");
          setTimeout(() => setSaveStatus("idle"), 3000);
        } else {
          setSaveStatus("error");
          setTimeout(() => setSaveStatus("idle"), 3000);
        }
      } catch (error) {
        console.error("Error saving config:", error);
        setSaveStatus("error");
        setTimeout(() => setSaveStatus("idle"), 3000);
      }
    }, 2000),
    []
  );

  // Truncate text to specified length
  const truncateText = (text: string, maxLength: number): string => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + "...";
  };

  // Generate calendar preview data
  const calendarData = () => {
    // Create a 4x7 grid representing 4 weeks
    const weeks = [];
    const daysOfWeek = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

    // Current date
    const today = new Date();
    const currentDay = today.getDate();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();

    // Start from the beginning of the current week
    const startDate = new Date(
      currentYear,
      currentMonth,
      currentDay - today.getDay()
    );

    // Create 4 weeks
    for (let week = 0; week < 4; week++) {
      const weekDays = [];

      for (let day = 0; day < 7; day++) {
        const date = new Date(
          startDate.getFullYear(),
          startDate.getMonth(),
          startDate.getDate() + week * 7 + day
        );

        const dayNumber = date.getDate();
        const dayName = daysOfWeek[date.getDay()];
        const dateString = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

        // Get recurring slots for this day of week
        const recurringSlots = slots.filter(
          (slot) => slot.day === fullDays[date.getDay()] && slot.isRecurring
        );

        // Get one-off slots for this specific date
        const oneOffSlots = slots.filter(
          (slot) => !slot.isRecurring && slot.specificDate === dateString
        );

        // Combine both types of slots
        const daySlots = [...recurringSlots, ...oneOffSlots];

        weekDays.push({
          date,
          dayNumber,
          dayName,
          slots: daySlots,
        });
      }

      weeks.push(weekDays);
    }

    return weeks;
  };

  // Initialize the page with data from localStorage and then try to fetch from server
  useEffect(() => {
    const initializeData = async () => {
      setIsLoading(true);

      try {
        // First try to load from localStorage for immediate display
        const storedSlots = await slotStorage.getSlots();
        const storedTags = await slotStorage.getTags();
        const storedConfig = await slotStorage.getConfig();

        if (storedSlots.length > 0 || storedTags.length > 0) {
          setSlots(storedSlots);
          setTags(storedTags);
          setTimezone(storedConfig.timezone || "Africa > Lagos");
          setNaturalPosting(storedConfig.naturalPosting || false);
          initializeGridFromSlots(storedSlots);
        } else {
          setDefaultData();
        }

        // Then try to fetch from server
        const serverData = await slotApiService.fetchSlotData();

        if (serverData) {
          setSlots(serverData.slots);
          setTags(serverData.tags);
          setTimezone(serverData.config.timezone || "Africa > Lagos");
          setNaturalPosting(serverData.config.naturalPosting || false);
          initializeGridFromSlots(serverData.slots);

          // Update localStorage with server data
          slotStorage.saveAll({
            slots: serverData.slots,
            tags: serverData.tags,
            config: serverData.config,
          });

          setIsDirty(false);
        }
      } catch (error) {
        console.error("Error initializing data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeData();
  }, []);

  // Initialize grid state from existing slots
  const initializeGridFromSlots = (existingSlots: Slot[]) => {
    const recurringSlots = existingSlots.filter((slot) => slot.isRecurring);

    // Extract unique times
    const uniqueTimes = [
      ...new Set(recurringSlots.map((slot) => slot.startTime)),
    ].sort((a, b) => {
      const [hourA, minA] = a.split(":").map(Number);
      const [hourB, minB] = b.split(":").map(Number);
      const timeA = hourA * 60 + minA;
      const timeB = hourB * 60 + minB;
      return timeA - timeB;
    });

    setTimeSlots(uniqueTimes);

    // Build selected slots set
    const selected = new Set<string>();
    recurringSlots.forEach((slot) => {
      const dayIndex = fullDays.indexOf(slot.day);
      if (dayIndex !== -1) {
        const gridDay = gridDays[dayIndex];
        selected.add(`${slot.startTime}-${gridDay}`);
      }
    });

    setSelectedSlots(selected);
  };

  // Set default data
  const setDefaultData = () => {
    setTimezone("Africa > Lagos");

    const defaultSlots: Slot[] = [
      { id: "1", day: "Monday", startTime: "09:00", isRecurring: true },
      { id: "2", day: "Tuesday", startTime: "09:00", isRecurring: true },
      { id: "3", day: "Thursday", startTime: "09:00", isRecurring: true },
      { id: "4", day: "Friday", startTime: "09:00", isRecurring: true },
      { id: "5", day: "Friday", startTime: "18:00", isRecurring: true },
    ];

    setSlots(defaultSlots);
    initializeGridFromSlots(defaultSlots);

    // Set some initial tags
    setTags([
      { id: "1", name: "Business", color: "#ADD8E6" },
      { id: "2", name: "Personal", color: "#FFB6C1" },
      { id: "3", name: "Urgent", color: "#FFDAB9" },
      { id: "4", name: "Auction", color: "#98FB98" },
    ]);

    setNewTagColor(
      tagColorPalette[Math.floor(Math.random() * tagColorPalette.length)]
    );
  };

  // Auto-detect timezone
  const detectTimezone = () => {
    setDetectingTimezone(true);

    setTimeout(() => {
      try {
        const detectedTimezone =
          Intl.DateTimeFormat().resolvedOptions().timeZone;
        console.log("Detected timezone:", detectedTimezone);

        const timezoneInfo = getTimezoneInfo(detectedTimezone);
        const newTimezone = timezoneInfo
          ? timezoneInfo.displayName
          : "America > New York";

        console.log("Selected timezone:", newTimezone);

        setTimezone(newTimezone);
        setDetectingTimezone(false);
        setIsDirty(true);

        debouncedSaveConfig({
          timezone: newTimezone,
          naturalPosting,
        });
      } catch (error) {
        console.error("Error detecting timezone:", error);
        setTimezone("America > New York");
        setDetectingTimezone(false);
      }
    }, 1000);
  };

  // Convert grid selections back to Slot objects
  const convertGridToSlots = (): Slot[] => {
    const recurringSlots: Slot[] = [];
    const oneOffSlots = slots.filter((slot) => !slot.isRecurring);

    selectedSlots.forEach((slotKey) => {
      const [time, gridDay] = slotKey.split("-");
      const dayIndex = gridDays.indexOf(gridDay);
      const fullDay = fullDays[dayIndex];

      // Check if this slot already exists
      const existingSlot = slots.find(
        (slot) =>
          slot.startTime === time && slot.day === fullDay && slot.isRecurring
      );

      if (existingSlot) {
        recurringSlots.push(existingSlot);
      } else {
        recurringSlots.push({
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
          day: fullDay as Slot["day"],
          startTime: time,
          isRecurring: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    });

    return [...recurringSlots, ...oneOffSlots];
  };

  // Toggle a specific time-day combination
  const toggleSlot = async (time: string, gridDay: string) => {
    const slotKey = `${time}-${gridDay}`;
    const newSelectedSlots = new Set(selectedSlots);

    if (newSelectedSlots.has(slotKey)) {
      newSelectedSlots.delete(slotKey);

      // Find and delete the slot from backend if it exists
      const dayIndex = gridDays.indexOf(gridDay);
      const fullDay = fullDays[dayIndex];
      const existingSlot = slots.find(
        (slot) =>
          slot.startTime === time && slot.day === fullDay && slot.isRecurring
      );

      if (existingSlot) {
        try {
          await slotApiService.deleteSlot(existingSlot.id);
        } catch (error) {
          console.error("Error deleting slot:", error);
        }
      }
    } else {
      newSelectedSlots.add(slotKey);
    }

    setSelectedSlots(newSelectedSlots);

    // Convert grid to slots using the NEW selectedSlots state
    const convertGridToSlotsWithNewSelection = (): Slot[] => {
      const recurringSlots: Slot[] = [];
      const oneOffSlots = slots.filter((slot) => !slot.isRecurring);

      // Get the existing tag for this time (if any)
      const existingTagForTime = slots.find(
        (slot) => slot.startTime === time && slot.isRecurring
      )?.tag;

      newSelectedSlots.forEach((slotKey) => {
        const [slotTime, gridDay] = slotKey.split("-");
        const dayIndex = gridDays.indexOf(gridDay);
        const fullDay = fullDays[dayIndex];

        // Check if this slot already exists
        const existingSlot = slots.find(
          (slot) =>
            slot.startTime === slotTime &&
            slot.day === fullDay &&
            slot.isRecurring
        );

        if (existingSlot) {
          recurringSlots.push(existingSlot);
        } else {
          // For new slots at this time, inherit the existing tag
          const tagToUse = slotTime === time ? existingTagForTime : undefined;

          // For new slots, create them individually
          const newSlotData = {
            day: fullDay as Slot["day"],
            startTime: slotTime,
            isRecurring: true,
            tag: tagToUse,
          };

          // Create the slot via API
          slotApiService
            .createSlot(newSlotData)
            .then((createdSlot) => {
              if (createdSlot) {
                recurringSlots.push(createdSlot);
              }
            })
            .catch((error) => {
              console.error("Error creating slot:", error);
            });

          // For immediate UI update, add a temporary slot
          recurringSlots.push({
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            day: fullDay as Slot["day"],
            startTime: slotTime,
            isRecurring: true,
            tag: tagToUse,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      });

      return [...recurringSlots, ...oneOffSlots];
    };

    // Update slots state immediately with the new selection
    const newSlots = convertGridToSlotsWithNewSelection();
    setSlots(newSlots);
    setIsDirty(true);
  };

  // Check if a slot is selected
  const isSlotSelected = (time: string, gridDay: string): boolean => {
    return selectedSlots.has(`${time}-${gridDay}`);
  };

  // Add a new time slot
  const addTimeSlot = () => {
    if (!newTimeInput || timeSlots.includes(newTimeInput)) return;

    const newTimeSlots = [...timeSlots, newTimeInput].sort((a, b) => {
      const [hourA, minA] = a.split(":").map(Number);
      const [hourB, minB] = b.split(":").map(Number);
      const timeA = hourA * 60 + minA;
      const timeB = hourB * 60 + minB;
      return timeA - timeB;
    });

    setTimeSlots(newTimeSlots);
    setNewTimeInput("");
    setIsDirty(true);
  };

  // Remove a time slot
  // Remove a time slot
  const removeTimeSlot = async (timeToRemove: string) => {
    // Find all slots for this time that need to be deleted
    const slotsToDelete = slots.filter(
      (slot) => slot.startTime === timeToRemove && slot.isRecurring
    );

    // Delete from backend
    for (const slot of slotsToDelete) {
      try {
        await slotApiService.deleteSlot(slot.id);
      } catch (error) {
        console.error("Error deleting slot:", error);
      }
    }

    setTimeSlots(timeSlots.filter((time) => time !== timeToRemove));

    // Remove all selections for this time
    const newSelectedSlots = new Set<string>();
    selectedSlots.forEach((slotKey) => {
      if (!slotKey.startsWith(`${timeToRemove}-`)) {
        newSelectedSlots.add(slotKey);
      }
    });
    setSelectedSlots(newSelectedSlots);

    // Update slots state
    const newSlots = convertGridToSlots();
    setSlots(newSlots);
    setIsDirty(true);
  };

  // Select/deselect all days for a specific time
  const toggleAllDaysForTime = (time: string) => {
    const allDaysSelected = gridDays.every((day) => isSlotSelected(time, day));
    const newSelectedSlots = new Set(selectedSlots);

    gridDays.forEach((day) => {
      const slotKey = `${time}-${day}`;
      if (allDaysSelected) {
        newSelectedSlots.delete(slotKey);
      } else {
        newSelectedSlots.add(slotKey);
      }
    });

    setSelectedSlots(newSelectedSlots);

    // Convert grid to slots using the NEW selectedSlots state
    const convertGridToSlotsWithNewSelection = (): Slot[] => {
      const recurringSlots: Slot[] = [];
      const oneOffSlots = slots.filter((slot) => !slot.isRecurring);

      // Get the existing tag for this time (if any)
      const existingTagForTime = slots.find(
        (slot) => slot.startTime === time && slot.isRecurring
      )?.tag;

      newSelectedSlots.forEach((slotKey) => {
        const [slotTime, gridDay] = slotKey.split("-");
        const dayIndex = gridDays.indexOf(gridDay);
        const fullDay = fullDays[dayIndex];

        const existingSlot = slots.find(
          (slot) =>
            slot.startTime === slotTime &&
            slot.day === fullDay &&
            slot.isRecurring
        );

        if (existingSlot) {
          recurringSlots.push(existingSlot);
        } else {
          // For new slots at this time, inherit the existing tag
          const tagToUse = slotTime === time ? existingTagForTime : undefined;

          recurringSlots.push({
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            day: fullDay as Slot["day"],
            startTime: slotTime,
            isRecurring: true,
            tag: tagToUse,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      });

      return [...recurringSlots, ...oneOffSlots];
    };

    const newSlots = convertGridToSlotsWithNewSelection();
    setSlots(newSlots);
    setIsDirty(true);
  };

  // Check if all days are selected for a time
  const areAllDaysSelected = (time: string): boolean => {
    return gridDays.every((day) => isSlotSelected(time, day));
  };

  // Get count of selected slots for each time
  const getSelectedDaysCount = (time: string): number => {
    return gridDays.filter((day) => isSlotSelected(time, day)).length;
  };

  // Add a new one-off slot
  const addOneOffSlot = async () => {
    if (!newOneOffDate) {
      alert("Please select a date for the one-off slot.");
      return;
    }

    const date = new Date(newOneOffDate);
    const day = fullDays[date.getDay()];

    let time = "09:00";
    let timeIndex = 0;

    // Find an available time
    while (
      timeSlotExists(day, time, false, newOneOffDate) &&
      timeIndex < timeOptions.length - 1
    ) {
      timeIndex++;
      time = timeOptions[timeIndex];
    }

    if (timeSlotExists(day, time, false, newOneOffDate)) {
      alert(`All available time slots for this date are already scheduled.`);
      return;
    }

    const newSlotData = {
      day: day as Slot["day"],
      startTime: time,
      isRecurring: false,
      specificDate: newOneOffDate,
    };

    try {
      const createdSlot = await slotApiService.createSlot(newSlotData);

      if (createdSlot) {
        setSlots([...slots, createdSlot]);
        setSaveStatus("success");
        setTimeout(() => setSaveStatus("idle"), 3000);
      } else {
        setSaveStatus("error");
        setTimeout(() => setSaveStatus("idle"), 3000);
      }
    } catch (error) {
      console.error("Error creating slot:", error);
      setSaveStatus("error");
      setTimeout(() => setSaveStatus("idle"), 3000);
    }

    setShowOneOffForm(false);
    setNewOneOffDate("");
    setIsDirty(true);
  };

  // Check if time slot already exists for a day
  const timeSlotExists = (
    day: string,
    time: string,
    isRecurring: boolean,
    specificDate?: string
  ): boolean => {
    if (isRecurring) {
      return slots.some(
        (slot) =>
          slot.day === day && slot.startTime === time && slot.isRecurring
      );
    } else {
      return slots.some(
        (slot) =>
          !slot.isRecurring &&
          slot.specificDate === specificDate &&
          slot.startTime === time
      );
    }
  };

  const allTimezones = useMemo(() => getAllTimezones(), []);

  // Filter timezones based on search
  const filteredTimezones = useMemo(() => {
    if (!timezoneSearch) return allTimezones;

    const searchLower = timezoneSearch.toLowerCase();
    return allTimezones.filter(
      (tz) =>
        tz.region.toLowerCase().includes(searchLower) ||
        tz.city.toLowerCase().includes(searchLower) ||
        tz.offset.toLowerCase().includes(searchLower) ||
        tz.displayName.toLowerCase().includes(searchLower)
    );
  }, [allTimezones, timezoneSearch]);

  // Get selected timezone display
  const getSelectedTimezone = (): string => {
    if (!timezone) return "Select Timezone";

    // Try to find the timezone in our list to get the offset
    const found = allTimezones.find((tz) => tz.displayName === timezone);
    return found ? found.fullDisplay : timezone;
  };

  // Get all one-off slots
  const getOneOffSlots = (): Slot[] => {
    return slots
      .filter((slot) => !slot.isRecurring)
      .sort((a, b) => {
        if (!a.specificDate || !b.specificDate) return 0;
        return (
          new Date(a.specificDate).getTime() -
          new Date(b.specificDate).getTime()
        );
      });
  };

  // Update one-off slot date
  const updateOneOffDate = (slotId: string, newDate: string) => {
    const slotToUpdate = slots.find((slot) => slot.id === slotId);

    if (slotToUpdate) {
      const date = new Date(newDate);
      const day = fullDays[date.getDay()];

      if (timeSlotExists(day, slotToUpdate.startTime, false, newDate)) {
        alert(
          `A slot at ${slotToUpdate.startTime} already exists for this date.`
        );
        return;
      }

      setSlots(
        slots.map((slot) =>
          slot.id === slotId
            ? { ...slot, specificDate: newDate, day: day as Slot["day"] }
            : slot
        )
      );
      setIsDirty(true);
    }
  };

  // Update slot time
  const updateSlotTime = (slotId: string, newTime: string) => {
    const slotToUpdate = slots.find((slot) => slot.id === slotId);

    if (slotToUpdate) {
      const isOneOff = !slotToUpdate.isRecurring;

      if (isOneOff && slotToUpdate.specificDate) {
        if (
          timeSlotExists(
            slotToUpdate.day,
            newTime,
            false,
            slotToUpdate.specificDate
          )
        ) {
          alert(`A slot at ${newTime} already exists for this date.`);
          return;
        }
      } else {
        if (timeSlotExists(slotToUpdate.day, newTime, true)) {
          alert(`A slot at ${newTime} already exists for ${slotToUpdate.day}.`);
          return;
        }
      }

      const updatedSlot = {
        ...slotToUpdate,
        startTime: newTime,
        updatedAt: new Date().toISOString(),
      };

      setSlots(slots.map((slot) => (slot.id === slotId ? updatedSlot : slot)));
      setIsDirty(true);

      // Auto-save this slot
      debouncedSaveSlot(updatedSlot);
    }
  };

  // Delete a slot
  const deleteSlot = async (slotId: string) => {
    try {
      const success = await slotApiService.deleteSlot(slotId);

      if (success) {
        setSlots(slots.filter((slot) => slot.id !== slotId));
        setSaveStatus("success");
        setTimeout(() => setSaveStatus("idle"), 3000);
      } else {
        setSaveStatus("error");
        setTimeout(() => setSaveStatus("idle"), 3000);
      }
    } catch (error) {
      console.error("Error deleting slot:", error);
      setSaveStatus("error");
      setTimeout(() => setSaveStatus("idle"), 3000);
    }
  };

  // Add a new tag
  const addTag = async () => {
    if (tags.length >= MAX_TAB_LENGTH) {
      alert(`You can only create up to ${MAX_TAB_LENGTH} tags.`);
      return;
    }

    if (!newTagName.trim()) {
      alert("Please enter a tag name.");
      return;
    }

    const newTagData = {
      name: newTagName,
      color: newTagColor,
    };

    try {
      const createdTag = await slotApiService.createTag(newTagData);

      if (createdTag) {
        setTags([...tags, createdTag]);
        setSaveStatus("success");
        setTimeout(() => setSaveStatus("idle"), 3000);
      } else {
        setSaveStatus("error");
        setTimeout(() => setSaveStatus("idle"), 3000);
      }
    } catch (error) {
      console.error("Error creating tag:", error);
      setSaveStatus("error");
      setTimeout(() => setSaveStatus("idle"), 3000);
    }

    setNewTagName("");
    setNewTagColor(
      tagColorPalette[Math.floor(Math.random() * tagColorPalette.length)]
    );
    setShowTagForm(false);
    setIsDirty(true);
  };

  // Create individual slots when grid selections are made
  const createSlotFromGrid = async (time: string, gridDay: string) => {
    const dayIndex = gridDays.indexOf(gridDay);
    const fullDay = fullDays[dayIndex];

    const newSlotData = {
      day: fullDay as Slot["day"],
      startTime: time,
      isRecurring: true,
    };

    try {
      const createdSlot = await slotApiService.createSlot(newSlotData);
      return createdSlot;
    } catch (error) {
      console.error("Error creating slot from grid:", error);
      return null;
    }
  };

  // Open delete tag modal
  const openDeleteTagModal = (tag: Tag) => {
    setTagToDelete(tag);
    setShowTagDeleteModal(true);
  };

  // Confirm delete tag
  const confirmDeleteTag = async () => {
    if (!tagToDelete) return;

    try {
      const success = await slotApiService.deleteTag(tagToDelete.id);

      if (success) {
        const updatedSlots = slots.map((slot) =>
          slot.tag === tagToDelete.id ? { ...slot, tag: undefined } : slot
        );

        setSlots(updatedSlots);
        setTags(tags.filter((t) => t.id !== tagToDelete.id));

        setSaveStatus("success");
        setTimeout(() => setSaveStatus("idle"), 3000);
      } else {
        setSaveStatus("error");
        setTimeout(() => setSaveStatus("idle"), 3000);
      }
    } catch (error) {
      console.error("Error deleting tag:", error);
      setSaveStatus("error");
      setTimeout(() => setSaveStatus("idle"), 3000);
    }

    setShowTagDeleteModal(false);
    setTagToDelete(null);
  };

  // Get tag by ID
  const getTagById = (tagId?: string): Tag | null => {
    if (!tagId) return null;
    return tags.find((tag) => tag.id === tagId) || null;
  };

  // Assign a tag to a slot
  const assignTag = (slotId: string, tagId: string) => {
    const slotToUpdate = slots.find((slot) => slot.id === slotId);

    if (slotToUpdate) {
      const updatedSlot = {
        ...slotToUpdate,
        tag: tagId || undefined,
        updatedAt: new Date().toISOString(),
      };

      setSlots(slots.map((slot) => (slot.id === slotId ? updatedSlot : slot)));
      setIsDirty(true);

      // Auto-save this slot
      debouncedSaveSlot(updatedSlot);
    }
  };

  // Save changes
  const saveChanges = async () => {
    setIsSaving(true);
    setSaveStatus("idle");

    try {
      // Only save config, since slots are already saved individually
      const config: SlotManagerConfig = { timezone, naturalPosting };

      slotStorage.saveAll({ slots, tags, config });

      const success = await slotApiService.saveConfig(config);

      if (success) {
        setSaveStatus("success");
        setIsDirty(false);
      } else {
        setSaveStatus("error");
      }
    } catch (error) {
      console.error("Error saving config:", error);
      setSaveStatus("error");
    } finally {
      setIsSaving(false);
      setTimeout(() => setSaveStatus("idle"), 3000);
    }
  };

  // Get recurring slots for a specific time
  const getRecurringSlotsForTime = (time: string): Slot[] => {
    return slots.filter((slot) => slot.startTime === time && slot.isRecurring);
  };

  // Handle clicking outside timezone dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest(".timezone-dropdown") && showTimezoneDropdown) {
        setShowTimezoneDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showTimezoneDropdown]);

  // Mark data as dirty when changes are made
  useEffect(() => {
    if (!isLoading) {
      setIsDirty(true);

      const config: SlotManagerConfig = { timezone, naturalPosting };
      slotStorage.saveAll({ slots, tags, config });
    }
  }, [slots, tags, timezone, naturalPosting, isLoading]);

  // Effects for timezone and naturalPosting changes
  useEffect(() => {
    if (!isLoading && timezone) {
      debouncedSaveConfig({ timezone, naturalPosting });
    }
  }, [timezone, debouncedSaveConfig, naturalPosting, isLoading]);

  useEffect(() => {
    if (!isLoading) {
      debouncedSaveConfig({ timezone, naturalPosting });
    }
  }, [naturalPosting, debouncedSaveConfig, timezone, isLoading]);

  // Show loading UI while data is being fetched
  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mb-4"></div>
          <p className="text-lg">Loading slot configuration...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-4xl mx-auto p-4 lg:p-8">
        {" "}
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Slot Management</h1>
          <p className="text-neutral-400 mt-1">
            Configure your available slots for scheduling
          </p>
        </div>
        {/* Main content */}
        <div className="space-y-6">
          {/* Timezone Selector */}
          <div className="p-4 bg-neutral-900 rounded-xl border border-neutral-800">
            <h2 className="text-lg font-semibold mb-3">Timezone</h2>
            <p className="text-neutral-400 mb-4 text-sm">
              Used for scheduling, queue, and calendar.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-grow relative timezone-dropdown">
                <button
                  className="w-full p-3 bg-black border border-neutral-700 rounded-lg flex items-center justify-between"
                  onClick={() => setShowTimezoneDropdown(!showTimezoneDropdown)}
                >
                  <div className="flex items-center">
                    <MapPin className="h-4 w-4 text-neutral-400 mr-2" />
                    <span className="truncate">{getSelectedTimezone()}</span>
                  </div>
                  <ChevronDown className="h-4 w-4 text-neutral-400" />
                </button>

                {showTimezoneDropdown && (
                  <div className="absolute z-10 mt-1 w-full bg-black border border-neutral-700 rounded-lg shadow-lg max-h-64 overflow-auto">
                    <div className="p-2 border-b border-neutral-800 sticky top-0 bg-black">
                      <div className="relative">
                        <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Search..."
                          className="w-full pl-9 pr-3 py-2 bg-neutral-900 border border-neutral-700 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                          value={timezoneSearch}
                          onChange={(e) => setTimezoneSearch(e.target.value)}
                        />
                      </div>
                    </div>
                    {filteredTimezones.map((tz, index) => (
                      <button
                        key={index}
                        className="w-full text-left px-3 py-2 hover:bg-neutral-800 flex items-center justify-between"
                        onClick={() => {
                          setTimezone(tz.displayName);
                          setShowTimezoneDropdown(false);
                          setTimezoneSearch("");
                        }}
                      >
                        <span>{tz.displayName}</span>
                        <span className="text-neutral-400 text-sm">
                          {tz.offset}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                className="bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-full flex items-center justify-center transition-colors"
                onClick={detectTimezone}
                disabled={detectingTimezone}
              >
                {detectingTimezone ? (
                  <span className="flex items-center">
                    <svg
                      className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Detecting...
                  </span>
                ) : (
                  <span className="flex items-center">
                    <MapPin className="h-4 w-4 mr-2" />
                    Detect
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Natural Posting Times */}
          <div className="p-4 bg-neutral-900 rounded-xl border border-neutral-800">
            <h2 className="text-lg font-semibold mb-2">
              Natural Posting Times
            </h2>
            <p className="text-neutral-400 mb-4 text-sm">
              Make your scheduled posts appear more natural and organic by
              publishing them with a small offset (±4 mins).
            </p>

            <div className="flex items-center">
              <label className="flex items-center cursor-pointer">
                <div className="relative">
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={naturalPosting}
                    onChange={() => setNaturalPosting(!naturalPosting)}
                  />
                  <div
                    className={`block w-12 h-6 rounded-full transition-colors ${naturalPosting ? "bg-blue-500" : "bg-neutral-700"}`}
                  ></div>
                  <div
                    className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition transform ${naturalPosting ? "translate-x-6" : ""}`}
                  ></div>
                </div>
                <span className="ml-3 text-sm">Enable for new slots</span>
              </label>
            </div>

            <p className="text-neutral-500 mt-3 text-xs">
              You'll still be able to override this setting when scheduling each
              draft.
            </p>
          </div>

          {/* Tag Management */}
          <div className="p-4 bg-neutral-900 rounded-xl border border-neutral-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold">Tags</h2>

              {tags.length < MAX_TAB_LENGTH && (
                <button
                  className="bg-blue-500 hover:bg-blue-600 text-white py-1.5 px-3 rounded-full text-sm flex items-center transition-colors"
                  onClick={() => setShowTagForm(!showTagForm)}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Create Tag
                </button>
              )}
            </div>

            {showTagForm && (
              <div className="mb-4 p-3 bg-neutral-800 rounded-lg border border-neutral-700">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-sm text-neutral-300 mb-1">
                      Tag Name
                    </label>
                    <input
                      type="text"
                      className="w-full p-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      placeholder="Enter tag name"
                      maxLength={20}
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-neutral-300 mb-1">
                      Color
                    </label>
                    <div className="flex gap-2 mb-2">
                      {tagColorPalette.slice(0, 5).map((color, index) => (
                        <button
                          key={index}
                          className={`w-6 h-6 rounded-full border ${
                            newTagColor === color
                              ? "border-white border-2"
                              : "border-neutral-600"
                          }`}
                          style={{ backgroundColor: color }}
                          onClick={() => setNewTagColor(color)}
                        />
                      ))}
                    </div>
                    <div className="flex gap-2">
                      {tagColorPalette.slice(5, 10).map((color, index) => (
                        <button
                          key={index + 5}
                          className={`w-6 h-6 rounded-full border ${
                            newTagColor === color
                              ? "border-white border-2"
                              : "border-neutral-600"
                          }`}
                          style={{ backgroundColor: color }}
                          onClick={() => setNewTagColor(color)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex justify-end mt-3">
                  <button
                    className="bg-neutral-700 hover:bg-neutral-600 text-white py-1.5 px-3 rounded-full text-sm mr-2 transition-colors"
                    onClick={() => setShowTagForm(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="bg-blue-500 hover:bg-blue-600 text-white py-1.5 px-3 rounded-full text-sm transition-colors"
                    onClick={addTag}
                  >
                    Add Tag
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <div
                  key={tag.id}
                  className="flex items-center px-3 py-1 rounded-full text-sm group relative"
                  style={{
                    backgroundColor: `${tag.color}40`,
                    color: tag.color,
                    borderColor: tag.color,
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full mr-2"
                    style={{ backgroundColor: tag.color }}
                  ></span>
                  {tag.name}

                  <button
                    className="ml-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                    onClick={(e) => {
                      e.stopPropagation();
                      openDeleteTagModal(tag);
                    }}
                    title="Delete tag"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}

              {tags.length === 0 && (
                <p className="text-neutral-500 italic text-sm">
                  No tags created yet.
                </p>
              )}
            </div>

            {tags.length >= MAX_TAB_LENGTH && (
              <p className="text-amber-500 text-xs mt-2">
                {`You've reached the maximum limit of ${MAX_TAB_LENGTH} tags.`}
              </p>
            )}
          </div>

          {/* Grid Slot Management */}
          <div className="p-4 bg-neutral-900 rounded-xl border border-neutral-800">
            <div
              className="flex justify-between items-center cursor-pointer mb-6"
              onClick={() => setShowRecurringSlots(!showRecurringSlots)}
            >
              <div>
                <h2 className="text-lg font-semibold">Recurring Slots</h2>
                <p className="text-neutral-400 text-sm mt-1">
                  Select time slots and days to create your recurring schedule
                </p>
              </div>
              <button className="text-neutral-400">
                {showRecurringSlots ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <ChevronDown className="h-5 w-5" />
                )}
              </button>
            </div>

            {showRecurringSlots && (
              <>
                {/* Slot Grid */}
                <div className="bg-black rounded-lg border border-neutral-800 overflow-hidden mb-4">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px]">
                      <thead>
                        <tr className="border-b border-neutral-800">
                          <th className="text-left p-4 font-medium text-neutral-300 w-24">
                            Time
                          </th>
                          {gridDays.map((day) => (
                            <th
                              key={day}
                              className="text-center p-4 font-medium text-neutral-300"
                            >
                              {day}
                            </th>
                          ))}
                          <th className="w-32 text-center font-medium text-neutral-300">
                            Actions
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {timeSlots.map((time, timeIndex) => (
                          <tr
                            key={time}
                            className={`border-b border-neutral-800 hover:bg-neutral-800/30 transition-colors ${
                              timeIndex % 2 === 0 ? "bg-neutral-900/50" : ""
                            }`}
                          >
                            <td className="p-4">
                              <div className="flex items-center justify-between">
                                <button
                                  onClick={() => toggleAllDaysForTime(time)}
                                  className="font-mono text-sm hover:text-blue-400 transition-colors cursor-pointer"
                                  title={
                                    areAllDaysSelected(time)
                                      ? "Deselect all days"
                                      : "Select all days"
                                  }
                                >
                                  {time}
                                </button>
                                <span className="text-xs text-neutral-500 ml-2">
                                  {getSelectedDaysCount(time)}/{gridDays.length}
                                </span>
                              </div>
                            </td>

                            {gridDays.map((day) => {
                              const dayIndex = gridDays.indexOf(day);
                              const fullDay = fullDays[dayIndex];
                              const existingSlot = slots.find(
                                (slot) =>
                                  slot.startTime === time &&
                                  slot.day === fullDay &&
                                  slot.isRecurring
                              );
                              const slotTag = existingSlot
                                ? getTagById(existingSlot.tag)
                                : null;

                              return (
                                <td key={day} className="p-4 text-center">
                                  <div className="flex flex-col items-center space-y-1">
                                    <button
                                      onClick={() => toggleSlot(time, day)}
                                      className={`w-8 h-8 rounded-full border-2 transition-all duration-200 hover:scale-110 ${
                                        isSlotSelected(time, day)
                                          ? "bg-blue-500 border-blue-500 text-white"
                                          : "border-neutral-600 hover:border-neutral-400"
                                      }`}
                                    >
                                      {isSlotSelected(time, day) && (
                                        <svg
                                          className="w-4 h-4 mx-auto"
                                          fill="currentColor"
                                          viewBox="0 0 20 20"
                                        >
                                          <path
                                            fillRule="evenodd"
                                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                            clipRule="evenodd"
                                          />
                                        </svg>
                                      )}
                                    </button>

                                    {/* Tag indicator */}
                                    {isSlotSelected(time, day) && slotTag && (
                                      <div
                                        className="w-2 h-2 rounded-full"
                                        style={{
                                          backgroundColor: slotTag.color,
                                        }}
                                        title={slotTag.name}
                                      />
                                    )}
                                  </div>
                                </td>
                              );
                            })}

                            <td className="p-4">
                              <div className="flex items-center space-x-2">
                                {/* Tag selector for this time slot */}
                                {getSelectedDaysCount(time) > 0 && (
                                  <select
                                    className="bg-neutral-800 border border-neutral-700 rounded-md p-1 text-xs w-20 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    value={
                                      getRecurringSlotsForTime(time)[0]?.tag ||
                                      ""
                                    }
                                    onChange={async (e) => {
                                      const tagId = e.target.value || undefined;
                                      // Update all recurring slots for this time
                                      const slotsToUpdate = slots.filter(
                                        (slot) =>
                                          slot.startTime === time &&
                                          slot.isRecurring
                                      );

                                      // Update each slot in the backend
                                      for (const slot of slotsToUpdate) {
                                        const updatedSlot = {
                                          ...slot,
                                          tag: tagId,
                                          updatedAt: new Date().toISOString(),
                                        };
                                        try {
                                          await slotApiService.updateSlot(
                                            slot.id,
                                            updatedSlot
                                          );
                                        } catch (error) {
                                          console.error(
                                            "Error updating slot tag:",
                                            error
                                          );
                                        }
                                      }

                                      const updatedSlots = slots.map((slot) => {
                                        if (
                                          slot.startTime === time &&
                                          slot.isRecurring
                                        ) {
                                          return {
                                            ...slot,
                                            tag: tagId,
                                            updatedAt: new Date().toISOString(),
                                          };
                                        }
                                        return slot;
                                      });
                                      setSlots(updatedSlots);
                                      setIsDirty(true);
                                    }}
                                    title="Assign tag to all slots at this time"
                                  >
                                    <option value="">No Tag</option>
                                    {tags.map((tag) => (
                                      <option key={tag.id} value={tag.id}>
                                        {truncateText(tag.name, 8)}
                                      </option>
                                    ))}
                                  </select>
                                )}

                                <button
                                  onClick={() => removeTimeSlot(time)}
                                  className="text-neutral-400 hover:text-red-400 transition-colors p-1"
                                  title="Remove this time slot"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}

                        {/* Add New Time Slot Row */}
                        <tr className="border-t-2 border-neutral-700 bg-neutral-800/50">
                          <td colSpan={gridDays.length + 2} className="p-4">
                            <div className="flex gap-3 items-center">
                              <div className="flex items-center text-neutral-400 mr-3">
                                <Plus className="h-4 w-4 mr-2" />
                                <span className="text-sm font-medium">
                                  Add time slot:
                                </span>
                              </div>
                              <div className="flex-grow max-w-xs">
                                <select
                                  className="w-full p-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                                  value={newTimeInput}
                                  onChange={(e) =>
                                    setNewTimeInput(e.target.value)
                                  }
                                >
                                  <option value="">Choose a time...</option>
                                  {timeOptions
                                    .filter((time) => !timeSlots.includes(time))
                                    .map((time) => (
                                      <option key={time} value={time}>
                                        {time}
                                      </option>
                                    ))}
                                </select>
                              </div>
                              <button
                                onClick={addTimeSlot}
                                disabled={!newTimeInput}
                                className="bg-blue-500 hover:bg-blue-600 disabled:bg-neutral-700 disabled:cursor-not-allowed text-white py-2 px-4 rounded-lg flex items-center transition-colors text-sm"
                              >
                                <Plus className="h-4 w-4 mr-1" />
                                Add
                              </button>
                            </div>
                          </td>
                        </tr>

                        {timeSlots.length === 0 && (
                          <tr>
                            <td
                              colSpan={gridDays.length + 2}
                              className="p-8 text-center text-neutral-500"
                            >
                              <div className="flex flex-col items-center">
                                <Clock className="h-12 w-12 text-neutral-600 mb-2" />
                                <p className="text-lg mb-1">
                                  No time slots configured
                                </p>
                                <p className="text-sm">
                                  Add a time slot below to get started
                                </p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Summary */}
                {timeSlots.length > 0 && (
                  <div className="p-3 bg-neutral-800 rounded-lg border border-neutral-700">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-neutral-400">
                        Total selected slots:{" "}
                        <span className="text-white font-medium">
                          {selectedSlots.size}
                        </span>
                      </span>
                      <span className="text-neutral-400">
                        Time slots configured:{" "}
                        <span className="text-white font-medium">
                          {timeSlots.length}
                        </span>
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* One-off Slots Section - Now properly separated */}
          <div className="relative">
            {/* Decorative separator */}
            <div
              className="absolute inset-0 flex items-center"
              aria-hidden="true"
            >
              <div className="w-full border-t border-neutral-700"></div>
            </div>
            <div className="relative flex justify-center">
              <span className="bg-black px-4 text-sm text-neutral-400 flex items-center">
                <Calendar className="h-4 w-4 mr-2" />
                One-off Slots
              </span>
            </div>
          </div>

          <div className="p-4 bg-neutral-900 rounded-xl border border-neutral-800">
            <div
              className="flex justify-between items-center cursor-pointer"
              onClick={() => setShowOneOffSlots(!showOneOffSlots)}
            >
              <div>
                <h2 className="text-lg font-semibold">One-off Slots</h2>
                <p className="text-neutral-400 text-sm mt-1">
                  Create slots for specific dates that don't repeat
                </p>
              </div>
              <button className="text-neutral-400">
                {showOneOffSlots ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <ChevronDown className="h-5 w-5" />
                )}
              </button>
            </div>

            {showOneOffSlots && (
              <div className="mt-4">
                <div className="flex justify-end mb-4">
                  <button
                    className="bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-full text-sm flex items-center transition-colors"
                    onClick={() => setShowOneOffForm(!showOneOffForm)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add One-off Slot
                  </button>
                </div>

                {/* One-off Slot Form */}
                {showOneOffForm && (
                  <div className="mb-6 p-4 bg-neutral-800 rounded-lg border border-neutral-700">
                    <h3 className="text-md font-semibold mb-3 flex items-center">
                      <Calendar className="h-4 w-4 mr-2 text-blue-400" />
                      Create New One-off Slot
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm text-neutral-300 mb-2">
                          Date
                        </label>
                        <input
                          type="date"
                          className="w-full p-3 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                          value={newOneOffDate}
                          onChange={(e) => setNewOneOffDate(e.target.value)}
                          min={new Date().toISOString().split("T")[0]}
                        />
                      </div>
                      <div className="flex items-end">
                        <div className="text-sm text-neutral-400">
                          Time will be automatically assigned to the next
                          available slot
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-end mt-4 gap-3">
                      <button
                        className="bg-neutral-700 hover:bg-neutral-600 text-white py-2 px-4 rounded-lg text-sm transition-colors"
                        onClick={() => {
                          setShowOneOffForm(false);
                          setNewOneOffDate("");
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        className="bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-lg text-sm transition-colors disabled:bg-neutral-700 disabled:cursor-not-allowed"
                        onClick={addOneOffSlot}
                        disabled={!newOneOffDate}
                      >
                        Create Slot
                      </button>
                    </div>
                  </div>
                )}

                {/* Display One-off Slots */}
                {getOneOffSlots().length > 0 ? (
                  <div className="space-y-3">
                    {getOneOffSlots().map((slot) => (
                      <div
                        key={slot.id}
                        className="flex flex-wrap items-center bg-black p-3 rounded-lg border border-neutral-800 hover:bg-neutral-800/30 transition-colors"
                      >
                        <div className="flex items-center mr-4 mb-2 sm:mb-0">
                          <Calendar className="h-4 w-4 text-neutral-400 mr-2" />
                          <input
                            type="date"
                            className="bg-neutral-900 border border-neutral-700 rounded-md p-2 text-sm w-36 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            value={slot.specificDate}
                            onChange={(e) =>
                              updateOneOffDate(slot.id, e.target.value)
                            }
                            min={new Date().toISOString().split("T")[0]}
                          />
                        </div>

                        <div className="flex items-center mr-4 mb-2 sm:mb-0">
                          <Clock className="h-4 w-4 text-neutral-400 mr-2" />
                          <select
                            className="bg-neutral-900 border border-neutral-700 rounded-md p-2 text-sm w-24 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            value={slot.startTime}
                            onChange={(e) =>
                              updateSlotTime(slot.id, e.target.value)
                            }
                          >
                            {timeOptions.map((time) => (
                              <option key={time} value={time}>
                                {time}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex-grow mr-4 mb-2 sm:mb-0 min-w-[150px]">
                          <select
                            className="bg-neutral-900 border border-neutral-700 rounded-md p-2 text-sm w-full focus:outline-none focus:ring-1 focus:ring-blue-500"
                            value={slot.tag || ""}
                            onChange={(e) => assignTag(slot.id, e.target.value)}
                          >
                            <option value="">No Tag</option>
                            {tags.map((tag) => (
                              <option key={tag.id} value={tag.id}>
                                {tag.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {slot.tag && getTagById(slot.tag) && (
                          <div
                            className="mr-4 px-3 py-1 rounded-full text-xs inline-flex items-center mb-2 sm:mb-0"
                            style={{
                              backgroundColor: `${getTagById(slot.tag)?.color}40`,
                              color: getTagById(slot.tag)?.color,
                            }}
                          >
                            <span
                              className="w-2 h-2 rounded-full inline-block mr-1"
                              style={{
                                backgroundColor: getTagById(slot.tag)?.color,
                              }}
                            ></span>
                            {getTagById(slot.tag)?.name}
                          </div>
                        )}

                        <button
                          className="p-2 text-neutral-400 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors"
                          onClick={() => deleteSlot(slot.id)}
                          title="Delete slot"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Calendar className="h-16 w-16 text-neutral-600 mx-auto mb-3" />
                    <p className="text-neutral-400 text-lg mb-1">
                      No one-off slots created
                    </p>
                    <p className="text-neutral-500 text-sm">
                      Click "Add One-off Slot" to create slots for specific
                      dates
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Calendar Preview */}
          <div className="p-4 bg-neutral-900 rounded-xl border border-neutral-800">
            <div
              className="flex justify-between items-center cursor-pointer"
              onClick={() => setShowCalendarPreview(!showCalendarPreview)}
            >
              <h2 className="text-lg font-semibold">Calendar Preview</h2>
              <button className="text-neutral-400">
                {showCalendarPreview ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <ChevronDown className="h-5 w-5" />
                )}
              </button>
            </div>

            {showCalendarPreview && (
              <div className="mt-4">
                <div
                  className="overflow-x-auto pb-2"
                  style={{ WebkitOverflowScrolling: "touch" }}
                >
                  <div className="min-w-[640px]">
                    {/* Days header */}
                    <div className="grid grid-cols-7 gap-1 mb-2">
                      {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map(
                        (day) => (
                          <div
                            key={day}
                            className="text-center text-xs font-medium text-neutral-400 p-1 sticky top-0"
                          >
                            {day}
                          </div>
                        )
                      )}
                    </div>
                    {/* Calendar grid */}
                    {calendarData().map((week, weekIndex) => (
                      <div
                        key={weekIndex}
                        className="grid grid-cols-7 gap-1 mb-1"
                      >
                        {week.map((day, dayIndex) => {
                          const isToday =
                            new Date().toDateString() ===
                            day.date.toDateString();
                          const hasSlots = day.slots.length > 0;
                          const hasOneOff = day.slots.some(
                            (slot) => !slot.isRecurring
                          );

                          return (
                            <div
                              key={dayIndex}
                              className={`
p-2 rounded min-h-24 border
${isToday ? "border-blue-500 bg-blue-900/20" : "border-neutral-800 bg-black"}
${hasOneOff ? "border-green-500 border-opacity-50" : ""}
`}
                            >
                              <div className="text-right text-xs mb-1">
                                <span
                                  className={`${isToday ? "bg-blue-500 text-white px-1.5 py-0.5 rounded-full" : "text-neutral-400"}`}
                                >
                                  {day.dayNumber}
                                </span>
                              </div>

                              {/* Slots for this day */}
                              <div className="space-y-1.5">
                                {day.slots.slice(0, 3).map((slot) => {
                                  const tag = getTagById(slot.tag);
                                  return (
                                    <div
                                      key={slot.id}
                                      className={`flex flex-col text-xs p-1.5 rounded ${
                                        slot.isRecurring
                                          ? "bg-neutral-900"
                                          : "bg-green-900/20 border border-green-800/30"
                                      }`}
                                    >
                                      {/* Time display */}
                                      <div className="w-full flex justify-between">
                                        <span className="text-neutral-300">
                                          {slot.startTime}
                                        </span>
                                      </div>

                                      {/* One-off indicator on separate line */}
                                      {!slot.isRecurring && (
                                        <div className="mt-1 mb-1">
                                          <span className="text-green-400 text-xs bg-green-900/30 px-1 py-0.5 rounded-full">
                                            One-off
                                          </span>
                                        </div>
                                      )}

                                      {/* Tag displayed underneath */}
                                      <div className="mt-1">
                                        {tag && (
                                          <div
                                            className="flex items-center text-xs"
                                            style={{ color: tag.color }}
                                          >
                                            <span
                                              className="w-1.5 h-1.5 rounded-full mr-1"
                                              style={{
                                                backgroundColor: tag.color,
                                              }}
                                            />
                                            <span
                                              className="truncate max-w-full"
                                              title={tag.name}
                                            >
                                              {truncateText(tag.name, 10)}
                                            </span>
                                          </div>
                                        )}
                                        {!tag && (
                                          <span className="text-neutral-500 text-xs italic">
                                            No tag
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}

                                {day.slots.length > 3 && (
                                  <div className="text-center text-xs text-neutral-500 mt-1 py-1 bg-neutral-900/50 rounded">
                                    +{day.slots.length - 3} more
                                  </div>
                                )}

                                {day.slots.length === 0 && (
                                  <div className="flex items-center justify-center h-6 text-xs text-neutral-500 italic">
                                    No slots
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mobile hint */}
                <div className="text-center mt-3 text-xs text-neutral-500 md:hidden">
                  <span>← Swipe to see more →</span>
                </div>
              </div>
            )}
          </div>

          {/* Save Status Indicator */}
          <div className="flex justify-end mt-6">
            {saveStatus === "success" && (
              <div className="flex items-center text-green-400 transition-opacity">
                <CheckCircle2 className="h-5 w-5 mr-1" />
                <span>Saved successfully</span>
              </div>
            )}

            {saveStatus === "error" && (
              <div className="flex items-center text-red-400 transition-opacity">
                <AlertCircle className="h-5 w-5 mr-1" />
                <span>Error saving changes</span>
              </div>
            )}

            {isDirty && saveStatus === "idle" && (
              <div className="text-amber-400 text-sm flex items-center transition-opacity">
                <span className="inline-block w-2 h-2 rounded-full bg-amber-400 mr-2"></span>
                <span>Auto-saving changes...</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tag Delete Modal */}
      {showTagDeleteModal && tagToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center p-4 z-50">
          <div className="bg-neutral-900 rounded-xl border border-neutral-800 max-w-sm w-full p-5">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Delete Tag</h3>
              <button
                className="text-neutral-400 hover:text-white"
                onClick={() => setShowTagDeleteModal(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4">
              <div className="flex items-center mb-3">
                <div
                  className="w-4 h-4 rounded-full mr-2"
                  style={{ backgroundColor: tagToDelete.color }}
                ></div>
                <span className="font-medium">{tagToDelete.name}</span>
              </div>

              {slots.some((slot) => slot.tag === tagToDelete.id) ? (
                <p className="text-neutral-300 text-sm">
                  This tag is currently being used in your schedule. Deleting it
                  will remove it from all time slots.
                </p>
              ) : (
                <p className="text-neutral-300 text-sm">
                  Are you sure you want to delete this tag?
                </p>
              )}
            </div>

            <div className="flex justify-end space-x-3">
              <button
                className="px-4 py-2 border border-neutral-700 rounded-full text-neutral-300 hover:bg-neutral-800 text-sm transition-colors"
                onClick={() => setShowTagDeleteModal(false)}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 bg-red-500 text-white rounded-full hover:bg-red-600 text-sm transition-colors"
                onClick={confirmDeleteTag}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SchedulingPage;
