// /components/calendar/WeekView.tsx (Updated with redesigned slot cards)
import React, { memo, useCallback, useState, useEffect, useRef } from "react";
import {
  format,
  addDays,
  startOfWeek,
  isSameDay,
  isToday,
  isPast,
  addMinutes,
} from "date-fns";
import {
  CalendarEvent,
  ContentType,
  DragPosition,
  DragTarget,
} from "@/types/calendar";
import { Card } from "../ui/card";
import { cn } from "@/lib/utils";
import { useMousePosition } from "./hooks/useMousePosition";
import { useSlotTypes } from "./hooks/useSlotTypes";
import { useCalendarSlots } from "./hooks/useCalendarSlots";
import { MessageSquare, Share2, Clock, Calendar } from "lucide-react";
import SlotIndicator from "./SlotIndicator";
import Image from "next/image";
import { Calendar as CalendarIcon } from "lucide-react";
import CalendarEventCard, {
  DRAFT_PASTEL_COLORS,
  getDraftColorClass,
  EVENT_TYPE_STYLES,
} from "./CalendarEventCard";
import DraftPicker from "../ui/DraftPicker";
import { Plus } from "lucide-react";
import { scheduleTwitterDraft } from "@/utils/scheduleApiService";
import { draftStorage } from "@/utils/draftStorage";
import toast from "react-hot-toast";
import { nanoid } from "nanoid";

const MAX_VISIBLE_EVENTS = 3;
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const DAYS = Array.from({ length: 7 }, (_, i) => i);

// Component for stacked events in a time slot
interface StackedEventsProps {
  events: CalendarEvent[];
  onEventClick: (event: CalendarEvent) => void;
  onDragStart: (event: CalendarEvent, e: React.DragEvent) => void;
  onDragEnd: () => void;
  darkMode?: boolean;
}

const StackedEvents: React.FC<StackedEventsProps & { teamId: string }> = ({
  events,
  onEventClick,
  onDragStart,
  onDragEnd,
  darkMode,
  teamId,
}) => {
  const [showAll, setShowAll] = useState(false);
  const visibleEvents = showAll ? events : events.slice(0, MAX_VISIBLE_EVENTS);
  const hiddenCount = events.length - MAX_VISIBLE_EVENTS;

  const slotManager = useCalendarSlots(teamId);

  // Helper to merge event tags with slot tag
  function getMergedTags(event: CalendarEvent) {
    if (!event || !event.start) return event.tags || [];
    const slot = slotManager.getSlotForDateTime(
      new Date(event.start),
      new Date(event.start).getHours().toString().padStart(2, "0") +
        ":" +
        new Date(event.start).getMinutes().toString().padStart(2, "0")
    );
    const slotTag = slot?.tagInfo?.name;
    if (slotTag && !(event.tags || []).includes(slotTag)) {
      return [...(event.tags || []), slotTag];
    }
    return event.tags || [];
  }

  return (
    <div className="absolute inset-x-1 inset-y-0.5">
      {visibleEvents.map((event, index) => (
        <CalendarEventCard
          key={event.id}
          event={{ ...event, tags: getMergedTags(event) }}
          onClick={onEventClick}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          index={index}
          totalEvents={visibleEvents.length}
        />
      ))}

      {!showAll && hiddenCount > 0 && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowAll(true);
          }}
          className="absolute bottom-1 right-1 text-xs bg-card px-2 py-0.5 rounded-full
                     text-[#1D9BF0] hover:text-foreground font-medium transition-colors
                     border border-border hover:bg-accent shadow-sm z-50"
        >
          +{hiddenCount} more
        </button>
      )}
    </div>
  );
};

