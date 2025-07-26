// /components/editor/SchedulePicker.tsx
"use client";

import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Clock,
  Plus,
  Loader2,
  AlertCircle,
  RefreshCw,
  CalendarPlus,
  Send,
  Check,
  Edit3,
  ChevronDown,
  ChevronUp,
  Settings,
  Twitter,
  Linkedin,
  Instagram,
  Facebook,
  Repeat2,
  SendIcon,
  Calendar as CalendarIcon,
} from "lucide-react";
import * as chrono from "chrono-node";
import { SlotApiService } from "@/utils/slotApiService";
import type { Slot, Tag } from "@/utils/slotStorage";
import { format, isAfter, isBefore } from "date-fns";
import { Content } from "@/types/drafts";
import type { ContentProvider, ContentPost } from "@/types/drafts";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import CrossPostingModal from "./CrossPostingModal";
import StaggeredPostingModal from "./StaggeredPostingModal";
import AutoRTModal from "./AutoRtSettings";
import { useEditor } from "./context/Editor";
import { useDraftStorage } from "@/hooks/useDraftStorage";

interface SchedulePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSchedule: (
    date: Date,
    metadata?: {
      staggerSettings?: any;
      autoRTSettings?: any;
      crossPostingSettings?: any;
      autoPlugsSettings?: any;
      autoDMSettings?: any;
    }
  ) => void;
  teamId?: string; // Make team context available
  socialAccountId?: string; // Current social account context
  saveContent?: (content: any, immediate?: boolean) => Promise<void>; // Save function from useDraftStorage
}

// Confirmation step component
interface ConfirmationStepProps {
  selectedDate: Date;
  onConfirm: () => void;
  onEdit: () => void;
  onCancel: () => void;
  scheduling?: boolean;
  error?: string | null;
}

const ConfirmationStep: React.FC<ConfirmationStepProps> = ({
  selectedDate,
  onConfirm,
  onEdit,
  onCancel,
  scheduling = false,
  error = null,
}) => {
  const now = new Date();
  const timeDiff = selectedDate.getTime() - now.getTime();
  const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
  const hours = Math.floor(
    (timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
  );
  const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));

  const getTimeFromNow = () => {
    if (days > 0) {
      return `in ${days} day${days > 1 ? "s" : ""} and ${hours} hour${hours !== 1 ? "s" : ""}`;
    } else if (hours > 0) {
      return `in ${hours} hour${hours > 1 ? "s" : ""} and ${minutes} minute${minutes !== 1 ? "s" : ""}`;
    } else {
      return `in ${minutes} minute${minutes !== 1 ? "s" : ""}`;
    }
  };

  return (
    <div className="px-6 py-6 text-center">
      <div className="mb-6">
        <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
          <Clock className="w-8 h-8 text-blue-400" />
        </div>
        <h3 className="text-lg font-semibold text-white mb-2">
          Confirm Schedule Time
        </h3>
        <p className="text-neutral-400 text-sm">
          Your post will be published at the time below
        </p>
      </div>

      <div className="bg-neutral-900 border border-neutral-700 rounded-lg p-4 mb-6">
        <div className="text-xl font-semibold text-white mb-1">
          {format(selectedDate, "EEEE, MMMM d, yyyy")}
        </div>
        <div className="text-2xl font-mono text-blue-400 mb-2">
          {format(selectedDate, "h:mm a")}
        </div>
        <div className="text-sm text-neutral-400">{getTimeFromNow()}</div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={onEdit}
          className="flex-1 inline-flex items-center justify-center rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm hover:shadow-md"
          disabled={scheduling}
        >
          <Edit3 className="w-4 h-4 mr-2" />
          Edit Time
        </button>
        <button
          onClick={onConfirm}
          className="flex-1 inline-flex items-center justify-center rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black shadow-md hover:shadow-lg"
          disabled={scheduling}
        >
          {scheduling ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Check className="w-4 h-4 mr-2" />
          )}
          {scheduling ? "Scheduling..." : "Confirm & Schedule"}
        </button>
      </div>
      {error && (
        <div className="text-red-400 mt-4 text-sm flex items-center justify-center gap-2">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}
    </div>
  );
};

const quickOptions = [
  {
    label: "Next available",
    getTime: () => {
      const now = new Date();
      const minutes = now.getMinutes();
      const roundedMinutes = Math.ceil(minutes / 30) * 30;
      const nextAvailable = new Date(now);
      nextAvailable.setMinutes(roundedMinutes, 0, 0);
      return nextAvailable;
    },
  },
  {
    label: "Tomorrow 9am",
    getTime: () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);
      return tomorrow;
    },
  },
  {
    label: "Tomorrow 2pm",
    getTime: () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(14, 0, 0, 0);
      return tomorrow;
    },
  },
];

