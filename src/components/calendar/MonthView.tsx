// /components/calendar/MonthView.tsx
import React, { memo, useCallback, useState, useEffect } from "react";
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
import { cn } from "@/utils/ts-merge";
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
import SchedulePostModal from "../ui/picker";

const MAX_VISIBLE_EVENTS = 3;

interface MonthViewProps {
  events: CalendarEvent[];
  currentDate: Date;
  onEventClick: (event: CalendarEvent) => void;
  onEventDrop?: (event: CalendarEvent, start: Date) => void;
  onSlotClick: (start: Date) => void;
  timezone: string;
  slotTypeManager: ReturnType<typeof useSlotTypes>;
  teamId?: string;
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
}

interface SlotGroup {
  tagInfo?: {
    name: string;
    color: string;
  };
  slots: SlotInfo[];
  count: number;
}

// Event card component
const TAG_COLORS: Record<string, string> = {
  Community: "bg-blue-100 text-blue-800",
  Educational: "bg-blue-200 text-blue-900", // swapped from purple
  Meme: "bg-pink-100 text-pink-800",
  "Feature Highlight": "bg-orange-100 text-orange-800",
};

const XIcon = (props: any) => (
  <Image src="/icons/x.svg" alt="X" width={18} height={18} {...props} />
);

interface StackedEventsProps {
  events: CalendarEvent[];
  onEventClick: (event: CalendarEvent) => void;
  onDragStart: (event: CalendarEvent, e: React.DragEvent) => void;
  onDragEnd: () => void;
}

