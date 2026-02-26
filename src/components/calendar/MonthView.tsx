// /components/calendar/MonthView.tsx
import React, { memo, useCallback, useState, useEffect, useRef } from "react";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  isSameDay,
  startOfWeek,
  endOfWeek,
  isPast,
} from "date-fns";
import { CalendarEvent, ContentType, DragPosition } from "@/types/calendar";
import { Card } from "../ui/card";
import { cn } from "@/lib/utils";
import { useMousePosition } from "./hooks/useMousePosition";
import { useSlotTypes } from "./hooks/useSlotTypes";
import { useCalendarSlots } from "./hooks/useCalendarSlots";
import {
  MessageSquare,
  Share2,
  Clock,
  Calendar,
  CalendarIcon,
  Plus,
} from "lucide-react";
import Image from "next/image";
import CalendarEventCard, {
  DRAFT_PASTEL_COLORS,
  getDraftColorClass,
  EVENT_TYPE_STYLES,
} from "./CalendarEventCard";
import DraftPicker from "../ui/DraftPicker";
import { nanoid } from "nanoid";
import { scheduleTwitterDraft } from "@/utils/scheduleApiService";
import { draftStorage } from "@/utils/draftStorage";
import toast from "react-hot-toast";

const MAX_VISIBLE_EVENTS = 3;

interface MonthViewProps {
  events: CalendarEvent[];
  currentDate: Date;
  onEventClick: (event: CalendarEvent) => void;
  onEventDrop?: (
    event: CalendarEvent,
    start: Date,
    swapWith?: CalendarEvent,
    slotId?: string
  ) => void;
  onSlotClick: (start: Date) => void;
  timezone: string;
  slotTypeManager: ReturnType<typeof useSlotTypes>;
  teamId?: string;
  darkMode?: boolean; // <-- add this line
}

// Types for slot data
interface SlotInfo {
  id: string;
  startTime: string;
  isRecurring: boolean;
  tagInfo?: {
    name: string;
    color: string;
  };
  status?: string; // Added status for auctioned slots
}

interface SlotGroup {
  tagInfo?: {
    name: string;
    color: string;
  };
  slots: SlotInfo[];
  count: number;
}

interface StackedEventsProps {
  events: CalendarEvent[];
  onEventClick: (event: CalendarEvent) => void;
  onDragStart: (event: CalendarEvent, e: React.DragEvent) => void;
  onDragEnd: () => void;
  darkMode?: boolean;
}

const StackedEvents: React.FC<StackedEventsProps & { teamId?: string }> = ({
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

  // Offset values for stacking (in px)
  const OFFSET_X = 6;
  const OFFSET_Y = 48;
  // Scale values for staggered effect
  const BASE_SCALE = 1;
  const SCALE_STEP = 0.02;
  const CARD_HEIGHT = 120;

  // Get teamId from events if available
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
    <div className="relative w-full h-full">
      {visibleEvents.map((event, index) => {
        const scale =
          BASE_SCALE - (visibleEvents.length - 1 - index) * SCALE_STEP;
        return (
          <CalendarEventCard
            key={event.id}
            event={{ ...event, tags: getMergedTags(event) }}
            onClick={onEventClick}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            index={index}
            totalEvents={visibleEvents.length}
            style={{
              zIndex: 100 + index,
              transform: `translateY(${index * OFFSET_Y}px) translateX(${index * OFFSET_X}px) scale(${scale})`,
            }}
            lightMode={!darkMode}
          />
        );
      })}

      {/* Show "+x more" below the last visible card if there are hidden events */}
      {!showAll &&
        hiddenCount > 0 &&
        (() => {
          const lastIndex = visibleEvents.length - 1;
          const lastScale =
            BASE_SCALE - (visibleEvents.length - 1 - lastIndex) * SCALE_STEP;
          const lastTop = lastIndex * OFFSET_Y;
          const lastHeight = CARD_HEIGHT * lastScale;
          const buttonTop = lastTop + lastHeight + 8; // 8px margin below last card
          return (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowAll(true);
              }}
              className="text-xs text-[#1D9BF0] hover:underline font-medium px-0 py-0 bg-transparent border-none shadow-none rounded-none"
              style={{
                position: "absolute",
                left: `${OFFSET_X + 16}px`,
                top: `${buttonTop}px`,
                zIndex: 100 + visibleEvents.length,
              }}
            >
              +{hiddenCount} more
            </button>
          );
        })()}
    </div>
  );
};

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
          EVENT_TYPE_STYLES[event.type || "default"] ||
            EVENT_TYPE_STYLES.default
        )}
      >
        <div className="text-sm font-medium truncate">{event.title}</div>
        <div className="text-xs text-muted-foreground mt-1">
          {format(new Date(event.start), "MMM d, h:mm a")}
        </div>
      </Card>
    </div>
  )
);

