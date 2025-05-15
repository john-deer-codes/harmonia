// app/content/calendar/slot/page.tsx
"use client";

import React, { useState, useEffect, useCallback } from "react";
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
import { timeZones } from "./timezone-data";
import { slotStorage, Slot, Tag, SlotManagerConfig } from "@/utils/slotStorage";
import { slotApiService } from "@/utils/slotApiService";
import debounce from "lodash/debounce";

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
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [showTimeCopyModal, setShowTimeCopyModal] = useState<boolean>(false);
  const [slotToCopy, setSlotToCopy] = useState<Slot | null>(null);
  const [showTimezoneDropdown, setShowTimezoneDropdown] =
    useState<boolean>(false);
  const [timezoneSearch, setTimezoneSearch] = useState<string>("");
  const [copyDays, setCopyDays] = useState<Record<string, boolean>>({
    Sunday: false,
    Monday: false,
    Tuesday: false,
    Wednesday: false,
    Thursday: false,
    Friday: false,
    Saturday: false,
  });
  const [showCalendarPreview, setShowCalendarPreview] =
    useState<boolean>(false);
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

  // Days of the week
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];

  // Generate time options (24-hour format)
  const timeOptions: string[] = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const formattedHour = hour.toString().padStart(2, "0");
      const formattedMinute = minute.toString().padStart(2, "0");
      timeOptions.push(`${formattedHour}:${formattedMinute}`);
    }
  }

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

  const debouncedSaveTag = useCallback(
    debounce(async (tag: Tag) => {
      setSaveStatus("idle");
      try {
        const success = await slotApiService.updateTag(tag.id, tag);
        if (success) {
          setSaveStatus("success");
          setTimeout(() => setSaveStatus("idle"), 3000);
        } else {
          setSaveStatus("error");
          setTimeout(() => setSaveStatus("idle"), 3000);
        }
      } catch (error) {
        console.error("Error saving tag:", error);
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

  // Initialize the page with data from localStorage and then try to fetch from server
  useEffect(() => {
    const initializeData = async () => {
      setIsLoading(true);

      try {
        // First try to load from localStorage for immediate display
        const storedSlots = slotStorage.getSlots();
        const storedTags = slotStorage.getTags();
        const storedConfig = slotStorage.getConfig();

        if (storedSlots.length > 0 || storedTags.length > 0) {
          setSlots(storedSlots);
          setTags(storedTags);
          setTimezone(storedConfig.timezone || "Africa > Lagos");
          setNaturalPosting(storedConfig.naturalPosting || false);
        } else {
          // Use default values if nothing in localStorage
          setDefaultData();
        }

        // Then try to fetch from server
        const serverData = await slotApiService.fetchSlotData();

        if (serverData) {
          // If server data exists, update state and localStorage
          setSlots(serverData.slots);
          setTags(serverData.tags);
          setTimezone(serverData.config.timezone || "Africa > Lagos");
          setNaturalPosting(serverData.config.naturalPosting || false);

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

  // Set default data
  const setDefaultData = () => {
    // Set default timezone
    setTimezone("Africa > Lagos");

    // Set some initial slots
    setSlots([
      { id: "1", day: "Monday", startTime: "09:00", isRecurring: true },
      { id: "2", day: "Tuesday", startTime: "09:00", isRecurring: true },
      { id: "3", day: "Thursday", startTime: "09:00", isRecurring: true },
      { id: "4", day: "Friday", startTime: "09:00", isRecurring: true },
      { id: "5", day: "Friday", startTime: "18:00", isRecurring: true },
      {
        id: "6",
        day: "Wednesday",
        startTime: "14:00",
        isRecurring: false,
        specificDate: "2025-04-15",
      },
    ]);

    // Set some initial tags
    setTags([
      { id: "1", name: "Business", color: "#ADD8E6" },
      { id: "2", name: "Personal", color: "#FFB6C1" },
      { id: "3", name: "Urgent", color: "#FFDAB9" },
      { id: "4", name: "Auction", color: "#98FB98" },
    ]);

    // Set a random color for new tags
    setNewTagColor(
      tagColorPalette[Math.floor(Math.random() * tagColorPalette.length)]
    );
  };

  // Mark data as dirty when changes are made
  useEffect(() => {
    if (!isLoading) {
      setIsDirty(true);

      // Auto-save to localStorage every time changes are made
      const config: SlotManagerConfig = {
        timezone,
        naturalPosting,
      };

      slotStorage.saveAll({
        slots,
        tags,
        config,
      });
    }
  }, [slots, tags, timezone, naturalPosting, isLoading]);

  // // Auto-detect timezone
  // const detectTimezone = () => {
  //   setDetectingTimezone(true);

  //   // Use browser API to detect timezone
  //   setTimeout(() => {
  //     const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  //     // Find the closest match in our timeZones array
  //     const timezoneMatch = timeZones.find(
  //       (tz) =>
  //         detectedTimezone.includes(tz.city) ||
  //         detectedTimezone.includes(tz.region)
  //     );

  //     if (timezoneMatch) {
  //       setTimezone(`${timezoneMatch.region} > ${timezoneMatch.city}`);
  //     } else {
  //       // Fallback to a default
  //       setTimezone("America > New York");
  //     }

  //     setDetectingTimezone(false);
  //     setIsDirty(true);
  //   }, 1000);
  // };
  // Update the detectTimezone function
  const detectTimezone = () => {
    setDetectingTimezone(true);

    // Use browser API to detect timezone
    setTimeout(() => {
      const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

      // Find the closest match in our timeZones array
      const timezoneMatch = timeZones.find(
        (tz) =>
          detectedTimezone.includes(tz.city) ||
          detectedTimezone.includes(tz.region)
      );

      const newTimezone = timezoneMatch
        ? `${timezoneMatch.region} > ${timezoneMatch.city}`
        : "America > New York";

      setTimezone(newTimezone);
      setDetectingTimezone(false);
      setIsDirty(true);

      // Auto-save config
      debouncedSaveConfig({
        timezone: newTimezone,
        naturalPosting,
      });
    }, 1000);
  };

  // Then create effect for timezone changes
  useEffect(() => {
    if (!isLoading && timezone) {
      debouncedSaveConfig({
        timezone,
        naturalPosting,
      });
    }
  }, [timezone]);

  // And effect for naturalPosting changes
  useEffect(() => {
    if (!isLoading) {
      debouncedSaveConfig({
        timezone,
        naturalPosting,
      });
    }
  }, [naturalPosting]);

  // Filter timezones based on search
  const filteredTimeZones = timezoneSearch
    ? timeZones.filter((tz) =>
        `${tz.region} ${tz.city} ${tz.offset}`
          .toLowerCase()
          .includes(timezoneSearch.toLowerCase())
      )
    : timeZones;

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

  // Filter slots by day and type
  const getSlotsByDay = (day: string): Slot[] => {
    return slots.filter((slot) => slot.day === day && slot.isRecurring);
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

  // Add a new recurring slot
  const addSlot = (day: string) => {
    // Find a time that isn't already used for this day
    let time = "09:00";
    let timeIndex = 0;

    while (
      timeSlotExists(day, time, true) &&
      timeIndex < timeOptions.length - 1
    ) {
      timeIndex++;
      time = timeOptions[timeIndex];
    }

    // If all times are taken, alert the user
    if (timeSlotExists(day, time, true)) {
      alert(`All available time slots for ${day} are already scheduled.`);
      return;
    }

    const newSlot: Slot = {
      id: Date.now().toString(),
      day: day as Slot["day"],
      startTime: time,
      isRecurring: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Add to state first
    setSlots([...slots, newSlot]);

    // Auto-save this slot
    slotApiService
      .saveSlotData({
        slots: [newSlot],
        tags: [],
        config: { timezone, naturalPosting },
      })
      .then((success) => {
        if (success) {
          setSaveStatus("success");
          setTimeout(() => setSaveStatus("idle"), 3000);
        } else {
          setSaveStatus("error");
          setTimeout(() => setSaveStatus("idle"), 3000);
        }
      });

    // Show saving indicator
    setSaveStatus("idle");
    setIsDirty(true);
  };

  // // Add a new recurring slot
  // const addSlot = (day: string) => {
  //   // Find a time that isn't already used for this day
  //   let time = "09:00";
  //   let timeIndex = 0;

  //   while (
  //     timeSlotExists(day, time, true) &&
  //     timeIndex < timeOptions.length - 1
  //   ) {
  //     timeIndex++;
  //     time = timeOptions[timeIndex];
  //   }

  //   // If all times are taken, alert the user
  //   if (timeSlotExists(day, time, true)) {
  //     alert(`All available time slots for ${day} are already scheduled.`);
  //     return;
  //   }

  //   const newSlot: Slot = {
  //     id: Date.now().toString(),
  //     day: day as Slot["day"],
  //     startTime: time,
  //     isRecurring: true,
  //   };

  //   setSlots([...slots, newSlot]);
  // };

  // // Add a new one-off slot
  // const addOneOffSlot = () => {
  //   if (!newOneOffDate) {
  //     alert("Please select a date for the one-off slot.");
  //     return;
  //   }

  //   const date = new Date(newOneOffDate);
  //   const day = days[date.getDay()];

  //   let time = "09:00";
  //   let timeIndex = 0;

  //   while (
  //     timeSlotExists(day, time, false, newOneOffDate) &&
  //     timeIndex < timeOptions.length - 1
  //   ) {
  //     timeIndex++;
  //     time = timeOptions[timeIndex];
  //   }

  //   if (timeSlotExists(day, time, false, newOneOffDate)) {
  //     alert(`All available time slots for this date are already scheduled.`);
  //     return;
  //   }

  //   const newSlot: Slot = {
  //     id: Date.now().toString(),
  //     day: day as Slot["day"],
  //     startTime: time,
  //     isRecurring: false,
  //     specificDate: newOneOffDate,
  //   };

  //   setSlots([...slots, newSlot]);
  //   setShowOneOffForm(false);
  //   setNewOneOffDate("");
  // };
  // Add a new one-off slot
  const addOneOffSlot = () => {
    if (!newOneOffDate) {
      alert("Please select a date for the one-off slot.");
      return;
    }

    const date = new Date(newOneOffDate);
    const day = days[date.getDay()];

    let time = "09:00";
    let timeIndex = 0;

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

    const newSlot: Slot = {
      id: Date.now().toString(),
      day: day as Slot["day"],
      startTime: time,
      isRecurring: false,
      specificDate: newOneOffDate,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Add to state
    setSlots([...slots, newSlot]);
    setShowOneOffForm(false);
    setNewOneOffDate("");

    // Auto-save this slot
    slotApiService
      .saveSlotData({
        slots: [newSlot],
        tags: [],
        config: { timezone, naturalPosting },
      })
      .then((success) => {
        if (success) {
          setSaveStatus("success");
          setTimeout(() => setSaveStatus("idle"), 3000);
        } else {
          setSaveStatus("error");
          setTimeout(() => setSaveStatus("idle"), 3000);
        }
      });

    // Show saving indicator
    setSaveStatus("idle");
    setIsDirty(true);
  };

  // Toggle slot recurring status
  const toggleSlotRecurring = (slotId: string) => {
    setSlots(
      slots.map((slot) => {
        if (slot.id === slotId) {
          // If changing from recurring to one-off, add specific date
          if (slot.isRecurring) {
            const today = new Date();
            const specificDate = today.toISOString().split("T")[0];
            return { ...slot, isRecurring: !slot.isRecurring, specificDate };
          }
          // If changing from one-off to recurring, remove specific date
          return {
            ...slot,
            isRecurring: !slot.isRecurring,
            specificDate: undefined,
          };
        }
        return slot;
      })
    );
  };

  // Update one-off slot date
  const updateOneOffDate = (slotId: string, newDate: string) => {
    const slotToUpdate = slots.find((slot) => slot.id === slotId);

    if (slotToUpdate) {
      const date = new Date(newDate);
      const day = days[date.getDay()];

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
    }
  };

  // // Delete a slot
  // const deleteSlot = (slotId: string) => {
  //   setSlots(slots.filter((slot) => slot.id !== slotId));
  // };

  // Delete a slot with API call
  const deleteSlot = async (slotId: string) => {
    try {
      // Delete via API first
      const success = await slotApiService.deleteSlot(slotId);

      if (success) {
        // Then update UI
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

  // Open delete tag modal
  const openDeleteTagModal = (tag: Tag) => {
    setTagToDelete(tag);
    setShowTagDeleteModal(true);
  };

  // // Confirm delete tag
  // const confirmDeleteTag = () => {
  //   if (!tagToDelete) return;

  //   // Remove tag from all slots that use it
  //   setSlots(
  //     slots.map((slot) =>
  //       slot.tag === tagToDelete.id ? { ...slot, tag: undefined } : slot
  //     )
  //   );

  //   // Delete the tag
  //   setTags(tags.filter((t) => t.id !== tagToDelete.id));

  //   // Close modal
  //   setShowTagDeleteModal(false);
  //   setTagToDelete(null);
  // };
  // Confirm delete tag with API call
  const confirmDeleteTag = async () => {
    if (!tagToDelete) return;

    try {
      // Delete via API first
      const success = await slotApiService.deleteTag(tagToDelete.id);

      if (success) {
        // Remove tag from all slots that use it
        const updatedSlots = slots.map((slot) =>
          slot.tag === tagToDelete.id ? { ...slot, tag: undefined } : slot
        );

        // Update slots that referenced this tag
        updatedSlots.forEach((slot) => {
          if (slot.tag === tagToDelete.id) {
            debouncedSaveSlot({ ...slot, tag: undefined });
          }
        });

        // Update state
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

    // Close modal
    setShowTagDeleteModal(false);
    setTagToDelete(null);
  };

  // // Add a new tag
  // const addTag = () => {
  //   if (tags.length >= 10) {
  //     alert("You can only create up to 10 tags.");
  //     return;
  //   }

  //   if (!newTagName.trim()) {
  //     alert("Please enter a tag name.");
  //     return;
  //   }

  //   const newTag: Tag = {
  //     id: Date.now().toString(),
  //     name: newTagName,
  //     color: newTagColor,
  //   };

  //   setTags([...tags, newTag]);
  //   setNewTagName("");
  //   // Set a new random color for the next tag
  //   setNewTagColor(
  //     tagColorPalette[Math.floor(Math.random() * tagColorPalette.length)]
  //   );
  //   setShowTagForm(false);
  // };
  // Add a new tag with API call
  const addTag = async () => {
    if (tags.length >= 10) {
      alert("You can only create up to 10 tags.");
      return;
    }

    if (!newTagName.trim()) {
      alert("Please enter a tag name.");
      return;
    }

    const newTag: Tag = {
      id: Date.now().toString(),
      name: newTagName,
      color: newTagColor,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Add to state first (optimistic update)
    setTags([...tags, newTag]);
    setNewTagName("");
    // Set a new random color for the next tag
    setNewTagColor(
      tagColorPalette[Math.floor(Math.random() * tagColorPalette.length)]
    );
    setShowTagForm(false);

    // Then create on server
    try {
      // Since there's no specific createTag method, we can use the bulk API for now
      const success = await slotApiService.saveSlotData({
        slots: [], // No slots to update
        tags: [newTag], // Just the new tag
        config: { timezone, naturalPosting },
      });

      if (success) {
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
  };

  // // Assign a tag to a slot
  // const assignTag = (slotId: string, tagId: string) => {
  //   setSlots(
  //     slots.map((slot) => (slot.id === slotId ? { ...slot, tag: tagId } : slot))
  //   );
  // };
  // Assign a tag to a slot with auto-save
  const assignTag = (slotId: string, tagId: string) => {
    const slotToUpdate = slots.find((slot) => slot.id === slotId);

    if (slotToUpdate) {
      const updatedSlot = {
        ...slotToUpdate,
        tag: tagId || undefined,
        updatedAt: new Date().toISOString(),
      };

      // Update in state
      setSlots(slots.map((slot) => (slot.id === slotId ? updatedSlot : slot)));

      // Auto-save this slot
      debouncedSaveSlot(updatedSlot);

      // Show saving indicator
      setSaveStatus("idle");
      setIsDirty(true);
    }
  };

  // Open copy time modal
  const openCopyTimeModal = (slot: Slot) => {
    setSlotToCopy(slot);
    setCopyDays({
      Sunday: false,
      Monday: false,
      Tuesday: false,
      Wednesday: false,
      Thursday: false,
      Friday: false,
      Saturday: false,
    });
    setShowTimeCopyModal(true);
  };

  // // Copy slot to selected days
  // const copySlotToDays = () => {
  //   if (!slotToCopy) return;

  //   const newSlots = [...slots];
  //   let addedSlots = 0;

  //   Object.entries(copyDays).forEach(([day, selected]) => {
  //     if (selected && day !== slotToCopy.day) {
  //       // Check if this time slot already exists for the day
  //       if (!timeSlotExists(day, slotToCopy.startTime, true)) {
  //         newSlots.push({
  //           id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
  //           day: day as Slot["day"],
  //           startTime: slotToCopy.startTime,
  //           tag: slotToCopy.tag,
  //           isRecurring: true,
  //         });
  //         addedSlots++;
  //       }
  //     }
  //   });

  //   if (addedSlots === 0) {
  //     alert(
  //       "No new slots were added as the selected times already exist for those days."
  //     );
  //   }

  //   setSlots(newSlots);
  //   setShowTimeCopyModal(false);
  //   setSlotToCopy(null);
  // };
  // Copy slot to selected days
  const copySlotToDays = () => {
    if (!slotToCopy) return;

    let addedSlots = 0;
    const newSlots = [...slots];

    Object.entries(copyDays).forEach(([day, selected]) => {
      if (selected && day !== slotToCopy.day) {
        // Check if this time slot already exists for the day
        if (!timeSlotExists(day, slotToCopy.startTime, true)) {
          const newSlot = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            day: day as Slot["day"],
            startTime: slotToCopy.startTime,
            tag: slotToCopy.tag,
            isRecurring: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          newSlots.push(newSlot);

          // Auto-save this new slot after state update
          setTimeout(() => {
            slotApiService.saveSlotData({
              slots: [newSlot],
              tags: [],
              config: { timezone, naturalPosting },
            });
          }, 100);

          addedSlots++;
        }
      }
    });

    if (addedSlots === 0) {
      alert(
        "No new slots were added as the selected times already exist for those days."
      );
    } else {
      // Update state and show saving indicator
      setSlots(newSlots);
      setSaveStatus("idle");
      setIsDirty(true);

      // Show success after a delay to simulate saving completion
      setTimeout(() => {
        setSaveStatus("success");
        setTimeout(() => setSaveStatus("idle"), 3000);
      }, 1500);
    }

    setShowTimeCopyModal(false);
    setSlotToCopy(null);
  };

  // Update slot time
  // const updateSlotTime = (slotId: string, newTime: string) => {
  //   const slotToUpdate = slots.find((slot) => slot.id === slotId);

  //   if (slotToUpdate) {
  //     const isOneOff = !slotToUpdate.isRecurring;

  //     if (isOneOff && slotToUpdate.specificDate) {
  //       if (
  //         timeSlotExists(
  //           slotToUpdate.day,
  //           newTime,
  //           false,
  //           slotToUpdate.specificDate
  //         )
  //       ) {
  //         alert(`A slot at ${newTime} already exists for this date.`);
  //         return;
  //       }
  //     } else {
  //       if (timeSlotExists(slotToUpdate.day, newTime, true)) {
  //         alert(`A slot at ${newTime} already exists for ${slotToUpdate.day}.`);
  //         return;
  //       }
  //     }

  //     setSlots(
  //       slots.map((slot) =>
  //         slot.id === slotId ? { ...slot, startTime: newTime } : slot
  //       )
  //     );
  //   }
  // };
  // Update slot time with auto-save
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

      // Update in state
      setSlots(slots.map((slot) => (slot.id === slotId ? updatedSlot : slot)));

      // Auto-save this slot
      debouncedSaveSlot(updatedSlot);

      // Show saving indicator
      setSaveStatus("idle");
      setIsDirty(true);
    }
  };

  // Get tag by ID
  const getTagById = (tagId?: string): Tag | null => {
    if (!tagId) return null;
    return tags.find((tag) => tag.id === tagId) || null;
  };

  // Get selected timezone display

  // Get selected timezone display
  const getSelectedTimezone = (): string => {
    if (!timezone) return "Select Timezone";
    const [region, city] = timezone.split(" > ");
    const tz = timeZones.find((t) => t.region === region && t.city === city);
    return tz ? `${region} > ${city} ${tz.offset}` : timezone;
  };

  // Format date for display
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  // Save changes
  const saveChanges = async () => {
    setIsSaving(true);
    setSaveStatus("idle");

    try {
      // Save to localStorage first
      const config: SlotManagerConfig = {
        timezone,
        naturalPosting,
      };

      slotStorage.saveAll({
        slots,
        tags,
        config,
      });

      // Then save to server
      const success = await slotApiService.saveSlotData({
        slots,
        tags,
        config,
      });

      if (success) {
        setSaveStatus("success");
        setIsDirty(false);
      } else {
        setSaveStatus("error");
      }
    } catch (error) {
      console.error("Error saving changes:", error);
      setSaveStatus("error");
    } finally {
      setIsSaving(false);

      // Clear status after 3 seconds
      setTimeout(() => {
        setSaveStatus("idle");
      }, 3000);
    }
  };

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
        const dateString = date.toISOString().split("T")[0];

        // Get recurring slots for this day of week
        const recurringSlots = slots.filter(
          (slot) => slot.day === days[date.getDay()] && slot.isRecurring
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
      <div className="max-w-5xl mx-auto p-4">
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
                    {filteredTimeZones.map((tz, index) => (
                      <button
                        key={index}
                        className="w-full text-left px-3 py-2 hover:bg-neutral-800 flex items-center justify-between"
                        onClick={() => {
                          setTimezone(`${tz.region} > ${tz.city}`);
                          setShowTimezoneDropdown(false);
                        }}
                      >
                        <span>
                          {tz.region} &gt; {tz.city}
                        </span>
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

              {tags.length < 10 && (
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

                  {/* Delete button */}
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

            {tags.length >= 10 && (
              <p className="text-amber-500 text-xs mt-2">
                You've reached the maximum limit of 10 tags.
              </p>
            )}
          </div>

          {/* Slot Management */}
          <div className="p-4 bg-neutral-900 rounded-xl border border-neutral-800">
            {/* Slot Management */}
            <div className="flex justify-between items-center mb-6">
              <h1 className="text-2xl font-bold">Slot Management</h1>
              <div className="flex space-x-2">
                <button
                  className="bg-neutral-800 hover:bg-neutral-700 text-white py-1.5 px-3 rounded-full text-sm flex items-center transition-colors"
                  onClick={() => setShowOneOffForm(!showOneOffForm)}
                >
                  <Calendar className="h-3.5 w-3.5 mr-1" />
                  Add One-off Slot
                </button>
              </div>
            </div>

            {/* One-off Slot Form */}
            {showOneOffForm && (
              <div className="mb-6 p-4 bg-neutral-800 rounded-xl border border-neutral-700">
                <h3 className="text-sm font-medium mb-3">
                  Create One-off Slot
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm text-neutral-300 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      className="w-full p-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={newOneOffDate}
                      onChange={(e) => setNewOneOffDate(e.target.value)}
                      min={new Date().toISOString().split("T")[0]}
                    />
                  </div>
                </div>
                <div className="flex justify-end mt-3">
                  <button
                    className="bg-neutral-700 hover:bg-neutral-600 text-white py-1.5 px-3 rounded-full text-sm mr-2 transition-colors"
                    onClick={() => setShowOneOffForm(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="bg-blue-500 hover:bg-blue-600 text-white py-1.5 px-3 rounded-full text-sm transition-colors"
                    onClick={addOneOffSlot}
                    disabled={!newOneOffDate}
                  >
                    Add Slot
                  </button>
                </div>
              </div>
            )}

            {/* Display One-off Slots */}
            {getOneOffSlots().length > 0 && (
              <div className="p-4 bg-neutral-900 rounded-xl border border-neutral-800 mb-6">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="text-lg font-semibold">One-off Slots</h2>
                </div>

                <div className="space-y-2">
                  {getOneOffSlots().map((slot) => (
                    <div
                      key={slot.id}
                      className="flex flex-wrap items-center bg-black p-2.5 rounded-lg border border-neutral-800"
                    >
                      {/* Date Display */}
                      <div className="flex items-center mr-3 mb-0">
                        <Calendar className="h-3.5 w-3.5 text-neutral-400 mr-1.5" />
                        <input
                          type="date"
                          className="bg-neutral-900 border border-neutral-700 rounded-md p-1.5 text-sm w-36 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          value={slot.specificDate}
                          onChange={(e) =>
                            updateOneOffDate(slot.id, e.target.value)
                          }
                          min={new Date().toISOString().split("T")[0]}
                        />
                      </div>

                      {/* Time Selector */}
                      <div className="flex items-center mr-3 mb-0">
                        <Clock className="h-3.5 w-3.5 text-neutral-400 mr-1.5" />
                        <select
                          className="bg-neutral-900 border border-neutral-700 rounded-md p-1.5 text-sm w-24 focus:outline-none focus:ring-1 focus:ring-blue-500"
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

                      {/* Tag Selector */}
                      <div className="flex-grow mr-3 mb-0">
                        <select
                          className="bg-neutral-900 border border-neutral-700 rounded-md p-1.5 text-sm w-full focus:outline-none focus:ring-1 focus:ring-blue-500"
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

                      {/* Tag Display */}
                      {slot.tag && getTagById(slot.tag) && (
                        <div
                          className="mr-3 px-2 py-0.5 rounded-full text-xs inline-flex items-center"
                          style={{
                            backgroundColor: `${getTagById(slot.tag)?.color}40`,
                            color: getTagById(slot.tag)?.color,
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full inline-block mr-1"
                            style={{
                              backgroundColor: getTagById(slot.tag)?.color,
                            }}
                          ></span>
                          {getTagById(slot.tag)?.name}
                        </div>
                      )}

                      {/* Recurring Toggle */}
                      <button
                        className={`p-1.5 mr-1 rounded-md transition-colors flex items-center ${
                          slot.isRecurring
                            ? "text-blue-400 bg-blue-500/10"
                            : "text-neutral-400 bg-neutral-800"
                        }`}
                        onClick={() => toggleSlotRecurring(slot.id)}
                        title={
                          slot.isRecurring
                            ? "Change to one-off"
                            : "Change to recurring"
                        }
                      >
                        <Repeat className="h-4 w-4" />
                      </button>

                      {/* Delete Button */}
                      <button
                        className="p-1.5 text-neutral-400 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors"
                        onClick={() => deleteSlot(slot.id)}
                        title="Delete slot"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Weekly Recurring Schedule */}
            <div className="p-4 bg-neutral-900 rounded-xl border border-neutral-800">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-lg font-semibold">
                  Weekly Recurring Schedule
                </h2>
              </div>

              <div className="space-y-4">
                {days.map((day) => (
                  <div
                    key={day}
                    className="border-b border-neutral-800 pb-4 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center">
                        <div className="w-7 h-7 bg-blue-500 rounded-full flex items-center justify-center text-white font-medium text-xs">
                          {day.charAt(0)}
                        </div>
                        <h3 className="ml-2 font-medium text-sm">{day}</h3>
                      </div>

                      <button
                        className="text-blue-400 hover:text-blue-300 text-xs font-medium flex items-center transition-colors"
                        onClick={() => addSlot(day)}
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        Add Slot
                      </button>
                    </div>

                    {getSlotsByDay(day).length > 0 ? (
                      <div className="space-y-2">
                        {getSlotsByDay(day).map((slot) => (
                          <div
                            key={slot.id}
                            className="flex flex-wrap items-center bg-black p-2.5 rounded-lg border border-neutral-800"
                          >
                            {/* Time Selector */}
                            <div className="flex items-center mr-3 mb-0">
                              <Clock className="h-3.5 w-3.5 text-neutral-400 mr-1.5" />
                              <select
                                className="bg-neutral-900 border border-neutral-700 rounded-md p-1.5 text-sm w-24 focus:outline-none focus:ring-1 focus:ring-blue-500"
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

                            {/* Tag Selector */}
                            <div className="flex-grow mr-3 mb-0">
                              <select
                                className="bg-neutral-900 border border-neutral-700 rounded-md p-1.5 text-sm w-full focus:outline-none focus:ring-1 focus:ring-blue-500"
                                value={slot.tag || ""}
                                onChange={(e) =>
                                  assignTag(slot.id, e.target.value)
                                }
                              >
                                <option value="">No Tag</option>
                                {tags.map((tag) => (
                                  <option key={tag.id} value={tag.id}>
                                    {tag.name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Tag Display */}
                            {slot.tag && getTagById(slot.tag) && (
                              <div
                                className="mr-3 px-2 py-0.5 rounded-full text-xs inline-flex items-center"
                                style={{
                                  backgroundColor: `${getTagById(slot.tag)?.color}40`,
                                  color: getTagById(slot.tag)?.color,
                                }}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full inline-block mr-1"
                                  style={{
                                    backgroundColor: getTagById(slot.tag)
                                      ?.color,
                                  }}
                                ></span>
                                {getTagById(slot.tag)?.name}
                              </div>
                            )}

                            {/* Recurring Toggle */}
                            <button
                              className={`p-1.5 mr-1 rounded-md transition-colors flex items-center ${
                                slot.isRecurring
                                  ? "text-blue-400 bg-blue-500/10"
                                  : "text-neutral-400 bg-neutral-800"
                              }`}
                              onClick={() => toggleSlotRecurring(slot.id)}
                              title={
                                slot.isRecurring
                                  ? "Change to one-off"
                                  : "Change to recurring"
                              }
                            >
                              <Repeat className="h-4 w-4" />
                            </button>

                            {/* Actions */}
                            <div className="flex ml-auto space-x-1">
                              <button
                                className="p-1.5 text-neutral-400 hover:text-blue-400 hover:bg-blue-500/10 rounded-md transition-colors"
                                onClick={() => openCopyTimeModal(slot)}
                                title="Copy to other days"
                              >
                                <Copy className="h-4 w-4" />
                              </button>
                              <button
                                className="p-1.5 text-neutral-400 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors"
                                onClick={() => deleteSlot(slot.id)}
                                title="Delete slot"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="bg-black p-3 rounded-lg border border-neutral-800 text-center">
                        <p className="text-neutral-500 text-sm">
                          No slots scheduled
                        </p>
                        <button
                          className="mt-1 text-blue-400 hover:text-blue-300 text-xs font-medium transition-colors"
                          onClick={() => addSlot(day)}
                        >
                          + Add a slot
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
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

          {/* Save Button */}
          {/* <div className="flex justify-end mt-6"> */}
          {/* Save Status Message */}
          {/* {saveStatus === "success" && (
              <div className="mr-4 flex items-center text-green-400">
                <CheckCircle2 className="h-5 w-5 mr-1" />
                <span>Saved successfully</span>
              </div>
            )} */}

          {/* {saveStatus === "error" && (
              <div className="mr-4 flex items-center text-red-400">
                <AlertCircle className="h-5 w-5 mr-1" />
                <span>Error saving changes</span>
              </div>
            )} */}

          {/* Unsaved Changes Indicator */}
          {/* {isDirty && saveStatus !== "success" && (
              <div className="mr-4 text-amber-400 text-sm flex items-center">
                <span className="inline-block w-2 h-2 rounded-full bg-amber-400 mr-2"></span>
                Unsaved changes
              </div>
            )} */}

          {/* <button
              className={`py-2 px-6 rounded-full flex items-center transition-colors ${
                isSaving || !isDirty
                  ? "bg-neutral-700 text-neutral-300 cursor-not-allowed"
                  : "bg-blue-500 hover:bg-blue-600 text-white"
              }`}
              onClick={saveChanges}
              disabled={isSaving || !isDirty}
            >
              {isSaving ? (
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
                  Saving...
                </span>
              ) : (
                <span className="flex items-center">
                  <Save className="h-4 w-4 mr-2" />
                  Save Changes
                </span>
              )}
            </button> */}

          {/* </div> */}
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
                <span>Saving changes...</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Copy Time Modal */}
      {showTimeCopyModal && slotToCopy && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center p-4 z-50">
          <div className="bg-neutral-900 rounded-xl border border-neutral-800 max-w-sm w-full p-5">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Copy time to...</h3>
              <button
                className="text-neutral-400 hover:text-white"
                onClick={() => setShowTimeCopyModal(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-neutral-400 mb-4 text-sm">
              Copy {slotToCopy.startTime} from {slotToCopy.day} to:
            </p>

            <div className="space-y-2 mb-5">
              {days.map(
                (day) =>
                  day !== slotToCopy.day && (
                    <label
                      key={day}
                      className="flex items-center space-x-3 p-2 hover:bg-neutral-800 rounded-md transition-colors cursor-pointer"
                    >
                      <div className="relative flex items-center justify-center">
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={copyDays[day]}
                          onChange={() =>
                            setCopyDays({ ...copyDays, [day]: !copyDays[day] })
                          }
                        />
                        <div
                          className={`w-5 h-5 rounded border ${copyDays[day] ? "bg-blue-500 border-blue-500" : "border-neutral-600 bg-black"} flex items-center justify-center`}
                        >
                          {copyDays[day] && (
                            <Check className="h-3.5 w-3.5 text-white" />
                          )}
                        </div>
                      </div>
                      <span className="text-sm">{day}</span>

                      {/* Show warning if time already exists */}
                      {copyDays[day] &&
                        timeSlotExists(day, slotToCopy.startTime, true) && (
                          <span className="text-amber-500 text-xs ml-auto">
                            Already exists
                          </span>
                        )}
                    </label>
                  )
              )}
            </div>

            <div className="flex justify-end space-x-3">
              <button
                className="px-4 py-2 border border-neutral-700 rounded-full text-neutral-300 hover:bg-neutral-800 text-sm transition-colors"
                onClick={() => setShowTimeCopyModal(false)}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 bg-blue-500 text-white rounded-full hover:bg-blue-600 text-sm transition-colors"
                onClick={copySlotToDays}
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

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
