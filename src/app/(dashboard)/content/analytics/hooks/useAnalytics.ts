// hooks/useAnalytics.ts - Custom hook for analytics data
import { useState, useEffect } from "react";
import {
  AnalyticsOverview,
  PostAnalytics,
  ChartDataPoint,
} from "../types/analytics";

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
      setError(null);
      // Build query params from filters
      const params = new URLSearchParams();
      if (filters.platform) params.set("platform", filters.platform);
      if (filters.socialAccount)
        params.set("socialAccount", filters.socialAccount);
      if (filters.team) params.set("team", filters.team);
      if (filters.scope && filters.scope !== "all")
        params.set("scope", filters.scope);
      if (filters.campaign) params.set("campaign", filters.campaign);
      // For auctions, send slotId
      if (filters.auction) params.set("slotId", filters.auction);
      if (filters.timeRange) params.set("timeRange", filters.timeRange);
      if (filters.grouping) params.set("grouping", filters.grouping);
      // Pagination can be added if needed
      const res = await fetch(`/api/content/analytics?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch analytics data");
      const result = await res.json();
      // Map backend response to frontend state
      // result.data is an array of { draft, metrics }
      const posts: PostAnalytics[] = result.data.map((item: any) => ({
        id: item.draft.id,
        content: item.draft.content?.[0]?.content || "",
        date: item.draft.scheduledFor || item.draft.createdAt,
        comments: item.metrics.metricsData?.comments || 0,
        retweets: item.metrics.metricsData?.retweets || 0,
        likes: item.metrics.metricsData?.likes || 0,
        bookmarks: item.metrics.metricsData?.bookmarks || 0,
        quotes: item.metrics.metricsData?.quotes || 0,
        views: item.metrics.metricsData?.views || 0,
        replies: item.metrics.metricsData?.replies || 0,
        shares: item.metrics.metricsData?.shares || 0,
        engagementRate: item.metrics.engagementRate || 0,
      }));
      setPostsData(posts);
      // Overview: aggregate from posts/metrics
      const totalPosts = posts.length;
      const totalImpressions = posts.reduce(
        (sum, p) => sum + (p.views || 0),
        0
      );
      const totalLikes = posts.reduce((sum, p) => sum + (p.likes || 0), 0);
      const totalFollowers = 0; // Not available in metrics, set to 0 or fetch separately if needed
      setOverviewData({
        posts: totalPosts,
        postsChange: 0, // Not available, set to 0 or compute if you have previous data
        impressions: totalImpressions,
        impressionsChange: 0, // Not available, set to 0 or compute if you have previous data
        profileClicks: 0, // Not available, set to 0 or fetch separately
        profileClicksChange: 0, // Not available
        followers: totalFollowers,
        followersChange: 0, // Not available
      });
      // Followers and impressions graph data (not available, set empty or fetch separately)
      setFollowersData([]);
      setImpressionsData([]);
    } catch (err) {
      setError("Failed to fetch analytics data");
      setOverviewData(null);
      setPostsData([]);
      setFollowersData([]);
      setImpressionsData([]);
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
