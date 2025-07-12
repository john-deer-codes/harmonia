// pages/index.tsx or components/AnalyticsDashboard.tsx
import React, { useState } from "react";
import AnalyticsOverviewComp from "./AnalyticsOverview";
import FollowersGraph from "./FollowersGraph";
import ImpressionsGraph from "./ImpressionsGraph";
import PostAnalyticsComp from "./PostAnalytics";
import {
  AnalyticsOverview as AnalyticsOverviewType,
  PostAnalytics as PostAnalyticsType,
  ChartDataPoint,
  TimeRange,
} from "../types/analytics";

const AnalyticsDashboard: React.FC = () => {
  const [followersTimeRange, setFollowersTimeRange] = useState("1month");
  const [impressionsTimeRange, setImpressionsTimeRange] = useState("1month");

  // Mock data - replace with your actual data
  const overviewData: AnalyticsOverviewType = {
    posts: 14,
    postsChange: 367,
    impressions: 18110,
    impressionsChange: 243,
    profileClicks: 92,
    profileClicksChange: 80.4,
    followers: 31740,
    followersChange: 2.9,
  };

  const timeRanges: TimeRange[] = [
    { label: "7 days", value: "7days", active: false },
    { label: "14 days", value: "14days", active: false },
    { label: "1 month", value: "1month", active: true },
    { label: "3 months", value: "3months", active: false },
    { label: "6 months", value: "6months", active: false },
    { label: "1 year", value: "1year", active: false },
  ];

  const followersData: ChartDataPoint[] = [
    { date: "2024-12-29", value: 31000 },
    { date: "2024-12-30", value: 31050 },
    { date: "2024-12-31", value: 31100 },
    { date: "2025-01-01", value: 31150 },
    { date: "2025-01-02", value: 31200 },
    { date: "2025-01-03", value: 31250 },
    { date: "2025-01-04", value: 31300 },
    { date: "2025-01-05", value: 31350 },
    { date: "2025-01-06", value: 31400 },
    { date: "2025-01-07", value: 31450 },
    { date: "2025-01-08", value: 31500 },
    { date: "2025-01-09", value: 31550 },
    { date: "2025-01-10", value: 31600 },
    { date: "2025-01-11", value: 31650 },
    { date: "2025-01-12", value: 31700 },
    { date: "2025-01-13", value: 31740 },
  ];

  const impressionsData: ChartDataPoint[] = [
    { date: "2024-12-29", value: 500 },
    { date: "2024-12-30", value: 600 },
    { date: "2024-12-31", value: 800 },
    { date: "2025-01-01", value: 450 },
    { date: "2025-01-02", value: 300 },
    { date: "2025-01-03", value: 200 },
    { date: "2025-01-04", value: 750 },
    { date: "2025-01-05", value: 600 },
    { date: "2025-01-06", value: 550 },
    { date: "2025-01-07", value: 900 },
    { date: "2025-01-08", value: 400 },
    { date: "2025-01-09", value: 650 },
    { date: "2025-01-10", value: 1200 },
    { date: "2025-01-11", value: 300 },
    { date: "2025-01-12", value: 800 },
    { date: "2025-01-13", value: 950 },
  ];

  const postsData: PostAnalyticsType[] = [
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
  ];

  const handleFollowersTimeRangeChange = (range: string) => {
    setFollowersTimeRange(range);
    // Update timeRanges active state and fetch new data
  };

  const handleImpressionsTimeRangeChange = (range: string) => {
    setImpressionsTimeRange(range);
    // Update timeRanges active state and fetch new data
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">
            Analytics Dashboard
          </h1>
          <p className="text-gray-600">Monitor your social media performance</p>
          // pages/index.tsx or components/AnalyticsDashboard.tsx (continued)
        </div>

        {/* Analytics Overview */}
        <AnalyticsOverviewComp data={overviewData} />

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <FollowersGraph
            data={followersData}
            totalFollowers={31740}
            followersChange={891}
            timeRanges={timeRanges.map((range) => ({
              ...range,
              active: range.value === followersTimeRange,
            }))}
            onTimeRangeChange={handleFollowersTimeRangeChange}
          />

          <ImpressionsGraph
            data={impressionsData}
            totalImpressions={18106}
            impressionsChange={243}
            timeRanges={timeRanges.map((range) => ({
              ...range,
              active: range.value === impressionsTimeRange,
            }))}
            onTimeRangeChange={handleImpressionsTimeRangeChange}
          />
        </div>

        {/* Post Analytics */}
        <PostAnalyticsComp posts={postsData} />
      </div>
    </div>
  );
};

export default AnalyticsDashboard;

// utils/mockData.ts - For better organization of sample data
export const generateMockFollowersData = (days: number): ChartDataPoint[] => {
  const data: ChartDataPoint[] = [];
  const baseFollowers = 31000;
  const today = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);

    // Generate realistic follower growth
    const growth = Math.floor(Math.random() * 50) + 10;
    const followers = baseFollowers + (days - i) * growth;

    data.push({
      date: date.toISOString().split("T")[0],
      value: followers,
    });
  }

  return data;
};

export const generateMockImpressionsData = (days: number): ChartDataPoint[] => {
  const data: ChartDataPoint[] = [];
  const today = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);

    // Generate realistic impressions data with more variance
    const impressions = Math.floor(Math.random() * 1000) + 200;

    data.push({
      date: date.toISOString().split("T")[0],
      value: impressions,
    });
  }

  return data;
};

export const generateMockEngagementRateData = (
  days: number
): ChartDataPoint[] => {
  const data: ChartDataPoint[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    // Simulate engagement rate between 0.2% and 2.5%
    const engagementRate = +(Math.random() * 2.3 + 0.2).toFixed(2);
    data.push({
      date: date.toISOString().split("T")[0],
      value: engagementRate,
    });
  }
  return data;
};

export const generateMockProfileConversionRateData = (
  days: number
): ChartDataPoint[] => {
  const data: ChartDataPoint[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    // Simulate conversion rate between 0.5% and 5%
    const conversionRate = +(Math.random() * 4.5 + 0.5).toFixed(2);
    data.push({
      date: date.toISOString().split("T")[0],
      value: conversionRate,
    });
  }
  return data;
};
