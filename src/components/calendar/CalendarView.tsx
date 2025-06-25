// /components/calendar/CalendarView.tsx
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Settings,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Globe,
  ArrowLeft,
  Filter,
} from "lucide-react";
import {
  addDays,
  addMonths,
  addWeeks,
  endOfWeek,
  format,
  isPast,
  isToday,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import WeekView from "./WeekView";
import MonthView from "./MonthView";
import { Button } from "../ui/button";

import ConfirmDialog from "../editor/ConfirmDialog";
import KeyboardShortcutsDialog from "@/components/keyboard/KeyboardShortcutsDialog";
import { useKeyboard } from "@/contexts/keyboard-context";
import {
  CalendarEvent,
  CalendarViewProps,
  CalendarViewType,
} from "@/types/calendar";
import { useSlotTypes } from "./hooks/useSlotTypes";
import CurrentTimeIndicator from "./CurrentTimeIndicator";
import { cn } from "@/utils/ts-merge";

interface Props
  extends Omit<
    CalendarViewProps,
    "onEventClick" | "onSlotClick" | "timezone" | "viewType"
  > {
  initialViewType?: CalendarViewType;
  timezone?: string;
  platformFilter?: string;
  socialAccountFilter?: string;
  teamFilter?: string;
}

export default function CalendarView({
  events,
  onEventDrop,
  onEventCreate,
  onEventUpdate,
  onEventDelete,
  initialViewType = "week",
  timezone = "UTC",
  platformFilter = "",
  socialAccountFilter = "",
  teamFilter = "",
}: Props) {
  const [viewType, setViewType] = useState<CalendarViewType>(initialViewType);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showEventModal, setShowEventModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const { showShortcuts, setShowShortcuts } = useKeyboard();

  const slotTypeManager = useSlotTypes();
  const calendarContainerRef = useRef<HTMLDivElement>(null);

  const [selectedEvent, setSelectedEvent] = useState<
    CalendarEvent | undefined
  >();

  const [selectedDate, setSelectedDate] = useState<Date | undefined>();

  const handleViewChange = (newView: CalendarViewType) => {
    setViewType(newView);
  };

  const handleEventClick = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setSelectedDate(undefined);
    setShowEventModal(true);
  };

  const handleSlotClick = (date: Date) => {
    setSelectedEvent(undefined);
    setSelectedDate(date);
    setShowEventModal(true);
  };

  const handleSaveEvent = (eventData: Partial<CalendarEvent>) => {
    if (selectedEvent) {
      onEventUpdate({ ...selectedEvent, ...(eventData as CalendarEvent) });
    } else {
      onEventCreate(eventData);
    }
    setShowEventModal(false);
  };

  const handleDeleteEvent = () => {
    if (onEventDelete && selectedEvent) {
      onEventDelete(selectedEvent);
    }
    setShowDeleteConfirm(false);
    setShowEventModal(false);
  };

  const handlePrevious = () => {
    setCurrentDate((current) => {
      if (viewType === "week") {
        return subWeeks(current, 1);
      }
      return subMonths(current, 1);
    });
  };

  const handleNext = () => {
    setCurrentDate((current) => {
      if (viewType === "week") {
        return addWeeks(current, 1);
      }
      return addMonths(current, 1);
    });
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  useEffect(() => {
    const handleViewChange = (e: CustomEvent) => {
      const view = e.detail as "month" | "week";
      setViewType(view);
    };

    const handleNavigation = (e: CustomEvent) => {
      const direction = e.detail as "prev" | "next";
      if (direction === "prev") {
        handlePrevious();
      } else {
        handleNext();
      }
    };

    const handleToday = () => {
      setCurrentDate(new Date());
    };

    window.addEventListener("calendarView", handleViewChange as EventListener);
    window.addEventListener("calendarNav", handleNavigation as EventListener);
    window.addEventListener("calendarToday", handleToday);

    return () => {
      window.removeEventListener(
        "calendarView",
        handleViewChange as EventListener
      );
      window.removeEventListener(
        "calendarNav",
        handleNavigation as EventListener
      );
      window.removeEventListener("calendarToday", handleToday);
    };
  });

  // Get filter info for display
  const getFilterInfo = () => {
    const filters = [];
    if (platformFilter) {
      const platformMap = {
        twitter: "🐦 Twitter",
        linkedin: "💼 LinkedIn",
        instagram: "📷 Instagram",
        tiktok: "🎵 TikTok",
        facebook: "📘 Facebook",
        youtube: "📺 YouTube",
      };
      filters.push(
        platformMap[platformFilter as keyof typeof platformMap] ||
          platformFilter
      );
    }
    if (socialAccountFilter) {
      filters.push("Social Account");
    }
    if (teamFilter) {
      filters.push(teamFilter === "personal" ? "👤 Personal" : "👥 Team");
    }
    return filters;
  };

  const activeFilters = getFilterInfo();

  return (
    <div className="flex flex-col h-full bg-black text-gray-100">
      {/* Top Bar - Back button and Settings */}
      <div className="flex items-center justify-between p-4 border-b border-neutral-800/50">
        {/* Back to Editor Link */}
        <Link
          href="/content/editor/twitter"
          className="flex items-center gap-2 text-gray-300 hover:text-white transition-colors group"
        >
          <ArrowLeft className="w-5 h-5 group-hover:translate-x-[-2px] transition-transform" />
          <span className="text-sm font-medium">Back to Editor</span>
        </Link>

        {/* Right side - Settings and timezone info */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <Globe className="w-3.5 h-3.5" />
            <span>{timezone}</span>
            {activeFilters.length > 0 && (
              <>
                <span className="text-neutral-600">•</span>
                <Filter className="w-3.5 h-3.5" />
                <span>{activeFilters.join(", ")}</span>
              </>
            )}
          </div>

          <button
            className="p-2 rounded-full hover:bg-neutral-900 transition-colors"
            aria-label="Calendar Settings"
          >
            <Settings className="w-4 h-4 text-gray-400 hover:text-white" />
          </button>
        </div>
      </div>

      {/* Sticky Navigation Header - Date and Controls */}
      <div className="sticky top-0 z-10 bg-black/95 backdrop-blur-sm border-b border-neutral-800">
        <div className="flex items-center justify-between p-4">
          {/* Date Display */}
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold text-white">
              {viewType === "week"
                ? `${format(startOfWeek(currentDate), "MMM d")} - ${format(
                    endOfWeek(currentDate),
                    "MMM d, yyyy"
                  )}`
                : format(currentDate, "MMMM yyyy")}
            </h1>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center gap-4">
            {/* Today Button */}
            <Button
              onClick={handleToday}
              className="
                rounded-full 
                bg-neutral-900 
                text-gray-300 
                hover:bg-neutral-800 
                hover:text-white 
                transition-all 
                px-4 
                py-2 
                text-sm 
                font-medium
                border 
                border-neutral-700
                shadow-sm
                hover:shadow-md
              "
            >
              Today
            </Button>

            {/* Previous/Next Navigation */}
            <div className="flex items-center rounded-lg border border-neutral-700 bg-neutral-900/50">
              <Button
                variant="ghost"
                size="icon"
                className="rounded-r-none hover:bg-neutral-800 text-neutral-400 hover:text-white"
                onClick={handlePrevious}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-l-none hover:bg-neutral-800 text-neutral-400 hover:text-white"
                onClick={handleNext}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            {/* View Switcher */}
            <div className="flex rounded-lg border border-neutral-700 overflow-hidden bg-neutral-900/50">
              {(["week", "month"] as const).map((view) => (
                <button
                  key={view}
                  onClick={() => handleViewChange(view)}
                  className={`
                    px-4 py-2 text-sm font-medium transition-colors 
                    ${
                      viewType === view
                        ? "bg-[#1D9BF0] text-white shadow-sm"
                        : "text-gray-300 hover:bg-neutral-800 hover:text-white"
                    }
                  `}
                >
                  {view.charAt(0).toUpperCase() + view.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Day Headers - Week View */}
        {viewType === "week" && (
          <div className="flex border-t border-neutral-800/50">
            {/* Time column spacer */}
            <div className="flex-none w-16 border-r border-neutral-800/70"></div>

            {/* Day headers */}
            <div className="flex-1 grid grid-cols-7">
              {Array.from({ length: 7 }, (_, i) => {
                const date = addDays(startOfWeek(currentDate), i);
                const isCurrentDay = isToday(date);
                const isPastDay = isPast(addDays(date, 1));

                return (
                  <div
                    key={i}
                    className={cn(
                      "h-16 border-r border-neutral-800/70 px-2 py-2 relative",
                      isCurrentDay && "bg-[#1D9BF0]/10",
                      isPastDay && !isCurrentDay && "bg-neutral-900/30"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div
                          className={cn(
                            "text-sm font-medium",
                            isCurrentDay ? "text-[#1D9BF0]" : "text-neutral-300"
                          )}
                        >
                          {format(date, "EEE")}
                        </div>
                        <div
                          className={cn(
                            "text-lg font-semibold",
                            isCurrentDay ? "text-[#1D9BF0]" : "text-neutral-300"
                          )}
                        >
                          {format(date, "d")}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Day Headers - Month View */}
        {viewType === "month" && (
          <div className="grid grid-cols-7 border-t border-neutral-800/50">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div
                key={day}
                className="p-3 text-sm font-medium border-r border-neutral-800/70 text-neutral-400 text-center"
              >
                {day}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Calendar Content */}
      <div className="flex-1 overflow-auto relative" ref={calendarContainerRef}>
        {viewType === "week" && (
          <CurrentTimeIndicator containerRef={calendarContainerRef} />
        )}

        {viewType === "week" ? (
          <WeekView
            events={events}
            currentDate={currentDate}
            onEventClick={handleEventClick}
            onEventDrop={onEventDrop}
            onSlotClick={handleSlotClick}
            timezone={timezone}
            slotTypeManager={slotTypeManager}
          />
        ) : (
          <MonthView
            events={events}
            currentDate={currentDate}
            onEventClick={handleEventClick}
            onEventDrop={onEventDrop}
            onSlotClick={handleSlotClick}
            timezone={timezone}
            slotTypeManager={slotTypeManager}
          />
        )}

        {/* <EventModal
          isOpen={showEventModal}
          onClose={() => {
            setShowEventModal(false);
            setSelectedEvent(undefined);
            setSelectedDate(undefined);
          }}
          onSave={handleSaveEvent}
          onDelete={onEventDelete ? handleDeleteEvent : undefined}
          event={selectedEvent}
          defaultDate={selectedDate}
          slotTypeManager={slotTypeManager}
        /> */}

        {/* Deletion Confirmation Dialog */}
        <ConfirmDialog
          isOpen={showDeleteConfirm}
          onClose={() => setShowDeleteConfirm(false)}
          onConfirm={handleDeleteEvent}
          title="Delete Event"
          message="Are you sure you want to delete this event? This action cannot be undone."
          confirmLabel="Delete"
          cancelLabel="Cancel"
        />
      </div>

      {/* Keyboard Shortcut */}
      <KeyboardShortcutsDialog
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
    </div>
  );
}
