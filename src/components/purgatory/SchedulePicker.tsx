// /components/purgatory/SchedulePicker.tsx
"use client";

import React, { useState, useEffect, useRef } from "react";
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
  Calendar,
  Plus,
  Loader2,
  AlertCircle,
  RefreshCw,
  CalendarPlus,
  Send,
  Check,
  Edit3,
} from "lucide-react";
import * as chrono from "chrono-node";
import { SlotApiService } from "@/utils/slotApiService";
import type { Slot, Tag } from "@/utils/slotStorage";
import { format, isAfter, isBefore } from "date-fns";
import { cn } from "@/utils/ts-merge";

interface SchedulePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSchedule: (date: Date) => void;
}

// Confirmation step component
interface ConfirmationStepProps {
  selectedDate: Date;
  onConfirm: () => void;
  onEdit: () => void;
  onCancel: () => void;
}

const ConfirmationStep: React.FC<ConfirmationStepProps> = ({
  selectedDate,
  onConfirm,
  onEdit,
  onCancel,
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
        >
          <Edit3 className="w-4 h-4 mr-2" />
          Edit Time
        </button>
        <button
          onClick={onConfirm}
          className="flex-1 inline-flex items-center justify-center rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black shadow-md hover:shadow-lg"
        >
          <Check className="w-4 h-4 mr-2" />
          Confirm & Schedule
        </button>
      </div>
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
}: SchedulePickerModalProps) {
  const [customTimeInput, setCustomTimeInput] = useState("");
  const [customTimeError, setCustomTimeError] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [slotError, setSlotError] = useState("");
  const [scrollDateCount, setScrollDateCount] = useState(7);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [tags, setTags] = useState<Tag[]>([]);

  // New state for confirmation step
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);

  // Fetch slots on open
  useEffect(() => {
    if (!isOpen) return;
    setLoadingSlots(true);
    setSlotError("");

    SlotApiService.getInstance()
      .fetchSlotData()
      .then((data) => {
        if (data && data.slots) {
          setSlots(data.slots);
          setTags(data.tags || []);
        } else {
          setSlotError("Could not load slots.");
        }
        setLoadingSlots(false);
      })
      .catch((error) => {
        console.error("Failed to fetch slots:", error);
        setSlotError("Could not load slots.");
        setLoadingSlots(false);
      });
  }, [isOpen]);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      setCustomTimeInput("");
      setCustomTimeError("");
      setSelectedDate(null);
      setShowConfirmation(false);
      setScrollDateCount(7); // Reset scroll
    }
  }, [isOpen]);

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
    setSelectedDate(date);
    setShowConfirmation(true);
  };

  // Handle final confirmation
  const handleConfirmSchedule = () => {
    if (selectedDate) {
      onSchedule(selectedDate);
      setShowConfirmation(false);
      setSelectedDate(null);
    }
  };

  // Handle editing (go back to selection)
  const handleEditTime = () => {
    setShowConfirmation(false);
    setSelectedDate(null);
  };

  // Handle custom time submit
  const handleCustomTimeSubmit = () => {
    if (!customTimeInput.trim()) return;

    setCustomTimeError("");
    try {
      // Use chrono to parse natural language dates
      const parsedDate = chrono.parseDate(customTimeInput);

      if (!parsedDate) {
        setCustomTimeError(
          "Could not parse your input. Try 'tomorrow at 3pm' or '10/6/25 10pm'."
        );
        return;
      }

      if (isBefore(parsedDate, new Date())) {
        setCustomTimeError("Cannot schedule for a past time.");
        return;
      }

      handleTimeSelection(parsedDate);
      setCustomTimeInput("");
    } catch (error) {
      console.error("Error parsing custom time:", error);
      setCustomTimeError(
        "Could not parse your input. Try 'tomorrow at 3pm' or '10/6/25 10pm'."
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
    if (showConfirmation) {
      setShowConfirmation(false);
      setSelectedDate(null);
    } else {
      onClose();
    }
  };

  // Dates to show
  const today = new Date();
  const dates = Array.from({ length: scrollDateCount }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return d;
  });

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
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
        </DialogHeader>

        {showConfirmation ? (
          <ConfirmationStep
            selectedDate={selectedDate!}
            onConfirm={handleConfirmSchedule}
            onEdit={handleEditTime}
            onCancel={handleClose}
          />
        ) : (
          <>
            <div className="px-6 py-4 space-y-6">
              {/* Custom Time Input */}
              <div className="space-y-3">
                <label className="block text-sm font-medium text-white">
                  Custom time
                </label>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <input
                      type="text"
                      value={customTimeInput}
                      onChange={(e) => setCustomTimeInput(e.target.value)}
                      onKeyDown={handleCustomTimeKeyDown}
                      placeholder="e.g. tomorrow at 3pm, next Friday 10:30, in 2 hours"
                      className={cn(
                        "w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2.5 text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all shadow-sm",
                        customTimeError && "border-red-500 focus:ring-red-500"
                      )}
                      autoFocus
                    />
                    {customTimeError && (
                      <div className="text-red-400 text-sm mt-2 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        {customTimeError}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={handleCustomTimeSubmit}
                    disabled={!customTimeInput.trim()}
                    className="inline-flex items-center justify-center rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick Options */}
              <div className="space-y-3">
                <label className="block text-sm font-medium text-white">
                  Quick options
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {quickOptions.map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => handleTimeSelection(opt.getTime())}
                      className="rounded-lg bg-neutral-900 border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:border-neutral-600 hover:text-white transition-all px-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm hover:shadow-md"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Available Slots */}
              <div className="space-y-3">
                <label className="block text-sm font-medium text-white">
                  Available time slots
                </label>
                <div
                  ref={scrollRef}
                  onScroll={handleScroll}
                  className="max-h-80 overflow-y-auto rounded-lg border border-neutral-800 bg-neutral-900/30"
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
                        onClick={() => {
                          setLoadingSlots(true);
                          setSlotError("");
                          // Retry loading slots
                          SlotApiService.getInstance()
                            .fetchSlotData()
                            .then((data) => {
                              if (data && data.slots) {
                                setSlots(data.slots);
                                setTags(data.tags || []);
                              } else {
                                setSlotError("Could not load slots.");
                              }
                              setLoadingSlots(false);
                            })
                            .catch(() => {
                              setSlotError("Could not load slots.");
                              setLoadingSlots(false);
                            });
                        }}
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
                              <Calendar className="w-4 h-4 text-blue-400" />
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
                                      !slot.isRecurring && "border-green-600/50"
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
                      {dates.every(
                        (date) => getSlotsForDate(date).length === 0
                      ) && (
                        <div className="text-center py-8 text-neutral-400">
                          <Calendar className="w-8 h-8 mx-auto mb-3 opacity-50" />
                          <p className="text-sm">
                            No available time slots found.
                          </p>
                          <p className="text-xs mt-1">
                            Try using custom time instead.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <DialogFooter className="px-6 py-4 border-t border-neutral-800 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                onClick={onClose}
                className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-neutral-900 px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black sm:w-auto shadow-sm hover:shadow-md"
              >
                Cancel
              </button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// // /components/purgatory/SchedulePicker.tsx
// "use client";

// import React, { useState, useEffect, useRef } from "react";
// import {
//   Dialog,
//   DialogContent,
//   DialogHeader,
//   DialogTitle,
//   DialogDescription,
//   DialogFooter,
// } from "@/components/ui/dialog";
// import {
//   Clock,
//   Calendar,
//   Plus,
//   Loader2,
//   AlertCircle,
//   RefreshCw,
//   CalendarPlus,
//   Send,
// } from "lucide-react";
// import * as chrono from "chrono-node";
// import { SlotApiService } from "@/utils/slotApiService";
// import type { Slot, Tag } from "@/utils/slotStorage";
// import { format, isAfter, isBefore } from "date-fns";
// import { cn } from "@/utils/ts-merge";

// interface SchedulePickerModalProps {
//   isOpen: boolean;
//   onClose: () => void;
//   onSchedule: (date: Date) => void;
// }

// const quickOptions = [
//   {
//     label: "Next available",
//     getTime: () => {
//       const now = new Date();
//       const minutes = now.getMinutes();
//       const roundedMinutes = Math.ceil(minutes / 30) * 30;
//       const nextAvailable = new Date(now);
//       nextAvailable.setMinutes(roundedMinutes, 0, 0);
//       return nextAvailable;
//     },
//   },
//   {
//     label: "Tomorrow 9am",
//     getTime: () => {
//       const tomorrow = new Date();
//       tomorrow.setDate(tomorrow.getDate() + 1);
//       tomorrow.setHours(9, 0, 0, 0);
//       return tomorrow;
//     },
//   },
//   {
//     label: "Tomorrow 2pm",
//     getTime: () => {
//       const tomorrow = new Date();
//       tomorrow.setDate(tomorrow.getDate() + 1);
//       tomorrow.setHours(14, 0, 0, 0);
//       return tomorrow;
//     },
//   },
// ];

// export default function SchedulePickerModal({
//   isOpen,
//   onClose,
//   onSchedule,
// }: SchedulePickerModalProps) {
//   const [customTimeInput, setCustomTimeInput] = useState("");
//   const [customTimeError, setCustomTimeError] = useState("");
//   const [slots, setSlots] = useState<Slot[]>([]);
//   const [loadingSlots, setLoadingSlots] = useState(true);
//   const [slotError, setSlotError] = useState("");
//   const [scrollDateCount, setScrollDateCount] = useState(7);
//   const scrollRef = useRef<HTMLDivElement>(null);
//   const [tags, setTags] = useState<Tag[]>([]);

//   // Fetch slots on open
//   useEffect(() => {
//     if (!isOpen) return;
//     setLoadingSlots(true);
//     SlotApiService.getInstance()
//       .fetchSlotData()
//       .then((data) => {
//         if (data && data.slots) {
//           setSlots(data.slots);
//           setTags(data.tags || []);
//         } else {
//           setSlotError("Could not load slots.");
//         }
//         setLoadingSlots(false);
//       })
//       .catch(() => {
//         setSlotError("Could not load slots.");
//         setLoadingSlots(false);
//       });
//   }, [isOpen]);

//   // Reset form when modal closes
//   useEffect(() => {
//     if (!isOpen) {
//       setCustomTimeInput("");
//       setCustomTimeError("");
//     }
//   }, [isOpen]);

//   // Infinite scroll: load more days when near bottom
//   const handleScroll = () => {
//     if (!scrollRef.current) return;
//     const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
//     if (scrollTop + clientHeight >= scrollHeight - 100) {
//       setScrollDateCount((prev) => prev + 7);
//     }
//   };

//   // Group slots by date
//   const getSlotsForDate = (date: Date) => {
//     const dayName = format(date, "EEEE");
//     const dateString = format(date, "yyyy-MM-dd");
//     const recurring = slots.filter(
//       (slot) => slot.isRecurring && slot.day === dayName
//     );
//     const oneOff = slots.filter(
//       (slot) => !slot.isRecurring && slot.specificDate === dateString
//     );
//     const now = new Date();
//     return [...recurring, ...oneOff].filter((slot) => {
//       const [hour, minute] = slot.startTime.split(":").map(Number);
//       const slotDate = new Date(date);
//       slotDate.setHours(hour, minute, 0, 0);
//       return isAfter(slotDate, now);
//     });
//   };

//   // Helper to get tag info for a slot
//   const getTagInfo = (tagId?: string) => tags.find((t) => t.id === tagId);

//   // Handle custom time submit
//   const handleCustomTimeSubmit = () => {
//     if (!customTimeInput.trim()) return;

//     setCustomTimeError("");
//     try {
//       // Use chrono to parse natural language dates
//       const parsedDate = chrono.parseDate(customTimeInput);

//       if (!parsedDate) {
//         setCustomTimeError(
//           "Could not parse your input. Try 'tomorrow at 3pm' or '10/6/25 10pm'."
//         );
//         return;
//       }

//       if (isBefore(parsedDate, new Date())) {
//         setCustomTimeError("Cannot schedule for a past time.");
//         return;
//       }

//       onSchedule(parsedDate);
//       setCustomTimeInput("");
//     } catch (error) {
//       setCustomTimeError(
//         "Could not parse your input. Try 'tomorrow at 3pm' or '10/6/25 10pm'."
//       );
//     }
//   };

//   // Keyboard accessibility: Enter submits custom time
//   const handleCustomTimeKeyDown = (
//     e: React.KeyboardEvent<HTMLInputElement>
//   ) => {
//     if (e.key === "Enter") handleCustomTimeSubmit();
//   };

//   // Dates to show
//   const today = new Date();
//   const dates = Array.from({ length: scrollDateCount }, (_, i) => {
//     const d = new Date(today);
//     d.setDate(today.getDate() + i);
//     return d;
//   });

//   return (
//     <Dialog open={isOpen} onOpenChange={onClose}>
//       <DialogContent
//         className="sm:max-w-lg rounded-xl border border-neutral-800 bg-gradient-to-b from-neutral-900 to-neutral-950 shadow-2xl p-0 overflow-hidden max-h-[80vh] fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
//         style={{ boxShadow: "0 8px 32px 0 rgba(0,0,0,0.35)" }}
//       >
//         <DialogHeader className="px-6 pt-6 pb-4 border-b border-neutral-800">
//           <DialogTitle className="flex items-center text-xl font-semibold text-white">
//             <Clock className="mr-2 h-5 w-5 text-blue-400" />
//             Schedule Post
//           </DialogTitle>
//           <DialogDescription className="text-neutral-400 mt-1">
//             Choose when to publish your post. All times are in your local
//             timezone.
//           </DialogDescription>
//         </DialogHeader>

//         <div className="px-6 py-4 space-y-6">
//           {/* Custom Time Input */}
//           <div className="space-y-3">
//             <label className="block text-sm font-medium text-white">
//               Custom time
//             </label>
//             <div className="flex gap-3">
//               <div className="flex-1">
//                 <input
//                   type="text"
//                   value={customTimeInput}
//                   onChange={(e) => setCustomTimeInput(e.target.value)}
//                   onKeyDown={handleCustomTimeKeyDown}
//                   placeholder="e.g. tomorrow at 3pm, next Friday 10:30, in 2 hours"
//                   className={cn(
//                     "w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2.5 text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all shadow-sm",
//                     customTimeError && "border-red-500 focus:ring-red-500"
//                   )}
//                   autoFocus
//                 />
//                 {customTimeError && (
//                   <div className="text-red-400 text-sm mt-2 flex items-center gap-2">
//                     <AlertCircle className="w-4 h-4 flex-shrink-0" />
//                     {customTimeError}
//                   </div>
//                 )}
//               </div>
//               <button
//                 onClick={handleCustomTimeSubmit}
//                 disabled={!customTimeInput.trim()}
//                 className="inline-flex items-center justify-center rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
//               >
//                 <Send className="w-4 h-4" />
//               </button>
//             </div>
//           </div>

//           {/* Quick Options */}
//           <div className="space-y-3">
//             <label className="block text-sm font-medium text-white">
//               Quick options
//             </label>
//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
//               {quickOptions.map((opt) => (
//                 <button
//                   key={opt.label}
//                   onClick={() => onSchedule(opt.getTime())}
//                   className="rounded-lg bg-neutral-900 border border-neutral-700 text-neutral-300 hover:bg-neutral-800 hover:border-neutral-600 hover:text-white transition-all px-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm hover:shadow-md"
//                 >
//                   {opt.label}
//                 </button>
//               ))}
//             </div>
//           </div>

//           {/* Available Slots */}
//           <div className="space-y-3">
//             <label className="block text-sm font-medium text-white">
//               Available time slots
//             </label>
//             <div
//               ref={scrollRef}
//               onScroll={handleScroll}
//               className="max-h-80 overflow-y-auto rounded-lg border border-neutral-800 bg-neutral-900/30"
//             >
//               {loadingSlots ? (
//                 <div className="flex justify-center items-center h-32 text-neutral-400">
//                   <Loader2 className="animate-spin w-5 h-5 mr-2" />
//                   Loading available slots...
//                 </div>
//               ) : slotError ? (
//                 <div className="flex justify-center items-center h-32 text-red-400">
//                   <AlertCircle className="w-5 h-5 mr-2" />
//                   {slotError}
//                 </div>
//               ) : (
//                 <div className="p-4 space-y-6">
//                   {dates.map((date) => {
//                     const slotsForDate = getSlotsForDate(date);
//                     if (slotsForDate.length === 0) return null;

//                     return (
//                       <div key={date.toISOString()}>
//                         <div className="flex items-center gap-2 mb-3 pb-2 border-b border-neutral-800">
//                           <Calendar className="w-4 h-4 text-blue-400" />
//                           <span className="text-white font-medium">
//                             {format(date, "EEEE, MMMM d")}
//                           </span>
//                         </div>
//                         <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
//                           {slotsForDate.map((slot) => {
//                             const [hour, minute] = slot.startTime
//                               .split(":")
//                               .map(Number);
//                             const slotDate = new Date(date);
//                             slotDate.setHours(hour, minute, 0, 0);
//                             const tag = getTagInfo(slot.tag);

//                             return (
//                               <button
//                                 key={
//                                   slot.id +
//                                   slot.startTime +
//                                   (slot.specificDate || "")
//                                 }
//                                 onClick={() => onSchedule(slotDate)}
//                                 className={cn(
//                                   "group relative rounded-lg bg-neutral-900 border border-neutral-700 hover:border-blue-500 hover:bg-neutral-800 transition-all p-3 text-left focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm hover:shadow-md",
//                                   !slot.isRecurring && "border-green-600/50"
//                                 )}
//                               >
//                                 <div className="flex items-center justify-between mb-2">
//                                   <span className="font-mono text-sm font-medium text-white">
//                                     {format(slotDate, "h:mm a")}
//                                   </span>
//                                   <div className="flex items-center">
//                                     {slot.isRecurring ? (
//                                       <RefreshCw className="w-3 h-3 text-blue-400" />
//                                     ) : (
//                                       <CalendarPlus className="w-3 h-3 text-green-400" />
//                                     )}
//                                   </div>
//                                 </div>
//                                 <div
//                                   className="flex items-center gap-1 text-xs px-2 py-1 rounded-full border"
//                                   style={{
//                                     backgroundColor: tag
//                                       ? `${tag.color}15`
//                                       : "#1f2937",
//                                     color: tag ? tag.color : "#9ca3af",
//                                     borderColor: tag
//                                       ? `${tag.color}40`
//                                       : "#374151",
//                                   }}
//                                 >
//                                   <span
//                                     className="w-2 h-2 rounded-full"
//                                     style={{
//                                       backgroundColor: tag
//                                         ? tag.color
//                                         : "#9ca3af",
//                                     }}
//                                   />
//                                   <span className="truncate font-medium">
//                                     {tag ? tag.name : "Free slot"}
//                                   </span>
//                                 </div>
//                               </button>
//                             );
//                           })}
//                         </div>
//                       </div>
//                     );
//                   })}
//                   {dates.every(
//                     (date) => getSlotsForDate(date).length === 0
//                   ) && (
//                     <div className="text-center py-8 text-neutral-400">
//                       <Calendar className="w-8 h-8 mx-auto mb-3 opacity-50" />
//                       <p className="text-sm">No available time slots found.</p>
//                       <p className="text-xs mt-1">
//                         Try using custom time instead.
//                       </p>
//                     </div>
//                   )}
//                 </div>
//               )}
//             </div>
//           </div>
//         </div>

//         <DialogFooter className="px-6 py-4 border-t border-neutral-800 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
//           <button
//             onClick={onClose}
//             className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-neutral-900 px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black sm:w-auto shadow-sm hover:shadow-md"
//           >
//             Cancel
//           </button>
//         </DialogFooter>
//       </DialogContent>
//     </Dialog>
//   );
// }
