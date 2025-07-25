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
import { useUserAccount } from "./context/account";
import { Content } from "@/types/drafts";
import type { ContentProvider, ContentPost } from "@/types/drafts";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";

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
  currentDraft?: Content; // Current draft to get metadata and save settings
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

// Helper function to generate random number between min and max (inclusive)
const randomBetween = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

// Auto-RT Configuration Modal
interface AutoRTModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEnable: () => void;
  scheduledTime?: Date; // The scheduled time for the original post
  currentDraft?: any; // Current draft to save changes immediately
  saveContent?: (content: any, immediate?: boolean) => Promise<void>; // Save function for immediate persistence
  onDraftUpdate?: (updatedDraft: any) => void; // Callback to update parent's draft state
}

const AutoRTModal: React.FC<AutoRTModalProps> = ({
  isOpen,
  onClose,
  onEnable,
  scheduledTime,
  currentDraft,
  saveContent,
  onDraftUpdate,
}) => {
  // State for retweet configurations (will be set by useEffect)
  const [retweets, setRetweets] = useState<any[]>([]);
  const [defaultRetweets, setDefaultRetweets] = useState<any[]>([]);
  const [showAddRetweetMenu, setShowAddRetweetMenu] = useState(false);
  const [hoveredRetweet, setHoveredRetweet] = useState<number | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Consolidated initialization logic - handles both saved settings and defaults
  useEffect(() => {
    if (!isOpen) {
      setIsInitialized(false);
      return;
    }

    if (isInitialized) return; // Prevent re-initialization

    console.log(
      "AutoRT: Initializing modal with draft:",
      currentDraft?.metadata?.autoRTSettings
    );

    // Check if we have saved settings first
    const savedSettings = currentDraft?.metadata?.autoRTSettings;
    if (
      savedSettings?.retweets &&
      Array.isArray(savedSettings.retweets) &&
      savedSettings.retweets.length > 0
    ) {
      console.log("AutoRT: Restoring saved retweets:", savedSettings.retweets);
      setRetweets(savedSettings.retweets);
      setDefaultRetweets(savedSettings.retweets);
      setIsInitialized(true);
      return;
    }

    // Generate defaults only if no saved settings exist
    console.log("AutoRT: No saved settings found, generating defaults");
    const baseTime = scheduledTime || new Date();

    // First retweet: random between 8-12 hours
    const firstHours = randomBetween(8, 12);
    const firstRetweetTime = new Date(
      baseTime.getTime() + firstHours * 60 * 60 * 1000
    );

    // Second retweet: 1 day + random between 1-8 hours
    const secondHours = randomBetween(1, 8);
    const secondRetweetTime = new Date(
      baseTime.getTime() + (24 + secondHours) * 60 * 60 * 1000
    );

    // Third retweet: 7 days + random time
    const thirdHours = randomBetween(0, 23);
    const thirdMinutes = randomBetween(0, 59);
    const thirdRetweetTime = new Date(
      baseTime.getTime() + 7 * 24 * 60 * 60 * 1000
    );
    thirdRetweetTime.setHours(thirdHours, thirdMinutes, 0, 0);

    const newDefaults = [
      {
        id: 1,
        type: "hours",
        value: firstHours,
        label: `RT after ${firstHours} hours`,
        preview:
          format(firstRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
      {
        id: 2,
        type: "days-hours",
        days: 1,
        hours: secondHours,
        label: `RT 1 days, and ${secondHours} hours after original posting time`,
        preview:
          format(secondRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
      {
        id: 3,
        type: "days-time",
        days: 7,
        time: format(thirdRetweetTime, "HH:mm"),
        label: `RT after 7 days, at ${format(thirdRetweetTime, "HH:mm")}`,
        preview:
          format(thirdRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
    ];

    setRetweets(newDefaults);
    setDefaultRetweets(newDefaults);
    setIsInitialized(true);
  }, [isOpen, currentDraft, scheduledTime, isInitialized]);

  // Check if current retweets are different from defaults
  const hasChangesFromDefaults = () => {
    if (retweets.length !== defaultRetweets.length) {
      return true;
    }

    return retweets.some((retweet, index) => {
      const defaultRetweet = defaultRetweets[index];
      if (!defaultRetweet) return true;

      // Compare relevant fields based on type
      if (retweet.type !== defaultRetweet.type) return true;

      if (retweet.type === "hours") {
        return retweet.value !== defaultRetweet.value;
      }

      if (retweet.type === "days-hours") {
        return (
          retweet.days !== defaultRetweet.days ||
          retweet.hours !== defaultRetweet.hours
        );
      }

      if (retweet.type === "days-time") {
        return (
          retweet.days !== defaultRetweet.days ||
          retweet.time !== defaultRetweet.time
        );
      }

      return false;
    });
  };

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        showAddRetweetMenu &&
        dropdownRef.current &&
        addButtonRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        !addButtonRef.current.contains(event.target as Node)
      ) {
        setShowAddRetweetMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showAddRetweetMenu]);

  // Auto-scroll when dropdown opens
  useEffect(() => {
    if (showAddRetweetMenu && dropdownRef.current) {
      setTimeout(() => {
        dropdownRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "nearest",
        });
      }, 100);
    }
  }, [showAddRetweetMenu]);

  const handleCancel = () => {
    onClose();
  };

  const handleEnable = async () => {
    // Save auto-RT settings when enabling
    if (currentDraft && saveContent) {
      const autoRTSettings = {
        enabled: true,
        retweets: retweets,
      };

      const updatedDraft = {
        ...currentDraft,
        metadata: {
          ...currentDraft.metadata,
          autoRTSettings: autoRTSettings,
        },
      };

      await saveContent(updatedDraft, false);

      // Notify parent of the updated draft state
      if (onDraftUpdate) {
        onDraftUpdate(updatedDraft);
      }
    }

    onEnable();
    onClose();
  };

  const handleResetDefaults = () => {
    const baseTime = scheduledTime || new Date();

    // First retweet: random between 8-12 hours
    const firstHours = randomBetween(8, 12);
    const firstRetweetTime = new Date(
      baseTime.getTime() + firstHours * 60 * 60 * 1000
    );

    // Second retweet: 1 day + random between 1-8 hours
    const secondHours = randomBetween(1, 8);
    const secondRetweetTime = new Date(
      baseTime.getTime() + (24 + secondHours) * 60 * 60 * 1000
    );

    // Third retweet: 7 days + random time
    const thirdHours = randomBetween(0, 23);
    const thirdMinutes = randomBetween(0, 59);
    const thirdRetweetTime = new Date(
      baseTime.getTime() + 7 * 24 * 60 * 60 * 1000
    );
    thirdRetweetTime.setHours(thirdHours, thirdMinutes, 0, 0);

    const newDefaults = [
      {
        id: 1,
        type: "hours",
        value: firstHours,
        label: `RT after ${firstHours} hours`,
        preview:
          format(firstRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
      {
        id: 2,
        type: "days-hours",
        days: 1,
        hours: secondHours,
        label: `RT 1 days, and ${secondHours} hours after original posting time`,
        preview:
          format(secondRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
      {
        id: 3,
        type: "days-time",
        days: 7,
        time: format(thirdRetweetTime, "HH:mm"),
        label: `RT after 7 days, at ${format(thirdRetweetTime, "HH:mm")}`,
        preview:
          format(thirdRetweetTime, "MMM d, h:mm a") +
          (scheduledTime ? "" : ", if published now"),
      },
    ];

    setRetweets(newDefaults);
    setDefaultRetweets(newDefaults);
  };

  const generateId = () => Math.max(...retweets.map((r) => r.id), 0) + 1;

  const handleAddRetweetOption = (option: string) => {
    const newId = generateId();
    const baseTime = scheduledTime || new Date();
    let newRetweet;

    switch (option) {
      case "hours":
        const hoursValue = 12;
        const hoursRetweetTime = new Date(
          baseTime.getTime() + hoursValue * 60 * 60 * 1000
        );
        newRetweet = {
          id: newId,
          type: "hours",
          value: hoursValue,
          label: `RT after ${hoursValue} hours`,
          preview:
            format(hoursRetweetTime, "MMM d, h:mm a") +
            (scheduledTime ? "" : ", if published now"),
        };
        break;
      case "days-posting-time":
        const days = 2;
        const hours = 0;
        const daysRetweetTime = new Date(
          baseTime.getTime() + (days * 24 + hours) * 60 * 60 * 1000
        );
        newRetweet = {
          id: newId,
          type: "days-hours",
          days: days,
          hours: hours,
          label: `RT ${days} days, and ${hours} hours after original posting time`,
          preview:
            format(daysRetweetTime, "MMM d, h:mm a") +
            (scheduledTime ? "" : ", if published now"),
        };
        break;
      case "days-specific-time":
        const specificDays = 3;
        const specificTime = "14:00";
        const specificRetweetTime = new Date(
          baseTime.getTime() + specificDays * 24 * 60 * 60 * 1000
        );
        specificRetweetTime.setHours(14, 0, 0, 0);
        newRetweet = {
          id: newId,
          type: "days-time",
          days: specificDays,
          time: specificTime,
          label: `RT after ${specificDays} days, at ${specificTime}`,
          preview:
            format(specificRetweetTime, "MMM d, h:mm a") +
            (scheduledTime ? "" : ", if published now"),
        };
        break;
      default:
        return;
    }

    setRetweets([...retweets, newRetweet]);
    setShowAddRetweetMenu(false);
  };

  const handleDeleteRetweet = (id: number) => {
    setRetweets(retweets.filter((rt) => rt.id !== id));
  };

  const handleRetweetChange = (id: number, field: string, value: any) => {
    const baseTime = scheduledTime || new Date();

    setRetweets(
      retweets.map((rt) => {
        if (rt.id === id) {
          const updated = { ...rt, [field]: value };

          // Update label and preview based on type
          if (updated.type === "hours" && updated.value !== undefined) {
            const retweetTime = new Date(
              baseTime.getTime() + updated.value * 60 * 60 * 1000
            );
            updated.label = `RT after ${updated.value} hours`;
            updated.preview =
              format(retweetTime, "MMM d, h:mm a") +
              (scheduledTime ? "" : ", if published now");
          } else if (
            updated.type === "days-hours" &&
            updated.days !== undefined &&
            updated.hours !== undefined
          ) {
            const retweetTime = new Date(
              baseTime.getTime() +
                (updated.days * 24 + updated.hours) * 60 * 60 * 1000
            );
            updated.label = `RT ${updated.days} days, and ${updated.hours} hours after original posting time`;
            updated.preview =
              format(retweetTime, "MMM d, h:mm a") +
              (scheduledTime ? "" : ", if published now");
          } else if (
            updated.type === "days-time" &&
            updated.days !== undefined &&
            updated.time !== undefined
          ) {
            const retweetTime = new Date(
              baseTime.getTime() + updated.days * 24 * 60 * 60 * 1000
            );
            const [hours, minutes] = updated.time.split(":").map(Number);
            retweetTime.setHours(hours, minutes, 0, 0);
            updated.label = `RT after ${updated.days} days, at ${updated.time}`;
            updated.preview =
              format(retweetTime, "MMM d, h:mm a") +
              (scheduledTime ? "" : ", if published now");
          }

          return updated;
        }
        return rt;
      })
    );
  };

  const renderRetweetItem = (retweet: any) => {
    return (
      <div
        key={retweet.id}
        className="flex items-center gap-4 group"
        onMouseEnter={() => setHoveredRetweet(retweet.id)}
        onMouseLeave={() => setHoveredRetweet(null)}
      >
        <div className="w-8 h-8 rounded-full bg-neutral-900 border-2 border-blue-400 flex items-center justify-center">
          <Repeat2 className="w-4 h-4 text-blue-400" />
        </div>
        <div className="flex-1">
          {retweet.type === "hours" && (
            <div className="flex items-center gap-2">
              <p className="text-white font-medium">RT after</p>
              <input
                type="number"
                value={retweet.value}
                onChange={(e) =>
                  handleRetweetChange(
                    retweet.id,
                    "value",
                    parseInt(e.target.value) || 0
                  )
                }
                className="w-16 px-2 py-1 bg-neutral-800 border border-neutral-600 rounded text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="1"
                max="24"
              />
              <p className="text-white font-medium">hours</p>
            </div>
          )}

          {retweet.type === "days-hours" && (
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-white font-medium">RT</p>
              <input
                type="number"
                value={retweet.days}
                onChange={(e) =>
                  handleRetweetChange(
                    retweet.id,
                    "days",
                    parseInt(e.target.value) || 0
                  )
                }
                className="w-12 px-2 py-1 bg-neutral-800 border border-neutral-600 rounded text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
              />
              <p className="text-white font-medium">days, and</p>
              <input
                type="number"
                value={retweet.hours}
                onChange={(e) =>
                  handleRetweetChange(
                    retweet.id,
                    "hours",
                    parseInt(e.target.value) || 0
                  )
                }
                className="w-12 px-2 py-1 bg-neutral-800 border border-neutral-600 rounded text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
                max="23"
              />
              <p className="text-white font-medium">hours</p>
              <p className="text-white font-medium">
                after original posting time
              </p>
            </div>
          )}

          {retweet.type === "days-time" && (
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-white font-medium">RT after</p>
              <input
                type="number"
                value={retweet.days}
                onChange={(e) =>
                  handleRetweetChange(
                    retweet.id,
                    "days",
                    parseInt(e.target.value) || 0
                  )
                }
                className="w-12 px-2 py-1 bg-neutral-800 border border-neutral-600 rounded text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
              />
              <p className="text-white font-medium">days, at</p>
              <input
                type="time"
                value={retweet.time}
                onChange={(e) =>
                  handleRetweetChange(retweet.id, "time", e.target.value)
                }
                className="px-2 py-1 bg-neutral-800 border border-neutral-600 rounded text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          <p className="text-neutral-400 text-sm mt-1">{retweet.preview}</p>
        </div>

        {/* Delete button on hover */}
        {hoveredRetweet === retweet.id && (
          <button
            onClick={() => handleDeleteRetweet(retweet.id)}
            className="w-6 h-6 rounded-full bg-red-500/20 hover:bg-red-500/30 flex items-center justify-center transition-colors"
          >
            <svg
              className="w-4 h-4 text-red-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        )}
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleCancel}>
      <DialogContent className="sm:max-w-lg rounded-xl border border-neutral-800 bg-gradient-to-b from-neutral-900 to-neutral-950 shadow-2xl p-0 overflow-hidden max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-white p-4">
            Auto-Retweet
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 max-h-[60vh] overflow-y-auto">
          <div className="space-y-6">
            {/* Description */}
            <div className="space-y-3">
              <p className="text-neutral-300 leading-relaxed">
                Auto-RTs automatically retweet your post after publish so it
                reaches more of your followers. They are automatically removed
                after 12 hours.{" "}
                <a
                  href="#"
                  className="text-blue-400 hover:text-blue-300 underline"
                >
                  Learn more.
                </a>
              </p>

              <button className="inline-flex items-center text-sm text-neutral-400 hover:text-blue-400 transition-colors">
                <Settings className="w-4 h-4 mr-2" />
                Edit default settings
              </button>
            </div>

            {/* Timeline */}
            <div className="relative">
              {/* Vertical connecting line */}
              <div className="absolute left-4 top-10 bottom-4 w-0.5 bg-gradient-to-b from-green-400 via-blue-400 to-neutral-600 opacity-60 z-0"></div>

              <div className="space-y-6">
                {/* Post gets published */}
                <div className="flex items-center gap-4 relative z-10">
                  <div className="w-8 h-8 rounded-full bg-neutral-900 border-2 border-green-400 flex items-center justify-center">
                    <SendIcon className="w-4 h-4 text-green-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-white font-medium">
                      Post gets published
                    </p>
                  </div>
                </div>

                {/* Dynamic Retweet Items */}
                {retweets.map((retweet, index) => (
                  <div key={retweet.id} className="relative z-10">
                    {renderRetweetItem(retweet)}
                  </div>
                ))}

                {/* Add a retweet */}
                <div className="flex items-center gap-4 relative z-10">
                  <div className="w-8 h-8 rounded-full bg-neutral-900 border-2 border-dashed border-neutral-600 flex items-center justify-center">
                    <Plus className="w-4 h-4 text-neutral-400" />
                  </div>
                  <div className="flex-1">
                    <button
                      ref={addButtonRef}
                      onClick={() => setShowAddRetweetMenu(!showAddRetweetMenu)}
                      className="text-neutral-400 hover:text-white transition-colors font-medium"
                    >
                      Add a retweet
                    </button>
                  </div>

                  {/* Add Retweet Dropdown Menu */}
                  {showAddRetweetMenu && (
                    <div
                      ref={dropdownRef}
                      className="absolute top-full left-12 mt-2 bg-neutral-800 border border-neutral-700 rounded-lg shadow-xl z-50 min-w-[280px]"
                    >
                      <div className="py-2">
                        <button
                          onClick={() => handleAddRetweetOption("hours")}
                          className="w-full px-4 py-3 text-left text-white hover:bg-neutral-700 transition-colors flex items-center gap-3"
                        >
                          <RefreshCw className="w-4 h-4 text-blue-400" />
                          Add after hours
                        </button>
                        <button
                          onClick={() =>
                            handleAddRetweetOption("days-posting-time")
                          }
                          className="w-full px-4 py-3 text-left text-white hover:bg-neutral-700 transition-colors flex items-center gap-3"
                        >
                          <RefreshCw className="w-4 h-4 text-blue-400" />
                          Add after days, at posting time
                        </button>
                        <button
                          onClick={() =>
                            handleAddRetweetOption("days-specific-time")
                          }
                          className="w-full px-4 py-3 text-left text-white hover:bg-neutral-700 transition-colors flex items-center gap-3"
                        >
                          <RefreshCw className="w-4 h-4 text-blue-400" />
                          Add after days, at a specific time
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-neutral-800 bg-neutral-950">
          <button
            onClick={handleResetDefaults}
            className="text-neutral-400 hover:text-white transition-colors text-sm font-medium"
          >
            Reset to defaults
          </button>
          <div className="flex gap-3">
            <button
              onClick={handleCancel}
              className="px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleEnable}
              className="px-6 py-2.5 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors shadow-md hover:shadow-lg"
            >
              {currentDraft?.metadata?.autoRTSettings?.enabled ||
              hasChangesFromDefaults()
                ? "Save changes"
                : "Enable auto-retweet"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// Staggered Posting Configuration Modal
interface StaggeredPostingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEnable: (settings: {
    enabled: boolean;
    intervalType: "minutes" | "hours" | "days";
    intervalValue: number;
    randomizeOffset: boolean;
    maxOffset: number;
    startImmediately?: boolean;
  }) => void;
  scheduledTime?: Date; // The scheduled time for the original post
  currentSettings?: {
    enabled: boolean;
    intervalType: "minutes" | "hours" | "days";
    intervalValue: number;
    randomizeOffset: boolean;
    maxOffset: number;
    startImmediately?: boolean;
  } | null; // Current settings from draft metadata
  currentDraft?: any; // Current draft to save changes immediately
  saveContent?: (content: any, immediate?: boolean) => Promise<void>; // Save function for immediate persistence
  onDraftUpdate?: (updatedDraft: any) => void; // Callback to update parent's draft state
}

const StaggeredPostingModal: React.FC<StaggeredPostingModalProps> = ({
  isOpen,
  onClose,
  onEnable,
  scheduledTime,
  currentSettings,
  currentDraft,
  saveContent,
  onDraftUpdate,
}) => {
  const [offsetType, setOffsetType] = useState<"minutes" | "hours" | "days">(
    "minutes"
  );
  const [offsetValue, setOffsetValue] = useState(5);
  const [naturalPosting, setNaturalPosting] = useState(true);
  const [maxOffset, setMaxOffset] = useState(30);
  const [showOffsetEdit, setShowOffsetEdit] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Track default settings for change detection
  const [defaultSettings, setDefaultSettings] = useState({
    offsetType: "minutes" as "minutes" | "hours" | "days",
    offsetValue: 5,
    naturalPosting: true,
    maxOffset: 30,
  });

  // Consolidated initialization logic - handles both saved settings and defaults
  useEffect(() => {
    if (!isOpen) {
      setIsInitialized(false);
      return;
    }

    if (isInitialized) return; // Prevent re-initialization

    console.log(
      "StaggeredPosting: Initializing with settings:",
      currentSettings
    );

    if (currentSettings) {
      // Restore from currentSettings (draft metadata)
      const restoredOffsetType = currentSettings.intervalType || "minutes";
      const restoredOffsetValue = currentSettings.intervalValue || 5;
      const restoredNaturalPosting = currentSettings.randomizeOffset !== false;
      const restoredMaxOffset = currentSettings.maxOffset || 30;

      console.log("StaggeredPosting: Restoring saved settings");
      setOffsetType(restoredOffsetType);
      setOffsetValue(restoredOffsetValue);
      setNaturalPosting(restoredNaturalPosting);
      setMaxOffset(restoredMaxOffset);

      // Set these as the defaults for change detection
      setDefaultSettings({
        offsetType: restoredOffsetType,
        offsetValue: restoredOffsetValue,
        naturalPosting: restoredNaturalPosting,
        maxOffset: restoredMaxOffset,
      });
    } else {
      // Use defaults if no current settings
      console.log("StaggeredPosting: No saved settings, using defaults");
      const defaultValues = {
        offsetType: "minutes" as "minutes" | "hours" | "days",
        offsetValue: 5,
        naturalPosting: true,
        maxOffset: 30,
      };

      setOffsetType(defaultValues.offsetType);
      setOffsetValue(defaultValues.offsetValue);
      setNaturalPosting(defaultValues.naturalPosting);
      setMaxOffset(defaultValues.maxOffset);

      setDefaultSettings(defaultValues);
    }

    setIsInitialized(true);
  }, [isOpen, currentSettings, isInitialized]);

  // Check if current settings are different from defaults
  const hasChangesFromDefaults = () => {
    return (
      offsetType !== defaultSettings.offsetType ||
      offsetValue !== defaultSettings.offsetValue ||
      naturalPosting !== defaultSettings.naturalPosting ||
      maxOffset !== defaultSettings.maxOffset
    );
  };

  const handleCancel = () => {
    setShowOffsetEdit(false);
    onClose();
  };

  const handleEnable = () => {
    const settings = {
      enabled: true,
      intervalType: offsetType,
      intervalValue: offsetValue,
      randomizeOffset: naturalPosting,
      maxOffset: maxOffset,
      startImmediately: false,
    };

    // Save settings to draft if available
    if (currentDraft && saveContent) {
      const updatedDraft = {
        ...currentDraft,
        metadata: {
          ...currentDraft.metadata,
          staggerSettings: settings,
        },
      };

      saveContent(updatedDraft, false).then(() => {
        // Notify parent of the updated draft state
        if (onDraftUpdate) {
          onDraftUpdate(updatedDraft);
        }
      });
    }

    onEnable(settings);
    onClose();
  };

  const handleResetDefaults = () => {
    setOffsetType("minutes");
    setOffsetValue(5);
    setNaturalPosting(true);
    setMaxOffset(30);
    setShowOffsetEdit(false);

    // Update default settings to current values
    setDefaultSettings({
      offsetType: "minutes",
      offsetValue: 5,
      naturalPosting: true,
      maxOffset: 30,
    });
  };

  const getOffsetOptions = () => {
    switch (offsetType) {
      case "minutes":
        return Array.from({ length: 13 }, (_, i) => i * 5); // 0, 5, 10, 15, ..., 60
      case "hours":
        return Array.from({ length: 25 }, (_, i) => i); // 0, 1, 2, 3, ..., 24
      case "days":
        return Array.from({ length: 8 }, (_, i) => i); // 0, 1, 2, 3, ..., 7
      default:
        return [0, 5];
    }
  };

  const getMaxOffsetOptions = () => {
    switch (offsetType) {
      case "minutes":
        return [15, 30, 60, 120]; // seconds
      case "hours":
        return [5, 15, 30, 60]; // minutes
      case "days":
        return [1, 2, 4, 8]; // hours
      default:
        return [15, 30, 60, 120];
    }
  };

  const getOffsetUnit = () => {
    switch (offsetType) {
      case "minutes":
        return "seconds";
      case "hours":
        return "minutes";
      case "days":
        return "hours";
      default:
        return "seconds";
    }
  };

  // Update maxOffset when offsetType changes
  React.useEffect(() => {
    if (!isInitialized) return; // Don't run during initialization

    const defaultMaxOffsets = {
      minutes: 30,
      hours: 15,
      days: 2,
    };
    setMaxOffset(defaultMaxOffsets[offsetType]);
  }, [offsetType, isInitialized]);

  // Close edit mode when natural posting is disabled
  React.useEffect(() => {
    if (!naturalPosting) {
      setShowOffsetEdit(false);
    }
  }, [naturalPosting]);

  const getPreviewText = () => {
    const unit =
      offsetType === "minutes" ? "min" : offsetType === "hours" ? "hr" : "day";
    const plural = offsetValue > 1 && offsetType !== "minutes" ? "s" : "";
    return `Posts will be published randomly between 0-${offsetValue} ${unit}${plural} after scheduled time`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleCancel}>
      <DialogContent className="sm:max-w-lg rounded-xl border border-neutral-800 bg-gradient-to-b from-neutral-900 to-neutral-950 shadow-2xl p-0 overflow-hidden max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-white p-4">
            Staggered Posting
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 max-h-[60vh] overflow-y-auto">
          <div className="space-y-6">
            {/* Description */}
            <div className="space-y-3">
              <h3 className="text-lg font-medium text-white">
                Natural Posting Times
              </h3>
              <p className="text-neutral-300 leading-relaxed">
                Make your scheduled posts appear more natural and organic by
                publishing them with a random offset between 0 and your selected
                time range after the scheduled time.
              </p>

              <div className="bg-blue-900/20 border border-blue-700/30 rounded-lg p-3 mt-3">
                <p className="text-blue-300 text-sm">
                  <strong>Thread posting:</strong> When posting a thread, each
                  post will get a random offset from the previous post's actual
                  publish time.
                </p>
                <p className="text-blue-200 text-xs mt-2 opacity-80">
                  {(() => {
                    const baseTime = scheduledTime || new Date();
                    const post1Time = new Date(baseTime);

                    // Apply the actual selected offset
                    if (offsetType === "minutes") {
                      post1Time.setMinutes(
                        post1Time.getMinutes() + offsetValue
                      );
                    } else if (offsetType === "hours") {
                      post1Time.setHours(post1Time.getHours() + offsetValue);
                    } else {
                      post1Time.setDate(post1Time.getDate() + offsetValue);
                    }

                    const unit =
                      offsetType === "minutes"
                        ? "min"
                        : offsetType === "hours"
                          ? "hr"
                          : "day";
                    const unitPlural = offsetValue !== 1 ? "s" : "";

                    return (
                      <>
                        Example: Post 1 at {format(baseTime, "h:mm a")} +{" "}
                        {offsetValue} {unit}
                        {unitPlural} = {format(post1Time, "h:mm a")}, then Post
                        2 waits until {format(post1Time, "h:mm a")} + random
                        offset.
                      </>
                    );
                  })()}
                </p>
              </div>
            </div>

            {/* Offset Configuration */}
            <div className="space-y-4">
              <h4 className="text-white font-medium">Publishing Offset</h4>

              <div className="grid grid-cols-2 gap-4">
                {/* Offset Type Dropdown */}
                <div className="space-y-2">
                  <label className="text-sm text-neutral-400">Time Unit</label>
                  <select
                    value={offsetType}
                    onChange={(e) => {
                      setOffsetType(
                        e.target.value as "minutes" | "hours" | "days"
                      );
                      setOffsetValue(5);
                    }}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="minutes">Minutes</option>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                  </select>
                </div>

                {/* Offset Value Dropdown */}
                <div className="space-y-2">
                  <label className="text-sm text-neutral-400">Amount</label>
                  <select
                    value={offsetValue}
                    onChange={(e) => setOffsetValue(Number(e.target.value))}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {getOffsetOptions().map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Natural Posting Toggle */}
              <div className="space-y-3">
                <h4 className="text-white font-medium">Natural Posting</h4>
                <div className="flex items-center justify-between p-4 bg-neutral-900/50 border border-neutral-700 rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="natural-posting"
                          className="text-sm font-medium text-white cursor-pointer"
                        >
                          Randomize timing
                        </label>
                        <div className="relative">
                          <input
                            type="checkbox"
                            id="natural-posting"
                            className="sr-only"
                            checked={naturalPosting}
                            onChange={(e) => {
                              setNaturalPosting(e.target.checked);
                            }}
                          />
                          <div
                            className={`w-11 h-6 rounded-full shadow-inner transition-colors duration-200 ease-in-out cursor-pointer border ${
                              naturalPosting
                                ? "bg-blue-500 border-blue-400"
                                : "bg-neutral-700 border-neutral-600"
                            }`}
                            onClick={() => setNaturalPosting(!naturalPosting)}
                          >
                            <div
                              className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                naturalPosting
                                  ? "translate-x-6"
                                  : "translate-x-1"
                              } translate-y-1`}
                            ></div>
                          </div>
                        </div>
                      </div>

                      {naturalPosting && (
                        <button
                          onClick={() => setShowOffsetEdit(!showOffsetEdit)}
                          className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded transition-colors"
                          title="Edit offset settings"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-neutral-400">
                      Add random variation to make posting times appear more
                      natural
                    </p>
                  </div>
                </div>

                {naturalPosting && showOffsetEdit && (
                  <div className="grid grid-cols-2 gap-4 pl-4 border-l-2 border-blue-500/30">
                    <div className="space-y-2">
                      <label className="text-sm text-neutral-400">
                        Max random offset
                      </label>
                      <select
                        value={maxOffset}
                        onChange={(e) => setMaxOffset(Number(e.target.value))}
                        className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {getMaxOffsetOptions().map((value) => (
                          <option key={value} value={value}>
                            ±{value} {getOffsetUnit()}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm text-neutral-400">
                        Example timing
                      </label>
                      <div className="bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-neutral-300 text-sm">
                        Every {offsetValue} {offsetType} ±{maxOffset}{" "}
                        {getOffsetUnit()}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Preview */}
              <div className="bg-neutral-900/50 border border-neutral-700 rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center">
                    <CalendarIcon className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-white font-medium">Preview</p>
                    <p className="text-neutral-400 text-sm">
                      Posts will be published {offsetValue} {offsetType} after
                      scheduled time
                      {naturalPosting &&
                        ` (±${maxOffset} ${getOffsetUnit()} random variation)`}
                      .
                    </p>
                    {(() => {
                      const baseTime = scheduledTime || new Date();
                      const firstPostTime = new Date(baseTime);
                      const secondPostTime = new Date(baseTime);

                      if (offsetType === "minutes") {
                        secondPostTime.setMinutes(
                          secondPostTime.getMinutes() + offsetValue
                        );
                      } else if (offsetType === "hours") {
                        secondPostTime.setHours(
                          secondPostTime.getHours() + offsetValue
                        );
                      } else {
                        secondPostTime.setDate(
                          secondPostTime.getDate() + offsetValue
                        );
                      }

                      return (
                        <div className="mt-2 text-xs text-neutral-500 space-y-1">
                          <div>Post 1: {format(firstPostTime, "h:mm a")}</div>
                          <div>Post 2: {format(secondPostTime, "h:mm a")}</div>
                          {!scheduledTime && (
                            <div className="italic">
                              (example based on current time)
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Example Timeline */}
              <div className="bg-neutral-900/30 border border-neutral-700 rounded-lg p-4">
                <h5 className="text-white font-medium mb-3">
                  Example Timeline
                </h5>
                <div className="space-y-3 text-sm">
                  {(() => {
                    const baseTime = scheduledTime || new Date();
                    const endTime = new Date(baseTime);

                    // Calculate end time based on interval
                    if (offsetType === "minutes") {
                      endTime.setMinutes(endTime.getMinutes() + offsetValue);
                    } else if (offsetType === "hours") {
                      endTime.setHours(endTime.getHours() + offsetValue);
                    } else {
                      endTime.setDate(endTime.getDate() + offsetValue);
                    }

                    const formatTime = (date: Date) =>
                      format(date, "MMM d, h:mm a");

                    return (
                      <>
                        <div className="flex justify-between">
                          <span className="text-neutral-400">
                            Scheduled for:
                          </span>
                          <span className="text-white font-mono">
                            {formatTime(baseTime)}
                            {!scheduledTime && (
                              <span className="text-neutral-500 text-xs ml-1">
                                (if published now)
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-400">
                            Posts will publish up to:
                          </span>
                          <span className="text-green-400 font-mono">
                            {formatTime(endTime)}
                            {naturalPosting && (
                              <span className="text-neutral-400 text-xs ml-1">
                                (±{maxOffset} {getOffsetUnit()})
                              </span>
                            )}
                          </span>
                        </div>
                        {naturalPosting && (
                          <div className="flex justify-between border-t border-neutral-800 pt-2">
                            <span className="text-neutral-400">
                              Natural variation range:
                            </span>
                            <span className="text-blue-400 font-mono text-xs">
                              Random ±{maxOffset} {getOffsetUnit()} per post
                            </span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-neutral-800 bg-neutral-950">
          <button
            onClick={handleResetDefaults}
            className="text-neutral-400 hover:text-white transition-colors text-sm font-medium"
          >
            Reset to defaults
          </button>
          <div className="flex gap-3">
            <button
              onClick={handleCancel}
              className="px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleEnable}
              className="px-6 py-2.5 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors shadow-md hover:shadow-lg"
            >
              {currentSettings?.enabled || hasChangesFromDefaults()
                ? "Save staggered settings"
                : "Enable staggered posting"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// Cross Posting Configuration Modal
interface CrossPostingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEnable: () => void;
  currentTeamId?: string; // Current team from editor context
  crossPostingEnabled?: boolean;
  currentDraft?: any;
  saveContent?: (content: any, immediate?: boolean) => Promise<void>;
  onDraftUpdate?: (updatedDraft: any) => void;
}

const CrossPostingModal: React.FC<CrossPostingModalProps> = ({
  isOpen,
  onClose,
  onEnable,
  currentTeamId,
  crossPostingEnabled,
  currentDraft,
  saveContent,
  onDraftUpdate,
}) => {
  const { socialAccountTeamMemberships } = useUserAccount();
  const [selectedTeams, setSelectedTeams] = useState<Set<string>>(new Set());
  const hasInitialized = useRef(false);

  // Auto-select current team or restore from draft when modal opens
  useEffect(() => {
    if (isOpen && !hasInitialized.current) {
      // If draft has selected teams, restore them
      const draftSelectedTeams =
        currentDraft?.metadata?.crossPostingSettings?.selectedTeams;
      if (
        draftSelectedTeams &&
        Array.isArray(draftSelectedTeams) &&
        draftSelectedTeams.length > 0
      ) {
        setSelectedTeams(new Set(draftSelectedTeams));
      } else if (currentTeamId) {
        setSelectedTeams(new Set([currentTeamId]));
      } else {
        setSelectedTeams(new Set());
      }
      hasInitialized.current = true;
    } else if (!isOpen) {
      setSelectedTeams(new Set());
      hasInitialized.current = false;
    }
  }, [isOpen, currentTeamId, currentDraft]);

  // Helper function to get provider icon
  const getProviderIcon = (provider: string) => {
    switch (provider.toLowerCase()) {
      case "twitter":
        return <Twitter className="w-3 h-3 text-white" />;
      case "linkedin":
        return <Linkedin className="w-3 h-3 text-white" />;
      case "instagram":
        return <Instagram className="w-3 h-3 text-white" />;
      case "facebook":
        return <Facebook className="w-3 h-3 text-white" />;
      default:
        return <div className="w-3 h-3 bg-neutral-500 rounded-full" />;
    }
  };

  // Helper function to get provider background color
  const getProviderBgColor = (provider: string) => {
    switch (provider.toLowerCase()) {
      case "twitter":
        return "bg-blue-500";
      case "linkedin":
        return "bg-blue-600";
      case "instagram":
        return "bg-gradient-to-br from-purple-500 to-pink-500";
      case "facebook":
        return "bg-blue-700";
      default:
        return "bg-neutral-600";
    }
  };

  const handleCancel = () => {
    onClose();
  };

  const handleEnable = async () => {
    // Save selected teams to draft metadata
    if (currentDraft && saveContent) {
      const crossPostingSettings = {
        enabled: true,
        selectedTeams: Array.from(selectedTeams),
      };
      const updatedDraft = {
        ...currentDraft,
        metadata: {
          ...currentDraft.metadata,
          crossPostingSettings,
        },
      };
      await saveContent(updatedDraft, false);
      if (onDraftUpdate) {
        onDraftUpdate(updatedDraft);
      }
    }
    onEnable();
    onClose();
  };

  const handleResetDefaults = () => {
    setSelectedTeams(new Set());
  };

  const handleTeamToggle = (teamId: string) => {
    setSelectedTeams((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(teamId)) {
        newSet.delete(teamId);
      } else {
        newSet.add(teamId);
      }
      return newSet;
    });
  };

  // Get all teams where user has at least editor role
  const availableTeams =
    socialAccountTeamMemberships?.flatMap((membership) =>
      membership.teams
        .filter((team) =>
          ["editor", "admin", "owner"].includes(team.role.toLowerCase())
        )
        .map((team) => ({
          ...team,
          socialAccount: membership.socialAccount,
        }))
    ) || [];

  // Remove duplicates by team ID
  const uniqueTeams = availableTeams.filter(
    (team, index, self) => index === self.findIndex((t) => t.id === team.id)
  );

  return (
    <Dialog open={isOpen} onOpenChange={handleCancel}>
      <DialogContent className="sm:max-w-lg rounded-xl border border-neutral-800 bg-gradient-to-b from-neutral-900 to-neutral-950 shadow-2xl p-0 overflow-hidden max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-white p-4">
            Cross Posting
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 max-h-[60vh] overflow-y-auto">
          <div className="space-y-6">
            {/* Description */}
            <div className="space-y-3">
              <h3 className="text-lg font-medium text-white">
                Multi-Platform Publishing
              </h3>
              <p className="text-neutral-300 leading-relaxed">
                Publish your content simultaneously across multiple teams and
                platforms to maximize your reach.
              </p>

              <div className="bg-blue-900/20 border border-blue-700/30 rounded-lg p-3 mt-3">
                <p className="text-blue-300 text-sm">
                  <strong>Note:</strong> Only teams where you have editor
                  permissions or higher are shown. Content will be published to
                  all selected teams at the same time.
                </p>
              </div>
            </div>

            {/* Team Selection */}
            <div className="space-y-4">
              <h4 className="text-white font-medium">
                Select Teams ({selectedTeams.size} selected)
              </h4>

              {uniqueTeams.length === 0 ? (
                <div className="text-center py-8 text-neutral-400">
                  <p className="text-sm">
                    No teams with editor permissions found.
                  </p>
                  <p className="text-xs mt-1">
                    You need at least editor role to cross-post to a team.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {uniqueTeams.map((team) => {
                    const isSelected = selectedTeams.has(team.id);
                    const isOwner = team.role.toLowerCase() === "owner";
                    const displayAccount = isOwner
                      ? team.socialAccount
                      : team.ownerSocialAccount || team.socialAccount;

                    return (
                      <div
                        key={team.id}
                        className={`flex items-center justify-between p-4 rounded-lg border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-blue-900/20 border-blue-700/50"
                            : "bg-neutral-900/50 border-neutral-700 hover:border-neutral-600"
                        }`}
                        onClick={() => handleTeamToggle(team.id)}
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-2">
                            {displayAccount.profileImageUrl && (
                              <div className="relative">
                                <img
                                  src={displayAccount.profileImageUrl}
                                  alt={
                                    (displayAccount.displayName ||
                                      displayAccount.username) ??
                                    undefined
                                  }
                                  className="w-8 h-8 rounded-full"
                                />
                                {/* Provider icon overlay */}
                                <div
                                  className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 ${getProviderBgColor(displayAccount.provider)} rounded-full border-2 border-neutral-900 flex items-center justify-center`}
                                >
                                  {getProviderIcon(displayAccount.provider)}
                                </div>
                              </div>
                            )}
                            <div>
                              <p className="text-white font-medium">
                                {team.name}
                              </p>
                              <p className="text-neutral-400 text-sm">
                                @{displayAccount.username} • {team.role}
                                {!isOwner && " (via owner)"}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="relative">
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={isSelected}
                            onChange={() => handleTeamToggle(team.id)}
                          />
                          <div
                            className={`w-11 h-6 rounded-full shadow-inner transition-colors duration-200 ease-in-out border ${
                              isSelected
                                ? "bg-blue-500 border-blue-400"
                                : "bg-neutral-700 border-neutral-600"
                            }`}
                          >
                            <div
                              className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                isSelected ? "translate-x-6" : "translate-x-1"
                              } translate-y-1`}
                            ></div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Preview */}
              {selectedTeams.size > 0 && (
                <div className="bg-neutral-900/50 border border-neutral-700 rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center">
                      <Check className="w-4 h-4 text-green-400" />
                    </div>
                    <div>
                      <p className="text-white font-medium">
                        Publishing Preview
                      </p>
                      <p className="text-neutral-400 text-sm">
                        Your post will be published to {selectedTeams.size} team
                        {selectedTeams.size > 1 ? "s" : ""} simultaneously
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-neutral-800 bg-neutral-950">
          <button
            onClick={handleResetDefaults}
            className="text-neutral-400 hover:text-white transition-colors text-sm font-medium"
          >
            Clear all
          </button>
          <div className="flex gap-3">
            <button
              onClick={handleCancel}
              className="px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleEnable}
              disabled={selectedTeams.size === 0}
              className="px-6 py-2.5 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {crossPostingEnabled
                ? "Save post settings"
                : "Enable cross posting"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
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
  currentDraft,
  saveContent,
}: SchedulePickerModalProps) {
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
  const [localDraft, setLocalDraft] = useState(currentDraft);

  // Update local draft when prop changes
  useEffect(() => {
    setLocalDraft(currentDraft);
  }, [currentDraft]);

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
