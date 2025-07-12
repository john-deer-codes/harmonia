// hooks/useAnalytics.ts - Custom hook for analytics data
import { useState, useEffect } from "react";
import {
  AnalyticsOverview,
  PostAnalytics,
  ChartDataPoint,
} from "../types/analytics";
import {
  generateMockFollowersData,
  generateMockImpressionsData,
} from "../components/AnalyticsDashboard";

// Grouping utility
export function groupDataBy(
  data: ChartDataPoint[],
  grouping: string
): ChartDataPoint[] {
  if (grouping === "daily") return data;
  if (grouping === "weekly") {
    const result: ChartDataPoint[] = [];
    for (let i = 0; i < data.length; i += 7) {
      const group = data.slice(i, i + 7);
      if (group.length === 0) continue;
      const avg = group.reduce((sum, d) => sum + d.value, 0) / group.length;
      result.push({
        date: group[0].date,
        value: +avg.toFixed(2),
      });
    }
    return result;
  }
  if (grouping === "monthly") {
    const monthMap: { [month: string]: { sum: number; count: number } } = {};
    data.forEach((d) => {
      const month = d.date.slice(0, 7); // 'YYYY-MM'
      if (!monthMap[month]) monthMap[month] = { sum: 0, count: 0 };
      monthMap[month].sum += d.value;
      monthMap[month].count += 1;
    });
    return Object.entries(monthMap).map(([month, { sum, count }]) => ({
      date: month + "-01",
      value: +(sum / count).toFixed(2),
    }));
  }
  return data;
}

export interface AnalyticsFilters {
  platform: string;
  socialAccount: string;
  team: string;
  scope: string;
  campaign: string;
  auction: string;
  timeRange: string;
  grouping: string;
}

export const useAnalytics = (filters: AnalyticsFilters) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overviewData, setOverviewData] = useState<AnalyticsOverview | null>(
    null
  );
  const [postsData, setPostsData] = useState<PostAnalytics[]>([]);
  const [followersData, setFollowersData] = useState<ChartDataPoint[]>([]);
  const [impressionsData, setImpressionsData] = useState<ChartDataPoint[]>([]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      // Replace with your actual API calls
      const [overview, posts, followers, impressions] = await Promise.all([
        fetchOverviewData(filters),
        fetchPostsData(filters),
        fetchFollowersData(filters),
        fetchImpressionsData(filters),
      ]);

      setOverviewData(overview);
      setPostsData(posts);
      setFollowersData(followers);
      setImpressionsData(impressions);
    } catch (err) {
      setError("Failed to fetch analytics data");
      console.error("Analytics fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filters.platform,
    filters.socialAccount,
    filters.team,
    filters.scope,
    filters.campaign,
    filters.auction,
    filters.timeRange,
    filters.grouping,
  ]);

  return {
    loading,
    error,
    overviewData,
    postsData,
    followersData,
    impressionsData,
    refetch: fetchAnalytics,
  };
};

export const getDaysForTimeRange = (timeRange: string): number => {
  switch (timeRange) {
    case "7days":
      return 7;
    case "14days":
      return 14;
    case "1month":
      return 30;
    case "3months":
      return 90;
    case "6months":
      return 180;
    case "1year":
      return 365;
    default:
      return 30;
  }
};

