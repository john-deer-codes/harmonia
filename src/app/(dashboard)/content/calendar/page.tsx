// /app/content/calendar/page.tsx
"use client";
import { useEffect, useState, useRef, useMemo } from "react";
import CalendarView from "@/components/calendar/CalendarView";
import { draftStorage } from "@/utils/localStorage";
import { KeyboardProvider } from "@/contexts/keyboard-context";
import { CalendarEvent } from "@/types/calendar";
import { Loader2, Globe, User, Users } from "lucide-react";
import { Toast } from "@/components/ui/toast";
import { Content } from "@/types/drafts";
import { useUserAccount } from "@/components/editor/context/account";
import { cn } from "@/utils/ts-merge";

/**
 * Get platform display name and icon
 */
const getPlatformInfo = (provider: string) => {
  const platformMap = {
    twitter: { name: "Twitter", icon: "🐦" },
    linkedin: { name: "LinkedIn", icon: "💼" },
    instagram: { name: "Instagram", icon: "📷" },
    tiktok: { name: "TikTok", icon: "🎵" },
    facebook: { name: "Facebook", icon: "📘" },
    youtube: { name: "YouTube", icon: "📺" },
  };
  return (
    platformMap[provider as keyof typeof platformMap] || {
      name: provider,
      icon: "🌐",
    }
  );
};

/**
 * Get social account display name
 */
const getSocialAccountDisplayName = (account: any) => {
  return (
    account.alias ||
    account.displayName ||
    account.username ||
    `${account.provider} Account`
  );
};