// Drag preview component
const DragPreview = memo(
  ({ event, position }: { event: CalendarEvent; position: DragPosition }) => (
    <div
      className="fixed pointer-events-none z-50 opacity-70"
      style={{
        left: position.x + 10,
        top: position.y + 10,
        width: "200px",
      }}
    >
      <Card
        className={cn(
          "p-2 border border-opacity-50 text-gray-100 rounded-xl shadow-lg",
          getDraftColorClass(event.id)
        )}
      >
        <div className="text-sm font-medium truncate">{event.title}</div>
        <div className="text-xs text-muted-foreground mt-1">
          {format(new Date(event.start), "h:mm a")}
        </div>
      </Card>
    </div>
  )
);

DragPreview.displayName = "DragPreview";

// Types for slot data
interface SlotInfo {
  id: string;
  startTime: string;
  isRecurring: boolean;
  tagInfo?: {
    name: string;
    color: string;
  };
  status?: string; // Added status field
}

interface SlotGroup {
  tagInfo?: {
    name: string;
    color: string;
  };
  slots: SlotInfo[];
  count: number;
}

// New consolidated slot card component
interface SlotCardProps {
  slots: SlotInfo[];
  hasEvents: boolean;
  onSlotClick: () => void;
  cellDate: Date; // <-- add this prop
  darkMode?: boolean;
}

const SlotCard: React.FC<
  SlotCardProps & { onAddToSlot?: (slot: SlotInfo, content: any) => void }