// Mock API functions - replace with your actual API calls
const fetchOverviewData = async (
  filters: AnalyticsFilters
): Promise<AnalyticsOverview> => {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  const days = getDaysForTimeRange(filters.timeRange);
  // Posts
  // For demo, just count posts in the period (no real filtering by platform, etc.)
  // In real use, filter posts by all filters
  const posts = days; // Demo: 1 post per day
  const prevPosts = days; // Demo: same as current
  // Impressions
  const rawImpressions = generateMockImpressionsData(days * 2);
  const groupedImpressions = groupDataBy(
    rawImpressions.slice(days),
    filters.grouping
  );
  const groupedImpressionsPrev = groupDataBy(
    rawImpressions.slice(0, days),
    filters.grouping
  );
  const impressions = groupedImpressions.reduce((sum, d) => sum + d.value, 0);
  const prevImpressions = groupedImpressionsPrev.reduce(
    (sum, d) => sum + d.value,
    0
  );
  // Followers
  const rawFollowers = generateMockFollowersData(days * 2);
  const groupedFollowers = groupDataBy(
    rawFollowers.slice(days),
    filters.grouping
  );
  const groupedFollowersPrev = groupDataBy(
    rawFollowers.slice(0, days),
    filters.grouping
  );
  const followers =
    groupedFollowers.length > 0
      ? groupedFollowers[groupedFollowers.length - 1].value
      : 0;
  const prevFollowers =
    groupedFollowersPrev.length > 0
      ? groupedFollowersPrev[groupedFollowersPrev.length - 1].value
      : 0;
  // Profile Clicks (demo: 10% of impressions)
  const profileClicks = Math.round(impressions * 0.1);
  const prevProfileClicks = Math.round(prevImpressions * 0.1);
  // Changes
  const postsChange = prevPosts ? ((posts - prevPosts) / prevPosts) * 100 : 0;
  const impressionsChange = prevImpressions
    ? ((impressions - prevImpressions) / prevImpressions) * 100
    : 0;
  const profileClicksChange = prevProfileClicks
    ? ((profileClicks - prevProfileClicks) / prevProfileClicks) * 100
    : 0;
  const followersChange = prevFollowers
    ? ((followers - prevFollowers) / prevFollowers) * 100
    : 0;
  return {
    posts,
    postsChange,
    impressions,
    impressionsChange,
    profileClicks,
    profileClicksChange,
    followers,
    followersChange,
  };
};