export default function SchedulePickerModal({
  isOpen,
  onClose,
  onSchedule,
  teamId,
  socialAccountId,
  saveContent,
}: SchedulePickerModalProps) {
  const { editorState } = useEditor();
  const { getContent } = useDraftStorage();

  // Get real-time content from storage
  const [realTimeContent, setRealTimeContent] = useState<Content | null>(null);

  // Fetch latest content when modal opens or draft changes
  useEffect(() => {
    if (isOpen && editorState.selectedDraftId) {
      const fetchLatestContent = async () => {
        try {
          const latestContent = await getContent(editorState.selectedDraftId!);
          if (latestContent) {
            setRealTimeContent(latestContent);
          }
        } catch (error) {
          console.error("Failed to fetch latest content:", error);
        }
      };

      fetchLatestContent();
    }
  }, [isOpen, editorState.selectedDraftId, getContent]);

  // Use real-time content
  const currentContent = realTimeContent;

  const [customTimeInput, setCustomTimeInput] = useState("");
  const [customTimeError, setCustomTimeError] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [slotError, setSlotError] = useState("");
  const [scrollDateCount, setScrollDateCount] = useState<number>(7);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Keep track of scroll position to restore it after a re-render
  const scrollPositionRef = useRef<number>(0);
  const [tags, setTags] = useState<Tag[]>([]);
  const [currentTeamId, setCurrentTeamId] = useState<string | null>(null);

  // Local state to track the current draft (for cache invalidation)
  const [localDraft, setLocalDraft] = useState(currentContent);

  // Update local draft when content changes
  useEffect(() => {
    setLocalDraft(currentContent);
  }, [currentContent]);

  // Callback to update local draft state when sub-modals save changes
  const handleDraftUpdate = (updatedDraft: any) => {
    setLocalDraft(updatedDraft);
  };

  // New state for confirmation step
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);

  // Collapsible sections state
  const [quickOptionsExpanded, setQuickOptionsExpanded] = useState(false);
  const [slotsExpanded, setSlotsExpanded] = useState(false);
  const [advancedExpanded, setAdvancedExpanded] = useState(false);

  // Advanced settings toggle states
  const [staggeredPosting, setStaggeredPosting] = useState(false);
  const [crossPosting, setCrossPosting] = useState(false);
  const [autoRT, setAutoRT] = useState(false);
  const [autoPlug, setAutoPlug] = useState(false);
  const [autoDM, setAutoDM] = useState(false);

  // Auto-RT modal state
  const [showAutoRTModal, setShowAutoRTModal] = useState(false);
  const [showStaggeredPostingModal, setShowStaggeredPostingModal] =
    useState(false);
  const [showCrossPostingModal, setShowCrossPostingModal] = useState(false);
  const [selectedTime, setSelectedTime] = useState<Date | null>(null);
  const [selectedTimeSource, setSelectedTimeSource] = useState<
    "slot" | "custom" | null
  >(null);

  const [scheduling, setScheduling] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  // Set team context from props
  useEffect(() => {
    if (isOpen && teamId) {
      setCurrentTeamId(teamId);
    } else if (isOpen && !teamId) {
      setSlotError("No team context available. Please select a team first.");
    }
  }, [isOpen, teamId]);

  // Initialize toggle states from draft metadata when modal opens
  useEffect(() => {
    if (isOpen && localDraft) {
      // Initialize staggered posting state
      const staggerSettings = localDraft.metadata?.staggerSettings;
      setStaggeredPosting(staggerSettings?.enabled || false);

      // Initialize auto-RT state
      const autoRTSettings = localDraft.metadata?.autoRTSettings;
      setAutoRT(autoRTSettings?.enabled || false);

      // Initialize cross posting state from metadata
      const crossPostingSettings = localDraft.metadata?.crossPostingSettings;
      setCrossPosting(crossPostingSettings?.enabled || false);

      // Initialize other states (currently all false/disabled)
      setAutoPlug(false);
      setAutoDM(false);
    }
  }, [isOpen, localDraft]);

  // When the modal opens, if localDraft.scheduledFor is present, set selectedTime and selectedTimeSource
  useEffect(() => {
    if (isOpen && localDraft && localDraft.scheduledFor) {
      const date = new Date(localDraft.scheduledFor);
      setSelectedTime(date);
      setSelectedTimeSource("slot"); // or "custom" if you want to distinguish, but "slot" is fine for default
    }
  }, [isOpen, localDraft]);

  // Auto-disable staggered posting when post count becomes 1
  useEffect(() => {
    const postCount = localDraft ? getPostsArray(localDraft.posts).length : 0;
    if (postCount <= 1 && staggeredPosting) {
      setStaggeredPosting(false);

      // Also update draft metadata to disable it
      if (localDraft && saveContent) {
        const updatedDraft = {
          ...localDraft,
          metadata: {
            ...localDraft.metadata,
            staggerSettings: {
              ...localDraft.metadata?.staggerSettings,
              enabled: false,
            },
          },
        };
        saveContent(updatedDraft, false);
        handleDraftUpdate(updatedDraft);
      }
    }
  }, [localDraft?.posts, staggeredPosting, localDraft, saveContent]);

  // Fetch slots on open with team context
  useEffect(() => {
    if (!isOpen || !currentTeamId) return;

    setLoadingSlots(true);
    setSlotError("");

    SlotApiService.getInstance()
      .fetchSlotData(currentTeamId)
      .then((data) => {
        if (data && data.slots) {
          setSlots(data.slots);
          setTags(data.tags || []);
        } else {
          setSlotError("Could not load slots for this team.");
        }
        setLoadingSlots(false);
      })
      .catch((error) => {
        console.error("Failed to fetch slots:", error);
        setSlotError(
          "Could not load slots. Please check your team permissions."
        );
        setLoadingSlots(false);
      });
  }, [isOpen, currentTeamId]);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      setCustomTimeInput("");
      setCustomTimeError("");
      setSelectedDate(null);
      setShowConfirmation(false);
      setScrollDateCount(7); // Reset scroll
      setCurrentTeamId(null);
      setQuickOptionsExpanded(false);
      setSlotsExpanded(false);
      setAdvancedExpanded(false);
      setSelectedTime(null);
      setSelectedTimeSource(null);
      // Don't reset toggle states here - they should be set from draft metadata when modal opens
      // Reset modal states
      setShowAutoRTModal(false);
      setShowStaggeredPostingModal(false);
      setShowCrossPostingModal(false);
    }
  }, [isOpen]);

  // Handle Auto-RT enable/disable
  const handleAutoRTEnable = () => {
    // Auto-RT is already saved by the modal, just update UI state
    setAutoRT(true);
  };

  const handleAutoRTCancel = () => {
    setShowAutoRTModal(false);
    // Don't enable if it wasn't already enabled
  };

  // Handle Auto-RT toggle with immediate save
  const handleAutoRTToggle = async (enabled: boolean) => {
    setAutoRT(enabled);

    if (localDraft && saveContent) {
      const updatedDraft = {
        ...localDraft,
        metadata: {
          ...localDraft.metadata,
          autoRTSettings: enabled
            ? {
                enabled: true,
                retweets: [], // Empty retweets array - user can configure in modal
              }
            : undefined, // Remove settings when disabled
        },
      };

      await saveContent(updatedDraft, false);
      handleDraftUpdate(updatedDraft);
    }
  };

  // Handle Staggered Posting toggle with immediate save
  const handleStaggeredPostingToggle = async (enabled: boolean) => {
    if (isStaggeredPostingDisabled) return;

    setStaggeredPosting(enabled);

    if (localDraft && saveContent) {
      const updatedDraft = {
        ...localDraft,
        metadata: {
          ...localDraft.metadata,
          staggerSettings: enabled
            ? {
                enabled: true,
                intervalType: "minutes",
                intervalValue: 5,
                randomizeOffset: true,
                maxOffset: 30,
              }
            : undefined, // Remove settings when disabled
        },
      };

      await saveContent(updatedDraft, false);
      handleDraftUpdate(updatedDraft);
    }
  };

  // Handle Cross Posting toggle with immediate save
  const handleCrossPostingToggle = async (enabled: boolean) => {
    setCrossPosting(enabled);

    if (localDraft && saveContent) {
      const updatedDraft = {
        ...localDraft,
        metadata: {
          ...localDraft.metadata,
          crossPostingSettings: enabled
            ? {
                enabled: true,
                platforms: [], // User can configure platforms in modal
              }
            : undefined, // Remove settings when disabled
        },
      };

      await saveContent(updatedDraft, false);
      handleDraftUpdate(updatedDraft);
    }
  };

  // Infinite scroll: load more days when near bottom
  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    if (scrollTop + clientHeight >= scrollHeight - 100) {
      setScrollDateCount((prev) => Math.min(prev + 7, 30)); // Cap at 30 days
    }
  };

  // Group slots by date
  const getSlotsForDate = (date: Date) => {
    const dayName = format(date, "EEEE");
    const dateString = format(date, "yyyy-MM-dd");
    const recurring = slots.filter(
      (slot) => slot.isRecurring && slot.day === dayName
    );
    const oneOff = slots.filter(
      (slot) => !slot.isRecurring && slot.specificDate === dateString
    );
    const now = new Date();
    return [...recurring, ...oneOff].filter((slot) => {
      const [hour, minute] = slot.startTime.split(":").map(Number);
      const slotDate = new Date(date);
      slotDate.setHours(hour, minute, 0, 0);
      return isAfter(slotDate, now);
    });
  };

  // Helper to get tag info for a slot
  const getTagInfo = (tagId?: string) => tags.find((t) => t.id === tagId);

  // Handle time selection (show confirmation instead of immediate scheduling)
  const handleTimeSelection = (date: Date) => {
    if (scrollRef.current) {
      scrollPositionRef.current = scrollRef.current.scrollTop;
    }
    setSelectedTime(date);
    setSelectedTimeSource("slot");
    setCustomTimeError("");

    // Persist the selected time to the draft immediately
    if (
      localDraft &&
      saveContent &&
      !localDraft.campaignId &&
      !localDraft.slotId
    ) {
      const updatedDraft = {
        ...localDraft,
        scheduledFor: date,
      };
      saveContent(updatedDraft, false);
      handleDraftUpdate(updatedDraft);
    }
  };

  // Restore scroll position after selection to avoid jump
  useLayoutEffect(() => {
    if (scrollRef.current && typeof scrollPositionRef.current === "number") {
      scrollRef.current.scrollTop = scrollPositionRef.current;
    }
  }, [selectedTime]);

  // Handle final confirmation
  const handleConfirmSchedule = async () => {
    if (selectedDate && localDraft && saveContent) {
      setScheduling(true);
      setScheduleError(null);
      try {
        // Collect all relevant metadata from the draft
        const metadata: any = {};
        if (localDraft.metadata?.staggerSettings?.enabled) {
          metadata.staggerSettings = localDraft.metadata.staggerSettings;
        }
        if (localDraft.metadata?.autoRTSettings?.enabled) {
          metadata.autoRTSettings = localDraft.metadata.autoRTSettings;
        }
        if (localDraft.metadata?.crossPostingSettings) {
          metadata.crossPostingSettings =
            localDraft.metadata.crossPostingSettings;
        }
        if (localDraft.metadata?.autoPlugSettings) {
          metadata.autoPlugSettings = localDraft.metadata.autoPlugSettings;
        }
        if (localDraft.metadata?.autoDMSettings) {
          metadata.autoDMSettings = localDraft.metadata.autoDMSettings;
        }
        const updatedDraft = {
          ...localDraft,
          scheduledFor: selectedDate,
        };
        await saveContent(updatedDraft, false);
        handleDraftUpdate(updatedDraft);
        await onSchedule(selectedDate, metadata);
        setShowConfirmation(false);
        setSelectedDate(null);
      } catch (err: any) {
        setScheduleError(err?.message || "Failed to schedule post");
      } finally {
        setScheduling(false);
      }
    }
  };

  // Handle editing (go back to selection)
  const handleEditTime = () => {
    setShowConfirmation(false);
    // Keep the selectedDate as selectedTime for editing
    if (selectedDate) {
      setSelectedTime(selectedDate);
      setSelectedTimeSource("slot");
    }
  };

  // Handle custom time submit
  const handleCustomTimeSubmit = () => {
    if (!customTimeInput.trim()) {
      setCustomTimeError("Please enter a time");
      return;
    }

    try {
      const now = new Date();
      const results = chrono.parse(customTimeInput, now, { forwardDate: true });

      if (results.length === 0) {
        setCustomTimeError(
          "I couldn't understand that time. Try something like 'tomorrow at 3pm' or 'next Friday 10:30'"
        );
        return;
      }

      const parsedDate = results[0].start.date();

      if (isBefore(parsedDate, now)) {
        setCustomTimeError("Please choose a future time");
        return;
      }

      // Only select the time, don't proceed
      setSelectedTime(parsedDate);
      setSelectedTimeSource("custom");
      setCustomTimeError("");

      // Persist the selected time to the draft immediately
      if (
        localDraft &&
        saveContent &&
        !localDraft.campaignId &&
        !localDraft.slotId
      ) {
        const updatedDraft = {
          ...localDraft,
          scheduledFor: parsedDate,
        };
        saveContent(updatedDraft, false);
        handleDraftUpdate(updatedDraft);
      }
    } catch (error) {
      setCustomTimeError(
        "I couldn't understand that time. Try something like 'tomorrow at 3pm' or 'next Friday 10:30'"
      );
    }
  };

  // Keyboard accessibility: Enter submits custom time
  const handleCustomTimeKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleCustomTimeSubmit();
    }
  };

  // Handle modal close
  const handleClose = () => {
    setShowConfirmation(false);
    setSelectedDate(null);
    setCustomTimeInput("");
    setCustomTimeError("");
    setSelectedTime(null);
    setSelectedTimeSource(null);
    // Reset collapsible states
    setQuickOptionsExpanded(false);
    setSlotsExpanded(false);
    setAdvancedExpanded(false);
    // Reset toggle states to their saved values or false
    const savedStaggerSettings = localDraft?.metadata?.staggerSettings;
    const savedAutoRTSettings = localDraft?.metadata?.autoRTSettings;
    setStaggeredPosting(savedStaggerSettings?.enabled || false);
    setAutoRT(savedAutoRTSettings?.enabled || false);
    setCrossPosting(false);
    setAutoPlug(false);
    setAutoDM(false);
    // Reset modal states
    setShowAutoRTModal(false);
    setShowStaggeredPostingModal(false);
    setShowCrossPostingModal(false);
    onClose();
  };

  // Retry loading slots with current team context
  const retryLoadingSlots = () => {
    if (!currentTeamId) {
      setSlotError("No team context available. Please select a team first.");
      return;
    }

    setLoadingSlots(true);
    setSlotError("");

    SlotApiService.getInstance()
      .fetchSlotData(currentTeamId)
      .then((data) => {
        if (data && data.slots) {
          setSlots(data.slots);
          setTags(data.tags || []);
        } else {
          setSlotError("Could not load slots for this team.");
        }
        setLoadingSlots(false);
      })
      .catch((error) => {
        console.error("Retry failed:", error);
        setSlotError(
          "Could not load slots. Please check your team permissions."
        );
        setLoadingSlots(false);
      });
  };

  // Dates to show
  const today = new Date();
  const dates = Array.from({ length: scrollDateCount }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return d;
  });

  // Show team context info if available
  const showTeamInfo = currentTeamId && !loadingSlots;

  // Check if staggered posting should be disabled (only 1 post)
  const isStaggeredPostingDisabled = localDraft
    ? getPostsArray(localDraft.posts).length <= 1
    : true;
  const postCount = localDraft ? getPostsArray(localDraft.posts).length : 0;

  const handleScheduleClick = () => {
    if (selectedTime) {
      setSelectedDate(selectedTime);
      setShowConfirmation(true);
      setCustomTimeInput("");
    }
  };

  // Add state for calendar popover
  const [calendarPopoverDate, setCalendarPopoverDate] = useState<
    Date | undefined
  >(undefined);
  const [calendarPopoverTime, setCalendarPopoverTime] = useState("");
  const [showCalendarPopover, setShowCalendarPopover] = useState(false);
  // Add state for popover open/close
  const [calendarPopoverOpen, setCalendarPopoverOpen] = useState(false);

  // Update state for calendar popover date/time to initialize from content or 10min from now
  useEffect(() => {
    if (calendarPopoverOpen) {
      let initialDate: Date | undefined = undefined;
      let initialTime = "";
      if (localDraft && localDraft.scheduledFor) {
        initialDate = new Date(localDraft.scheduledFor);
        initialTime = initialDate ? initialDate.toTimeString().slice(0, 5) : "";
      } else {
        const now = new Date();
        const tenMin = new Date(now.getTime() + 10 * 60 * 1000);
        initialDate = tenMin;
        initialTime = tenMin.toTimeString().slice(0, 5);
      }
      setCalendarPopoverDate(initialDate);
      setCalendarPopoverTime(initialTime);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarPopoverOpen]);

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        // Only close the modal if the popover is not open
        if (!open && !calendarPopoverOpen) {
          handleClose();
        }
      }}
    >
      <DialogContent
        className="sm:max-w-lg rounded-xl border border-neutral-800 bg-gradient-to-b from-neutral-900 to-neutral-950 shadow-2xl p-0 overflow-hidden max-h-[80vh] fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
        style={{ boxShadow: "0 8px 32px 0 rgba(0,0,0,0.35)" }}
      >
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-neutral-800">
          <DialogTitle className="flex items-center text-xl font-semibold text-white">
            <Clock className="mr-2 h-5 w-5 text-blue-400" />
            {showConfirmation ? "Confirm Schedule" : "Schedule Post"}
          </DialogTitle>
          <DialogDescription className="text-neutral-400 mt-1">
            {showConfirmation
              ? "Review your selected time before scheduling"
              : "Choose when to publish your post. All times are in your local timezone."}
          </DialogDescription>
          {showTeamInfo && (
            <div className="mt-2 text-xs text-neutral-500">
              Using team slots • {slots.length} available slots • {tags.length}{" "}
              tags
            </div>
          )}
        </DialogHeader>

        {showConfirmation ? (
          <ConfirmationStep
            selectedDate={selectedDate!}
            onConfirm={handleConfirmSchedule}
            onEdit={handleEditTime}
            onCancel={handleClose}
            scheduling={scheduling}
            error={scheduleError}
          />
        ) : (
          <>
            <div className="px-6 space-y-4 max-h-[60vh] overflow-y-auto pb-6">
              {/* Custom Time Input */}
              <div className="space-y-3">
                <label className="block text-sm font-medium text-white mb-1">
                  Custom time
                </label>
                <div className="flex gap-3 items-center">
                  <input
                    type="text"
                    value={customTimeInput}
                    onChange={(e) => {
                      setCustomTimeInput(e.target.value);
                      setCustomTimeError("");
                      setSelectedTime(null);
                      setSelectedTimeSource(null);
                    }}
                    onKeyDown={handleCustomTimeKeyDown}
                    placeholder="e.g. tomorrow at 3pm, next Friday 10:30, in 2 hours"
                    className={cn(
                      "flex-1 bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2.5 text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all shadow-sm",
                      customTimeError && "border-red-500 focus:ring-red-500"
                    )}
                    autoFocus
                  />
                  <Popover
                    open={calendarPopoverOpen}
                    onOpenChange={setCalendarPopoverOpen}
                  >
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex items-center justify-center rounded-lg bg-neutral-800 px-3 py-2 text-sm font-medium text-white hover:bg-blue-500/20 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black shadow-md hover:shadow-lg"
                        aria-label="Pick date and time"
                      >
                        <CalendarIcon className="w-5 h-5 text-blue-400" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      side="right"
                      align="start"
                      className="w-auto p-4 bg-neutral-900 border border-neutral-700 rounded-lg shadow-xl flex flex-col gap-4 translate-y-[-60px]"
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <Calendar
                        mode="single"
                        selected={calendarPopoverDate}
                        onSelect={setCalendarPopoverDate}
                        disabled={(date) =>
                          isBefore(date, new Date().setHours(0, 0, 0, 0))
                        }
                        initialFocus
                      />
                      <input
                        type="time"
                        value={calendarPopoverTime}
                        onChange={(e) => setCalendarPopoverTime(e.target.value)}
                        className="w-full bg-neutral-800 border border-neutral-700 rounded px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        disabled={
                          !calendarPopoverDate ||
                          isBefore(
                            calendarPopoverDate,
                            new Date().setHours(0, 0, 0, 0)
                          )
                        }
                      />
                      <button
                        type="button"
                        className="w-full mt-2 rounded bg-blue-500 hover:bg-blue-600 text-white py-2 font-medium"
                        disabled={
                          !calendarPopoverDate ||
                          !calendarPopoverTime ||
                          isBefore(
                            calendarPopoverDate,
                            new Date().setHours(0, 0, 0, 0)
                          )
                        }
                        onClick={() => {
                          if (
                            calendarPopoverDate &&
                            calendarPopoverTime &&
                            !isBefore(
                              calendarPopoverDate,
                              new Date().setHours(0, 0, 0, 0)
                            )
                          ) {
                            const [hours, minutes] = calendarPopoverTime
                              .split(":")
                              .map(Number);
                            const picked = new Date(calendarPopoverDate);
                            picked.setHours(hours, minutes, 0, 0);
                            if (isBefore(picked, new Date())) {
                              setCustomTimeError("Please choose a future time");
                              return;
                            }
                            setSelectedTime(picked);
                            setSelectedTimeSource("custom");
                            setCustomTimeInput("");
                            setCustomTimeError("");
                            // Persist to draft
                            if (
                              localDraft &&
                              saveContent &&
                              !localDraft.campaignId &&
                              !localDraft.slotId
                            ) {
                              const updatedDraft = {
                                ...localDraft,
                                scheduledFor: picked,
                              };
                              saveContent(updatedDraft, false);
                              handleDraftUpdate(updatedDraft);
                            }
                            setCalendarPopoverOpen(false); // Close the popover
                          }
                        }}
                      >
                        Set Date & Time
                      </button>
                    </PopoverContent>
                  </Popover>
                </div>
                {customTimeError && (
                  <div className="text-red-400 text-sm mt-2 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {customTimeError}
                  </div>
                )}
              </div>

              {/* Quick Options - Collapsible */}
              <div className="space-y-4">
                <button
                  onClick={() => setQuickOptionsExpanded(!quickOptionsExpanded)}
                  className="flex items-center justify-between w-full text-left group"
                >
                  <label className="flex items-center text-sm font-medium text-white group-hover:text-blue-400 transition-colors">
                    <Plus className="w-4 h-4 mr-2" />
                    Quick options
                  </label>
                  <div className="flex items-center">
                    {quickOptionsExpanded ? (
                      <ChevronUp className="w-4 h-4 text-neutral-400 group-hover:text-blue-400 transition-colors" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-neutral-400 group-hover:text-blue-400 transition-colors" />
                    )}
                  </div>
                </button>

                {quickOptionsExpanded && (
                  <div className="space-y-4 transition-all duration-200 ease-in-out">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {quickOptions.map((opt) => {
                        const optTime = opt.getTime();
                        const isSelected =
                          selectedTime &&
                          selectedTimeSource === "slot" &&
                          selectedTime.getTime() === optTime.getTime();

                        return (
                          <button
                            key={opt.label}
                            onClick={() => handleTimeSelection(optTime)}
                            className={cn(
                              "rounded-lg bg-neutral-900 border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:border-neutral-600 hover:text-white transition-all px-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm hover:shadow-md",
                              isSelected &&
                                "border-blue-500 bg-blue-500/10 text-blue-400 ring-2 ring-blue-500/20"
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Available Slots - Collapsible */}
              <div className="space-y-4">
                <button
                  onClick={() => setSlotsExpanded(!slotsExpanded)}
                  className="flex items-center justify-between w-full text-left group"
                >
                  <label className="flex items-center text-sm font-medium text-white group-hover:text-blue-400 transition-colors">
                    <CalendarIcon className="w-4 h-4 mr-2" />
                    Available time slots
                    {!currentTeamId && (
                      <span className="text-red-400 text-xs ml-2">
                        (No team selected)
                      </span>
                    )}
                  </label>
                  <div className="flex items-center">
                    {slotsExpanded ? (
                      <ChevronUp className="w-4 h-4 text-neutral-400 group-hover:text-blue-400 transition-colors" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-neutral-400 group-hover:text-blue-400 transition-colors" />
                    )}
                  </div>
                </button>

                {slotsExpanded && (
                  <div className="space-y-4 transition-all duration-200 ease-in-out">
                    <div
                      ref={scrollRef}
                      onScroll={handleScroll}
                      className="max-h-[300px] overflow-y-auto rounded-lg border border-neutral-800 bg-neutral-900/30 scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-neutral-800"
                      style={{ minHeight: "200px" }}
                    >
                      {loadingSlots ? (
                        <div className="flex justify-center items-center h-32 text-neutral-400">
                          <Loader2 className="animate-spin w-5 h-5 mr-2" />
                          Loading available slots...
                        </div>
                      ) : slotError ? (
                        <div className="flex flex-col justify-center items-center h-32 text-red-400 px-4">
                          <AlertCircle className="w-5 h-5 mb-2" />
                          <p className="text-center text-sm">{slotError}</p>
                          <button
                            onClick={retryLoadingSlots}
                            className="mt-2 text-xs text-blue-400 hover:text-blue-300 underline"
                          >
                            Try again
                          </button>
                        </div>
                      ) : (
                        <div className="p-4 space-y-6">
                          {dates.map((date) => {
                            const slotsForDate = getSlotsForDate(date);
                            if (slotsForDate.length === 0) return null;

                            return (
                              <div key={date.toISOString()}>
                                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-neutral-800">
                                  <CalendarIcon className="w-4 h-4 text-blue-400" />
                                  <span className="text-white font-medium">
                                    {format(date, "EEEE, MMMM d")}
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                  {slotsForDate.map((slot) => {
                                    const [hour, minute] = slot.startTime
                                      .split(":")
                                      .map(Number);
                                    const slotDate = new Date(date);
                                    slotDate.setHours(hour, minute, 0, 0);
                                    const tag = getTagInfo(slot.tag);

                                    return (
                                      <button
                                        key={
                                          slot.id +
                                          slot.startTime +
                                          (slot.specificDate || "")
                                        }
                                        onClick={() =>
                                          handleTimeSelection(slotDate)
                                        }
                                        className={cn(
                                          "group relative rounded-lg bg-neutral-900 border border-neutral-700 hover:border-blue-500 hover:bg-neutral-800 transition-all p-3 text-left focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm hover:shadow-md",
                                          !slot.isRecurring &&
                                            "border-green-600/50",
                                          selectedTime &&
                                            selectedTimeSource === "slot" &&
                                            selectedTime.getTime() ===
                                              slotDate.getTime() &&
                                            "border-blue-500 bg-blue-500/10 ring-2 ring-blue-500/20"
                                        )}
                                      >
                                        <div className="flex items-center justify-between mb-2">
                                          <span className="font-mono text-sm font-medium text-white">
                                            {format(slotDate, "h:mm a")}
                                          </span>
                                          <div className="flex items-center">
                                            {slot.isRecurring ? (
                                              <RefreshCw className="w-3 h-3 text-blue-400" />
                                            ) : (
                                              <CalendarPlus className="w-3 h-3 text-green-400" />
                                            )}
                                          </div>
                                        </div>
                                        <div
                                          className="flex items-center gap-1 text-xs px-2 py-1 rounded-full border"
                                          style={{
                                            backgroundColor: tag
                                              ? `${tag.color}15`
                                              : "#1f2937",
                                            color: tag ? tag.color : "#9ca3af",
                                            borderColor: tag
                                              ? `${tag.color}40`
                                              : "#374151",
                                          }}
                                        >
                                          <span
                                            className="w-2 h-2 rounded-full"
                                            style={{
                                              backgroundColor: tag
                                                ? tag.color
                                                : "#9ca3af",
                                            }}
                                          />
                                          <span className="truncate font-medium">
                                            {tag ? tag.name : "Free slot"}
                                          </span>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}

                          {/* End of results indicator */}
                          {scrollDateCount >= 30 && (
                            <div className="text-center py-6 border-t border-neutral-800">
                              <div className="text-neutral-500 text-sm">
                                <Check className="w-4 h-4 mx-auto mb-2 opacity-50" />
                                You've reached the end (30 days shown)
                              </div>
                              <p className="text-xs text-neutral-600 mt-1">
                                Use custom time for dates beyond this range
                              </p>
                            </div>
                          )}

                          {dates.every(
                            (date) => getSlotsForDate(date).length === 0
                          ) && (
                            <div className="text-center py-8 text-neutral-400">
                              <CalendarIcon className="w-8 h-8 mx-auto mb-3 opacity-50" />
                              <p className="text-sm">
                                No available time slots found for this team.
                              </p>
                              <p className="text-xs mt-1">
                                Try using custom time instead or contact your
                                team admin to set up slots.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Advanced Settings - Collapsible */}
              <div className="space-y-4">
                <button
                  onClick={() => setAdvancedExpanded(!advancedExpanded)}
                  className="flex items-center justify-between w-full text-left group"
                >
                  <label className="flex items-center text-sm font-medium text-white group-hover:text-blue-400 transition-colors">
                    <Settings className="w-4 h-4 mr-2" />
                    Advanced settings
                  </label>
                  <div className="flex items-center">
                    {advancedExpanded ? (
                      <ChevronUp className="w-4 h-4 text-neutral-400 group-hover:text-blue-400 transition-colors" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-neutral-400 group-hover:text-blue-400 transition-colors" />
                    )}
                  </div>
                </button>

                {advancedExpanded && (
                  <div className="space-y-4 transition-all duration-200 ease-in-out">
                    <div className="max-h-80 overflow-y-auto rounded-lg border border-neutral-800 bg-neutral-900/30">
                      <div className="p-6 space-y-6">
                        {/* Staggered Posting */}
                        <div className="space-y-3">
                          <div className="flex items-center space-x-3">
                            <div className="flex items-center space-x-2">
                              <div className="relative">
                                <input
                                  type="checkbox"
                                  id="staggered-posting"
                                  className="sr-only"
                                  checked={
                                    staggeredPosting &&
                                    !isStaggeredPostingDisabled
                                  }
                                  disabled={isStaggeredPostingDisabled}
                                  onChange={(e) => {
                                    if (isStaggeredPostingDisabled) return;
                                    handleStaggeredPostingToggle(
                                      e.target.checked
                                    );
                                  }}
                                />
                                <div
                                  className={`w-11 h-6 rounded-full shadow-inner transition-colors duration-200 ease-in-out border ${
                                    isStaggeredPostingDisabled
                                      ? "bg-neutral-800 border-neutral-700 cursor-not-allowed opacity-50"
                                      : staggeredPosting
                                        ? "bg-blue-500 border-blue-400 cursor-pointer"
                                        : "bg-neutral-700 border-neutral-600 cursor-pointer"
                                  }`}
                                  onClick={() => {
                                    if (isStaggeredPostingDisabled) return;
                                    handleStaggeredPostingToggle(
                                      !staggeredPosting
                                    );
                                  }}
                                >
                                  <div
                                    className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                      staggeredPosting &&
                                      !isStaggeredPostingDisabled
                                        ? "translate-x-6"
                                        : "translate-x-1"
                                    } translate-y-1`}
                                  ></div>
                                </div>
                              </div>
                              <label
                                htmlFor="staggered-posting"
                                className={`text-sm font-medium transition-colors ${
                                  isStaggeredPostingDisabled
                                    ? "text-neutral-500 cursor-not-allowed"
                                    : "text-white cursor-pointer"
                                }`}
                              >
                                Staggered Posting
                              </label>
                              {staggeredPosting &&
                                !isStaggeredPostingDisabled && (
                                  <button
                                    className="inline-flex items-center justify-center w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 transition-colors"
                                    onClick={() => {
                                      setShowStaggeredPostingModal(true);
                                    }}
                                  >
                                    <Edit3 className="w-3 h-3 text-neutral-400 hover:text-white" />
                                  </button>
                                )}
                            </div>
                          </div>

                          {/* Info message when disabled */}
                          {isStaggeredPostingDisabled ? (
                            <div className="flex items-start gap-2 pl-14">
                              <svg
                                className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                                  clipRule="evenodd"
                                />
                              </svg>
                              <div className="space-y-1">
                                <p className="text-xs text-yellow-400 font-medium">
                                  Staggered posting requires multiple posts
                                </p>
                                <p className="text-xs text-neutral-500">
                                  You currently have {postCount} post
                                  {postCount !== 1 ? "s" : ""}. Add more posts
                                  to your thread to enable staggered posting.
                                </p>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-neutral-500 pl-14">
                              Space out multiple posts across different times
                            </p>
                          )}
                        </div>

                        {/* Cross Posting */}
                        <div className="space-y-3 pt-4 border-t border-neutral-800">
                          <div className="flex items-center space-x-3">
                            <div className="flex items-center space-x-2">
                              <div className="relative">
                                <input
                                  type="checkbox"
                                  id="cross-posting"
                                  className="sr-only"
                                  checked={crossPosting}
                                  onChange={(e) =>
                                    handleCrossPostingToggle(e.target.checked)
                                  }
                                />
                                <div
                                  className={`w-11 h-6 rounded-full shadow-inner transition-colors duration-200 ease-in-out cursor-pointer border ${
                                    crossPosting
                                      ? "bg-blue-500 border-blue-400"
                                      : "bg-neutral-700 border-neutral-600"
                                  }`}
                                  onClick={() =>
                                    handleCrossPostingToggle(!crossPosting)
                                  }
                                >
                                  <div
                                    className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                      crossPosting
                                        ? "translate-x-6"
                                        : "translate-x-1"
                                    } translate-y-1`}
                                  ></div>
                                </div>
                              </div>
                              <label
                                htmlFor="cross-posting"
                                className="text-sm font-medium text-white cursor-pointer"
                              >
                                Cross Posting
                              </label>
                              {crossPosting && (
                                <button
                                  className="inline-flex items-center justify-center w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 transition-colors"
                                  onClick={() => {
                                    setShowCrossPostingModal(true);
                                  }}
                                >
                                  <Edit3 className="w-3 h-3 text-neutral-400 hover:text-white" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-neutral-500 pl-14">
                            Post to multiple platforms simultaneously
                          </p>
                        </div>

                        {/* Auto Features Row */}
                        <div className="pt-4 border-t border-neutral-800 pb-8">
                          <div className="grid grid-cols-3 gap-4">
                            {/* Auto-RT */}
                            <div className="space-y-2">
                              <div className="flex items-center space-x-2">
                                <div className="relative">
                                  <input
                                    type="checkbox"
                                    id="auto-rt"
                                    className="sr-only"
                                    checked={autoRT}
                                    onChange={(e) => {
                                      handleAutoRTToggle(e.target.checked);
                                    }}
                                  />
                                  <div
                                    className={`w-9 h-5 rounded-full shadow-inner transition-colors duration-200 ease-in-out cursor-pointer border ${
                                      autoRT
                                        ? "bg-blue-500 border-blue-400"
                                        : "bg-neutral-700 border-neutral-600"
                                    }`}
                                    onClick={() => handleAutoRTToggle(!autoRT)}
                                  >
                                    <div
                                      className={`w-3 h-3 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                        autoRT
                                          ? "translate-x-5"
                                          : "translate-x-1"
                                      } translate-y-1`}
                                    ></div>
                                  </div>
                                </div>
                                <label
                                  htmlFor="auto-rt"
                                  className="text-xs font-medium text-white cursor-pointer"
                                >
                                  Auto-RT
                                </label>
                                {autoRT && (
                                  <button
                                    className="inline-flex items-center justify-center w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 transition-colors"
                                    onClick={() => setShowAutoRTModal(true)}
                                  >
                                    <Edit3 className="w-3 h-3 text-neutral-400 hover:text-white" />
                                  </button>
                                )}
                              </div>
                              <p className="text-xs text-neutral-500">
                                Auto retweet
                              </p>
                            </div>

                            {/* Auto-Plug - Disabled */}
                            <div className="space-y-2 opacity-50">
                              <div className="flex items-center space-x-2">
                                <div className="relative">
                                  <input
                                    type="checkbox"
                                    id="auto-plug"
                                    className="sr-only"
                                    checked={false}
                                    disabled
                                  />
                                  <div className="w-9 h-5 bg-neutral-700 border border-neutral-600 rounded-full shadow-inner cursor-not-allowed">
                                    <div className="w-3 h-3 bg-white rounded-full shadow-md transform translate-x-1 translate-y-1"></div>
                                  </div>
                                </div>
                                <label
                                  htmlFor="auto-plug"
                                  className="text-xs font-medium text-neutral-500 cursor-not-allowed"
                                >
                                  Auto-Plug
                                </label>
                              </div>
                              <p className="text-xs text-neutral-600">
                                Coming soon
                              </p>
                            </div>

                            {/* Auto-DM - Disabled */}
                            <div className="space-y-2 opacity-50">
                              <div className="flex items-center space-x-2">
                                <div className="relative">
                                  <input
                                    type="checkbox"
                                    id="auto-dm"
                                    className="sr-only"
                                    checked={false}
                                    disabled
                                  />
                                  <div className="w-9 h-5 bg-neutral-700 border border-neutral-600 rounded-full shadow-inner cursor-not-allowed">
                                    <div className="w-3 h-3 bg-white rounded-full shadow-md transform translate-x-1 translate-y-1"></div>
                                  </div>
                                </div>
                                <label
                                  htmlFor="auto-dm"
                                  className="text-xs font-medium text-neutral-500 cursor-not-allowed"
                                >
                                  Auto-DM
                                </label>
                              </div>
                              <p className="text-xs text-neutral-600">
                                Coming soon
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <DialogFooter className="px-6 py-4 border-t border-neutral-800 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end bg-neutral-950 sticky bottom-0">
              <div className="text-sm text-neutral-400 sm:mr-auto flex items-center gap-2 min-h-6">
                {selectedTime && (
                  <>
                    <Check className="w-4 h-4 flex-shrink-0 text-green-400" />
                    {format(selectedTime, "EEE, MMM d, h:mm a")}
                    {selectedTimeSource === "custom" && (
                      <span className="italic text-xs">(custom)</span>
                    )}
                  </>
                )}
              </div>
              <button
                onClick={onClose}
                className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-neutral-900 px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black sm:w-auto shadow-sm hover:shadow-md"
              >
                Cancel
              </button>
              <button
                onClick={handleScheduleClick}
                disabled={!selectedTime}
                className="inline-flex w-full items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black sm:w-auto shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {selectedTime ? "Schedule Post" : "Schedule"}
              </button>
            </DialogFooter>
          </>
        )}
      </DialogContent>

      {/* Auto-RT Configuration Modal */}
      <AutoRTModal
        isOpen={showAutoRTModal}
        onClose={handleAutoRTCancel}
        onEnable={handleAutoRTEnable}
        scheduledTime={selectedTime || undefined}
        currentDraft={localDraft}
        saveContent={saveContent}
        onDraftUpdate={handleDraftUpdate}
      />

      {/* Staggered Posting Configuration Modal */}
      <StaggeredPostingModal
        isOpen={showStaggeredPostingModal}
        onClose={() => setShowStaggeredPostingModal(false)}
        onEnable={async (settings) => {
          // Ensure settings are enabled when saved from modal
          const enabledSettings = { ...settings, enabled: true };

          // Store settings in draft metadata
          setStaggeredPosting(true);

          if (localDraft && saveContent) {
            const updatedDraft = {
              ...localDraft,
              metadata: {
                ...localDraft.metadata,
                staggerSettings: enabledSettings,
              },
            };
            // Save without immediate sync for better performance
            await saveContent(updatedDraft, false);
            handleDraftUpdate(updatedDraft);
          }

          setShowStaggeredPostingModal(false);
        }}
        scheduledTime={selectedTime || undefined}
        currentSettings={localDraft?.metadata?.staggerSettings || null}
        currentDraft={localDraft}
        saveContent={saveContent}
        onDraftUpdate={handleDraftUpdate}
      />

      {/* Cross Posting Configuration Modal */}
      <CrossPostingModal
        isOpen={showCrossPostingModal}
        onClose={() => setShowCrossPostingModal(false)}
        onEnable={() => {
          setCrossPosting(true);
          setShowCrossPostingModal(false);
        }}
        currentTeamId={teamId}
        crossPostingEnabled={crossPosting}
        currentDraft={localDraft}
        saveContent={saveContent}
        onDraftUpdate={handleDraftUpdate}
      />
    </Dialog>
  );
}

// Helper to get the first available posts array (default to twitter, then fallback)
function getPostsArray(posts: ContentProvider): ContentPost[] {
  if (posts.twitter && posts.twitter.length > 0) return posts.twitter;
  if (posts.linkedIn && posts.linkedIn.length > 0) return posts.linkedIn;
  if (posts.tiktok && posts.tiktok.length > 0) return posts.tiktok;
  if (posts.youtube && posts.youtube.length > 0) return posts.youtube;
  if (posts.bluesky && posts.bluesky.length > 0) return posts.bluesky;
  if (posts.mastodon && posts.mastodon.length > 0) return posts.mastodon;
  if (posts.threads && posts.threads.length > 0) return posts.threads;
  if (posts.instagram && posts.instagram.length > 0) return posts.instagram;
  if (posts.facebook && posts.facebook.length > 0) return posts.facebook;
  // fallback: return empty array
  return [];
}
