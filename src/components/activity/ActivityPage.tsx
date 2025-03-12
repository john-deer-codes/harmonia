// src/components/activity/ActivityPage.tsx
"use client";
import React, { useState, useMemo, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Filter,
  BarChart3,
} from "lucide-react";
import { cn } from "@/utils/ts-merge";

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

// Mock data generator function unchanged
const generateMockData = (
  timeRange: "month" | "3months" | "6months" | "year"
): ActivityData[] => {
  const data: ActivityData[] = [];

  // Create a date object for WAT (GMT+1)
  const now = new Date();
  const watNow = convertToWAT(now);

  // Calculate the start date based on timeRange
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

  // Generate some consistent patterns throughout the time range
  const daysBetween = Math.floor(
    (watNow.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  const interval = Math.max(Math.floor(daysBetween / 15), 1); // Aim for roughly 15 activity points

  // Add 6 drafts from two days ago
  const recentDay = new Date(watNow);
  recentDay.setUTCDate(watNow.getUTCDate() - 2);
  const recentDayKey = getWATDateString(recentDay);

  data.push({
    date: recentDayKey,
    type: "draft",
    count: 6,
  });

  // Spread some posts and drafts throughout the time range
  for (let i = 0; i < daysBetween; i += interval) {
    const date = new Date(startDate);
    date.setUTCDate(startDate.getUTCDate() + i);
    const dateKey = getWATDateString(date);

    // Alternate between posts and drafts
    if (i % (interval * 2) === 0) {
      data.push({
        date: dateKey,
        type: "post",
        count: Math.floor(Math.random() * 5) + 1, // 1-5 posts
      });
    } else {
      data.push({
        date: dateKey,
        type: "draft",
        count: Math.floor(Math.random() * 4) + 1, // 1-4 drafts
      });
    }
  }

  // Add some activity at the start of the current month
  const firstOfMonth = createWATDate(
    watNow.getUTCFullYear(),
    watNow.getUTCMonth(),
    1
  );
  const firstOfMonthKey = getWATDateString(firstOfMonth);

  data.push({
    date: firstOfMonthKey,
    type: "post",
    count: 5,
  });

  // Add more drafts at end of previous month
  const prevMonth = createWATDate(
    watNow.getUTCMonth() === 0
      ? watNow.getUTCFullYear() - 1
      : watNow.getUTCFullYear(),
    watNow.getUTCMonth() === 0 ? 11 : watNow.getUTCMonth() - 1,
    28
  );
  const prevMonthKey = getWATDateString(prevMonth);

  data.push({
    date: prevMonthKey,
    type: "draft",
    count: 4,
  });

  return data;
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
  // Special highlight for today regardless of activity
  if (activity.isToday) {
    // If there's actual activity, use a bordered version of that activity's color
    if (activity.type === "post") {
      const intensity = Math.min(Math.ceil((activity.count / maxCount) * 4), 4);
      switch (intensity) {
        case 1:
          return "bg-blue-900/30 ring-2 ring-blue-400";
        case 2:
          return "bg-blue-800/40 ring-2 ring-blue-400";
        case 3:
          return "bg-blue-700/50 ring-2 ring-blue-400";
        case 4:
          return "bg-blue-600/60 ring-2 ring-blue-400";
        default:
          return "bg-neutral-800 ring-2 ring-blue-400";
      }
    } else if (activity.type === "draft") {
      const intensity = Math.min(Math.ceil((activity.count / maxCount) * 4), 4);
      switch (intensity) {
        case 1:
          return "bg-purple-900/30 ring-2 ring-blue-400";
        case 2:
          return "bg-purple-800/40 ring-2 ring-blue-400";
        case 3:
          return "bg-purple-700/50 ring-2 ring-blue-400";
        case 4:
          return "bg-purple-600/60 ring-2 ring-blue-400";
        default:
          return "bg-neutral-800 ring-2 ring-blue-400";
      }
    } else {
      // Today with no activity - use blue outline with dark bg
      return "bg-neutral-800 ring-2 ring-blue-400";
    }
  }

  // Normal cells (not today)
  if (activity.type === "none" || activity.count === 0) return "bg-neutral-800";

  // Make sure we don't divide by zero
  const safeMaxCount = maxCount === 0 ? 1 : maxCount;
  const intensity = Math.min(Math.ceil((activity.count / safeMaxCount) * 4), 4);

  if (activity.type === "post") {
    switch (intensity) {
      case 1:
        return "bg-blue-900/30";
      case 2:
        return "bg-blue-800/40";
      case 3:
        return "bg-blue-700/50";
      case 4:
        return "bg-blue-600/60";
      default:
        return "bg-neutral-800";
    }
  } else {
    // draft
    switch (intensity) {
      case 1:
        return "bg-purple-900/30";
      case 2:
        return "bg-purple-800/40";
      case 3:
        return "bg-purple-700/50";
      case 4:
        return "bg-purple-600/60";
      default:
        return "bg-neutral-800";
    }
  }
};

const ActivityCalendar: React.FC<ActivityCalendarProps> = ({
  activities,
  className,
  onTimeRangeChange,
  timeRange,
}) => {
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [activityFilter, setActivityFilter] = useState<
    "all" | "posts" | "drafts"
  >("all");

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

  // Get total posts, drafts, and active days
  const { totalPosts, totalDrafts, activeDays } = useMemo(() => {
    const posts = activities
      .filter((a) => a.type === "post")
      .reduce((total, a) => total + a.count, 0);

    const drafts = activities
      .filter((a) => a.type === "draft")
      .reduce((total, a) => total + a.count, 0);

    // Count unique days with activity
    const days = new Set<string>();
    activities.forEach((a) => {
      if (a.type !== "none" && a.count > 0) {
        days.add(a.date);
      }
    });

    return {
      totalPosts: posts,
      totalDrafts: drafts,
      activeDays: days.size,
    };
  }, [activities]);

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

  // Selected activity details
  const selectedActivity = useMemo(() => {
    if (!selectedDate) return null;

    // Convert to WAT date string
    const dateString = getWATDateString(selectedDate);

    // Find all activities for this date
    const matchingActivities = activities.filter((a) => a.date === dateString);

    // If no activities, return placeholder
    if (matchingActivities.length === 0) {
      return {
        date: dateString,
        type: "none" as ActivityType,
        count: 0,
      };
    }

    // Combine activities of same type, prioritizing posts over drafts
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
        <h1 className="text-2xl font-bold text-white flex items-center">
          <Calendar className="h-6 w-6 mr-2 text-blue-400" />
          Activity Calendar{" "}
          <span className="text-blue-400 ml-2">(WAT/GMT+1)</span>
        </h1>

        <div className="flex flex-wrap gap-2">
          <select
            className="px-3 py-2 rounded-full border border-neutral-700 bg-black text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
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
            className="px-3 py-2 rounded-full border border-neutral-700 bg-black text-neutral-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value as any)}
          >
            <option value="all">All Activity</option>
            <option value="posts">Posts Only</option>
            <option value="drafts">Drafts Only</option>
          </select>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-black border border-neutral-800 rounded-xl shadow">
          <h2 className="text-sm font-medium text-neutral-400 mb-1">
            Total Posts
          </h2>
          <p className="text-2xl font-bold text-white flex items-center">
            <span className="text-blue-400 mr-2">•</span>
            {totalPosts}
          </p>
        </div>

        <div className="p-4 bg-black border border-neutral-800 rounded-xl shadow">
          <h2 className="text-sm font-medium text-neutral-400 mb-1">
            Total Drafts
          </h2>
          <p className="text-2xl font-bold text-white flex items-center">
            <span className="text-purple-400 mr-2">•</span>
            {totalDrafts}
          </p>
        </div>

        <div className="p-4 bg-black border border-neutral-800 rounded-xl shadow">
          <h2 className="text-sm font-medium text-neutral-400 mb-1">
            Active Days
          </h2>
          <p className="text-2xl font-bold text-white flex items-center">
            <span className="text-green-400 mr-2">•</span>
            {activeDays}
          </p>
        </div>

        <div className="p-4 bg-black border border-neutral-800 rounded-xl shadow">
          <h2 className="text-sm font-medium text-neutral-400 mb-1">
            Current Streak
          </h2>
          <p className="text-2xl font-bold text-white flex items-center">
            <span className="text-orange-400 mr-2">•</span>
            {currentStreak} days
          </p>
        </div>
      </div>

      {/* Calendar container */}
      <div className="bg-black border border-neutral-800 rounded-xl shadow-lg p-6">
        {/* Legend */}
        <div className="flex items-center gap-3 text-sm flex-wrap mb-4">
          <div className="flex items-center">
            <span className="text-neutral-400 mr-2">Less</span>
            <div className="w-3 h-3 rounded-sm bg-neutral-800"></div>
            <div className="w-3 h-3 rounded-sm bg-blue-900/30"></div>
            <div className="w-3 h-3 rounded-sm bg-blue-800/40"></div>
            <div className="w-3 h-3 rounded-sm bg-blue-700/50"></div>
            <div className="w-3 h-3 rounded-sm bg-blue-600/60"></div>
            <span className="text-neutral-400 ml-2">More</span>
          </div>

          <div className="ml-4 flex items-center">
            <div className="w-3 h-3 rounded-sm bg-purple-700/50 mr-1"></div>
            <span className="text-neutral-400">Drafts</span>
          </div>

          <div className="ml-2 flex items-center">
            <div className="w-3 h-3 rounded-sm bg-blue-700/50 mr-1"></div>
            <span className="text-neutral-400">Posts</span>
          </div>

          <div className="ml-2 flex items-center">
            <div className="w-3 h-3 rounded-sm bg-neutral-800 ring-2 ring-blue-400 mr-1"></div>
            <span className="text-neutral-400">Today</span>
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
                  className="text-xs text-neutral-400 absolute whitespace-nowrap"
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
                  className="h-4 text-xs text-neutral-400 flex items-center"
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
                    // Each day corresponds to a specific row (day of week)
                    const dayOfWeek = dayIndex;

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
        <div className="mt-4 p-5 bg-black border border-neutral-800 rounded-xl shadow-lg">
          <h2 className="text-lg font-medium mb-3 text-white">
            {formatDateString(selectedDate)}
          </h2>
          {selectedActivity.type === "none" ? (
            <p className="text-neutral-400">No activity on this day</p>
          ) : (
            <div className="space-y-3">
              <p className="font-medium text-white flex items-center">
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

              <div className="pl-4 border-l-2 border-neutral-800">
                {Array.from({
                  length: Math.min(selectedActivity.count, 10),
                }).map((_, i) => {
                  // Generate realistic timestamps spread throughout the day
                  const timestamp = new Date(selectedDate);
                  // Spread activities between 8 AM and 8 PM
                  const hour =
                    8 + Math.floor((i / selectedActivity.count) * 12);
                  const minute = Math.floor(Math.random() * 60);
                  timestamp.setUTCHours(hour, minute);

                  return (
                    <div key={i} className="text-sm py-1.5">
                      {selectedActivity.type === "post" ? (
                        <span className="text-blue-400">Posted a tweet</span>
                      ) : (
                        <span className="text-purple-400">Edited a draft</span>
                      )}
                      <span className="text-neutral-500 ml-2">
                        {timestamp.getUTCHours() % 12 || 12}:
                        {String(timestamp.getUTCMinutes()).padStart(2, "0")}
                        {timestamp.getUTCHours() >= 12 ? " PM" : " AM"} WAT
                      </span>
                    </div>
                  );
                })}

                {/* Show a "more" indicator if there are many activities */}
                {selectedActivity.count > 10 && (
                  <div className="text-sm py-1.5 text-neutral-500">
                    + {selectedActivity.count - 10} more{" "}
                    {selectedActivity.type === "post" ? "posts" : "drafts"}
                  </div>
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
  const [activities, setActivities] = useState<ActivityData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<
    "month" | "3months" | "6months" | "year"
  >("year");

  useEffect(() => {
    const fetchActivityData = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(`/api/activity?timeRange=${timeRange}`);

        if (!response.ok) {
          throw new Error(
            `Failed to fetch activity data: ${response.statusText}`
          );
        }

        const data = await response.json();
        setActivities(data.activities || []);
      } catch (err) {
        console.error("Error fetching activity data:", err);
        setError(err instanceof Error ? err.message : "Unknown error occurred");
        // Fall back to mock data for demo purposes
        setActivities(generateMockData(timeRange));
      } finally {
        setLoading(false);
      }
    };

    fetchActivityData();
  }, [timeRange]);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto max-w-6xl px-4 py-8">
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        ) : error ? (
          <div className="bg-black border border-red-500 rounded-xl px-5 py-4 text-white">
            <div className="flex items-center mb-2">
              <div className="w-3 h-3 bg-red-500 rounded-full mr-2"></div>
              <p className="font-medium text-red-400">
                Error loading activity data
              </p>
            </div>
            <p className="text-neutral-400 text-sm mb-1">{error}</p>
            <p className="text-neutral-400 text-sm">
              Showing mock data instead.
            </p>
          </div>
        ) : (
          <ActivityCalendar
            activities={activities}
            timeRange={timeRange}
            onTimeRangeChange={(range) => setTimeRange(range)}
          />
        )}
      </div>
    </div>
  );
};

export default ActivityPage;