const fetchPostsData = async (
  filters: AnalyticsFilters
): Promise<PostAnalytics[]> => {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const allPosts: PostAnalytics[] = [
    {
      id: "1",
      content:
        "Hideo Kojima tweeting pastéis de nata is making my brain short circuit.",
      date: "2025-07-09",
      comments: 1,
      retweets: 0,
      likes: 5,
      bookmarks: 0,
      quotes: 0,
      views: 1000,
      replies: 0,
      shares: 0,
      engagementRate: 0.6,
    },
    {
      id: "2",
      content: "Great x.com/iupdate/status...",
      date: "2025-07-07",
      comments: 0,
      retweets: 0,
      likes: 4,
      bookmarks: 1,
      quotes: 0,
      views: 1100,
      replies: 2,
      shares: 0,
      engagementRate: 0.6,
    },
    {
      id: "3",
      content:
        "@levelsio if you need a dedicated monitor for your flight sim, this could be a great",
      date: "2025-07-04",
      comments: 0,
      retweets: 0,
      likes: 0,
      bookmarks: 0,
      quotes: 0,
      views: 453,
      replies: 3,
      shares: 0,
      engagementRate: 0.7,
    },
    {
      id: "4",
      content: "I'm selling my ultra wide gaming monitor, LG 45GS95QE-B.",
      date: "2025-07-04",
      comments: 1,
      retweets: 0,
      likes: 2,
      bookmarks: 1,
      quotes: 0,
      views: 762,
      replies: 4,
      shares: 0,
      engagementRate: 1.0,
    },
    {
      id: "5",
      content: "AI filmmaking is getting more impressive every day.",
      date: "2025-07-04",
      comments: 0,
      retweets: 0,
      likes: 4,
      bookmarks: 3,
      quotes: 1,
      views: 2100,
      replies: 1,
      shares: 0,
      engagementRate: 0.4,
    },
    // Additional demo posts for scrollability
    {
      id: "6",
      content: "Just launched a new project on Solana! 🚀",
      date: "2025-07-03",
      comments: 2,
      retweets: 1,
      likes: 10,
      bookmarks: 0,
      quotes: 0,
      views: 1500,
      replies: 1,
      shares: 1,
      engagementRate: 1.2,
    },
    {
      id: "7",
      content: "Check out my latest blog post on AI trends in 2025.",
      date: "2025-07-02",
      comments: 0,
      retweets: 2,
      likes: 7,
      bookmarks: 2,
      quotes: 0,
      views: 900,
      replies: 0,
      shares: 0,
      engagementRate: 0.8,
    },
    {
      id: "8",
      content: "Attending the Web3 conference in Lisbon!",
      date: "2025-07-01",
      comments: 1,
      retweets: 0,
      likes: 3,
      bookmarks: 0,
      quotes: 0,
      views: 600,
      replies: 0,
      shares: 0,
      engagementRate: 0.5,
    },
    {
      id: "9",
      content: "Exploring new DeFi protocols this week.",
      date: "2025-06-30",
      comments: 0,
      retweets: 1,
      likes: 2,
      bookmarks: 0,
      quotes: 0,
      views: 400,
      replies: 0,
      shares: 0,
      engagementRate: 0.3,
    },
    {
      id: "10",
      content: "Thanks for 10k followers! 🎉",
      date: "2025-06-29",
      comments: 3,
      retweets: 2,
      likes: 20,
      bookmarks: 5,
      quotes: 1,
      views: 2500,
      replies: 2,
      shares: 2,
      engagementRate: 2.0,
    },
    {
      id: "11",
      content: "Learning Rust for Solana development.",
      date: "2025-06-28",
      comments: 0,
      retweets: 0,
      likes: 1,
      bookmarks: 0,
      quotes: 0,
      views: 200,
      replies: 0,
      shares: 0,
      engagementRate: 0.1,
    },
    {
      id: "12",
      content: "What are your favorite crypto podcasts?",
      date: "2025-06-27",
      comments: 2,
      retweets: 0,
      likes: 3,
      bookmarks: 0,
      quotes: 0,
      views: 350,
      replies: 1,
      shares: 0,
      engagementRate: 0.4,
    },
    {
      id: "13",
      content: "Trying out a new productivity app today.",
      date: "2025-06-26",
      comments: 0,
      retweets: 0,
      likes: 2,
      bookmarks: 0,
      quotes: 0,
      views: 180,
      replies: 0,
      shares: 0,
      engagementRate: 0.2,
    },
    {
      id: "14",
      content: "Weekly update: shipped 3 new features!",
      date: "2025-06-25",
      comments: 1,
      retweets: 1,
      likes: 5,
      bookmarks: 1,
      quotes: 0,
      views: 800,
      replies: 1,
      shares: 1,
      engagementRate: 1.0,
    },
    {
      id: "15",
      content: "Looking for feedback on my new dApp.",
      date: "2025-06-24",
      comments: 0,
      retweets: 0,
      likes: 3,
      bookmarks: 0,
      quotes: 0,
      views: 300,
      replies: 0,
      shares: 0,
      engagementRate: 0.3,
    },
  ];
  // Demo filtering: filter by platform, socialAccount, scope
  let filtered = allPosts;
  if (filters.platform && filters.platform !== "") {
    filtered = filtered.filter((p) =>
      p.content.toLowerCase().includes(filters.platform)
    );
  }
  if (filters.socialAccount && filters.socialAccount !== "") {
    filtered = filtered.filter((p) =>
      p.content.toLowerCase().includes(filters.socialAccount)
    );
  }
  if (filters.scope && filters.scope !== "all") {
    filtered = filtered.slice(0, 5); // Just a demo: show fewer posts for non-all scopes
  }
  return filtered;
};

const fetchFollowersData = async (
  filters: AnalyticsFilters
): Promise<ChartDataPoint[]> => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  const days = getDaysForTimeRange(filters.timeRange);
  const raw = generateMockFollowersData(days);
  return groupDataBy(raw, filters.grouping);
};

const fetchImpressionsData = async (
  filters: AnalyticsFilters
): Promise<ChartDataPoint[]> => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  const days = getDaysForTimeRange(filters.timeRange);
  const raw = generateMockImpressionsData(days);
  return groupDataBy(raw, filters.grouping);
};