DragPreview.displayName = "DragPreview";

// New consolidated slot card component for month view
interface MonthSlotCardProps {
  slots: SlotInfo[];
  hasEvents: boolean;
  onSlotClick: () => void;
  cellDate: Date; // <-- add this prop
  darkMode?: boolean;
}

const MonthSlotCard: React.FC<
  MonthSlotCardProps & { onAddToSlot?: (slot: SlotInfo, content: any) => void }
> = ({ slots, hasEvents, onSlotClick, onAddToSlot, cellDate, darkMode }) => {
  const [showPicker, setShowPicker] = React.useState(false);
  if (slots.length === 0) return null;

  // Check if any slot in the group is auction or filled
  const isUnavailable = slots.some(
    (slot) => slot.status === "auction" || slot.status === "filled"
  );

  // Check if the slot is in the past (use cellDate)
  const now = new Date();
  // Only compare date part for month view
  const cellDateDay = new Date(
    cellDate.getFullYear(),
    cellDate.getMonth(),
    cellDate.getDate()
  );
  const nowDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const isPastSlot = cellDateDay < nowDay;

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

  // For month view, we want a more compact display
  return (
    <div className="w-full">
      <div
        className={cn(
          "rounded-lg p-3 shadow-md cursor-pointer transition-all duration-200 group text-left relative min-w-32 max-w-[220px]",
          darkMode
            ? "bg-gradient-to-br from-card/90 to-muted/90 backdrop-blur-sm border border-border/50 hover:shadow-lg hover:border-neutral-600/60 hover:scale-[1.02]"
            : "bg-gray-50 border border-gray-200 hover:shadow-md hover:border-gray-300 hover:scale-[1.02]"
        )}
        onClick={onSlotClick}
      >
        {/* Compact header */}
        <div className="flex items-center mb-1.5">
          <div className="flex items-center gap-1.5 flex-1">
            <Calendar className="w-3 h-3 text-blue-400 flex-shrink-0" />
            <span
              className={cn(
                "text-xs font-semibold",
                darkMode ? "text-foreground" : "text-gray-700"
              )}
            >
              {totalSlots}
            </span>
            {hasEvents && (
              <div
                className={cn(
                  "w-1.5 h-1.5 rounded-full",
                  darkMode
                    ? "bg-green-400 ring-1 ring-green-400/30"
                    : "bg-green-200 ring-1 ring-green-300/40"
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

        {/* Compact tag display - show only first 2 tags */}
        <div className="space-y-1">
          {tagGroups.slice(0, 2).map((group, index) => (
            <div
              key={index}
              className="flex items-center justify-start gap-1.5"
            >
              <div
                className={cn(
                  "w-2 h-2 rounded-full flex-shrink-0 ring-1",
                  darkMode ? "ring-white/15" : "ring-gray-200 bg-gray-200/60"
                )}
                style={{
                  backgroundColor:
                    group.tagInfo?.color || (darkMode ? "#6B7280" : "#e5e7eb"),
                }}
              />
              <span
                className={cn(
                  "text-xs font-medium truncate max-w-[60px]",
                  darkMode ? undefined : "text-gray-700"
                )}
                style={{
                  color:
                    group.tagInfo?.color || (darkMode ? "#9CA3AF" : "#64748b"),
                }}
                title={group.tagInfo?.name || "Open"}
              >
                {group.tagInfo?.name || "Open"}
              </span>
              {group.count > 1 && (
                <span
                  className={cn(
                    "text-xs",
                    darkMode ? "text-muted-foreground" : "text-muted-foreground"
                  )}
                >
                  ×{group.count}
                </span>
              )}
            </div>
          ))}

          {/* Show more indicator */}
          {tagGroups.length > 2 && (
            <div
              className={cn(
                "text-xs font-medium",
                darkMode ? "text-neutral-500" : "text-muted-foreground"
              )}
            >
              +{tagGroups.length - 2} more
            </div>
          )}
        </div>

        {/* Status bar */}
        <div
          className={cn(
            "mt-1.5 pt-1.5 border-t",
            darkMode ? "border-border/40" : "border-gray-200"
          )}
        >
          <div className="flex items-center justify-start gap-1">
            <span
              className={cn(
                "text-xs",
                darkMode ? "text-muted-foreground" : "text-gray-500"
              )}
            >
              {hasEvents ? "Scheduled" : "Available"}
            </span>
            {slots.some((slot) => !slot.isRecurring) && (
              <div
                className={cn(
                  "w-1 h-1 rounded-full",
                  darkMode
                    ? "bg-amber-400 ring-1 ring-amber-400/30"
                    : "bg-amber-200 ring-1 ring-amber-300/40"
                )}
                title="Contains one-off slots"
              />
            )}
          </div>
        </div>
      </div>
      {showPicker && (
        <DraftPicker
          isOpen={showPicker}
          onClose={() => setShowPicker(false)}
          onSelect={async (content) => {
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

export default function MonthView({
  events,
  currentDate,
  onEventClick,
  onEventDrop,
  onSlotClick,
  slotTypeManager,
  teamId,
  refreshEvents,
  containerRef,
  darkMode, // <-- add this line
}: MonthViewProps & {
  refreshEvents?: () => void;
  containerRef?: React.RefObject<HTMLDivElement>;
  darkMode?: boolean;
}) {
  const [draggingEvent, setDraggingEvent] = useState<CalendarEvent | null>(
    null
  );
  const [dragTargetDay, setDragTargetDay] = useState<Date | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const mousePosition = useMousePosition();

  const { getSlotsForDate, loading: slotsLoading } = useCalendarSlots(teamId);

  const [localEvents, setLocalEvents] = useState<CalendarEvent[]>(events);
  useEffect(() => {
    setLocalEvents(events);
  }, [events]);

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  useEffect(() => {
    const handleMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
        setDraggingEvent(null);
        setDragTargetDay(null);
      }
    };

    window.addEventListener("mouseup", handleMouseUp);
    return () => window.removeEventListener("mouseup", handleMouseUp);
  }, [isDragging]);

  const getEventsForDay = useCallback(
    (date: Date) => {
      return localEvents.filter((event) =>
        isSameDay(new Date(event.start), date)
      );
    },
    [localEvents]
  );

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

  const handleDragOver = (date: Date, e: React.DragEvent) => {
    e.preventDefault();
    setDragTargetDay(date);
  };

  const handleDrop = (targetDate: Date) => {
    if (draggingEvent) {
      const originalDate = new Date(draggingEvent.start);
      const newStart = new Date(targetDate);
      newStart.setHours(originalDate.getHours());
      newStart.setMinutes(originalDate.getMinutes());
      newStart.setSeconds(originalDate.getSeconds());

      // Check if there is already an event at this date/time
      const targetEvents = getEventsForDay(newStart).filter(
        (ev) =>
          new Date(ev.start).getHours() === newStart.getHours() &&
          new Date(ev.start).getMinutes() === newStart.getMinutes()
      );
      // Find slot for this date/time
      const slotsForDate = getSlotsForDate(newStart);
      const slot = slotsForDate.find((s) => {
        const [h, m] = s.startTime.split(":").map(Number);
        return h === newStart.getHours() && m === newStart.getMinutes();
      });
      const slotId = slot ? slot.id : undefined;
      if (targetEvents.length > 0) {
        onEventDrop?.(draggingEvent, newStart, targetEvents[0], slotId);
      } else {
        onEventDrop?.(draggingEvent, newStart, undefined, slotId);
      }
      setDraggingEvent(null);
      setDragTargetDay(null);
      setIsDragging(false);
    }
  };

  const handleDragEnd = () => {
    setDraggingEvent(null);
    setDragTargetDay(null);
    setIsDragging(false);
  };

  const todayCellRef = useRef<HTMLDivElement>(null);
  const hasScrolledRef = useRef(false);

  useEffect(() => {
    if (
      containerRef?.current &&
      todayCellRef.current &&
      !hasScrolledRef.current &&
      !slotsLoading &&
      events.length > 0
    ) {
      let frame = 0;
      function scrollWhenReady() {
        if (containerRef?.current && todayCellRef.current) {
          const container = containerRef.current;
          const cell = todayCellRef.current;
          container.scrollTo({
            top: cell.offsetTop - 40,
            left: cell.offsetLeft - 40,
            behavior: "smooth",
          });
          hasScrolledRef.current = true;
        } else if (frame < 10) {
          frame++;
          requestAnimationFrame(scrollWhenReady);
        }
      }
      requestAnimationFrame(scrollWhenReady);
    }
  }, [containerRef, days.length, slotsLoading, events.length]);

  return (
    <div
      className={cn(
        "grid grid-cols-7 grid-rows-6",
        darkMode
          ? "bg-background border-l border-border/70"
          : "bg-white border-l border-gray-200"
      )}
    >
      {/* Calendar grid */}
      {days.map((day, index) => {
        const dayEvents = getEventsForDay(day);
        const daySlots: SlotInfo[] = getSlotsForDate(day);
        const isCurrentMonth = isSameMonth(day, currentDate);
        const isCurrentDay = isToday(day);
        const isPastDay = isPast(day);

        const slotTypes = slotTypeManager.getSlotTypesForDate(day);
        const hasSlotTypes = slotTypes.length > 0;

        const isDragTarget = dragTargetDay && isSameDay(day, dragTargetDay);

        // Only show slot card if there is no event at this slot's time
        const hasEventAtSlot = daySlots.some((slot) => {
          return dayEvents.length > 0;
        });

        return (
          <div
            key={index}
            ref={isCurrentDay ? todayCellRef : undefined}
            onClick={() => onSlotClick(day)}
            onDragOver={(e) => handleDragOver(day, e)}
            onDrop={() => handleDrop(day)}
            className={cn(
              "min-h-[120px] p-2 border-b border-r relative transition-colors duration-150",
              darkMode
                ? "border-border/70 hover:bg-accent/40"
                : "border-gray-200 hover:bg-gray-100",
              !isCurrentMonth &&
                (darkMode
                  ? "bg-card/30 text-neutral-600"
                  : "bg-gray-100 text-muted-foreground"),
              isCurrentDay && (darkMode ? "bg-[#1D9BF0]/10" : "bg-blue-50"),
              isPastDay &&
                !isCurrentDay &&
                (darkMode ? "bg-card/20" : "bg-gray-50"),
              isDragTarget && (darkMode ? "bg-[#1D9BF0]/20" : "bg-blue-100/40"),
              hasSlotTypes && "border-t-2"
            )}
            style={{
              borderTopColor: hasSlotTypes ? slotTypes[0].color : undefined,
            }}
          >
            {/* Red line for current day */}
            {isCurrentDay && (
              <div
                className="absolute left-0 right-0 h-0.5 bg-red-500 z-10"
                style={{ top: "50%" }}
              />
            )}
            <div className="flex justify-between items-start mb-2">
              <span
                className={cn(
                  "text-sm font-medium",
                  !isCurrentMonth ? "text-neutral-600" : "text-muted-foreground",
                  isCurrentDay && "text-[#1D9BF0] font-semibold"
                )}
              >
                {format(day, "d")}
              </span>

              {/* New consolidated slot card in top right */}
              {!slotsLoading && daySlots.length > 0 && !hasEventAtSlot && (
                <div className="min-w-32 max-w-[220px]">
                  <MonthSlotCard
                    slots={daySlots}
                    hasEvents={dayEvents.length > 0}
                    onSlotClick={() => onSlotClick(day)}
                    onAddToSlot={async (slot, content) => {
                      // Pass the actual date string for this cell
                      const dateStr = format(day, "yyyy-MM-dd");
                      try {
                        await scheduleTwitterDraft({
                          draft: content,
                          slot,
                          teamId,
                          scheduledFor: `${dateStr}T${slot.startTime}:00`,
                        });
                        // Make sure to set status and teamId (exclude mediaContent)
                        const {
                          mediaContent: _,
                          ...contentWithoutMediaContent
                        } = content;
                        const updatedContent = {
                          ...contentWithoutMediaContent,
                          scheduledFor: `${dateStr}T${slot.startTime}:00`,
                          status: "scheduled",
                          teamId, // ensure this is set if your storage uses it
                          teamSlotId: slot.id, // persist the team slot id
                          scheduledAt: new Date(),
                        };
                        await draftStorage.saveContent(updatedContent, true);

                        // Only now, after save, update local state and refresh
                        const newEvent = {
                          id: updatedContent.id,
                          title:
                            updatedContent.posts?.[0]?.content?.slice(0, 90) ??
                            "Content",
                          start: new Date(updatedContent.scheduledFor),
                          type: (updatedContent.posts?.length > 1
                            ? "thread"
                            : "tweet") as ContentType,
                          tags: updatedContent.tags || [],
                          isDeletable: true,
                          status: "scheduled",
                          provider: updatedContent.provider,
                          scheduledFor: updatedContent.scheduledFor,
                          iconType: undefined,
                        } as CalendarEvent;
                        setLocalEvents((prev) => [...prev, newEvent]);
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
                    cellDate={day} // <-- pass the cell's date
                    darkMode={darkMode}
                  />
                </div>
              )}
            </div>

            {/* Show empty state if no events but has slots */}
            {dayEvents.length === 0 && daySlots.length > 0 && (
              <div className="text-center py-2">
                <div className="flex items-center justify-center text-neutral-500 text-xs">
                  <Clock className="w-3 h-3 mr-1" />
                  <span>
                    {daySlots.length} slot{daySlots.length > 1 ? "s" : ""}
                  </span>
                </div>
                <div className="text-xs text-neutral-600 mt-1">
                  No content scheduled
                </div>
              </div>
            )}

            {/* Events */}
            <div className="mt-2 space-y-1 relative min-h-[60px]">
              {dayEvents.length > 0 && (
                <StackedEvents
                  events={dayEvents}
                  onEventClick={onEventClick}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  darkMode={darkMode}
                  teamId={teamId}
                />
              )}
            </div>
          </div>
        );
      })}

      {/* Drag preview */}
      {isDragging && draggingEvent && (
        <DragPreview event={draggingEvent} position={mousePosition} />
      )}
    </div>
  );
}
