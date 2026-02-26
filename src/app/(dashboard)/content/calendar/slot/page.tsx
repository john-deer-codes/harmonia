// // app/content/calendar/slot/page.tsx

"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import toast from "react-hot-toast";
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
  Edit,
  GripVertical,
  MoreVertical,
  ExternalLink,
} from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { slotStorage, Slot, Tag, SlotManagerConfig } from "@/utils/slotStorage";
import {
  slotApiService,
  EvergreenPool,
  EvergreenPost,
} from "@/utils/slotApiService";
import { useUserAccount } from "@/components/editor/context/account";
import DraftPicker from "@/components/ui/DraftPicker";
import { Content } from "@/types/drafts";
import { draftStorage } from "@/utils/draftStorage";

// Sortable Post Item Component
interface SortablePostItemProps {
  post: EvergreenPost;
  index: number;
  onDelete: (postId: string) => void;
  onWeightChange: (postId: string, weight: number) => void;
}

// Helper function to get content snippet for display
const getContentSnippet = (
  evergreenPost: EvergreenPost,
  maxLength: number = 100
): string => {
  let contentText = "";

  if (evergreenPost.draft?.content) {
    const draftContent = evergreenPost.draft.content;

    // Unified Content type: posts is an object with platform keys
    if (
      draftContent.posts &&
      typeof draftContent.posts === "object" &&
      !Array.isArray(draftContent.posts)
    ) {
      // Find the first platform with posts
      const platforms = Object.keys(draftContent.posts);
      for (const platform of platforms) {
        const postsArr = draftContent.posts[platform];
        if (Array.isArray(postsArr) && postsArr.length > 0) {
          contentText = postsArr[0]?.content || "";
          if (contentText) break;
        }
      }
    } else {
      // Fallback: direct platform keys (e.g., twitter, linkedIn, etc.)
      const platforms = Object.keys(draftContent);
      for (const platform of platforms) {
        const postsArr = draftContent[platform];
        if (Array.isArray(postsArr) && postsArr.length > 0) {
          contentText = postsArr[0]?.content || "";
          if (contentText) break;
        }
      }
    }
  }

  // Fallback: If we still don't have content, try to use other fields
  if (!contentText && evergreenPost.draft) {
    const draft = evergreenPost.draft as any;
    contentText = draft.text || draft.body || draft.message || "";
  }

  if (!contentText) {
    return "No content available";
  }

  if (contentText.length <= maxLength) {
    return contentText;
  }

  return contentText.substring(0, maxLength) + "...";
};

