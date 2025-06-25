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
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "warning";
  } | null>(null);
  const refreshInterval = useRef<NodeJS.Timeout | null>(null);

  // Filter states
  const [platformFilter, setPlatformFilter] = useState("");
  const [socialAccountFilter, setSocialAccountFilter] = useState("");
  const [teamFilter, setTeamFilter] = useState("");

  const {
    socialAccounts,
    socialAccountTeamMemberships,
    currentSocialAccountId,
    currentTeamId,
    id: userId,
  } = useUserAccount();

  // Get available platforms, social accounts, and teams based on user's data
  const { availablePlatforms, availableSocialAccounts, availableTeams } =
    useMemo(() => {
      const platforms = new Set<string>();
      const accounts: any[] = [];
      const teams: any[] = [];

      // Get all platforms and social accounts from user's accounts
      if (socialAccounts) {
        socialAccounts.forEach((account) => {
          if (account.provider !== "google") {
            // Exclude auth accounts
            platforms.add(account.provider);
            accounts.push(account);
          }
        });
      }

      // Get all teams from team memberships
      if (socialAccountTeamMemberships) {
        socialAccountTeamMemberships.forEach((membership) => {
          membership.teams.forEach((team) => {
            const existingTeam = teams.find((t) => t.id === team.id);
            if (!existingTeam) {
              teams.push({
                ...team,
                socialAccount: membership.socialAccount,
              });
            }
          });
        });
      }

      // Add personal team
      if (userId) {
        teams.unshift({
          id: userId,
          name: "Personal",
          role: "owner",
          socialAccount: null,
        });
      }

      return {
        availablePlatforms: Array.from(platforms),
        availableSocialAccounts: accounts,
        availableTeams: teams,
      };
    }, [socialAccounts, socialAccountTeamMemberships, userId]);

  // Filter social accounts based on platform filter
  const filteredSocialAccounts = useMemo(() => {
    if (!platformFilter) return availableSocialAccounts;
    return availableSocialAccounts.filter(
      (account) => account.provider === platformFilter
    );
  }, [availableSocialAccounts, platformFilter]);

  // Load scheduled content and set up auto-refresh
  useEffect(() => {
    const loadScheduledContent = async () => {
      try {
        setLoading(true);

        // Get all content from storage
        const allContents = await draftStorage.getContents();

        // Filter content based on current filters
        let filteredContents = allContents.filter(
          (content) => content.scheduledFor
        );

        if (platformFilter) {
          filteredContents = filteredContents.filter(
            (content) => content.provider === platformFilter
          );
        }

        if (socialAccountFilter) {
          filteredContents = filteredContents.filter(
            (content) => content.socialAccountId === socialAccountFilter
          );
        }

        if (teamFilter && teamFilter !== "all") {
          if (teamFilter === userId) {
            // Personal team - content without teamId or with teamId === userId
            filteredContents = filteredContents.filter(
              (content) => !content.teamId || content.teamId === userId
            );
          } else {
            // Specific team
            filteredContents = filteredContents.filter(
              (content) => content.teamId === teamFilter
            );
          }
        }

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

    // Load content immediately
    loadScheduledContent();

    // Set up refresh every 30 seconds
    refreshInterval.current = setInterval(loadScheduledContent, 30000);

    // Clean up on unmount
    return () => {
      if (refreshInterval.current) {
        clearInterval(refreshInterval.current);
      }
    };
  }, [platformFilter, socialAccountFilter, teamFilter, userId]);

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
    };
  };

  // Handle event creation (creating an empty slot)
  const handleEventCreate = (eventData: Partial<CalendarEvent>) => {
    setToast({
      message: "Use the composer to create content first, then schedule it.",
      type: "warning",
    });
  };

  // Handle rescheduling events
  const handleEventUpdate = async (updatedEvent: CalendarEvent) => {
    try {
      const contents = await draftStorage.getContents();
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
      const contents = await draftStorage.getContents();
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

  // Get user timezone
  const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <KeyboardProvider>
      <div className="h-screen bg-black text-gray-100 flex flex-col">
        {/* Filters section - moved above the calendar */}
        <div className="p-4 border-b border-neutral-800">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Platform Filter */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2 flex items-center">
                <Globe className="h-4 w-4 mr-1" />
                Platform
              </label>
              <select
                className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                value={platformFilter}
                onChange={(e) => {
                  setPlatformFilter(e.target.value);
                  setSocialAccountFilter(""); // Reset social account when platform changes
                }}
              >
                <option value="">All Platforms</option>
                {availablePlatforms.map((platform) => {
                  const platformInfo = getPlatformInfo(platform);
                  return (
                    <option key={platform} value={platform}>
                      {platformInfo.icon} {platformInfo.name}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Social Account Filter */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2 flex items-center">
                <User className="h-4 w-4 mr-1" />
                Social Account
              </label>
              <select
                className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                value={socialAccountFilter}
                onChange={(e) => setSocialAccountFilter(e.target.value)}
                disabled={filteredSocialAccounts.length === 0}
              >
                <option value="">
                  {platformFilter
                    ? `All ${getPlatformInfo(platformFilter).name} Accounts`
                    : "All Accounts"}
                </option>
                {filteredSocialAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {getPlatformInfo(account.provider).icon}{" "}
                    {getSocialAccountDisplayName(account)}
                  </option>
                ))}
              </select>
              {platformFilter && filteredSocialAccounts.length === 0 && (
                <p className="text-xs text-neutral-500 mt-1">
                  No {getPlatformInfo(platformFilter).name} accounts connected
                </p>
              )}
            </div>

            {/* Team Filter */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2 flex items-center">
                <Users className="h-4 w-4 mr-1" />
                Team
              </label>
              <select
                className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
              >
                <option value="">All Teams</option>
                {availableTeams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.id === userId ? "👤 Personal" : `👥 ${team.name}`} (
                    {team.role})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {loading ? (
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
            timezone={userTimezone}
            platformFilter={platformFilter}
            socialAccountFilter={socialAccountFilter}
            teamFilter={teamFilter}
          />
        )}

        {/* Toast notifications */}
        {toast && (
          <div className="fixed bottom-4 right-4 z-50">
            <Toast
              message={toast.message}
              type={toast.type}
              onClose={() => setToast(null)}
            />
          </div>
        )}
      </div>
    </KeyboardProvider>
  );
}
