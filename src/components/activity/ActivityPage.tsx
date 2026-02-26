// src/components/activity/ActivityPage.tsx
"use client";
import React, { useState, useMemo, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Filter,
  BarChart3,
  Users,
  Globe,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { useUserAccount } from "@/components/editor/context/account";
import { Content } from "@/types/drafts";
import { DraftStatus } from "@prisma/client";

type ActivityType = "post" | "draft" | "none";

interface ActivityData {
  date: string; // ISO string format
  type: ActivityType;
  count: number;
}

interface ActivityCalendarProps {
  activities: ActivityData[];
  className?: string;
  onTimeRangeChange?: (range: "month" | "3months" | "6months" | "year") => void;
  timeRange: "month" | "3months" | "6months" | "year";
  platformFilter: string;
  socialAccountFilter: string;
  teamFilter: string;
  onPlatformFilterChange: (platform: string) => void;
  onSocialAccountFilterChange: (accountId: string) => void;
  onTeamFilterChange: (teamId: string) => void;
}

/**
 * WAT (West Africa Time) timezone offset in minutes
 * GMT+1 = 60 minutes ahead of GMT
 */
const WAT_TIMEZONE_OFFSET = 60; // minutes

/**
 * Convert a date to WAT (West Africa Time) timezone
 * This ensures all date operations are consistent
 */
const convertToWAT = (date: Date): Date => {
  // Create a new date to avoid modifying the original
  const newDate = new Date(date);

  // Get the local timezone offset
  const localOffset = newDate.getTimezoneOffset();

  // Add the difference between local offset and WAT offset
  // Note: getTimezoneOffset() returns negative minutes for timezones ahead of UTC
  newDate.setMinutes(newDate.getMinutes() + localOffset + WAT_TIMEZONE_OFFSET);

  return newDate;
};

/**
 * Format a date as a string in WAT timezone
 */
const formatDateString = (
  date: Date,
  format: Intl.DateTimeFormatOptions = {}
): string => {
  const watDate = convertToWAT(date);

  const defaultOptions: Intl.DateTimeFormatOptions = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC", // Use UTC and manually adjust with convertToWAT for consistent behavior
  };

  return new Intl.DateTimeFormat("en-US", {
    ...defaultOptions,
    ...format,
  }).format(watDate);
};

/**
 * Get day of week in WAT timezone (0 = Sunday, 6 = Saturday)
 */
const getWATDayOfWeek = (date: Date): number => {
  const watDate = convertToWAT(date);
  return watDate.getUTCDay();
};

/**
 * Create a date in WAT timezone
 */
const createWATDate = (year: number, month: number, day: number): Date => {
  // Create the date in UTC
  const date = new Date(Date.UTC(year, month, day));

  // Adjust for the WAT offset (subtract since we're going from WAT to UTC)
  date.setMinutes(date.getMinutes() - WAT_TIMEZONE_OFFSET);

  return date;
};

/**
 * Get an ISO date string for a date in WAT timezone
 */
const getWATDateString = (date: Date): string => {
  const watDate = convertToWAT(date);
  return watDate.toISOString().split("T")[0];
};

/**
 * Calculate the current streak of activity
 */
const calculateStreak = (activities: ActivityData[]): number => {
  if (activities.length === 0) return 0;

  // Get today's date in WAT
  const today = new Date();
  const watToday = convertToWAT(today);
  const todayString = getWATDateString(watToday);

  // Create a map of dates with activity
  const activityDates = new Set<string>();
  activities.forEach((activity) => {
    if (activity.type !== "none" && activity.count > 0) {
      activityDates.add(activity.date);
    }
  });

  // Check if there was activity today
  if (!activityDates.has(todayString)) {
    return 0;
  }

  // Count consecutive days
  let streak = 1;
  let currentDate = new Date(watToday);

  while (true) {
    // Move to the previous day
    currentDate.setUTCDate(currentDate.getUTCDate() - 1);
    const dateString = getWATDateString(currentDate);

    // If no activity on this day, break
    if (!activityDates.has(dateString)) {
      break;
    }

    streak++;
  }

  return streak;
};

/**
 * Determine the color of a calendar cell based on activity
 */