const StackedEvents: React.FC<StackedEventsProps> = ({
  events,
  onEventClick,
  onDragStart,
  onDragEnd,
}) => {
  const [showAll, setShowAll] = useState(false);
  const visibleEvents = showAll ? events : events.slice(0, MAX_VISIBLE_EVENTS);
  const hiddenCount = events.length - MAX_VISIBLE_EVENTS;

  return (
    <div className="absolute inset-x-1 inset-y-0.5">
      {visibleEvents.map((event, index) => (
        <CalendarEventCard
          key={event.id}
          event={event}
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
          className="absolute bottom-1 right-1 text-xs bg-neutral-900 px-2 py-0.5 rounded-full
                     text-[#1D9BF0] hover:text-white font-medium transition-colors
                     border border-neutral-800 hover:bg-neutral-800 shadow-sm z-50"
        >
          +{hiddenCount} more
        </button>
      )}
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
        <div className="text-xs text-gray-300 mt-1">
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
}

const MonthSlotCard: React.FC<
  MonthSlotCardProps & { onAddToSlot?: (slot: SlotInfo, content: any) => void }
> = ({ slots, hasEvents, onSlotClick, onAddToSlot }) => {
  const [showPicker, setShowPicker] = React.useState(false);
  if (slots.length === 0) return null;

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
        className="bg-gradient-to-br from-neutral-900/90 to-neutral-800/90 backdrop-blur-sm 
                   border border-neutral-700/50 rounded-lg p-3 shadow-md cursor-pointer
                   hover:shadow-lg hover:border-neutral-600/60 transition-all duration-200
                   hover:scale-[1.02] group text-left relative min-w-32 max-w-[220px]"
        onClick={onSlotClick}
      >
        {/* Compact header */}
        <div className="flex items-center mb-1.5">
          <div className="flex items-center gap-1.5 flex-1">
            <Calendar className="w-3 h-3 text-blue-400 flex-shrink-0" />
            <span className="text-xs font-semibold text-neutral-200">
              {totalSlots}
            </span>
            {hasEvents && (
              <div
                className="w-1.5 h-1.5 rounded-full bg-green-400 ring-1 ring-green-400/30"
                title="Has scheduled content"
              />
            )}
          </div>
          {/* Add button for available slots */}
          {!hasEvents && (
            <div className="flex items-center justify-end flex-0">
              <button
                className="ml-2 p-1 rounded-full bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-300 hover:text-white transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowPicker(true);
                }}
                title="Add to slot"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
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
                className="w-2 h-2 rounded-full flex-shrink-0 ring-1 ring-white/15"
                style={{ backgroundColor: group.tagInfo?.color || "#6B7280" }}
              />
              <span
                className="text-xs font-medium truncate max-w-[60px]"
                style={{ color: group.tagInfo?.color || "#9CA3AF" }}
                title={group.tagInfo?.name || "Open"}
              >
                {group.tagInfo?.name || "Open"}
              </span>
              {group.count > 1 && (
                <span className="text-xs text-neutral-400">×{group.count}</span>
              )}
            </div>
          ))}

          {/* Show more indicator */}
          {tagGroups.length > 2 && (
            <div className="text-xs text-neutral-500 font-medium">
              +{tagGroups.length - 2} more
            </div>
          )}
        </div>

        {/* Status bar */}
        <div className="mt-1.5 pt-1.5 border-t border-neutral-700/40">
          <div className="flex items-center justify-start gap-1">
            <span className="text-xs text-neutral-400">
              {hasEvents ? "Scheduled" : "Available"}
            </span>
            {slots.some((slot) => !slot.isRecurring) && (
              <div
                className="w-1 h-1 rounded-full bg-amber-400 ring-1 ring-amber-400/30"
                title="Contains one-off slots"
              />
            )}
          </div>
        </div>
      </div>
      {showPicker && (
        <SchedulePostModal
          isOpen={showPicker}
          onClose={() => setShowPicker(false)}
          onSelect={(content) => {
            setShowPicker(false);
            if (onAddToSlot) onAddToSlot(slots[0], content);
          }}
          title="Pick a draft to schedule"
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
}: MonthViewProps) {
  const [draggingEvent, setDraggingEvent] = useState<CalendarEvent | null>(
    null
  );
  const [dragTargetDay, setDragTargetDay] = useState<Date | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const mousePosition = useMousePosition();

  const { getSlotsForDate, loading: slotsLoading } = useCalendarSlots(teamId);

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
      return events.filter((event) => isSameDay(new Date(event.start), date));
    },
    [events]
  );

  const handleDragStart = (event: CalendarEvent, e: React.DragEvent) => {
    if (event.status === "published") return;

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

      const slotTypes = slotTypeManager.getSlotTypesForDate(newStart);
      const isCompatible =
        slotTypes.length === 0 ||
        slotTypes.some((type) => type.id === draggingEvent.type);

      onEventDrop?.(draggingEvent, newStart);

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

  return (
    <div className="flex-1 grid grid-cols-7 grid-rows-6 bg-black border-l border-neutral-800/70">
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

        return (
          <div
            key={index}
            onClick={() => onSlotClick(day)}
            onDragOver={(e) => handleDragOver(day, e)}
            onDrop={() => handleDrop(day)}
            className={cn(
              "min-h-[120px] p-2 border-b border-r border-neutral-800/70 relative transition-colors duration-150",
              !isCurrentMonth && "bg-neutral-900/30 text-neutral-600",
              isCurrentDay && "bg-[#1D9BF0]/10",
              isPastDay && !isCurrentDay && "bg-neutral-900/20",
              isDragTarget && "bg-[#1D9BF0]/20",
              hasSlotTypes && "border-t-2",
              "hover:bg-neutral-900/40"
            )}
            style={{
              borderTopColor: hasSlotTypes ? slotTypes[0].color : undefined,
            }}
          >
            <div className="flex justify-between items-start mb-2">
              <span
                className={cn(
                  "text-sm font-medium",
                  !isCurrentMonth ? "text-neutral-600" : "text-neutral-300",
                  isCurrentDay && "text-[#1D9BF0] font-semibold"
                )}
              >
                {format(day, "d")}
              </span>

              {/* New consolidated slot card in top right */}
              {!slotsLoading && daySlots.length > 0 && (
                <div className="min-w-32 max-w-[220px]">
                  <MonthSlotCard
                    slots={daySlots}
                    hasEvents={dayEvents.length > 0}
                    onSlotClick={() => onSlotClick(day)}
                    onAddToSlot={(slot, content) => {
                      // This callback is passed to MonthSlotCard, but not directly used here.
                      // The actual logic to add content to a slot would go here.
                      console.log("Add to slot:", slot, content);
                    }}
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
