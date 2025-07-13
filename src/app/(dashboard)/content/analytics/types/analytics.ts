// types/analytics.ts
export interface AnalyticsOverview {
  posts: number;
  postsChange: number;
  impressions: number;
  impressionsChange: number;
  profileClicks: number;
  profileClicksChange: number;
  followers: number;
  followersChange: number;
}

export interface PostAnalytics {
  id: string;
  content: string;
  url?: string;
  date: string;
  comments: number;
  retweets: number;
  likes: number;
  bookmarks: number;
  quotes: number;
  views: number;
  replies: number;
  shares: number;
  engagementRate: number;
  // Add any other fields from the backend if needed
}

export interface ChartDataPoint {
  date: string;
  value: number;
}

export interface TimeRange {
  label: string;
  value: string;
  active: boolean;
}