function SortablePostItem({
  post,
  index,
  onDelete,
  onWeightChange,
}: SortablePostItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: post.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const contentSnippet = getContentSnippet(post, 80);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center p-2 bg-card rounded border border-border ${
        isDragging ? "shadow-lg z-10" : ""
      }`}
    >
      {/* Drag Handle */}
      <button
        className="text-muted-foreground hover:text-foreground transition-colors mr-2 cursor-grab active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={16} />
      </button>

      <span className="text-xs text-muted-foreground w-8">#{index + 1}</span>
      <div className="flex-1 px-3">
        <p className="text-sm text-foreground">{contentSnippet}</p>
        <div className="flex items-center text-xs text-muted-foreground mt-1 space-x-3">
          <span>Used {post.timesUsed} times</span>
          <div className="flex items-center space-x-1">
            <span>Weight:</span>
            <input
              type="number"
              min={1}
              className="w-12 px-1 py-0.5 rounded border border-border bg-muted text-xs text-foreground"
              value={post.weight}
              onChange={(e) => {
                const newWeight = Math.max(1, parseInt(e.target.value) || 1);
                onWeightChange(post.id, newWeight);
              }}
            />
          </div>
          {post.lastUsedAt && (
            <span>
              Last used: {new Date(post.lastUsedAt).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>
      <button
        className="text-muted-foreground hover:text-red-400 transition-colors p-1"
        onClick={() => onDelete(post.id)}
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

// Note: EvergreenPost and EvergreenPool interfaces now imported from slotApiService
// Note: Slot interface now includes evergreen behavior fields (slotBehavior, evergreenPoolId, fallbackToEvergreen)

const MAX_TAB_LENGTH = 12;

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
  // Get current team data
  const {
    currentTeamId,
    getCurrentTeam,
    isLoading: userLoading,
  } = useUserAccount();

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

  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Grid-specific state
  const [timeSlots, setTimeSlots] = useState<string[]>([]);
  const [selectedSlots, setSelectedSlots] = useState<Set<string>>(new Set());
  const [newTimeInput, setNewTimeInput] = useState<string>("");

  // Evergreen Pools state
  const [evergreenPools, setEvergreenPools] = useState<EvergreenPool[]>([]);
  const [isLoadingEvergreen, setIsLoadingEvergreen] = useState<boolean>(false);
  const [showEvergreenSection, setShowEvergreenSection] =
    useState<boolean>(false);
  const [showCreatePoolForm, setShowCreatePoolForm] = useState<boolean>(false);
  const [selectedPoolForEdit, setSelectedPoolForEdit] = useState<string | null>(
    null
  );
  const [newPoolName, setNewPoolName] = useState<string>("");
  const [newPoolDescription, setNewPoolDescription] = useState<string>("");
  const [newPoolMode, setNewPoolMode] = useState<
    "sequential" | "random" | "weighted" | "least_used"
  >("sequential");

  // Inline editing state for pools
  const [editingPool, setEditingPool] = useState<string | null>(null);
  const [editPoolName, setEditPoolName] = useState<string>("");
  const [editPoolMode, setEditPoolMode] = useState<
    "sequential" | "random" | "weighted" | "least_used"
  >("sequential");
  const [editPoolActive, setEditPoolActive] = useState<boolean>(true);

  // Post picker modal state
  const [isPickerModalOpen, setIsPickerModalOpen] = useState<boolean>(false);
  const [selectedPoolForPost, setSelectedPoolForPost] = useState<string | null>(
    null
  );

  // Time slot actions dropdown state
  const [openActionDropdown, setOpenActionDropdown] = useState<string | null>(
    null
  );

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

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

  // Convert 24-hour time to 12-hour format
  const formatTime12Hour = (time24: string): string => {
    const [hour, minute] = time24.split(":").map(Number);
    const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    const ampm = hour < 12 ? "AM" : "PM";
    return `${hour12}:${minute.toString().padStart(2, "0")} ${ampm}`;
  };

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

  // Get current time rounded to nearest 15-minute interval
  const getCurrentTimeRounded = (): string => {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    // Round to nearest 15-minute interval
    const roundedMinute = Math.ceil(currentMinute / 15) * 15;
    let adjustedHour = roundedMinute >= 60 ? currentHour + 1 : currentHour;
    const finalMinute = roundedMinute >= 60 ? 0 : roundedMinute;

    // Handle overflow past 23:59
    if (adjustedHour >= 24) {
      adjustedHour = 0;
    }

    return `${adjustedHour.toString().padStart(2, "0")}:${finalMinute.toString().padStart(2, "0")}`;
  };

  // Generate time options starting from current time or a specific time
  const generateTimeOptionsStartingFrom = (startTime?: string): string[] => {
    const allOptions = generateTimeOptions();
    const startFromTime = startTime || getCurrentTimeRounded();
    const startIndex = allOptions.findIndex((time) => time === startFromTime);

    if (startIndex === -1) return allOptions;

    // Reorder array to start from the specified time
    return [
      ...allOptions.slice(startIndex),
      ...allOptions.slice(0, startIndex),
    ];
  };

  const timeOptions = generateTimeOptions();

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
      if (!currentTeamId || userLoading) {
        return; // Wait for team to be selected
      }

      setIsLoading(true);
      setIsLoadingEvergreen(true);

      try {
        // First try to load from localStorage for immediate display
        const storedSlots = await slotStorage.getSlots(currentTeamId);
        const storedTags = await slotStorage.getTags(currentTeamId);
        const storedConfig = await slotStorage.getConfig(currentTeamId);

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
        const [serverData, evergreenData] = await Promise.all([
          slotApiService.fetchSlotData(currentTeamId),
          slotApiService.fetchEvergreenPools(currentTeamId),
        ]);

        if (serverData) {
          setSlots(serverData.slots);
          setTags(serverData.tags);
          setTimezone(serverData.config.timezone || "Africa > Lagos");
          setNaturalPosting(serverData.config.naturalPosting || false);
          initializeGridFromSlots(serverData.slots);

          // Update localStorage with server data
          slotStorage.saveAll(currentTeamId, {
            slots: serverData.slots,
            tags: serverData.tags,
            config: serverData.config,
          });

          setIsDirty(false);
        }

        if (evergreenData) {
          console.log("evergreenData", evergreenData);
          // Hydrate evergreen posts with full draft content
          const hydratedPools = await Promise.all(
            evergreenData.map(async (pool) => {
              console.log("pool", pool);
              if (!pool.posts || pool.posts.length === 0) return pool;
              const hydratedPosts = await Promise.all(
                pool.posts.map(async (post) => {
                  if (post.draft && post.draft.content) {
                    return post;
                  }

                  console.log("lol post", post);
                  // Try to get content from local storage
                  let content = await draftStorage.getContent(post.draftId);

                  console.log("lol content", content);
                  // If not found, fallback to empty object
                  if (!content) content = null;
                  return {
                    ...post,
                    draft: content
                      ? {
                          id: content.id,
                          content,
                          createdAt:
                            content.createdAt?.toString() ||
                            new Date().toISOString(),
                          updatedAt:
                            content.updatedAt?.toString() ||
                            new Date().toISOString(),
                        }
                      : post.draft,
                  };
                })
              );
              return { ...pool, posts: hydratedPosts };
            })
          );
          setEvergreenPools(hydratedPools);
        }
      } catch (error) {
        console.error("Error initializing data:", error);
      } finally {
        setIsLoading(false);
        setIsLoadingEvergreen(false);
      }
    };

    initializeData();
  }, [currentTeamId, userLoading]);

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
  const detectTimezone = async () => {
    setDetectingTimezone(true);

    try {
      const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      console.log("Detected timezone:", detectedTimezone);

      const timezoneInfo = getTimezoneInfo(detectedTimezone);
      const newTimezone = timezoneInfo
        ? timezoneInfo.displayName
        : "America > New York";

      console.log("Selected timezone:", newTimezone);

      setTimezone(newTimezone);

      // Save to backend immediately
      if (currentTeamId) {
        const config: SlotManagerConfig = {
          timezone: newTimezone,
          naturalPosting,
        };
        try {
          const success = await slotApiService.saveConfig(
            currentTeamId,
            config
          );
          if (success) {
            toast.success("Timezone updated successfully");
          } else {
            toast.error("Failed to update timezone");
          }
        } catch (error) {
          console.error("Error saving timezone:", error);
          toast.error("Error saving timezone");
        }
      }

      setDetectingTimezone(false);
      setIsDirty(true);
    } catch (error) {
      console.error("Error detecting timezone:", error);
      setTimezone("America > New York");
      setDetectingTimezone(false);
    }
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
    const dayIndex = gridDays.indexOf(gridDay);
    const fullDay = fullDays[dayIndex];

    if (newSelectedSlots.has(slotKey)) {
      newSelectedSlots.delete(slotKey);

      // Find and delete the slot from backend if it exists
      const existingSlot = slots.find(
        (slot) =>
          slot.startTime === time && slot.day === fullDay && slot.isRecurring
      );

      if (existingSlot && currentTeamId) {
        try {
          await slotApiService.deleteSlot(currentTeamId, existingSlot.id);
          toast.success(
            `Removed recurring slot for ${fullDay} at ${formatTime12Hour(time)}`
          );
        } catch (error) {
          console.error("Error deleting slot:", error);
          toast.error("Failed to remove recurring slot");
          return;
        }
      }
    } else {
      newSelectedSlots.add(slotKey);

      // Get the existing tag for this time (if any)
      const existingTagForTime = slots.find(
        (slot) => slot.startTime === time && slot.isRecurring
      )?.tag;

      // Create new slot in the backend
      if (currentTeamId) {
        try {
          const newSlotData = {
            day: fullDay as Slot["day"],
            startTime: time,
            isRecurring: true,
            tag: existingTagForTime,
          };

          const createdSlot = await slotApiService.createSlot(
            currentTeamId,
            newSlotData
          );
          if (createdSlot && !(createdSlot as any).error) {
            toast.success(
              `Added recurring slot for ${fullDay} at ${formatTime12Hour(time)}`
            );
          } else if (createdSlot && (createdSlot as any).error) {
            const err = (createdSlot as any).error;
            if (err.code === 403) {
              toast.error(
                "You do not have permission to create slots for this team."
              );
            } else {
              toast.error(err.message || "Failed to create recurring slot");
            }
            newSelectedSlots.delete(slotKey);
            return;
          } else {
            toast.error("Failed to create recurring slot");
            newSelectedSlots.delete(slotKey);
            return;
          }
        } catch (error) {
          console.error("Error creating slot:", error);
          toast.error("Failed to create recurring slot");
          newSelectedSlots.delete(slotKey);
          return;
        }
      }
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
    const timeToAdd = newTimeInput || getCurrentTimeRounded();
    if (timeSlots.includes(timeToAdd)) return;

    const newTimeSlots = [...timeSlots, timeToAdd].sort((a, b) => {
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
  const removeTimeSlot = async (timeToRemove: string) => {
    // Find all slots for this time that need to be deleted
    const slotsToDelete = slots.filter(
      (slot) => slot.startTime === timeToRemove && slot.isRecurring
    );

    // Delete from backend
    if (currentTeamId) {
      for (const slot of slotsToDelete) {
        try {
          await slotApiService.deleteSlot(currentTeamId, slot.id);
        } catch (error) {
          console.error("Error deleting slot:", error);
        }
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
      toast.error("Please select a date for the one-off slot.");
      return;
    }

    const date = new Date(newOneOffDate);
    const day = fullDays[date.getDay()];

    // Start from current time for better UX
    const timeOptionsFromCurrent = generateTimeOptionsStartingFrom();
    let time = timeOptionsFromCurrent[0];
    let timeIndex = 0;

    // Find an available time starting from current time
    while (
      timeSlotExists(day, time, false, newOneOffDate) &&
      timeIndex < timeOptionsFromCurrent.length - 1
    ) {
      timeIndex++;
      time = timeOptionsFromCurrent[timeIndex];
    }

    if (timeSlotExists(day, time, false, newOneOffDate)) {
      toast.error(
        `All available time slots for this date are already scheduled.`
      );
      return;
    }

    const newSlotData = {
      day: day as Slot["day"],
      startTime: time,
      isRecurring: false,
      specificDate: newOneOffDate,
    };

    if (!currentTeamId) {
      toast.error("No team selected");
      return;
    }

    try {
      const createdSlot = await slotApiService.createSlot(
        currentTeamId,
        newSlotData
      );

      if (createdSlot && !(createdSlot as any).error) {
        setSlots([...slots, createdSlot as Slot]);
        toast.success("One-off slot created successfully");
      } else if (createdSlot && (createdSlot as any).error) {
        const err = (createdSlot as any).error;
        if (err.code === 403) {
          toast.error(
            "You do not have permission to create slots for this team."
          );
        } else {
          toast.error(err.message || "Failed to create one-off slot");
        }
      } else {
        toast.error("Failed to create one-off slot");
      }
    } catch (error) {
      console.error("Error creating slot:", error);
      toast.error("Error creating one-off slot");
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

  // Get all one-off slots (excluding user calendar events)
  const getOneOffSlots = (): Slot[] => {
    const oneOffSlots = slots.filter((slot) => !slot.isRecurring);
    
    return oneOffSlots
      .filter((slot) => !slot.isUserCalendarEvent)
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
        toast.error(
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
  const updateSlotTime = async (slotId: string, newTime: string) => {
    const slotToUpdate = slots.find((slot) => slot.id === slotId);

    if (!slotToUpdate || !currentTeamId) {
      return;
    }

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
        toast.error(`A slot at ${newTime} already exists for this date.`);
        return;
      }
    } else {
      if (timeSlotExists(slotToUpdate.day, newTime, true)) {
        toast.error(
          `A slot at ${newTime} already exists for ${slotToUpdate.day}.`
        );
        return;
      }
    }

    const updatedSlot = {
      ...slotToUpdate,
      startTime: newTime,
      updatedAt: new Date().toISOString(),
    };

    try {
      const success = await slotApiService.updateSlot(
        currentTeamId,
        slotId,
        updatedSlot
      );
      if (success) {
        setSlots(
          slots.map((slot) => (slot.id === slotId ? updatedSlot : slot))
        );
        toast.success("Slot time updated successfully.");
        setIsDirty(true);
      } else {
        toast.error("Failed to update slot time.");
      }
    } catch (error) {
      console.error("Error updating slot time:", error);
      toast.error("An error occurred while updating the slot time.");
    }
  };

  // Delete a slot
  const deleteSlot = async (slotId: string) => {
    if (!currentTeamId) {
      console.error("No team selected for deleting slot");
      return;
    }

    // Check if slot is auctioned (only for one-off slots)
    const slotToDelete = slots.find((slot) => slot.id === slotId);
    if (
      slotToDelete &&
      !slotToDelete.isRecurring &&
      slotToDelete.status === "auctioned"
    ) {
      toast.error("Cannot delete an auctioned slot");
      return;
    }

    try {
      const success = await slotApiService.deleteSlot(currentTeamId, slotId);

      if (success) {
        setSlots(slots.filter((slot) => slot.id !== slotId));
        toast.success("Slot deleted successfully");
      } else {
        toast.error("Failed to delete slot");
      }
    } catch (error) {
      console.error("Error deleting slot:", error);
      toast.error("Error deleting slot");
    }
  };

  // Add a new tag
  const addTag = async () => {
    if (tags.length >= MAX_TAB_LENGTH) {
      toast.error(`You can only create up to ${MAX_TAB_LENGTH} tags.`);
      return;
    }

    if (!newTagName.trim()) {
      toast.error("Please enter a tag name.");
      return;
    }

    const newTagData = {
      name: newTagName,
      color: newTagColor,
    };

    if (!currentTeamId) {
      toast.error("No team selected");
      return;
    }

    try {
      const createdTag = await slotApiService.createTag(
        currentTeamId,
        newTagData
      );

      if (createdTag) {
        setTags([...tags, createdTag]);
        toast.success(`Tag "${createdTag.name}" created successfully`);
      } else {
        toast.error("Failed to create tag");
      }
    } catch (error) {
      console.error("Error creating tag:", error);
      toast.error("Error creating tag");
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
    if (!currentTeamId) {
      console.error("No team selected for creating slot");
      return null;
    }

    const dayIndex = gridDays.indexOf(gridDay);
    const fullDay = fullDays[dayIndex];

    const newSlotData = {
      day: fullDay as Slot["day"],
      startTime: time,
      isRecurring: true,
    };

    try {
      const createdSlot = await slotApiService.createSlot(
        currentTeamId,
        newSlotData
      );
      if (createdSlot && !(createdSlot as any).error) {
        return createdSlot as Slot;
      } else if (createdSlot && (createdSlot as any).error) {
        const err = (createdSlot as any).error;
        if (err.code === 403) {
          toast.error(
            "You do not have permission to create slots for this team."
          );
        } else {
          toast.error(err.message || "Failed to create slot");
        }
        return null;
      } else {
        toast.error("Failed to create slot");
        return null;
      }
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

    if (!currentTeamId) {
      console.error("No team selected for deleting tag");
      return;
    }

    try {
      const success = await slotApiService.deleteTag(
        currentTeamId,
        tagToDelete.id
      );

      if (success) {
        const updatedSlots = slots.map((slot) =>
          slot.tag === tagToDelete.id ? { ...slot, tag: undefined } : slot
        );

        setSlots(updatedSlots);
        setTags(tags.filter((t) => t.id !== tagToDelete.id));

        toast.success(`Tag "${tagToDelete.name}" deleted successfully`);
      } else {
        toast.error("Failed to delete tag");
      }
    } catch (error) {
      console.error("Error deleting tag:", error);
      toast.error("Error deleting tag");
    }

    setShowTagDeleteModal(false);
    setTagToDelete(null);
  };

  // Get tag by ID
  const getTagById = (tagId?: string): Tag | null => {
    if (!tagId) return null;
    return tags.find((tag) => tag.id === tagId) || null;
  };

  // Inline editing functions for pools
  const startEditingPool = (pool: EvergreenPool) => {
    setEditingPool(pool.id);
    setEditPoolName(pool.name);
    setEditPoolMode(pool.selectionMode);
    setEditPoolActive(pool.isActive);
  };

  // Add state for pool edit loading
  const [isSavingPoolEdit, setIsSavingPoolEdit] = useState<boolean>(false);

  const savePoolEdit = async (poolId: string) => {
    if (!currentTeamId) {
      toast.error("No team selected");
      return;
    }

    setIsSavingPoolEdit(true);
    try {
      const updateData = {
        name: editPoolName,
        selectionMode: editPoolMode,
        isActive: editPoolActive,
      };

      const updatedPool = await slotApiService.updateEvergreenPool(
        currentTeamId,
        poolId,
        updateData
      );

      if (updatedPool) {
        const updatedPools = evergreenPools.map((pool) =>
          pool.id === poolId ? updatedPool : pool
        );
        setEvergreenPools(updatedPools);
        setEditingPool(null);
        toast.success("Pool updated successfully!");
      } else {
        toast.error("Failed to update pool");
      }
    } catch (error) {
      console.error("Error updating pool:", error);
      toast.error("Error updating pool");
    } finally {
      setIsSavingPoolEdit(false);
    }
  };

  const cancelPoolEdit = () => {
    setEditingPool(null);
    setEditPoolName("");
    setEditPoolMode("sequential");
    setEditPoolActive(true);
  };

  // Handle adding posts from picker modal
  const openPostPicker = (poolId: string) => {
    setSelectedPoolForPost(poolId);
    setIsPickerModalOpen(true);
  };

  const handlePostSelection = async (selectedContent: Content) => {
    if (!selectedPoolForPost || !currentTeamId) return;

    try {
      // Create the post using the API
      const postData = {
        poolId: selectedPoolForPost,
        draftId: selectedContent.id,
        position:
          evergreenPools.find((p) => p.id === selectedPoolForPost)?.posts
            ?.length || 0,
        weight: 1,
        timesUsed: 0,
        isActive: true,
      };

      const createdPost = await slotApiService.createEvergreenPost(
        currentTeamId,
        postData
      );

      // Handle duplicate error (409)
      if (
        createdPost &&
        (createdPost as any).error &&
        (createdPost as any).error.code === 409
      ) {
        toast.error(
          (createdPost as any).error.message ||
            "This draft is already in the pool."
        );
        return;
      }

      // Type guard: only proceed if createdPost is a valid EvergreenPost (not an error object)
      if (!createdPost || (createdPost as any).error) {
        toast.error("Failed to add post to pool");
        return;
      }

      // TypeScript type guard: ensure createdPost is EvergreenPost
      const validPost = createdPost as EvergreenPost;

      // Ensure the created post has the full content by merging with selected content
      const postWithContent: EvergreenPost = {
        ...validPost,
        draft: {
          id: selectedContent.id,
          content: selectedContent, // Store the full Content object
          createdAt:
            selectedContent.createdAt?.toString() || new Date().toISOString(),
          updatedAt:
            selectedContent.updatedAt?.toString() || new Date().toISOString(),
        },
      };

      // Update the pool with the new post
      const updatedPools = evergreenPools.map((pool) =>
        pool.id === selectedPoolForPost
          ? {
              ...pool,
              posts: [...(pool.posts || []), postWithContent],
            }
          : pool
      );

      setEvergreenPools(updatedPools);
      setIsPickerModalOpen(false);
      setSelectedPoolForPost(null);

      toast.success(
        `Added post to ${evergreenPools.find((p) => p.id === selectedPoolForPost)?.name}`
      );
    } catch (error) {
      console.error("Error adding post to pool:", error);
      toast.error("Error adding post to pool");
    }
  };

  // Handle drag end for reordering posts within a pool
  const handleDragEnd = async (event: DragEndEvent, poolId: string) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const pool = evergreenPools.find((p) => p.id === poolId);
    if (!pool || !pool.posts || !currentTeamId) return;

    const oldIndex = pool.posts.findIndex((post) => post.id === active.id);
    const newIndex = pool.posts.findIndex((post) => post.id === over.id);

    if (oldIndex === -1 || newIndex === -1) return;

    const reorderedPosts = arrayMove(pool.posts, oldIndex, newIndex);

    // Update positions to match the new order
    const updatedPosts = reorderedPosts.map((post, index) => ({
      ...post,
      position: index,
    }));

    try {
      // Send bulk update to API
      const success = await slotApiService.bulkUpdateEvergreenPosts(
        currentTeamId,
        poolId,
        updatedPosts.map((post) => ({
          id: post.id,
          position: post.position,
        }))
      );

      if (success) {
        const updatedPools = evergreenPools.map((p) =>
          p.id === poolId
            ? {
                ...p,
                posts: updatedPosts,
              }
            : p
        );

        setEvergreenPools(updatedPools);
        toast.success("Post order updated");
      } else {
        toast.error("Failed to update post order");
      }
    } catch (error) {
      console.error("Error updating post order:", error);
      toast.error("Error updating post order");
    }
  };

  // Handle post weight change
  const handlePostWeightChange = async (
    poolId: string,
    postId: string,
    newWeight: number
  ) => {
    if (!currentTeamId) {
      toast.error("No team selected");
      return;
    }

    try {
      const success = await slotApiService.updateEvergreenPost(
        currentTeamId,
        postId,
        { weight: newWeight }
      );

      if (success) {
        const updatedPools = evergreenPools.map((pool) =>
          pool.id === poolId
            ? {
                ...pool,
                posts: (pool.posts || []).map((post) =>
                  post.id === postId ? { ...post, weight: newWeight } : post
                ),
              }
            : pool
        );
        setEvergreenPools(updatedPools);
      } else {
        toast.error("Failed to update post weight");
      }
    } catch (error) {
      console.error("Error updating post weight:", error);
      toast.error("Error updating post weight");
    }
  };

  // Handle post deletion
  const handlePostDelete = async (poolId: string, postId: string) => {
    if (!currentTeamId) {
      toast.error("No team selected");
      return;
    }

    try {
      const success = await slotApiService.deleteEvergreenPost(
        currentTeamId,
        postId
      );

      if (success) {
        const updatedPools = evergreenPools.map((pool) =>
          pool.id === poolId
            ? {
                ...pool,
                posts: (pool.posts || [])
                  .filter((post) => post.id !== postId)
                  .map((post, index) => ({
                    ...post,
                    position: index, // Reorder positions after deletion
                  })),
              }
            : pool
        );
        setEvergreenPools(updatedPools);
        toast.success("Post deleted successfully");
      } else {
        toast.error("Failed to delete post");
      }
    } catch (error) {
      console.error("Error deleting post:", error);
      toast.error("Error deleting post");
    }
  };

  // Assign a tag to a slot
  const assignTag = async (slotId: string, tagId: string | undefined) => {
    const slotToUpdate = slots.find((slot) => slot.id === slotId);

    if (!slotToUpdate || !currentTeamId) {
      return;
    }

    try {
      if (slotToUpdate.isRecurring) {
        // For recurring slots, update all slots at the same time
        const slotsToUpdate = slots.filter(
          (slot) =>
            slot.isRecurring && slot.startTime === slotToUpdate.startTime
        );

        // Update all slots in parallel
        await Promise.all(
          slotsToUpdate.map(async (slot) => {
            const updatedSlot = {
              ...slot,
              tag: tagId,
              updatedAt: new Date().toISOString(),
            };
            await slotApiService.updateSlot(
              currentTeamId,
              slot.id,
              updatedSlot
            );
          })
        );

        // Update local state
        setSlots(
          slots.map((slot) =>
            slot.isRecurring && slot.startTime === slotToUpdate.startTime
              ? {
                  ...slot,
                  tag: tagId,
                  updatedAt: new Date().toISOString(),
                }
              : slot
          )
        );
      } else {
        // For one-off slots, just update the single slot
        const updatedSlot = {
          ...slotToUpdate,
          tag: tagId,
          updatedAt: new Date().toISOString(),
        };

        await slotApiService.updateSlot(currentTeamId, slotId, updatedSlot);

        // Update local state
        setSlots(
          slots.map((slot) => (slot.id === slotId ? updatedSlot : slot))
        );
      }

      setIsDirty(true);
      toast.success("Tag updated successfully");
    } catch (error) {
      console.error("Error updating slot tag:", error);
      toast.error("Failed to update slot tag");
    }
  };

  // Save changes
  const saveChanges = async () => {
    setIsSaving(true);

    if (!currentTeamId) {
      console.error("No team selected for saving config");
      toast.error("No team selected");
      setIsSaving(false);
      return;
    }

    try {
      // Only save config, since slots are already saved individually
      const config: SlotManagerConfig = { timezone, naturalPosting };

      slotStorage.saveAll(currentTeamId, { slots, tags, config });

      const success = await slotApiService.saveConfig(currentTeamId, config);

      if (success) {
        toast.success("Configuration saved successfully");
        setIsDirty(false);
      } else {
        toast.error("Failed to save configuration");
      }
    } catch (error) {
      console.error("Error saving config:", error);
      toast.error("Error saving configuration");
    } finally {
      setIsSaving(false);
    }
  };

  // Get recurring slots for a specific time
  const getRecurringSlotsForTime = (time: string): Slot[] => {
    return slots.filter((slot) => slot.startTime === time && slot.isRecurring);
  };

  // Helper function to get dropdown value from slot behavior
  const getDropdownValueFromSlot = (slot: Slot): string => {
    if (!slot.slotBehavior || slot.slotBehavior === "regular_only") {
      return "regular";
    }

    if (slot.slotBehavior === "evergreen_only" && slot.evergreenPoolId) {
      return `only_${slot.evergreenPoolId}`;
    }

    if (slot.slotBehavior === "regular_or_evergreen") {
      if (slot.evergreenPoolId) {
        return `fallback_${slot.evergreenPoolId}`;
      } else {
        return "any_fallback"; // undefined poolId = fallback to any pool
      }
    }

    return "";
  };

  // Helper function to convert dropdown value to slot behavior
  const getSlotBehaviorFromDropdown = (value: string) => {
    if (value === "regular") {
      return {
        slotBehavior: "regular_only" as const,
        evergreenPoolId: undefined,
      };
    }

    if (value === "any_fallback") {
      return {
        slotBehavior: "regular_or_evergreen" as const,
        evergreenPoolId: undefined, // undefined = fallback to any pool
      };
    }

    if (value.startsWith("fallback_")) {
      const poolId = value.replace("fallback_", "");
      return {
        slotBehavior: "regular_or_evergreen" as const,
        evergreenPoolId: poolId, // specific pool = fallback to this pool only
      };
    }

    if (value.startsWith("only_")) {
      const poolId = value.replace("only_", "");
      return {
        slotBehavior: "evergreen_only" as const,
        evergreenPoolId: poolId,
      };
    }

    return null;
  };

  // Handle clicking outside timezone dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest(".timezone-dropdown") && showTimezoneDropdown) {
        setShowTimezoneDropdown(false);
      }
      // Close actions dropdown when clicking outside
      if (!target.closest(".actions-dropdown") && openActionDropdown) {
        setOpenActionDropdown(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showTimezoneDropdown, openActionDropdown]);

  // Mark data as dirty when changes are made
  useEffect(() => {
    if (!isLoading && currentTeamId) {
      setIsDirty(true);
      // Save to localStorage for immediate persistence
      const config: SlotManagerConfig = { timezone, naturalPosting };

      // Save to IndexedDB (error recovery is handled automatically)
      slotStorage
        .saveAll(currentTeamId, { slots, tags, config })
        .catch((error) => {
          console.error("Error saving to IndexedDB:", error);
        });
    }
  }, [slots, tags, timezone, naturalPosting, isLoading]);

  // Show loading UI while data is being fetched or if no team is selected
  if (isLoading || userLoading || !currentTeamId) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mb-4"></div>
          <p className="text-lg">
            {!currentTeamId
              ? "Please select a team to manage slots..."
              : "Loading slot configuration..."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-4xl mx-auto p-4 lg:p-8">
        {" "}
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Slot Management</h1>
          <p className="text-muted-foreground mt-1">
            Configure your available slots for scheduling
          </p>
        </div>
        {/* Main content */}
        <div className="space-y-6">
          {/* Timezone Selector */}
          <div className="p-4 bg-card rounded-xl border border-border">
            <h2 className="text-lg font-semibold mb-3">Timezone</h2>
            <p className="text-muted-foreground mb-4 text-sm">
              Used for scheduling, queue, and calendar.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-grow relative timezone-dropdown">
                <button
                  className="w-full p-3 bg-background border border-border rounded-lg flex items-center justify-between"
                  onClick={() => setShowTimezoneDropdown(!showTimezoneDropdown)}
                >
                  <div className="flex items-center">
                    <MapPin className="h-4 w-4 text-muted-foreground mr-2" />
                    <span className="truncate">{getSelectedTimezone()}</span>
                  </div>
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </button>

                {showTimezoneDropdown && (
                  <div className="absolute z-10 mt-1 w-full bg-card border border-border rounded-lg shadow-lg max-h-64 overflow-auto">
                    <div className="p-2 border-b border-border sticky top-0 bg-card">
                      <div className="relative">
                        <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 transform -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Search..."
                          className="w-full pl-9 pr-3 py-2 bg-muted border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                          value={timezoneSearch}
                          onChange={(e) => setTimezoneSearch(e.target.value)}
                        />
                      </div>
                    </div>
                    {filteredTimezones.map((tz, index) => (
                      <button
                        key={index}
                        className="w-full text-left px-3 py-2 hover:bg-muted flex items-center justify-between"
                        onClick={async () => {
                          if (!currentTeamId) return;

                          try {
                            const config: SlotManagerConfig = {
                              timezone: tz.displayName,
                              naturalPosting,
                            };
                            const success = await slotApiService.saveConfig(
                              currentTeamId,
                              config
                            );

                            if (success) {
                              setTimezone(tz.displayName);
                              setShowTimezoneDropdown(false);
                              setTimezoneSearch("");
                              toast.success("Timezone updated successfully");
                            } else {
                              toast.error("Failed to update timezone");
                            }
                          } catch (error) {
                            console.error("Error updating timezone:", error);
                            toast.error("Error updating timezone");
                          }
                        }}
                      >
                        <span>{tz.displayName}</span>
                        <span className="text-muted-foreground text-sm">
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
                      className="animate-spin -ml-1 mr-2 h-4 w-4 text-foreground"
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
          <div className="p-4 bg-card rounded-xl border border-border">
            <h2 className="text-lg font-semibold mb-2">
              Natural Posting Times
            </h2>
            <p className="text-muted-foreground mb-4 text-sm">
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
                    onChange={async () => {
                      const newNaturalPosting = !naturalPosting;
                      setNaturalPosting(newNaturalPosting);

                      // Save to backend immediately
                      if (currentTeamId) {
                        const config: SlotManagerConfig = {
                          timezone,
                          naturalPosting: newNaturalPosting,
                        };
                        try {
                          const success = await slotApiService.saveConfig(
                            currentTeamId,
                            config
                          );
                          if (success) {
                            toast.success("Natural posting setting updated");
                          } else {
                            toast.error(
                              "Failed to update natural posting setting"
                            );
                          }
                        } catch (error) {
                          console.error(
                            "Error saving natural posting setting:",
                            error
                          );
                          toast.error("Error saving natural posting setting");
                        }
                      }
                      setIsDirty(true);
                    }}
                  />
                  <div
                    className={`block w-12 h-6 rounded-full transition-colors ${naturalPosting ? "bg-blue-500" : "bg-muted"}`}
                  ></div>
                  <div
                    className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition transform ${naturalPosting ? "translate-x-6" : ""}`}
                  ></div>
                </div>
                <span className="ml-3 text-sm">Enable for new slots</span>
              </label>
            </div>

            <p className="text-muted-foreground mt-3 text-xs">
              You'll still be able to override this setting when scheduling each
              draft.
            </p>
          </div>

          {/* Tag Management */}
          <div className="p-4 bg-card rounded-xl border border-border">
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
              <div className="mb-4 p-3 bg-muted rounded-lg border border-border">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-sm text-foreground mb-1">
                      Tag Name
                    </label>
                    <input
                      type="text"
                      className="w-full p-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      placeholder="Enter tag name"
                      maxLength={20}
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-muted-foreground mb-1">
                      Color
                    </label>
                    <div className="flex gap-2 mb-2">
                      {tagColorPalette.slice(0, 5).map((color, index) => (
                        <button
                          key={index}
                          className={`w-6 h-6 rounded-full border ${
                            newTagColor === color
                              ? "border-white border-2"
                              : "border-border"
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
                              : "border-border"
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
                    className="bg-muted hover:bg-muted/80 text-foreground py-1.5 px-3 rounded-full text-sm mr-2 transition-colors"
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
                <p className="text-muted-foreground italic text-sm">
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

          {/* Evergreen Pools Section */}
          <div className="p-4 bg-card rounded-xl border border-border">
            <div
              className="flex justify-between items-center cursor-pointer mb-6"
              onClick={() => setShowEvergreenSection(!showEvergreenSection)}
            >
              <div>
                <h2 className="text-lg font-semibold flex items-center">
                  <Repeat className="h-5 w-5 mr-2 text-green-500" />
                  Evergreen Post Pools
                </h2>
                <p className="text-muted-foreground text-sm mt-1">
                  Create pools of content that automatically fill empty slots
                </p>
              </div>
              <button className="text-muted-foreground">
                {showEvergreenSection ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <ChevronDown className="h-5 w-5" />
                )}
              </button>
            </div>

            {showEvergreenSection && (
              <div className="space-y-4">
                {/* Loading State */}
                {isLoadingEvergreen && (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-green-500 mr-3"></div>
                    <p className="text-muted-foreground">
                      Loading evergreen pools...
                    </p>
                  </div>
                )}

                {/* Create Pool Button */}
                {!isLoadingEvergreen && (
                  <div className="flex justify-end">
                    <button
                      className="bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-full text-sm flex items-center transition-colors"
                      onClick={() => setShowCreatePoolForm(!showCreatePoolForm)}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Create Pool
                    </button>
                  </div>
                )}

                {/* Create Pool Form */}
                {!isLoadingEvergreen && showCreatePoolForm && (
                  <div className="p-4 bg-muted rounded-lg border border-border">
                    <h3 className="text-md font-semibold mb-3 flex items-center">
                      <Repeat className="h-4 w-4 mr-2 text-green-400" />
                      Create New Evergreen Pool
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm text-foreground mb-2">
                          Pool Name
                        </label>
                        <input
                          type="text"
                          className="w-full p-3 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-green-500"
                          value={newPoolName}
                          onChange={(e) => setNewPoolName(e.target.value)}
                          placeholder="e.g., Daily Questions"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-foreground mb-2">
                          Selection Mode
                        </label>
                        <select
                          className="w-full p-3 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-green-500"
                          value={newPoolMode}
                          onChange={(e) =>
                            setNewPoolMode(e.target.value as any)
                          }
                        >
                          <option value="sequential">Sequential (Order)</option>
                          <option value="random">Random</option>
                          <option value="weighted">Weighted Random</option>
                          <option value="least_used">Least Used First</option>
                        </select>
                      </div>
                    </div>
                    <div className="mt-4">
                      <label className="block text-sm text-foreground mb-2">
                        Description
                      </label>
                      <textarea
                        className="w-full p-3 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-green-500"
                        value={newPoolDescription}
                        onChange={(e) => setNewPoolDescription(e.target.value)}
                        placeholder="Describe what this pool is for..."
                        rows={2}
                      />
                    </div>
                    <div className="flex justify-end mt-4 gap-3">
                      <button
                        className="bg-muted hover:bg-muted/80 text-foreground py-2 px-4 rounded-lg text-sm transition-colors"
                        onClick={() => {
                          setShowCreatePoolForm(false);
                          setNewPoolName("");
                          setNewPoolDescription("");
                          setNewPoolMode("sequential");
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        className="bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-lg text-sm transition-colors"
                        onClick={async () => {
                          if (!currentTeamId) {
                            toast.error("No team selected");
                            return;
                          }

                          try {
                            const poolData = {
                              teamId: currentTeamId,
                              name: newPoolName,
                              description: newPoolDescription,
                              selectionMode: newPoolMode,
                              isActive: true,
                              cooldownDays: 30,
                              currentIndex: 0,
                              totalUses: 0,
                            };

                            const createdPool =
                              await slotApiService.createEvergreenPool(
                                currentTeamId,
                                poolData
                              );

                            if (createdPool) {
                              setEvergreenPools([
                                ...evergreenPools,
                                createdPool,
                              ]);
                              setShowCreatePoolForm(false);
                              setNewPoolName("");
                              setNewPoolDescription("");
                              setNewPoolMode("sequential");
                              toast.success("Evergreen pool created!");
                            } else {
                              toast.error("Failed to create pool");
                            }
                          } catch (error) {
                            console.error("Error creating pool:", error);
                            toast.error("Error creating pool");
                          }
                        }}
                        disabled={!newPoolName.trim()}
                      >
                        Create Pool
                      </button>
                    </div>
                  </div>
                )}

                {/* Existing Pools */}
                {!isLoadingEvergreen && (
                  <div className="space-y-4">
                    {evergreenPools.map((pool) => (
                      <div
                        key={pool.id}
                        className="p-4 bg-card rounded-lg border border-border"
                      >
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex-1">
                            <div className="flex items-center mb-2">
                              {/* Pool Name - Editable */}
                              {editingPool === pool.id ? (
                                <input
                                  type="text"
                                  className="text-lg font-medium bg-muted border border-border rounded px-2 py-1 text-foreground mr-3 focus:outline-none focus:ring-1 focus:ring-green-500"
                                  value={editPoolName}
                                  onChange={(e) =>
                                    setEditPoolName(e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter")
                                      savePoolEdit(pool.id);
                                    if (e.key === "Escape") cancelPoolEdit();
                                  }}
                                  autoFocus
                                />
                              ) : (
                                <h3
                                  className="text-lg font-medium text-foreground mr-3 cursor-pointer hover:text-green-400 transition-colors"
                                  onClick={() => startEditingPool(pool)}
                                  title="Click to edit"
                                >
                                  {pool.name}
                                </h3>
                              )}

                              {/* Active Status - Editable Toggle */}
                              {editingPool === pool.id ? (
                                <label className="flex items-center cursor-pointer mr-3">
                                  <div className="relative">
                                    <input
                                      type="checkbox"
                                      className="sr-only"
                                      checked={editPoolActive}
                                      onChange={(e) =>
                                        setEditPoolActive(e.target.checked)
                                      }
                                    />
                                    <div
                                      className={`block w-8 h-4 rounded-full transition-colors ${
                                        editPoolActive
                                          ? "bg-green-500"
                                          : "bg-muted"
                                      }`}
                                    ></div>
                                    <div
                                      className={`absolute left-0.5 top-0.5 bg-white w-3 h-3 rounded-full transition transform ${
                                        editPoolActive ? "translate-x-4" : ""
                                      }`}
                                    ></div>
                                  </div>
                                  <span className="ml-2 text-xs text-muted-foreground">
                                    {editPoolActive ? "Active" : "Inactive"}
                                  </span>
                                </label>
                              ) : (
                                <span
                                  className={`px-2 py-1 rounded-full text-xs cursor-pointer hover:opacity-80 transition-opacity ${
                                    pool.isActive
                                      ? "bg-green-900/30 text-green-400"
                                      : "bg-muted text-muted-foreground"
                                  }`}
                                  onClick={() => startEditingPool(pool)}
                                  title="Click to edit"
                                >
                                  {pool.isActive ? "Active" : "Inactive"}
                                </span>
                              )}

                              {/* Selection Mode - Editable Dropdown */}
                              {editingPool === pool.id ? (
                                <select
                                  className="px-2 py-1 rounded-full text-xs bg-muted border border-border text-blue-400 ml-2 focus:outline-none focus:ring-1 focus:ring-green-500"
                                  value={editPoolMode}
                                  onChange={(e) =>
                                    setEditPoolMode(e.target.value as any)
                                  }
                                >
                                  <option value="sequential">Sequential</option>
                                  <option value="random">Random</option>
                                  <option value="weighted">Weighted</option>
                                  <option value="least_used">Least Used</option>
                                </select>
                              ) : (
                                <span
                                  className="px-2 py-1 rounded-full text-xs bg-blue-900/30 text-blue-400 ml-2 cursor-pointer hover:opacity-80 transition-opacity"
                                  onClick={() => startEditingPool(pool)}
                                  title="Click to edit"
                                >
                                  {pool.selectionMode}
                                </span>
                              )}
                            </div>

                            {/* Save/Cancel buttons when editing */}
                            {editingPool === pool.id && (
                              <div className="flex items-center space-x-2 mb-2">
                                <button
                                  className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-xs transition-colors flex items-center disabled:opacity-60 disabled:cursor-not-allowed"
                                  onClick={() => savePoolEdit(pool.id)}
                                  disabled={isSavingPoolEdit}
                                >
                                  {isSavingPoolEdit ? (
                                    <span className="flex items-center">
                                      <svg
                                        className="animate-spin h-3 w-3 mr-1"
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
                                    <>
                                      <Check className="h-3 w-3 inline mr-1" />
                                      Save
                                    </>
                                  )}
                                </button>
                                <button
                                  className="bg-muted hover:bg-muted/80 text-foreground px-3 py-1 rounded text-xs transition-colors"
                                  onClick={cancelPoolEdit}
                                  disabled={isSavingPoolEdit}
                                >
                                  <X className="h-3 w-3 inline mr-1" />
                                  Cancel
                                </button>
                              </div>
                            )}

                            {pool.description && (
                              <p className="text-muted-foreground text-sm mb-2">
                                {pool.description}
                              </p>
                            )}
                            <div className="flex items-center text-xs text-muted-foreground space-x-4">
                              <span>{pool.posts?.length || 0} posts</span>
                              <span>{pool.totalUses} total uses</span>
                              <span>{pool.cooldownDays} day cooldown</span>
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            <button
                              className="text-muted-foreground hover:text-blue-400 transition-colors p-1"
                              onClick={() => {
                                setSelectedPoolForEdit(
                                  selectedPoolForEdit === pool.id
                                    ? null
                                    : pool.id
                                );
                              }}
                              title="Edit posts"
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                            <button
                              className="text-muted-foreground hover:text-red-400 transition-colors p-1"
                              onClick={async () => {
                                if (
                                  !confirm(
                                    "Are you sure you want to delete this pool? All posts in this pool will also be deleted."
                                  )
                                ) {
                                  return;
                                }

                                if (!currentTeamId) {
                                  toast.error("No team selected");
                                  return;
                                }

                                try {
                                  const success =
                                    await slotApiService.deleteEvergreenPool(
                                      currentTeamId,
                                      pool.id
                                    );

                                  if (success) {
                                    setEvergreenPools(
                                      evergreenPools.filter(
                                        (p) => p.id !== pool.id
                                      )
                                    );
                                    toast.success("Pool deleted successfully");
                                  } else {
                                    toast.error("Failed to delete pool");
                                  }
                                } catch (error) {
                                  console.error("Error deleting pool:", error);
                                  toast.error("Error deleting pool");
                                }
                              }}
                              title="Delete pool"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {/* Pool Posts */}
                        {selectedPoolForEdit === pool.id && (
                          <div className="mt-4 p-3 bg-card rounded-lg border border-border">
                            <div className="flex items-center justify-between mb-3">
                              <h4 className="text-sm font-medium text-green-400">
                                Pool Content ({pool.posts?.length || 0} posts)
                              </h4>
                              {(pool.posts?.length || 0) > 1 && (
                                <span className="text-xs text-muted-foreground flex items-center">
                                  <GripVertical size={12} className="mr-1" />
                                  Drag to reorder
                                </span>
                              )}
                            </div>
                            {(pool.posts?.length || 0) === 0 ? (
                              <div className="text-center py-6">
                                <p className="text-muted-foreground mb-2">
                                  No posts in this pool yet
                                </p>
                                <button
                                  className="bg-green-500 hover:bg-green-600 text-white py-1 px-3 rounded text-sm transition-colors"
                                  onClick={() => openPostPicker(pool.id)}
                                >
                                  Add First Post
                                </button>
                              </div>
                            ) : (
                              <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={(event) =>
                                  handleDragEnd(event, pool.id)
                                }
                              >
                                <div className="space-y-2">
                                  <SortableContext
                                    items={(pool.posts || []).map(
                                      (post) => post.id
                                    )}
                                    strategy={verticalListSortingStrategy}
                                  >
                                    {(pool.posts || []).map((post, index) => (
                                      <SortablePostItem
                                        key={post.id}
                                        post={post}
                                        index={index}
                                        onDelete={(postId) =>
                                          handlePostDelete(pool.id, postId)
                                        }
                                        onWeightChange={(postId, weight) =>
                                          handlePostWeightChange(
                                            pool.id,
                                            postId,
                                            weight
                                          )
                                        }
                                      />
                                    ))}
                                  </SortableContext>
                                  <button
                                    className="w-full p-2 border-2 border-dashed border-border rounded text-muted-foreground hover:border-green-500 hover:text-green-400 transition-colors text-sm"
                                    onClick={() => openPostPicker(pool.id)}
                                  >
                                    + Add Post
                                  </button>
                                </div>
                              </DndContext>
                            )}
                          </div>
                        )}
                      </div>
                    ))}

                    {evergreenPools.length === 0 && (
                      <div className="text-center py-8">
                        <Repeat className="h-16 w-16 text-neutral-600 mx-auto mb-3" />
                        <p className="text-muted-foreground text-lg mb-1">
                          No evergreen pools created
                        </p>
                        <p className="text-muted-foreground text-sm">
                          Create pools of content that can automatically fill
                          empty slots
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Grid Slot Management */}
          <div className="p-4 bg-card rounded-xl border border-border">
            <div
              className="flex justify-between items-center cursor-pointer mb-6"
              onClick={() => setShowRecurringSlots(!showRecurringSlots)}
            >
              <div>
                <h2 className="text-lg font-semibold">Recurring Slots</h2>
                <p className="text-muted-foreground text-sm mt-1">
                  Select time slots and days to create your recurring schedule
                </p>
              </div>
              <button className="text-muted-foreground">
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
                <div className="bg-card rounded-lg border border-border overflow-hidden mb-4">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[800px]">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left p-2 font-medium text-foreground w-16">
                            Time
                          </th>
                          {gridDays.map((day) => (
                            <th
                              key={day}
                              className="text-center font-medium text-foreground w-6"
                            >
                              {day}
                            </th>
                          ))}
                          <th className="w-36 text-center font-medium text-foreground p-2">
                            Tag
                          </th>
                          <th className="w-40 text-center font-medium text-foreground p-2">
                            <div className="flex items-center justify-center">
                              <Repeat className="h-4 w-4 mr-1 text-green-500" />
                              Pool
                            </div>
                          </th>
                          <th className="w-2 text-center font-medium text-foreground p-2"></th>
                        </tr>
                      </thead>

                      <tbody>
                        {timeSlots.map((time, timeIndex) => (
                          <tr
                            key={time}
                            className={`border-b border-border hover:bg-muted/30 transition-colors ${
                              timeIndex % 2 === 0 ? "bg-muted/50" : ""
                            }`}
                          >
                            <td className="p-2">
                              <div className="flex items-center justify-between group">
                                <div className="relative">
                                  <select
                                    className="font-mono text-sm bg-transparent hover:text-blue-400 transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1 py-1 appearance-none pr-5"
                                    value={time}
                                    onChange={async (e) => {
                                      const newTime = e.target.value;
                                      const slotsToUpdate = slots.filter(
                                        (slot) =>
                                          slot.isRecurring &&
                                          slot.startTime === time
                                      );

                                      if (!currentTeamId) return;

                                      try {
                                        // Update all slots with this time
                                        await Promise.all(
                                          slotsToUpdate.map(async (slot) => {
                                            const updatedSlot = {
                                              ...slot,
                                              startTime: newTime,
                                              updatedAt:
                                                new Date().toISOString(),
                                            };
                                            await slotApiService.updateSlot(
                                              currentTeamId,
                                              slot.id,
                                              updatedSlot
                                            );
                                          })
                                        );

                                        // Update timeSlots array
                                        setTimeSlots((prevTimeSlots) => {
                                          const newTimeSlots =
                                            prevTimeSlots.filter(
                                              (t) => t !== time
                                            );
                                          return [
                                            ...newTimeSlots,
                                            newTime,
                                          ].sort();
                                        });

                                        // Update selectedSlots
                                        const newSelectedSlots = new Set(
                                          selectedSlots
                                        );
                                        selectedSlots.forEach((slotKey) => {
                                          if (slotKey.startsWith(`${time}-`)) {
                                            const [_, day] = slotKey.split("-");
                                            newSelectedSlots.delete(slotKey);
                                            newSelectedSlots.add(
                                              `${newTime}-${day}`
                                            );
                                          }
                                        });
                                        setSelectedSlots(newSelectedSlots);

                                        toast.success(
                                          "Time updated successfully"
                                        );
                                      } catch (error) {
                                        console.error(
                                          "Error updating time:",
                                          error
                                        );
                                        toast.error("Failed to update time");
                                      }
                                    }}
                                  >
                                    {generateTimeOptions().map((t) => (
                                      <option key={t} value={t}>
                                        {formatTime12Hour(t)}
                                      </option>
                                    ))}
                                  </select>
                                  <ChevronDown className="h-3 w-3 absolute right-0.5 top-1/2 transform -translate-y-1/2 pointer-events-none text-muted-foreground" />
                                </div>

                                <div className="flex items-center space-x-1 ml-2">
                                  <span className="text-xs text-muted-foreground">
                                    {getSelectedDaysCount(time)}/
                                    {gridDays.length}
                                  </span>

                                  <div className="relative">
                                    <button
                                      onClick={() => toggleAllDaysForTime(time)}
                                      className={`p-1 rounded hover:bg-muted transition-colors ${
                                        areAllDaysSelected(time)
                                          ? "text-blue-400"
                                          : "text-muted-foreground"
                                      }`}
                                      title={
                                        areAllDaysSelected(time)
                                          ? "Deselect all days"
                                          : "Select all days"
                                      }
                                    >
                                      {areAllDaysSelected(time) ? (
                                        <Check className="h-4 w-4" />
                                      ) : (
                                        <Plus className="h-4 w-4" />
                                      )}
                                    </button>
                                  </div>
                                </div>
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
                                <td key={day} className="p-2 text-center">
                                  <div className="flex flex-col items-center space-y-1">
                                    <button
                                      onClick={() => toggleSlot(time, day)}
                                      className={`w-8 h-8 rounded-full border-2 transition-all duration-200 hover:scale-110 ${
                                        isSlotSelected(time, day)
                                          ? "bg-blue-500 border-blue-500 text-white"
                                          : "border-border hover:border-muted-foreground"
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

                            {/* Tag Selector Column */}
                            <td className="p-2">
                              {getSelectedDaysCount(time) > 0 && (
                                <select
                                  className="bg-muted border border-border rounded-md p-2 text-xs w-full focus:outline-none focus:ring-1 focus:ring-blue-500"
                                  value={
                                    getRecurringSlotsForTime(time)[0]?.tag || ""
                                  }
                                  onChange={async (e) => {
                                    const tagId = e.target.value;
                                    // Update all recurring slots for this time
                                    const slotsToUpdate = slots.filter(
                                      (slot) =>
                                        slot.startTime === time &&
                                        slot.isRecurring
                                    );

                                    if (!currentTeamId) return;

                                    try {
                                      // Update each slot in the backend
                                      await Promise.all(
                                        slotsToUpdate.map(async (slot) => {
                                          const updatedSlot = {
                                            ...slot,
                                            tag: tagId || undefined,
                                            updatedAt: new Date().toISOString(),
                                          };
                                          await slotApiService.updateSlot(
                                            currentTeamId,
                                            slot.id,
                                            updatedSlot
                                          );
                                        })
                                      );

                                      // Update local state after all backend updates succeed
                                      const updatedSlots = slots.map((slot) => {
                                        if (
                                          slot.startTime === time &&
                                          slot.isRecurring
                                        ) {
                                          return {
                                            ...slot,
                                            tag: tagId || undefined,
                                            updatedAt: new Date().toISOString(),
                                          };
                                        }
                                        return slot;
                                      });
                                      setSlots(updatedSlots);
                                      setIsDirty(true);
                                      toast.success(
                                        "Tags updated successfully"
                                      );
                                    } catch (error) {
                                      console.error(
                                        "Error updating slot tags:",
                                        error
                                      );
                                      toast.error("Failed to update tags");
                                    }
                                  }}
                                  title="Assign tag to all slots at this time"
                                >
                                  <option value="">No Tag</option>
                                  {tags.map((tag) => (
                                    <option key={tag.id} value={tag.id}>
                                      {truncateText(tag.name, 15)}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </td>

                            {/* Evergreen Pool Selector Column */}
                            <td className="p-2">
                              {getSelectedDaysCount(time) > 0 && (
                                <select
                                  className="bg-muted border border-border rounded-md p-2 text-xs w-full focus:outline-none focus:ring-1 focus:ring-green-500"
                                  value={(() => {
                                    const firstSlot =
                                      getRecurringSlotsForTime(time)[0];
                                    return firstSlot
                                      ? getDropdownValueFromSlot(firstSlot)
                                      : "";
                                  })()}
                                  onChange={async (e) => {
                                    const selectedValue = e.target.value;
                                    if (!selectedValue || !currentTeamId)
                                      return;

                                    const behaviorData =
                                      getSlotBehaviorFromDropdown(
                                        selectedValue
                                      );
                                    if (!behaviorData) return;

                                    // Update all recurring slots for this time
                                    const slotsToUpdate =
                                      getRecurringSlotsForTime(time);

                                    try {
                                      // Update each slot in the backend
                                      await Promise.all(
                                        slotsToUpdate.map(async (slot) => {
                                          const updatedSlot = {
                                            ...slot,
                                            ...behaviorData,
                                            updatedAt: new Date().toISOString(),
                                          };
                                          await slotApiService.updateSlot(
                                            currentTeamId,
                                            slot.id,
                                            updatedSlot
                                          );
                                        })
                                      );

                                      // Update local state
                                      const updatedSlots = slots.map((slot) => {
                                        if (
                                          slot.startTime === time &&
                                          slot.isRecurring
                                        ) {
                                          return {
                                            ...slot,
                                            ...behaviorData,
                                            updatedAt: new Date().toISOString(),
                                          };
                                        }
                                        return slot;
                                      });
                                      setSlots(updatedSlots);
                                      setIsDirty(true);

                                      // Show success message
                                      let message = "";
                                      if (selectedValue === "regular") {
                                        message = "Regular content only";
                                      } else if (
                                        selectedValue === "any_fallback"
                                      ) {
                                        message = "Regular + any pool fallback";
                                      } else if (
                                        selectedValue.startsWith("fallback_")
                                      ) {
                                        const poolId = selectedValue.replace(
                                          "fallback_",
                                          ""
                                        );
                                        const pool = evergreenPools.find(
                                          (p) => p.id === poolId
                                        );
                                        message = `Regular + ${pool?.name} fallback`;
                                      } else if (
                                        selectedValue.startsWith("only_")
                                      ) {
                                        const poolId = selectedValue.replace(
                                          "only_",
                                          ""
                                        );
                                        const pool = evergreenPools.find(
                                          (p) => p.id === poolId
                                        );
                                        message = `${pool?.name} only`;
                                      }

                                      toast.success(
                                        `${formatTime12Hour(time)}: ${message}`
                                      );
                                    } catch (error) {
                                      console.error(
                                        "Error updating slot behavior:",
                                        error
                                      );
                                      toast.error(
                                        "Failed to update slot behavior"
                                      );
                                    }
                                  }}
                                  title="Configure slot behavior"
                                >
                                  <option value="">
                                    -- Select Behavior --
                                  </option>
                                  <option value="regular">
                                    Regular Content Only
                                  </option>
                                  <option value="any_fallback">
                                    Regular + Any Pool Fallback
                                  </option>

                                  {evergreenPools.filter(
                                    (pool) => pool.isActive
                                  ).length > 0 && (
                                    <optgroup label="Specific Pool Fallback">
                                      {evergreenPools
                                        .filter((pool) => pool.isActive)
                                        .map((pool) => (
                                          <option
                                            key={`fallback_${pool.id}`}
                                            value={`fallback_${pool.id}`}
                                          >
                                            Regular +{" "}
                                            {truncateText(pool.name, 15)}
                                          </option>
                                        ))}
                                    </optgroup>
                                  )}

                                  {evergreenPools.filter(
                                    (pool) => pool.isActive
                                  ).length > 0 && (
                                    <optgroup label="Evergreen Only">
                                      {evergreenPools
                                        .filter((pool) => pool.isActive)
                                        .map((pool) => (
                                          <option
                                            key={`only_${pool.id}`}
                                            value={`only_${pool.id}`}
                                          >
                                            {truncateText(pool.name, 18)} Only
                                          </option>
                                        ))}
                                    </optgroup>
                                  )}
                                </select>
                              )}
                            </td>

                            {/* Actions Column */}
                            <td className="p-2">
                              <div className="relative actions-dropdown">
                                <button
                                  onClick={() => {
                                    setOpenActionDropdown(
                                      openActionDropdown === time ? null : time
                                    );
                                  }}
                                  className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded hover:bg-muted"
                                  title="More actions"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>

                                {/* Dropdown Menu */}
                                {openActionDropdown === time && (
                                  <div className="absolute right-0 top-8 bg-card border border-border rounded-md shadow-lg z-10 min-w-[120px]">
                                    <button
                                      onClick={() => {
                                        removeTimeSlot(time);
                                        setOpenActionDropdown(null);
                                      }}
                                      className="w-full text-left px-3 py-2 text-sm text-red-400 hover:bg-muted flex items-center"
                                    >
                                      <Trash2 className="h-3 w-3 mr-2" />
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}

                        {/* Add New Time Slot Row */}
                        <tr className="border-t-2 border-border bg-muted/50">
                          <td colSpan={gridDays.length + 4} className="p-4">
                            <div className="flex gap-2 items-center">
                              <div className="flex items-center text-muted-foreground mr-2">
                                <Plus className="h-4 w-4 mr-1" />
                                <span className="text-sm font-medium">
                                  Add time slot:
                                </span>
                              </div>
                              <div className="flex-grow max-w-xs">
                                <select
                                  className="w-full p-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                                  value={
                                    newTimeInput || getCurrentTimeRounded()
                                  }
                                  onChange={(e) =>
                                    setNewTimeInput(e.target.value)
                                  }
                                >
                                  {generateTimeOptions()
                                    .filter((time) => !timeSlots.includes(time))
                                    .map((time) => (
                                      <option key={time} value={time}>
                                        {formatTime12Hour(time)}
                                      </option>
                                    ))}
                                </select>
                              </div>
                              <button
                                onClick={addTimeSlot}
                                disabled={
                                  !newTimeInput && !getCurrentTimeRounded()
                                }
                                className="bg-blue-500 hover:bg-blue-600 disabled:bg-muted disabled:cursor-not-allowed text-white py-2 px-3 rounded-lg flex items-center transition-colors text-sm"
                              >
                                <Plus className="h-4 w-4 mr-1" />
                                Add
                              </button>
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Summary */}
                {timeSlots.length > 0 && (
                  <div className="p-3 bg-muted rounded-lg border border-border">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground">
                        Total selected slots:{" "}
                        <span className="text-foreground font-medium">
                          {selectedSlots.size}
                        </span>
                      </span>
                      <span className="text-muted-foreground">
                        Time slots configured:{" "}
                        <span className="text-foreground font-medium">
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
              <div className="w-full border-t border-border"></div>
            </div>
            <div className="relative flex justify-center">
              <span className="bg-background px-4 text-sm text-muted-foreground flex items-center">
                <Calendar className="h-4 w-4 mr-2" />
                One-off Slots
              </span>
            </div>
          </div>

          <div className="p-4 bg-card rounded-xl border border-border">
            <div
              className="flex justify-between items-center cursor-pointer"
              onClick={() => setShowOneOffSlots(!showOneOffSlots)}
            >
              <div>
                <h2 className="text-lg font-semibold">One-off Slots</h2>
                <p className="text-muted-foreground text-sm mt-1">
                  Create slots for specific dates that don't repeat
                </p>
              </div>
              <button className="text-muted-foreground">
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
                  <div className="mb-6 p-4 bg-muted rounded-lg border border-border">
                    <h3 className="text-md font-semibold mb-3 flex items-center">
                      <Calendar className="h-4 w-4 mr-2 text-blue-400" />
                      Create New One-off Slot
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm text-foreground mb-2">
                          Date
                        </label>
                        <input
                          type="date"
                          className="w-full p-3 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-blue-500"
                          value={newOneOffDate}
                          onChange={(e) => setNewOneOffDate(e.target.value)}
                          min={new Date().toISOString().split("T")[0]}
                        />
                      </div>
                      <div className="flex items-end">
                        <div className="text-sm text-muted-foreground">
                          Time will be automatically assigned to the next
                          available slot
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-end mt-4 gap-3">
                      <button
                        className="bg-muted hover:bg-muted/80 text-foreground py-2 px-4 rounded-lg text-sm transition-colors"
                        onClick={() => {
                          setShowOneOffForm(false);
                          setNewOneOffDate("");
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        className="bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-lg text-sm transition-colors disabled:bg-muted disabled:cursor-not-allowed"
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
                    {getOneOffSlots().map((slot) => {
                      const isAuctioned =
                        !slot.isRecurring && slot.status === "auctioned";

                      return (
                        <div
                          key={slot.id}
                          className={`flex flex-wrap items-center bg-card p-3 rounded-lg border hover:bg-muted/30 transition-colors ${
                            isAuctioned
                              ? "border-yellow-500/30"
                              : "border-border"
                          }`}
                        >
                          <div className="flex items-center mr-4 mb-2 sm:mb-0">
                            <Calendar className="h-4 w-4 text-muted-foreground mr-2" />
                            <input
                              type="date"
                              className="bg-background border border-border rounded-md p-2 text-sm w-36 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                              value={slot.specificDate || ""}
                              onChange={(e) =>
                                updateOneOffDate(slot.id, e.target.value)
                              }
                              min={new Date().toISOString().split("T")[0]}
                              disabled={isAuctioned}
                            />
                          </div>

                          <div className="flex items-center mr-4 mb-2 sm:mb-0">
                            <Clock className="h-4 w-4 text-muted-foreground mr-2" />
                            <select
                              className="bg-background border border-border rounded-md p-2 text-sm w-32 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                              value={slot.startTime}
                              onChange={async (e) => {
                                if (!currentTeamId) return;
                                const newTime = e.target.value;

                                try {
                                  const updatedSlot = {
                                    ...slot,
                                    startTime: newTime,
                                    updatedAt: new Date().toISOString(),
                                  };

                                  const success =
                                    await slotApiService.updateSlot(
                                      currentTeamId,
                                      slot.id,
                                      updatedSlot
                                    );

                                  if (success) {
                                    setSlots(
                                      slots.map((s) =>
                                        s.id === slot.id ? updatedSlot : s
                                      )
                                    );
                                    toast.success("Time updated successfully");
                                    setIsDirty(true);
                                  } else {
                                    toast.error("Failed to update time");
                                  }
                                } catch (error) {
                                  console.error("Error updating time:", error);
                                  toast.error(
                                    "An error occurred while updating the time"
                                  );
                                }
                              }}
                              disabled={isAuctioned}
                            >
                              {generateTimeOptionsStartingFrom(
                                slot.startTime
                              ).map((time) => (
                                <option key={time} value={time}>
                                  {formatTime12Hour(time)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex-grow mr-4 mb-2 sm:mb-0 min-w-[150px]">
                            <select
                              className="bg-background border border-border rounded-md p-2 text-sm w-full focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                              value={slot.tag || ""}
                              onChange={async (e) => {
                                const tagId = e.target.value || undefined;
                                if (!currentTeamId) return;
                                try {
                                  const success =
                                    await slotApiService.updateSlot(
                                      currentTeamId,
                                      slot.id,
                                      { tag: tagId }
                                    );
                                  if (success) {
                                    const updatedSlot = {
                                      ...slot,
                                      tag: tagId,
                                      updatedAt: new Date().toISOString(),
                                    };
                                    setSlots(
                                      slots.map((s) =>
                                        s.id === slot.id ? updatedSlot : s
                                      )
                                    );
                                    toast.success("Tag updated successfully.");
                                    setIsDirty(true);
                                  } else {
                                    toast.error("Failed to update tag.");
                                  }
                                } catch (error) {
                                  console.error("Error updating tag:", error);
                                  toast.error(
                                    "An error occurred while updating the tag."
                                  );
                                }
                              }}
                              disabled={isAuctioned}
                            >
                              <option value="">No Tag</option>
                              {tags.map((tag) => (
                                <option key={tag.id} value={tag.id}>
                                  {tag.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          {isAuctioned && (
                            <div className="mr-4 px-3 py-1 rounded-full text-xs inline-flex items-center mb-2 sm:mb-0 bg-yellow-900/30 text-yellow-400">
                              Auctioned
                            </div>
                          )}

                          <button
                            className={`p-2 rounded-md transition-colors ${
                              isAuctioned
                                ? "text-muted-foreground cursor-not-allowed"
                                : "text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                            }`}
                            onClick={() => deleteSlot(slot.id)}
                            disabled={isAuctioned}
                            title={
                              isAuctioned
                                ? "Cannot delete auctioned slot"
                                : "Delete slot"
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Calendar className="h-16 w-16 text-neutral-600 mx-auto mb-3" />
                    <p className="text-muted-foreground text-lg mb-1">
                      No one-off slots created
                    </p>
                    <p className="text-muted-foreground text-sm">
                      Click "Add One-off Slot" to create slots for specific
                      dates
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Calendar Preview */}
          <div className="p-4 bg-card rounded-xl border border-border">
            <div
              className="flex justify-between items-center cursor-pointer"
              onClick={() => setShowCalendarPreview(!showCalendarPreview)}
            >
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">Calendar Preview</h2>
                <a
                  href="/content/calendar"
                  className="ml-2 text-blue-400 hover:text-blue-600 transition-colors"
                  title="Go to full calendar"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExternalLink className="h-5 w-5 inline" />
                </a>
              </div>
              <button className="text-muted-foreground">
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
                            className="text-center text-xs font-medium text-muted-foreground p-1 sticky top-0"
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
${isToday ? "border-blue-500 bg-blue-900/20" : "border-border bg-card"}
${hasOneOff ? "border-green-500 border-opacity-50" : ""}
`}
                            >
                              <div className="text-right text-xs mb-1">
                                <span
                                  className={`${isToday ? "bg-blue-500 text-white px-1.5 py-0.5 rounded-full" : "text-muted-foreground"}`}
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
                                          ? "bg-muted"
                                          : "bg-green-900/20 border border-green-800/30"
                                      }`}
                                    >
                                      {/* Time display */}
                                      <div className="w-full flex justify-between">
                                        <span className="text-foreground">
                                          {formatTime12Hour(slot.startTime)}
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
                                          <span className="text-muted-foreground text-xs italic">
                                            No tag
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}

                                {day.slots.length > 3 && (
                                  <div className="text-center text-xs text-muted-foreground mt-1 py-1 bg-muted/50 rounded">
                                    +{day.slots.length - 3} more
                                  </div>
                                )}

                                {day.slots.length === 0 && (
                                  <div className="flex items-center justify-center h-6 text-xs text-muted-foreground italic">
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
                <div className="text-center mt-3 text-xs text-muted-foreground md:hidden">
                  <span>← Swipe to see more →</span>
                </div>
              </div>
            )}
          </div>
        </div>
        {/* Tag Delete Modal */}
        {showTagDeleteModal && tagToDelete && (
          <div className="fixed inset-0 bg-background bg-opacity-70 flex items-center justify-center p-4 z-50">
            <div className="bg-card rounded-xl border border-border max-w-sm w-full p-5">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Delete Tag</h3>
                <button
                  className="text-muted-foreground hover:text-foreground"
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
                  <p className="text-muted-foreground text-sm">
                    This tag is currently being used in your schedule. Deleting
                    it will remove it from all time slots.
                  </p>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    Are you sure you want to delete this tag?
                  </p>
                )}
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  className="px-4 py-2 border border-border rounded-full text-muted-foreground hover:bg-muted text-sm transition-colors"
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
        {/* Post Picker Modal */}
        <DraftPicker
          isOpen={isPickerModalOpen}
          onClose={() => {
            setIsPickerModalOpen(false);
            setSelectedPoolForPost(null);
          }}
          onSelect={handlePostSelection}
          title={
            selectedPoolForPost
              ? `Pick a draft to add to ${
                  evergreenPools.find((p) => p.id === selectedPoolForPost)
                    ?.name || "pool"
                } evergreen pool`
              : "Pick a draft to add"
          }
        />
      </div>
    </div>
  );
};

export default SchedulingPage;