> = ({ slots, hasEvents, onSlotClick, onAddToSlot, cellDate, darkMode }) => {
  const [showPicker, setShowPicker] = React.useState(false);
  if (slots.length === 0) return null;

  // Check if any slot in the group is auction or filled
  const isUnavailable = slots.some(
    (slot) => slot.status === "auction" || slot.status === "filled"
  );

  // Check if the slot is in the past (use cellDate)
  const now = new Date();
  const isPastSlot = cellDate < now;

  // Group slots by tag to reduce redundancy
  const slotsByTag = slots.reduce(
    (acc, slot) => {
      const tagName = slot.tagInfo?.name || "Open";
      if (!acc[tagName]) {
        acc[tagName] = {
          tagInfo: slot.tagInfo,
          slots: [],
          count: 0,
        };
      }
      acc[tagName].slots.push(slot);
      acc[tagName].count++;
      return acc;
    },
    {} as Record<string, SlotGroup>
  );

  const tagGroups: SlotGroup[] = Object.values(slotsByTag);
  const totalSlots = slots.length;

  return (
    <div className="absolute top-1 right-1 z-20 max-w-[180px]">
      <div
        className={cn(
          "rounded-xl p-3 shadow-lg cursor-pointer transition-all duration-200 group relative",
          darkMode
            ? "bg-gradient-to-br from-card/95 to-muted/95 backdrop-blur-sm border border-border/60 hover:shadow-xl hover:border-neutral-600/70 hover:scale-[1.02]"
            : "bg-gray-50 border border-gray-200 hover:shadow-md hover:border-gray-300 hover:scale-[1.02]"
        )}
        onClick={onSlotClick}
      >
        {/* Header with total count */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-blue-400" />
            <span
              className={cn(
                "text-xs font-semibold",
                darkMode ? "text-foreground" : "text-gray-700"
              )}
            >
              {totalSlots} Slot{totalSlots > 1 ? "s" : ""}
            </span>
            {hasEvents && (
              <div
                className={cn(
                  "w-2 h-2 rounded-full",
                  darkMode
                    ? "bg-green-400 ring-2 ring-green-400/30"
                    : "bg-green-200 ring-2 ring-green-300/40"
                )}
                title="Has scheduled content"
              />
            )}
          </div>
          {/* Add button for available slots */}
          {!hasEvents && (
            <button
              className={cn(
                "ml-2 p-1 rounded-full border transition-colors",
                darkMode
                  ? isUnavailable || isPastSlot
                    ? "bg-neutral-700 border-border text-muted-foreground cursor-not-allowed opacity-50"
                    : "bg-muted hover:bg-neutral-700 border-border text-muted-foreground hover:text-foreground"
                  : isUnavailable || isPastSlot
                    ? "bg-gray-100 border-gray-200 text-muted-foreground cursor-not-allowed opacity-50"
                    : "bg-white hover:bg-gray-100 border-gray-200 text-gray-500 hover:text-black"
              )}
              onClick={(e) => {
                if (isUnavailable || isPastSlot) return;
                e.stopPropagation();
                setShowPicker(true);
              }}
              title={
                isUnavailable
                  ? "Slot is auctioned or filled"
                  : isPastSlot
                    ? "Cannot add to past slot"
                    : "Add to slot"
              }
              disabled={isUnavailable || isPastSlot}
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Slot groups */}
        <div className="space-y-2">
          {tagGroups.slice(0, 3).map((group, index) => (
            <div key={index} className="flex items-center justify-between">
              {/* Left side - Tag info */}
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div
                  className={cn(
                    "w-2.5 h-2.5 rounded-full flex-shrink-0 ring-1",
                    darkMode ? "ring-white/20" : "ring-gray-200 bg-gray-200/60"
                  )}
                  style={{
                    backgroundColor:
                      group.tagInfo?.color ||
                      (darkMode ? "#6B7280" : "#e5e7eb"),
                  }}
                />
                <span
                  className={cn(
                    "text-xs font-medium truncate",
                    darkMode ? undefined : "text-gray-700"
                  )}
                  style={{
                    color:
                      group.tagInfo?.color ||
                      (darkMode ? "#9CA3AF" : "#64748b"),
                  }}
                >
                  {group.tagInfo?.name || "Open"}
                </span>
              </div>

              {/* Right side - Time and count */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {group.count > 1 && (
                  <span
                    className={cn(
                      "text-xs font-medium",
                      darkMode ? "text-muted-foreground" : "text-muted-foreground"
                    )}
                  >
                    ×{group.count}
                  </span>
                )}
                <div className="flex items-center gap-1">
                  <span className="w-3 h-3"></span>
                  <span
                    className={cn(
                      "text-xs font-mono",
                      darkMode ? "text-muted-foreground" : "text-gray-500"
                    )}
                  >
                    {group.slots[0].startTime}
                  </span>
                </div>
              </div>
            </div>
          ))}

          {/* Show more indicator */}
          {tagGroups.length > 3 && (
            <div
              className={cn(
                "text-center pt-1 border-t",
                darkMode ? "border-border/50" : "border-gray-200"
              )}
            >
              <span
                className={cn(
                  "text-xs font-medium",
                  darkMode ? "text-muted-foreground" : "text-muted-foreground"
                )}
              >
                +{tagGroups.length - 3} more
              </span>
            </div>
          )}
        </div>

        {/* Status indicator */}
        <div
          className={cn(
            "mt-2 pt-2 border-t",
            darkMode ? "border-border/50" : "border-gray-200"
          )}
        >
          <div className="flex items-center justify-between">
            <span
              className={cn(
                "text-xs",
                darkMode ? "text-muted-foreground" : "text-gray-500"
              )}
            >
              {hasEvents ? "Content scheduled" : "Available"}
            </span>
            <div className="flex items-center gap-1">
              {slots.some((slot) => !slot.isRecurring) && (
                <div
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    darkMode
                      ? "bg-amber-400 ring-1 ring-amber-400/30"
                      : "bg-amber-200 ring-1 ring-amber-300/40"
                  )}
                  title="Contains one-off slots"
                />
              )}
              <div
                className={cn(
                  "w-1 h-1 rounded-full group-hover:bg-blue-400 transition-colors",
                  darkMode ? "bg-neutral-500" : "bg-gray-300"
                )}
              />
            </div>
          </div>
        </div>
      </div>
      {showPicker && (
        <DraftPicker
          isOpen={showPicker}
          onClose={() => setShowPicker(false)}
          onSelect={(content) => {
            setShowPicker(false);
            let draftToSchedule = content;
            if (content.status === "published") {
              // Duplicate the draft: remove slotId, campaignId, assign new id
              draftToSchedule = {
                ...content,
                id: nanoid(),
                slotId: undefined,
                campaignId: undefined,
                status: "draft",
                scheduledFor: undefined,
              };
            }
            if (onAddToSlot) onAddToSlot(slots[0], draftToSchedule);
          }}
          title="Pick a draft to schedule"
          includeScheduledInApproved={false}
        />
      )}
    </div>
  );
};

export default function WeekView({
  events,
  currentDate,
  onEventClick,
  onEventDrop,
  onSlotClick,
  timezone,
  slotTypeManager,
  teamId,
  refreshEvents,
  containerRef,
  darkMode, // <-- add this line
}: {
  events: CalendarEvent[];
  currentDate: Date;
  onEventClick: (event: CalendarEvent) => void;
  onEventDrop: (
    event: CalendarEvent,
    newStart: Date,
    swapWith?: CalendarEvent,
    slotId?: string
  ) => void;
  onSlotClick: (date: Date) => void;
  timezone: string;
  slotTypeManager: any;
  teamId: string;
  refreshEvents?: () => void;
  containerRef?: React.RefObject<HTMLDivElement>;
  darkMode?: boolean;
}) {
  const [draggingEvent, setDraggingEvent] = useState<CalendarEvent | null>(
    null
  );
  const [dragTarget, setDragTarget] = useState<DragTarget | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOverInfo, setDragOverInfo] = useState<{
    day: number;
    hour: number;
    marker: number;
  } | null>(null);
  const mousePosition = useMousePosition();
  const weekStart = startOfWeek(currentDate);
  const currentTimeRef = useRef<HTMLDivElement>(null);

  const {
    getSlotsForDate,
    getSlotForDateTime,
    loading: slotsLoading,
  } = useCalendarSlots(teamId);

  // Scroll to current time on initial render
  useEffect(() => {
    if (containerRef?.current) {
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes();
      const hourHeight = 80;
      const scrollPosition = (hours + minutes / 60) * hourHeight - 200;
      containerRef.current.scrollTo({
        top: Math.max(0, scrollPosition),
        behavior: "smooth",
      });
    }
  }, [containerRef]);

  // Get events for a specific time slot
  const getEventsForSlot = useCallback(
    (day: number, hour: number) => {
      const slotDate = addDays(weekStart, day);
      slotDate.setHours(hour);

      return events.filter((event) => {
        const eventStart = new Date(event.start);
        return (
          isSameDay(slotDate, eventStart) && eventStart.getHours() === hour
        );
      });
    },
    [events, weekStart]
  );

  // Drag and drop handlers
  const handleDragStart = (event: CalendarEvent, e: React.DragEvent) => {
    if (event.status === "published") return;
    if (event.slotId || event.campaignId) {
      toast.error("Slots or Campaign content can't be rescheduled.");
      return;
    }
    setDraggingEvent(event);
    setIsDragging(true);
    const dragImage: HTMLImageElement = new window.Image();
    dragImage.src =
      "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    e.dataTransfer.setDragImage(dragImage, 0, 0);
  };

  const handleDragOver = (day: number, hour: number, e: React.DragEvent) => {
    e.preventDefault();
    setDragTarget({ day, hour });
    // Find slots for this date/time
    const date = addDays(weekStart, day);
    date.setHours(hour);
    const slotsForDate = getSlotsForDate(date);
    const slotsAtThisHour = slotsForDate.filter((slot) => {
      const slotHour = parseInt(slot.startTime.split(":")[0], 10);
      return slotHour === hour;
    });
    let marker = 0;
    let slotMinute = undefined;
    if (slotsAtThisHour.length > 0) {
      // Snap to the nearest slot's start time
      if (e && e.nativeEvent) {
        const cell = e.currentTarget as HTMLElement;
        const rect = cell.getBoundingClientRect();
        const y = e.clientY - rect.top;
        const cellHeight = rect.height;
        const percent = y / cellHeight;
        // Find the slot whose startTime is closest to this percent
        const slotMinutes = slotsAtThisHour.map((slot) => {
          const [h, m] = slot.startTime.split(":").map(Number);
          return m;
        });
        const yMinutes = Math.round(percent * 60);
        let minDiff = 60;
        slotMinutes.forEach((m) => {
          if (Math.abs(m - yMinutes) < minDiff) {
            minDiff = Math.abs(m - yMinutes);
            slotMinute = m;
          }
        });
        marker = slotMinute !== undefined ? slotMinute / 15 : 0;
      }
    } else if (e && e.nativeEvent) {
      // No slots: use 15-min grid, but don't show marker at 100%
      const cell = e.currentTarget as HTMLElement;
      const rect = cell.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const cellHeight = rect.height;
      const percent = y / cellHeight;
      let rawMarker = percent * 4;
      if (rawMarker >= 3.5) {
        marker = 3; // Snap to 45 min, but keep highlight at 75%
      } else {
        marker = Math.floor(rawMarker);
      }
    }
    setDragOverInfo({ day, hour, marker });
  };

  const handleDrop = (day: number, hour: number, e?: React.DragEvent) => {
    if (draggingEvent) {
      const newStart = addDays(weekStart, day);
      newStart.setHours(hour);
      // Find slots for this date/time
      const slotsForDate = getSlotsForDate(newStart);
      const slotsAtThisHour = slotsForDate.filter((slot) => {
        const slotHour = parseInt(slot.startTime.split(":")[0], 10);
        return slotHour === hour;
      });
      let minutes = new Date(draggingEvent.start).getMinutes();
      if (slotsAtThisHour.length > 0 && e && e.nativeEvent) {
        // Snap to nearest slot's start time
        const cell = e.currentTarget as HTMLElement;
        const rect = cell.getBoundingClientRect();
        const y = e.clientY - rect.top;
        const cellHeight = rect.height;
        const percent = y / cellHeight;
        const slotMinutes = slotsAtThisHour.map((slot) => {
          const [h, m] = slot.startTime.split(":").map(Number);
          return m;
        });
        const yMinutes = Math.round(percent * 60);
        let minDiff = 60;
        let bestMinute = slotMinutes[0];
        slotMinutes.forEach((m) => {
          if (Math.abs(m - yMinutes) < minDiff) {
            minDiff = Math.abs(m - yMinutes);
            bestMinute = m;
          }
        });
        minutes = bestMinute;
        setDragOverInfo(null);
      } else if (e && e.nativeEvent) {
        // No slots: use 15-min grid
        const cell = e.currentTarget as HTMLElement;
        const rect = cell.getBoundingClientRect();
        const y = e.clientY - rect.top;
        const cellHeight = rect.height;
        const percent = y / cellHeight;
        const marker = Math.round(percent * 4);
        minutes = Math.min(marker * 15, 45);
        setDragOverInfo(null);
      }
      newStart.setMinutes(minutes);
      newStart.setSeconds(0);
      // Check if there is already an event at this slot
      const slotEvents = getEventsForSlot(day, hour);
      // Find slot for this date/time
      const slot = slotsForDate.find(
        (s) =>
          parseInt(s.startTime.split(":")[0], 10) === hour &&
          parseInt(s.startTime.split(":")[1], 10) === minutes
      );
      const slotId = slot ? slot.id : undefined;
      if (slotEvents.length > 0) {
        onEventDrop?.(draggingEvent, newStart, slotEvents[0], slotId);
      } else {
        onEventDrop?.(draggingEvent, newStart, undefined, slotId);
      }
      setDraggingEvent(null);
      setDragTarget(null);
      setIsDragging(false);
    }
  };

  const handleDragEnd = () => {
    setDraggingEvent(null);
    setDragTarget(null);
    setIsDragging(false);
    setDragOverInfo(null);
  };

  // Get current time for indicator
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinutes = now.getMinutes();

  return (
    <div className="flex flex-1 bg-background">
      {/* Time column with sticky header */}
      <div
        className={cn(
          "flex-none w-16",
          darkMode
            ? "border-r border-border/70 bg-background"
            : "border-r border-gray-200 bg-gray-50"
        )}
      >
        {/* Time labels */}
        {HOURS.map((hour) => (
          <div
            key={hour}
            className={cn(
              "h-20 text-xs text-right pr-2 py-1",
              darkMode
                ? "border-b border-border/50 text-neutral-500 bg-background"
                : "border-b border-gray-200 text-muted-foreground bg-gray-50"
            )}
          >
            {format(new Date().setHours(hour), "h a")}
          </div>
        ))}
      </div>

      {/* Days container */}
      <div
        className={cn(
          "flex-1 flex flex-col",
          darkMode
            ? "bg-background border-l border-border/70"
            : "bg-white border-l border-gray-200"
        )}
      >
        {/* Time slots grid */}
        <div className="flex-1 grid grid-cols-7">
          {/* Time slots */}
          {HOURS.map((hour) => (
            <React.Fragment key={hour}>
              {DAYS.map((day) => {
                const slotEvents = getEventsForSlot(day, hour);
                const date = addDays(weekStart, day);
                date.setHours(hour);

                const isCurrentDay = isToday(date);
                const isPastTime = isPast(addMinutes(date, 30));
                const isCurrentTimeSlot = isCurrentDay && hour === currentHour;

                const allSlotsForDate: SlotInfo[] = getSlotsForDate(date);
                const slotsAtThisHour = allSlotsForDate.filter((slot) => {
                  const slotHour = parseInt(slot.startTime.split(":")[0], 10);
                  return slotHour === hour;
                });

                const slotTypes = slotTypeManager.getSlotTypesForDate(date);
                const hasSlotTypes = slotTypes.length > 0;

                // Only show slot card if there is no event at this slot's time
                const hasEventAtSlot = slotsAtThisHour.some((slot) => {
                  return slotEvents.length > 0;
                });

                return (
                  <div
                    key={`${day}-${hour}`}
                    className={cn(
                      "h-20 border-b border-r relative transition-colors duration-150 group",
                      darkMode
                        ? "border-b-border/50 border-r-neutral-800/50"
                        : "border-b-gray-200 border-r-gray-200",
                      isCurrentDay &&
                        (darkMode ? "bg-[#1D9BF0]/5" : "bg-blue-50"),
                      isPastTime &&
                        (darkMode ? "bg-card/20" : "bg-gray-50"),
                      isCurrentTimeSlot &&
                        (darkMode ? "bg-[#1D9BF0]/10" : "bg-blue-100/40"),
                      dragTarget?.day === day &&
                        dragTarget?.hour === hour &&
                        (darkMode ? "bg-[#1D9BF0]/20" : "bg-blue-100/40"),
                      hasSlotTypes &&
                        (darkMode
                          ? "border-l-2 border-l-[#1D9BF0]"
                          : "border-l-2 border-l-blue-400"),
                      darkMode ? "hover:bg-accent/40" : "hover:bg-gray-100"
                    )}
                    style={{
                      borderLeftColor: hasSlotTypes
                        ? slotTypes[0].color
                        : undefined,
                    }}
                    onClick={() => onSlotClick(date)}
                    onDragOver={(e) => handleDragOver(day, hour, e)}
                    onDrop={(e) => handleDrop(day, hour, e)}
                    ref={isCurrentTimeSlot ? currentTimeRef : undefined}
                  >
                    {/* 15-minute subdivision lines */}
                    <div className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <div
                        className={
                          darkMode
                            ? "absolute left-0 right-0 h-px bg-neutral-700/60"
                            : "absolute left-0 right-0 h-px bg-gray-200"
                        }
                        style={{ top: "25%" }}
                      />
                      <div
                        className={
                          darkMode
                            ? "absolute left-0 right-0 h-px bg-neutral-600/70"
                            : "absolute left-0 right-0 h-px bg-gray-200"
                        }
                        style={{ top: "50%" }}
                      />
                      <div
                        className={
                          darkMode
                            ? "absolute left-0 right-0 h-px bg-neutral-700/60"
                            : "absolute left-0 right-0 h-px bg-gray-200"
                        }
                        style={{ top: "75%" }}
                      />
                    </div>

                    {/* Drag-over highlight for slot or 15-min marker */}
                    {isDragging &&
                      dragOverInfo &&
                      dragOverInfo.day === day &&
                      dragOverInfo.hour === hour &&
                      // Only show marker 0, 1, 2, 3 (never 4)
                      dragOverInfo.marker >= 0 &&
                      dragOverInfo.marker <= 3 && (
                        <div
                          className="absolute left-0 right-0 h-2 bg-[#1D9BF0]/70 rounded shadow-lg z-30 pointer-events-none"
                          style={{
                            top: `${dragOverInfo.marker * 25}%`,
                            transition: "top 0.1s",
                          }}
                        />
                      )}

                    {/* Current time indicator */}
                    {isCurrentDay && hour === currentHour && (
                      <div
                        className="absolute left-0 right-0 h-0.5 bg-red-500 z-10"
                        style={{
                          top: `${(currentMinutes / 60) * 100}%`,
                        }}
                      />
                    )}

                    {/* New consolidated slot card */}
                    {!slotsLoading &&
                      slotsAtThisHour.length > 0 &&
                      !hasEventAtSlot && (
                        <SlotCard
                          slots={slotsAtThisHour}
                          hasEvents={slotEvents.length > 0}
                          onSlotClick={() => onSlotClick(date)}
                          onAddToSlot={async (slot, content) => {
                            // Pass the actual date string for this cell
                            const dateStr = format(date, "yyyy-MM-dd");
                            try {
                              await scheduleTwitterDraft({
                                draft: content,
                                slot,
                                teamId,
                                scheduledFor: `${dateStr}T${slot.startTime}:00`,
                              });
                              try {
                                // Exclude mediaContent when saving to storage
                                const {
                                  mediaContent: _,
                                  ...contentWithoutMediaContent
                                } = content;
                                await draftStorage.saveContent(
                                  {
                                    ...contentWithoutMediaContent,
                                    scheduledFor: `${dateStr}T${slot.startTime}:00`,
                                    status: "scheduled",
                                    teamSlotId: slot.id, // persist the team slot id
                                    scheduledAt: new Date(),
                                  },
                                  true
                                );
                              } catch (err) {
                                toast.error(
                                  "Draft scheduled but failed to save locally"
                                );
                              }
                              toast.success("Draft scheduled successfully!");
                              if (typeof refreshEvents === "function") {
                                refreshEvents();
                              }
                              // No page reload
                            } catch (error) {
                              toast.error(
                                error instanceof Error
                                  ? error.message
                                  : "Failed to schedule draft"
                              );
                            }
                          }}
                          cellDate={date} // <-- pass the cell's date
                          darkMode={darkMode} // <-- pass darkMode prop
                        />
                      )}

                    {/* Event stack */}
                    {slotEvents.length > 0 && (
                      <StackedEvents
                        events={slotEvents}
                        onEventClick={onEventClick}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                        darkMode={darkMode}
                        teamId={teamId}
                      />
                    )}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Drag preview */}
      {isDragging && draggingEvent && (
        <DragPreview event={draggingEvent} position={mousePosition} />
      )}
    </div>
  );
}
