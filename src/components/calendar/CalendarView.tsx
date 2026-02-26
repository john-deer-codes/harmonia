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

import KeyboardShortcutsDialog from "@/components/keyboard/KeyboardShortcutsDialog";
import { useKeyboard } from "@/contexts/keyboard-context";
import { CalendarEvent, CalendarViewType } from "@/types/calendar";
import { useSlotTypes } from "./hooks/useSlotTypes";
import CurrentTimeIndicator from "./CurrentTimeIndicator";
import { cn } from "@/lib/utils";
import { draftStorage } from "@/utils/draftStorage";
import toast from "react-hot-toast";
import { Content } from "@/types/drafts";

interface Props {
  onEventDrop?: (event: CalendarEvent, newStart: Date) => void;
  onEventCreate?: (start: Date) => void;
  onEventUpdate?: (event: CalendarEvent) => void;
  onEventDelete?: (event: CalendarEvent) => void;
  initialViewType?: "month" | "week";
  timezone?: string;
  teamId?: string;
  refreshEvents?: () => void; // <-- add this line
  darkMode?: boolean; // <-- add this line
}

export default function CalendarView({
  // Remove events prop
  onEventDrop,
  onEventCreate,
  onEventUpdate,
  onEventDelete,
  initialViewType = "week",
  timezone = "UTC",
  teamId,
  refreshEvents,
  darkMode, // <-- add this line
}: Props) {
  // Persist viewType in localStorage
  const getInitialViewType = () => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("calendarViewType");
      if (stored === "week" || stored === "month") return stored;
    }
    return initialViewType;
  };
  const [viewType, setViewType] =
    useState<CalendarViewType>(getInitialViewType);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showEventModal, setShowEventModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const { showShortcuts, setShowShortcuts } = useKeyboard();

  const slotTypeManager = useSlotTypes(teamId);
  const calendarContainerRef = useRef<HTMLDivElement>(null);

  const [selectedEvent, setSelectedEvent] = useState<
    CalendarEvent | undefined
  >();

  const [selectedDate, setSelectedDate] = useState<Date | undefined>();

  // --- Events state and fetching logic ---
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const refreshInterval = useRef<NodeJS.Timeout | null>(null);

  // Fetch events for the current team
  const loadScheduledContent = async () => {
    try {
      setLoading(true);
      const allContents = await draftStorage.getContents(teamId);
      // Filter for scheduled or published content only
      const filteredContents = allContents.filter(
        (content) =>
          content.status === "scheduled" || content.status === "published"
      );
      // Helper: get slot tag name for a slot (not used here, but can be added if needed)
      // Build a map of events by date+time for fast lookup
      // For each event, if it overlaps a slot, prepend the slot tag name to its tags (if needed)
      const contentEvents: CalendarEvent[] = await Promise.all(
        filteredContents.map(async (content) => mapContentToEvent(content))
      );
      // Sort by date
      const allEvents = contentEvents.sort(
        (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
      );
      setEvents(allEvents);
    } catch (error) {
      console.error("Error loading scheduled content:", error);
      toast.error("Failed to load scheduled content. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Expose refreshEvents
  const doRefreshEvents = () => {
    loadScheduledContent();
  };

  // Fetch events on mount and when teamId changes
  useEffect(() => {
    if (teamId) {
      loadScheduledContent();
      refreshInterval.current = setInterval(loadScheduledContent, 60000);
    } else {
      setLoading(false);
      setEvents([]);
    }
    return () => {
      if (refreshInterval.current) {
        clearInterval(refreshInterval.current);
      }
    };
  }, [teamId]);

  // Convert content to a calendar event
  const mapContentToEvent = async (
    content: Content
  ): Promise<CalendarEvent> => {
    const firstPost = content.posts.twitter?.[0];
    // Compute providers present in the content
    const providers = Object.entries(content.posts)
      .filter(([_, posts]) => Array.isArray(posts) && posts.length > 0)
      .map(([provider]) => provider);
    return {
      id: content.id,
      title: firstPost
        ? firstPost.content.slice(0, 90) +
          (firstPost.content.length > 90 ? "..." : "")
        : `Content (${content.posts.twitter?.length} posts)`,
      start: new Date(content.scheduledFor!),
      type: (content.posts.twitter?.length ?? 0 > 1) ? "thread" : "tweet",
      tags: content.tags || [],
      isDeletable: true,
      status: content.status,
      providers, // <-- use computed providers
      scheduledFor: content.scheduledFor,
      iconType: content.status === "published" ? "send" : undefined,
      slotId: content.slotId,
      campaignId: content.campaignId,
      teamSlotId: content.teamSlotId,
    };
  };

  // Handle event creation (creating an empty slot)
  const handleEventCreate = (start: Date) => {
    toast("Use the composer to create content first, then schedule it.", {
      icon: "⚠️",
    });
  };

  // Handle rescheduling events
  const handleEventUpdate = async (updatedEvent: CalendarEvent) => {
    if (new Date(updatedEvent.start).getTime() < Date.now()) {
      toast.error("Cannot schedule content to a past date.");
      return;
    }
    try {
      const contents = await draftStorage.getContents(teamId);
      const content = contents.find((c) => c.id === updatedEvent.id);
      if (content) {
        const updatedContent = {
          ...content,
          scheduledFor: updatedEvent.start,
          teamSlotId: updatedEvent.teamSlotId,
          scheduledAt: new Date(), // Set scheduledAt to now when rescheduled
        };
        await draftStorage.saveContent(updatedContent, true);
        toast.success("Content rescheduled successfully");
        doRefreshEvents();
      }
    } catch (error) {
      console.error("Error updating event:", error);
      toast.error("Failed to update scheduled content. Please try again.");
    }
  };

  // Handle drag and drop rescheduling
  const handleEventDrop = async (
    event: CalendarEvent,
    start: Date,
    swapWith?: CalendarEvent,
    slotId?: string
  ) => {
    if (new Date(start).getTime() < Date.now()) {
      toast.error("Cannot schedule content to a past date.");
      return;
    }
    if (swapWith && event.id === swapWith.id) {
      // Dragged onto itself, do nothing
      return;
    }
    if (swapWith) {
      // Swap scheduledFor and teamSlotId between event and swapWith
      try {
        const contents = await draftStorage.getContents(teamId);
        const contentA = contents.find((c) => c.id === event.id);
        const contentB = contents.find((c) => c.id === swapWith.id);
        if (contentA && contentB) {
          const originalA = contentA.scheduledFor;
          const originalB = contentB.scheduledFor;
          const originalSlotA = contentA.teamSlotId;
          const originalSlotB = contentB.teamSlotId;
          contentA.scheduledFor = originalB;
          contentB.scheduledFor = originalA;
          contentA.teamSlotId = originalSlotB;
          contentB.teamSlotId = originalSlotA;
          // Do not update scheduledAt for swaps
          await draftStorage.saveContent(contentA, true);
          await draftStorage.saveContent(contentB, true);
          toast.success("Events swapped successfully");
          doRefreshEvents();
        }
      } catch (error) {
        toast.error("Failed to swap events. Please try again.");
      }
      return;
    }
    const updatedEvent = {
      ...event,
      start,
      teamSlotId: slotId || undefined,
    };
    handleEventUpdate(updatedEvent);
  };

  // Handle unscheduling (removing schedule but keeping as draft)
  const handleEventDelete = async (eventToDelete: CalendarEvent) => {
    try {
      const contents = await draftStorage.getContents(teamId);
      const content = contents.find((c) => c.id === eventToDelete.id);
      if (content) {
        const updatedContent = {
          ...content,
          status: "draft" as const,
          scheduledFor: undefined,
        };
        await draftStorage.saveContent(updatedContent, true);
        toast.success("Content unscheduled and moved to drafts");
        doRefreshEvents();
      }
    } catch (error) {
      console.error("Error deleting event:", error);
      toast.error("Failed to unschedule content. Please try again.");
    }
  };

  const handleViewChange = (newView: CalendarViewType) => {
    setViewType(newView);
    if (typeof window !== "undefined") {
      localStorage.setItem("calendarViewType", newView);
    }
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
    if (selectedEvent && onEventUpdate) {
      onEventUpdate({ ...selectedEvent, ...(eventData as CalendarEvent) });
    } else if (onEventCreate && selectedDate) {
      onEventCreate(selectedDate);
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

  return (
    <div
      className={cn(
        "flex flex-col h-full",
        darkMode ? "bg-background text-gray-100" : "bg-white text-gray-900"
      )}
    >
      {/* Unified Header - Date, Controls, Timezone, and Settings */}
      <div
        className={cn(
          "sticky top-0 z-10 backdrop-blur-sm border-b",
          darkMode
            ? "bg-black/95 border-border"
            : "bg-white/95 border-gray-200"
        )}
      >
        <div
          className={cn(
            "flex items-center justify-between p-4",
            darkMode ? "text-gray-100" : "text-gray-900"
          )}
        >
          {/* Left side - Date Display */}
          <div className="flex items-center gap-4">
            <h1
              className={cn(
                "text-2xl font-bold",
                darkMode ? "text-foreground" : "text-gray-900"
              )}
            >
              {viewType === "week"
                ? `${format(startOfWeek(currentDate), "MMM d")} - ${format(
                    endOfWeek(currentDate),
                    "MMM d, yyyy"
                  )}`
                : format(currentDate, "MMMM yyyy")}
            </h1>
          </div>

          {/* Center - Navigation Controls */}
          <div className="flex items-center gap-4">
            {/* Today Button */}
            <Button
              onClick={handleToday}
              className={cn(
                "rounded-full transition-all px-4 py-2 text-sm font-medium border shadow-sm hover:shadow-md",
                darkMode
                  ? "bg-card text-muted-foreground hover:bg-accent hover:text-foreground border-border"
                  : "bg-white text-gray-700 hover:bg-gray-100 hover:text-black border-gray-200"
              )}
            >
              Today
            </Button>

            {/* Previous/Next Navigation */}
            <div
              className={cn(
                "flex items-center rounded-lg border",
                darkMode
                  ? "border-border bg-card/50"
                  : "border-gray-200 bg-white"
              )}
            >
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "rounded-r-none",
                  darkMode
                    ? "hover:bg-accent text-muted-foreground hover:text-foreground"
                    : "hover:bg-gray-100 text-muted-foreground hover:text-black"
                )}
                onClick={handlePrevious}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "rounded-l-none",
                  darkMode
                    ? "hover:bg-accent text-muted-foreground hover:text-foreground"
                    : "hover:bg-gray-100 text-muted-foreground hover:text-black"
                )}
                onClick={handleNext}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            {/* View Switcher */}
            <div
              className={cn(
                "flex rounded-lg border overflow-hidden",
                darkMode
                  ? "border-border bg-card/50"
                  : "border-gray-200 bg-white"
              )}
            >
              {(["week", "month"] as const).map((view) => (
                <button
                  key={view}
                  onClick={() => handleViewChange(view)}
                  className={cn(
                    "px-4 py-2 text-sm font-medium transition-colors",
                    viewType === view
                      ? "bg-[#1D9BF0] text-white shadow-sm"
                      : darkMode
                        ? "text-muted-foreground hover:bg-accent hover:text-foreground"
                        : "text-gray-700 hover:bg-gray-100 hover:text-black"
                  )}
                >
                  {view.charAt(0).toUpperCase() + view.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Right side - Timezone and Settings */}
          <div className="flex items-center gap-4">
            <div
              className={cn(
                "flex items-center gap-2 text-xs",
                darkMode ? "text-muted-foreground" : "text-gray-500"
              )}
            >
              <Globe
                className={cn(
                  "w-3.5 h-3.5",
                  darkMode ? "text-muted-foreground" : "text-gray-500"
                )}
              />
              <span>{timezone}</span>
            </div>

            <button
              className={cn(
                "p-2 rounded-full transition-colors",
                darkMode ? "hover:bg-accent" : "hover:bg-gray-100"
              )}
              aria-label="Calendar Settings"
            >
              <Settings
                className={cn(
                  "w-4 h-4",
                  darkMode
                    ? "text-muted-foreground hover:text-foreground"
                    : "text-gray-500 hover:text-black"
                )}
              />
            </button>
          </div>
        </div>

        {/* Day Headers - Week View */}
        {viewType === "week" && (
          <div className="flex border-t border-border/50">
            {/* Time column spacer */}
            <div className="flex-none w-16 border-r border-border/70"></div>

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
                      "h-16 border-r border-border/70 px-2 py-2 relative",
                      isCurrentDay && "bg-[#1D9BF0]/10",
                      isPastDay && !isCurrentDay && "bg-card/30"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div
                          className={cn(
                            "text-sm font-medium",
                            isCurrentDay ? "text-[#1D9BF0]" : "text-muted-foreground"
                          )}
                        >
                          {format(date, "EEE")}
                        </div>
                        <div
                          className={cn(
                            "text-lg font-semibold",
                            isCurrentDay ? "text-[#1D9BF0]" : "text-muted-foreground"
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
          <div className="grid grid-cols-7 border-t border-border/50">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div
                key={day}
                className="p-3 text-sm font-medium border-r border-border/70 text-muted-foreground text-center"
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
          <CurrentTimeIndicator
            containerRef={
              calendarContainerRef as React.RefObject<HTMLDivElement>
            }
          />
        )}

        {viewType === "month" ? (
          <MonthView
            events={events}
            currentDate={currentDate}
            onEventClick={handleEventClick}
            onEventDrop={handleEventDrop}
            onSlotClick={handleSlotClick}
            timezone={timezone || ""}
            slotTypeManager={slotTypeManager}
            teamId={teamId || ""}
            refreshEvents={doRefreshEvents}
            containerRef={
              calendarContainerRef as React.RefObject<HTMLDivElement>
            }
            darkMode={darkMode} // <-- pass darkMode
          />
        ) : (
          <WeekView
            events={events}
            currentDate={currentDate}
            onEventClick={handleEventClick}
            onEventDrop={handleEventDrop}
            onSlotClick={handleSlotClick}
            timezone={timezone || ""}
            slotTypeManager={slotTypeManager}
            teamId={teamId || ""}
            refreshEvents={doRefreshEvents}
            containerRef={
              calendarContainerRef as React.RefObject<HTMLDivElement>
            }
            darkMode={darkMode} // <-- pass darkMode
          />
        )}
      </div>

      {/* Keyboard Shortcut */}
      <KeyboardShortcutsDialog
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
    </div>
  );
}