const getCellColor = (
  activity: { type: ActivityType; count: number; isToday?: boolean },
  maxCount: number
) => {
  // 10-step vibrant pastel orange scale
  const pastelScale = [
    "bg-[#FFF7ED]", // 1 - very very light
    "bg-[#FFEAD1]", // 2
    "bg-[#FFDDB3]", // 3
    "bg-[#FFD094]", // 4
    "bg-[#FFC275]", // 5
    "bg-[#FFB457]", // 6
    "bg-[#FFA739]", // 7
    "bg-[#FF9A1A]", // 8
    "bg-[#FF8C00]", // 9
    "bg-[#FF7300]", // 10 - deep vibrant
  ];
  if (activity.isToday) {
    const intensity = Math.min(Math.ceil((activity.count / maxCount) * 10), 10);
    return `${pastelScale[intensity - 1]} ring-2 ring-white`;
  }
  if (activity.type === "none" || activity.count === 0) return "bg-muted";
  const safeMaxCount = maxCount === 0 ? 1 : maxCount;
  const intensity = Math.min(
    Math.ceil((activity.count / safeMaxCount) * 10),
    10
  );
  return pastelScale[intensity - 1];
};

/**
 * Get platform display name and icon
 */
const getPlatformInfo = (provider: string) => {
  const platformMap = {
    twitter: { name: "Twitter", icon: "🐦" },
    linkedIn: { name: "LinkedIn", icon: "💼" },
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

const ActivityCalendar: React.FC<ActivityCalendarProps> = ({
  activities,
  className,
  onTimeRangeChange,
  timeRange,
  platformFilter,
  socialAccountFilter,
  teamFilter,
  onPlatformFilterChange,
  onSocialAccountFilterChange,
  onTeamFilterChange,
}) => {
  const { contents } = useDraftStorage();
  const {
    socialAccounts,
    socialAccountTeamMemberships,
    currentSocialAccountId,
    currentTeamId,
    id: userId,
  } = useUserAccount();

  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [activityFilter, setActivityFilter] = useState<
    "all" | "posts" | "drafts"
  >("all");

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

  // Calculate max count for scaling intensity
  const maxCount = useMemo(() => {
    if (activities.length === 0) return 1;

    // Filter activities based on current filter
    let filteredActivities = [...activities];
    if (activityFilter === "posts") {
      filteredActivities = filteredActivities.filter((a) => a.type === "post");
    } else if (activityFilter === "drafts") {
      filteredActivities = filteredActivities.filter((a) => a.type === "draft");
    }

    return Math.max(...filteredActivities.map((a) => a.count), 1);
  }, [activities, activityFilter]);

  // Calculate current streak
  const currentStreak = useMemo(() => {
    return calculateStreak(activities);
  }, [activities]);

  // Get total posts, drafts, scheduled, and active days based on filtered contents
  const {
    totalContents,
    totalDrafts,
    totalScheduled,
    totalPublished,
    activeDays,
  } = useMemo(() => {
    // Filter contents based on current filters
    let filteredContents = contents;

    // TODO: Implement platform filter don't delete
    // if (platformFilter) {
    //   filteredContents = filteredContents.filter(
    //     (content) => content.provider === platformFilter
    //   );
    // }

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

    const contentsCount = filteredContents.length;
    const draftsCount = filteredContents.filter(
      (c) => c.status === "draft"
    ).length;
    const scheduledCount = filteredContents.filter(
      (c) => c.status === "scheduled"
    ).length;
    const publishedCount = filteredContents.filter(
      (c) => c.status === "published"
    ).length;

    // Count unique days with activity
    const days = new Set<string>();
    activities.forEach((a) => {
      if (a.type !== "none" && a.count > 0) {
        days.add(a.date);
      }
    });

    return {
      totalContents: contentsCount,
      totalDrafts: draftsCount,
      totalScheduled: scheduledCount,
      totalPublished: publishedCount,
      activeDays: days.size,
    };
  }, [
    activities,
    contents,
    platformFilter,
    socialAccountFilter,
    teamFilter,
    userId,
  ]);

  // Generate calendar grid with WAT dates
  const { calendarData, monthLabels } = useMemo(() => {
    // Use current date in WAT
    const now = new Date();
    const watNow = convertToWAT(now);

    // Reset to midnight
    watNow.setUTCHours(0, 0, 0, 0);

    // Calculate start date based on time range
    let startDate = new Date(watNow);
    switch (timeRange) {
      case "month":
        startDate.setUTCMonth(watNow.getUTCMonth() - 1);
        break;
      case "3months":
        startDate.setUTCMonth(watNow.getUTCMonth() - 3);
        break;
      case "6months":
        startDate.setUTCMonth(watNow.getUTCMonth() - 6);
        break;
      case "year":
      default:
        startDate.setUTCFullYear(watNow.getUTCFullYear() - 1);
    }

    // Find the Sunday that starts the calendar
    // Go back to last Sunday from start date
    const calendarStart = new Date(startDate);
    const startDayOfWeek = calendarStart.getUTCDay();
    calendarStart.setUTCDate(calendarStart.getUTCDate() - startDayOfWeek);

    // Get today's date string for comparison
    const todayString = getWATDateString(watNow);

    // Create activity lookup map
    const activityMap = new Map<string, ActivityData>();

    // Process activities and apply filter
    activities.forEach((activity) => {
      // Skip if filtered out
      if (activityFilter === "posts" && activity.type !== "post") return;
      if (activityFilter === "drafts" && activity.type !== "draft") return;

      // Use the raw date string from the activity
      const dateKey = activity.date;

      if (activityMap.has(dateKey)) {
        const existing = activityMap.get(dateKey)!;
        // Only combine activities of the same type
        if (existing.type === activity.type) {
          existing.count += activity.count;
        } else if (activityFilter === "all" && activity.type === "post") {
          // In "all" mode, posts take precedence over drafts
          existing.type = "post";
          existing.count = activity.count;
        }
      } else {
        activityMap.set(dateKey, { ...activity });
      }
    });

    // Generate calendar grid
    const calendar: Array<Array<ActivityData & { isToday?: boolean }>> = [];
    let currentDate = new Date(calendarStart);

    // Track month positions for labels
    const months: {
      month: string;
      startWeek: number;
    }[] = [];

    let currentMonth = "";

    while (currentDate <= watNow) {
      // Start a new week if needed (Sunday)
      if (currentDate.getUTCDay() === 0) {
        calendar.push([]);
      }

      // Check for month change
      const monthName = formatDateString(currentDate, {
        month: "short",
        year: undefined,
        day: undefined,
        weekday: undefined,
      });

      // If it's a new month AND it's the start of a week, record it
      if (monthName !== currentMonth && currentDate.getUTCDay() === 0) {
        months.push({
          month: monthName,
          startWeek: calendar.length - 1,
        });
        currentMonth = monthName;
      }

      // Get ISO date string for this day
      const dateString = getWATDateString(currentDate);

      // Get activity for this date or create empty activity
      const activity = activityMap.get(dateString) || {
        date: dateString,
        type: "none",
        count: 0,
      };

      // Add to current week with today flag
      calendar[calendar.length - 1].push({
        ...activity,
        isToday: dateString === todayString,
      });

      // Move to next day
      currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    }

    return {
      calendarData: calendar,
      monthLabels: months,
    };
  }, [activities, timeRange, activityFilter]);

  // Day labels (0 = Sunday, 6 = Saturday)
  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Helper to get all real activities for a given date
  const getActivitiesForDate = (date: Date) => {
    const dateKey = getWATDateString(date);
    const results: Array<{
      type: ActivityType;
      label: string;
      time: Date;
      createdAt: Date;
      id: string;
    }> = [];

    // Filter contents to match current filters and get activities for this date
    let filteredContents = contents;

    // TODO: Implement platform filter don't delete
    // if (platformFilter) {
    //   filteredContents = filteredContents.filter(
    //     (content) => content.provider === platformFilter
    //   );
    // }

    if (socialAccountFilter) {
      filteredContents = filteredContents.filter(
        (content) => content.socialAccountId === socialAccountFilter
      );
    }

    if (teamFilter && teamFilter !== "all") {
      if (teamFilter === userId) {
        // Personal team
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

    filteredContents.forEach((content) => {
      const createdAt = new Date(content.createdAt);
      const time = content.lastSaved
        ? new Date(content.lastSaved)
        : content.updatedAt
          ? new Date(content.updatedAt)
          : createdAt;
      const thisDateKey = getWATDateString(time);
      if (thisDateKey !== dateKey) return;

      if (
        content.status === "published" &&
        (activityFilter === "all" || activityFilter === "posts")
      ) {
        results.push({
          type: "post",
          label: `Published content (${content.posts?.twitter?.length || 0} posts)`,
          time,
          createdAt,
          id: content.id,
        });
      } else if (
        content.status === "draft" &&
        (activityFilter === "all" || activityFilter === "drafts")
      ) {
        results.push({
          type: "draft",
          label: `Edited content (${content.posts?.twitter?.length || 0} posts)`,
          time,
          createdAt,
          id: content.id,
        });
      }
    });

    // Sort by time ascending
    results.sort((a, b) => a.time.getTime() - b.time.getTime());
    return results;
  };

  // Selected activity details (summary)
  const selectedActivity = useMemo(() => {
    if (!selectedDate) return null;
    const dateString = getWATDateString(selectedDate);
    const matchingActivities = activities.filter((a) => a.date === dateString);
    if (matchingActivities.length === 0) {
      return {
        date: dateString,
        type: "none" as ActivityType,
        count: 0,
      };
    }
    const posts = matchingActivities.filter((a) => a.type === "post");
    const drafts = matchingActivities.filter((a) => a.type === "draft");
    if (posts.length > 0) {
      return {
        date: dateString,
        type: "post" as ActivityType,
        count: posts.reduce((sum, a) => sum + a.count, 0),
      };
    } else {
      return {
        date: dateString,
        type: "draft" as ActivityType,
        count: drafts.reduce((sum, a) => sum + a.count, 0),
      };
    }
  }, [selectedDate, activities]);

  return (
    <div className={cn("space-y-4", className)}>
      {/* Header section */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <h1 className="text-2xl font-bold text-foreground flex items-center">
          <Calendar className="h-6 w-6 mr-2 text-orange-400" />
          Activity Calendar{" "}
          <span className="text-orange-400 ml-2">(WAT/GMT+1)</span>
        </h1>

        <div className="flex flex-wrap gap-2">
          <select
            className="px-3 py-2 rounded-full border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
            value={timeRange}
            onChange={(e) => {
              const newValue = e.target.value as
                | "month"
                | "3months"
                | "6months"
                | "year";
              if (onTimeRangeChange) {
                onTimeRangeChange(newValue);
              }
            }}
          >
            <option value="month">Last Month</option>
            <option value="3months">Last 3 Months</option>
            <option value="6months">Last 6 Months</option>
            <option value="year">Last Year</option>
          </select>

          <select
            className="px-3 py-2 rounded-full border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value as any)}
          >
            <option value="all">All Activity</option>
            <option value="posts">Posts Only</option>
            <option value="drafts">Drafts Only</option>
          </select>
        </div>
      </div>

      {/* Filters section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Platform Filter */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-2 flex items-center">
            <Globe className="h-4 w-4 mr-1" />
            Platform
          </label>
          <select
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
            value={platformFilter}
            onChange={(e) => {
              onPlatformFilterChange(e.target.value);
              onSocialAccountFilterChange(""); // Reset social account when platform changes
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
          <label className="block text-sm font-medium text-muted-foreground mb-2 flex items-center">
            <User className="h-4 w-4 mr-1" />
            Social Account
          </label>
          <select
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
            value={socialAccountFilter}
            onChange={(e) => onSocialAccountFilterChange(e.target.value)}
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
          <label className="block text-sm font-medium text-muted-foreground mb-2 flex items-center">
            <Users className="h-4 w-4 mr-1" />
            Team
          </label>
          <select
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
            value={teamFilter}
            onChange={(e) => onTeamFilterChange(e.target.value)}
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

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-4">
        <div className="p-4 bg-background border border-border rounded-xl shadow">
          <h2 className="text-sm font-medium text-muted-foreground mb-1">
            Total Content
          </h2>
          <p className="text-2xl font-bold text-foreground flex items-center">
            <span className="text-blue-400 mr-2">•</span>
            {totalContents}
          </p>
        </div>

        <div className="p-4 bg-background border border-border rounded-xl shadow">
          <h2 className="text-sm font-medium text-muted-foreground mb-1">
            Published
          </h2>
          <p className="text-2xl font-bold text-foreground flex items-center">
            <span className="text-green-400 mr-2">•</span>
            {totalPublished}
          </p>
        </div>

        <div className="p-4 bg-background border border-border rounded-xl shadow">
          <h2 className="text-sm font-medium text-muted-foreground mb-1">Drafts</h2>
          <p className="text-2xl font-bold text-foreground flex items-center">
            <span className="text-purple-400 mr-2">•</span>
            {totalDrafts}
          </p>
        </div>

        <div className="p-4 bg-background border border-border rounded-xl shadow">
          <h2 className="text-sm font-medium text-muted-foreground mb-1">
            Scheduled
          </h2>
          <p className="text-2xl font-bold text-foreground flex items-center">
            <span className="text-yellow-400 mr-2">•</span>
            {totalScheduled}
          </p>
        </div>

        <div className="p-4 bg-background border border-border rounded-xl shadow">
          <h2 className="text-sm font-medium text-muted-foreground mb-1">
            Current Streak
          </h2>
          <p className="text-2xl font-bold text-foreground flex items-center">
            <span className="text-orange-400 mr-2">•</span>
            {currentStreak} days
          </p>
        </div>
      </div>

      {/* Calendar container */}
      <div className="bg-background border border-border rounded-xl shadow-lg p-6">
        {/* Legend */}
        <div className="flex items-center gap-3 text-sm flex-wrap mb-4">
          <div className="flex items-center">
            <span className="text-muted-foreground mr-2">Less</span>
            <div className="w-3 h-3 rounded-sm bg-muted"></div>
            <div className="w-3 h-3 rounded-sm bg-[#FFF7ED]"></div>
            <div className="w-3 h-3 rounded-sm bg-[#FFEAD1]"></div>
            <div className="w-3 h-3 rounded-sm bg-[#FFDDB3]"></div>
            <div className="w-3 h-3 rounded-sm bg-[#FFD094]"></div>
            <div className="w-3 h-3 rounded-sm bg-[#FFC275]"></div>
            <div className="w-3 h-3 rounded-sm bg-[#FFB457]"></div>
            <div className="w-3 h-3 rounded-sm bg-[#FFA739]"></div>
            <div className="w-3 h-3 rounded-sm bg-[#FF9A1A]"></div>
            <div className="w-3 h-3 rounded-sm bg-[#FF8C00]"></div>
            <div className="w-3 h-3 rounded-sm bg-[#FF7300]"></div>
            <span className="text-muted-foreground ml-2">More</span>
          </div>

          <div className="ml-4 flex items-center">
            <div className="w-3 h-3 rounded-sm bg-[#FF7300] ring-2 ring-white mr-1"></div>
            <span className="text-muted-foreground">Today</span>
          </div>
        </div>

        {/* Calendar grid with month labels */}
        <div className="relative overflow-x-auto">
          <div className="flex mb-1">
            {/* Empty cell for day labels alignment */}
            <div className="w-8"></div>

            {/* Month labels with grid-based positioning */}
            <div className="flex-1 grid grid-cols-[repeat(auto-fill,16px)] gap-[2px] relative h-6">
              {monthLabels.map((monthLabel, i) => (
                <div
                  key={`month-${i}`}
                  className="text-xs text-muted-foreground absolute whitespace-nowrap"
                  style={{
                    gridColumnStart: monthLabel.startWeek + 1,
                  }}
                >
                  {monthLabel.month}
                </div>
              ))}
            </div>
          </div>

          <div className="flex">
            {/* Day labels (Sun-Sat) */}
            <div className="w-8 flex flex-col">
              {dayLabels.map((day, index) => (
                <div
                  key={`day-${index}`}
                  className="h-4 text-xs text-muted-foreground flex items-center"
                  style={{ marginBottom: "2px" }}
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar cells */}
            <div className="flex flex-1 overflow-x-auto pb-2">
              {calendarData.map((week, weekIndex) => (
                <div
                  key={`week-${weekIndex}`}
                  className="flex flex-col mr-1"
                  style={{ minWidth: "14px" }}
                >
                  {week.map((dayActivity, dayIndex) => {
                    // Parse the date from the activity data
                    const date = new Date(dayActivity.date + "T00:00:00Z");

                    // Format for tooltip
                    const formattedDate = formatDateString(date);

                    // Check if this date is selected
                    const isSelected = selectedDate
                      ? getWATDateString(selectedDate) === dayActivity.date
                      : false;

                    return (
                      <div
                        key={`day-${weekIndex}-${dayIndex}`}
                        className={cn(
                          "w-4 h-4 rounded-sm cursor-pointer transition-all",
                          getCellColor(dayActivity, maxCount),
                          isSelected && "ring-2 ring-white"
                        )}
                        onClick={() => setSelectedDate(date)}
                        title={`${formattedDate} - ${dayActivity.count} ${
                          dayActivity.type === "post"
                            ? "posts"
                            : dayActivity.type === "draft"
                              ? "drafts"
                              : "no activity"
                        }`}
                        style={{ marginBottom: "2px" }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Selected day details */}
      {selectedDate && selectedActivity && (
        <div className="mt-4 p-5 bg-background border border-border rounded-xl shadow-lg">
          <h2 className="text-lg font-medium mb-3 text-foreground">
            {formatDateString(selectedDate)}
          </h2>
          {selectedActivity.type === "none" ? (
            <p className="text-muted-foreground">No activity on this day</p>
          ) : (
            <div className="space-y-3">
              <p className="font-medium text-foreground flex items-center">
                <span
                  className={
                    selectedActivity.type === "post"
                      ? "text-blue-400 mr-2"
                      : "text-purple-400 mr-2"
                  }
                >
                  •
                </span>
                {selectedActivity.count}{" "}
                {selectedActivity.type === "post" ? "posts" : "drafts"}
              </p>
              <div className="pl-4 border-l-2 border-border">
                {getActivitiesForDate(selectedDate).length === 0 ? (
                  <div className="text-sm py-1.5 text-neutral-500">
                    No activity details for this day.
                  </div>
                ) : getActivitiesForDate(selectedDate).length === 1 ? (
                  <div className="text-sm py-1.5 text-muted-foreground">
                    {(() => {
                      const activity = getActivitiesForDate(selectedDate)[0];
                      if (activity.type === "post") {
                        return "Content was published";
                      } else if (activity.type === "draft") {
                        return "Content was created/edited";
                      } else {
                        return "Activity occurred";
                      }
                    })()}
                  </div>
                ) : (
                  getActivitiesForDate(selectedDate).map((activity, i) => (
                    <div
                      key={activity.id + i}
                      className="text-sm py-1.5 flex flex-col md:flex-row md:items-center md:gap-2"
                    >
                      <div className="flex items-center">
                        <span
                          className={
                            activity.type === "post"
                              ? "text-orange-400"
                              : "text-orange-300"
                          }
                        >
                          {activity.type === "post" ? "Published" : "Edited"}
                        </span>
                        <span className="ml-2 text-muted-foreground">
                          {activity.label}
                        </span>
                        <span className="text-neutral-500 ml-2">
                          {activity.time.getHours() % 12 || 12}:
                          {String(activity.time.getMinutes()).padStart(2, "0")}
                          {activity.time.getHours() >= 12 ? " PM" : " AM"} WAT
                        </span>
                      </div>
                      {activity.createdAt.getTime() !==
                        activity.time.getTime() && (
                        <div className="ml-7 text-xs text-neutral-500">
                          Created: {activity.createdAt.getHours() % 12 || 12}:
                          {String(activity.createdAt.getMinutes()).padStart(
                            2,
                            "0"
                          )}
                          {activity.createdAt.getHours() >= 12 ? " PM" : " AM"}{" "}
                          WAT, {activity.createdAt.getFullYear()}-
                          {String(activity.createdAt.getMonth() + 1).padStart(
                            2,
                            "0"
                          )}
                          -
                          {String(activity.createdAt.getDate()).padStart(
                            2,
                            "0"
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ActivityPage: React.FC = () => {
  const { contents, isLoading } = useDraftStorage();
  const [timeRange, setTimeRange] = useState<
    "month" | "3months" | "6months" | "year"
  >("year");
  const [platformFilter, setPlatformFilter] = useState("");
  const [socialAccountFilter, setSocialAccountFilter] = useState("");
  const [teamFilter, setTeamFilter] = useState("");

  // Helper to get the start date for the selected time range
  const getStartDate = (range: typeof timeRange): Date => {
    const now = new Date();
    switch (range) {
      case "month":
        now.setUTCMonth(now.getUTCMonth() - 1);
        break;
      case "3months":
        now.setUTCMonth(now.getUTCMonth() - 3);
        break;
      case "6months":
        now.setUTCMonth(now.getUTCMonth() - 6);
        break;
      case "year":
      default:
        now.setUTCFullYear(now.getUTCFullYear() - 1);
    }
    return now;
  };

  // Compute activity data from real local storage, counting both created and last activity dates
  const activities = useMemo(() => {
    const startDate = getStartDate(timeRange);
    const activityMap = new Map<
      string,
      { type: ActivityType; count: number }
    >();

    // Helper to add activity for a date
    const addActivity = (dateStr: string, status: DraftStatus) => {
      if (!activityMap.has(dateStr)) {
        const activityType: ActivityType =
          status === "published" ? "post" : "draft";
        activityMap.set(dateStr, { type: activityType, count: 0 });
      }
      const entry = activityMap.get(dateStr)!;
      entry.count += 1;

      // Update type to prioritize published content
      if (status === "published") {
        entry.type = "post";
      }
    };

    // Filter contents based on current filters
    let filteredContents = contents;

    // TODO: Implement platform filter don't delete
    // if (platformFilter) {
    //   filteredContents = filteredContents.filter(
    //     (content) => content.provider === platformFilter
    //   );
    // }

    if (socialAccountFilter) {
      filteredContents = filteredContents.filter(
        (content) => content.socialAccountId === socialAccountFilter
      );
    }

    if (teamFilter && teamFilter !== "all") {
      if (teamFilter === "personal") {
        // Personal content - no teamId or teamId === userId
        filteredContents = filteredContents.filter(
          (content) =>
            !content.teamId || content.teamId === content.socialAccountId
        );
      } else {
        // Specific team
        filteredContents = filteredContents.filter(
          (content) => content.teamId === teamFilter
        );
      }
    }

    // Process filtered contents
    filteredContents.forEach((content) => {
      const createdDate = new Date(content.createdAt);
      const createdKey = createdDate.toISOString().split("T")[0];
      if (createdDate >= startDate) {
        addActivity(createdKey, content.status);
      }

      const lastActivityDate = content.lastSaved
        ? new Date(content.lastSaved)
        : content.updatedAt
          ? new Date(content.updatedAt)
          : createdDate;
      const lastActivityKey = lastActivityDate.toISOString().split("T")[0];
      if (lastActivityDate >= startDate && lastActivityKey !== createdKey) {
        addActivity(lastActivityKey, content.status);
      }
    });

    // Convert to ActivityData[]
    return Array.from(activityMap.entries()).map(
      ([date, { type, count }]) =>
        ({
          date,
          type,
          count,
        }) as ActivityData
    );
  }, [contents, timeRange, platformFilter, socialAccountFilter, teamFilter]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto max-w-6xl px-4 py-8">
        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        ) : (
          <ActivityCalendar
            activities={activities}
            timeRange={timeRange}
            onTimeRangeChange={(range) => setTimeRange(range)}
            platformFilter={platformFilter}
            socialAccountFilter={socialAccountFilter}
            teamFilter={teamFilter}
            onPlatformFilterChange={setPlatformFilter}
            onSocialAccountFilterChange={setSocialAccountFilter}
            onTeamFilterChange={setTeamFilter}
          />
        )}
      </div>
    </div>
  );
};

export default ActivityPage;