export default function CalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [teamTimezone, setTeamTimezone] = useState<string>("UTC");
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "warning";
  } | null>(null);
  const refreshInterval = useRef<NodeJS.Timeout | null>(null);

  const {
    currentSocialAccountId,
    currentTeamId,
    id: userId,
  } = useUserAccount();

  // Load team configuration including timezone
  useEffect(() => {
    const loadTeamConfig = async () => {
      if (!currentTeamId) {
        setTeamTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
        return;
      }

      try {
        // Fetch team slot configuration which includes timezone
        const response = await fetch(
          `/api/users/slots?teamId=${encodeURIComponent(currentTeamId)}`
        );
        if (response.ok) {
          const data = await response.json();
          const timezone =
            data.config?.timezone ||
            Intl.DateTimeFormat().resolvedOptions().timeZone;
          setTeamTimezone(timezone);
        } else {
          // Fallback to user's system timezone
          setTeamTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
        }
      } catch (error) {
        console.error("Error loading team config:", error);
        setTeamTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
      }
    };

    loadTeamConfig();
  }, [currentTeamId]);

  // Load scheduled content and set up auto-refresh
  useEffect(() => {
    const loadScheduledContent = async () => {
      try {
        setLoading(true);

        // Get all content from storage filtered by team
        const allContents = await draftStorage.getContents(currentTeamId);

        // Filter for scheduled or published content only
        const filteredContents = allContents.filter(
          (content) =>
            content.status === "scheduled" || content.status === "published"
        );

        console.log("🔍 Calendar loading content:", {
          teamId: currentTeamId,
          totalContent: allContents.length,
          scheduledContent: filteredContents.length,
        });

        // Convert content to calendar events
        const contentEvents: CalendarEvent[] = await Promise.all(
          filteredContents.map((content) => mapContentToEvent(content))
        );

        // Sort by date
        const allEvents = contentEvents.sort(
          (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
        );

        setEvents(allEvents);
      } catch (error) {
        console.error("Error loading scheduled content:", error);
        setToast({
          message: "Failed to load scheduled content. Please try again.",
          type: "error",
        });
      } finally {
        setLoading(false);
      }
    };

    // Only load content if we have a team selected
    if (currentTeamId) {
      loadScheduledContent();

      // Set up auto-refresh
      refreshInterval.current = setInterval(loadScheduledContent, 60000); // Refresh every minute
    } else {
      setLoading(false);
      setEvents([]);
    }

    return () => {
      if (refreshInterval.current) {
        clearInterval(refreshInterval.current);
      }
    };
  }, [currentTeamId, userId]);

  // Convert content to a calendar event
  const mapContentToEvent = async (
    content: Content
  ): Promise<CalendarEvent> => {
    const firstPost = content.posts[0];
    return {
      id: content.id,
      title: firstPost
        ? firstPost.content.slice(0, 40) +
          (firstPost.content.length > 40 ? "..." : "")
        : `Content (${content.posts.length} posts)`,
      start: new Date(content.scheduledFor!),
      type: content.posts.length > 1 ? "thread" : "tweet",
      tags: content.tags || [],
      isDeletable: true,
      status: content.status,
      provider: content.provider,
      scheduledFor: content.scheduledFor,
      iconType: content.status === "published" ? "send" : undefined,
    };
  };

  // Handle event creation (creating an empty slot)
  const handleEventCreate = (start: Date) => {
    setToast({
      message: "Use the composer to create content first, then schedule it.",
      type: "warning",
    });
  };

  // Handle rescheduling events
  const handleEventUpdate = async (updatedEvent: CalendarEvent) => {
    try {
      const contents = await draftStorage.getContents(currentTeamId);
      const content = contents.find((c) => c.id === updatedEvent.id);

      if (content) {
        const updatedContent = {
          ...content,
          scheduledFor: updatedEvent.start,
        };
        await draftStorage.saveContent(updatedContent, true);

        setToast({
          message: "Content rescheduled successfully",
          type: "success",
        });

        setEvents((prev) =>
          prev.map((event) =>
            event.id === updatedEvent.id ? updatedEvent : event
          )
        );
      }
    } catch (error) {
      console.error("Error updating event:", error);
      setToast({
        message: "Failed to update scheduled content. Please try again.",
        type: "error",
      });
    }
  };

  // Handle drag and drop rescheduling
  const handleEventDrop = (event: CalendarEvent, start: Date) => {
    // Create an updated event with the new dates
    const updatedEvent = {
      ...event,
      start,
    };

    // Use the update handler to save the change
    handleEventUpdate(updatedEvent);
  };

  // Handle unscheduling (removing schedule but keeping as draft)
  const handleEventDelete = async (eventToDelete: CalendarEvent) => {
    try {
      const contents = await draftStorage.getContents(currentTeamId);
      const content = contents.find((c) => c.id === eventToDelete.id);

      if (content) {
        const updatedContent = {
          ...content,
          status: "draft" as const,
          scheduledFor: undefined,
        };
        await draftStorage.saveContent(updatedContent, true);

        setToast({
          message: "Content unscheduled and moved to drafts",
          type: "success",
        });

        setEvents((prev) =>
          prev.filter((event) => event.id !== eventToDelete.id)
        );
      }
    } catch (error) {
      console.error("Error deleting event:", error);
      setToast({
        message: "Failed to unschedule content. Please try again.",
        type: "error",
      });
    }
  };

  return (
    <KeyboardProvider>
      <div className="h-screen bg-black text-gray-100 flex flex-col">
        {!currentTeamId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <Users className="h-8 w-8 text-[#1D9BF0]" />
              <p className="text-neutral-400">
                Please select a team to view the calendar
              </p>
            </div>
          </div>
        ) : loading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 text-[#1D9BF0] animate-spin" />
              <p className="text-neutral-400">
                Loading your scheduled content...
              </p>
            </div>
          </div>
        ) : (
          <CalendarView
            events={events}
            onEventCreate={handleEventCreate}
            onEventUpdate={handleEventUpdate}
            onEventDrop={handleEventDrop}
            onEventDelete={handleEventDelete}
            timezone={teamTimezone}
            teamId={currentTeamId}
          />
        )}

        {/* Toast notifications */}
        {toast && (
          <div
            className={cn(
              "fixed bottom-4 right-4 p-4 rounded-lg shadow-lg",
              toast.type === "success" && "bg-green-500",
              toast.type === "error" && "bg-red-500",
              toast.type === "warning" && "bg-yellow-500"
            )}
          >
            <p className="text-white">{toast.message}</p>
          </div>
        )}
      </div>
    </KeyboardProvider>
  );
}
