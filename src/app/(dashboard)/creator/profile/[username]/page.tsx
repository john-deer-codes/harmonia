"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import * as d3 from "d3";
import {
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  Play,
  Clock,
  Users,
  Repeat,
  Link,
  TrendingUp,
  Info,
  Award,
  ExternalLink,
  BarChart2,
  Loader2,
} from "lucide-react";

// Types for video metrics
interface VideoMetrics {
  total_videos: number;
  playback_0_count: number;
  playback_25_count: number;
  playback_50_count: number;
  playback_75_count: number;
  playback_100_count: number;
  avg_view_count: number;
  avg_completion_rate: number;
  quartile_rates: {
    q1: number;
    q2: number;
    q3: number;
    q4: number;
  };
}

// Types for consistency metrics
interface ConsistencyMetrics {
  posting_frequency: string;
  engagement_volatility: string;
  content_diversity: string;
  time_between_posts: string;
  posting_schedule_adherence: string;
}

// Types for monetization estimates
interface MonetizationEstimates {
  sponsored_post: string;
  monthly_potential: string;
  per_video: string;
  monetization_tier: string;
}

// Types for tweet metrics
interface TweetMetrics {
  impression_count: number;
  like_count: number;
  retweet_count: number;
  reply_count: number;
  url_link_clicks: number;
  user_profile_clicks: number;
  video_metrics: {
    view_count: number;
    playback_100_count: number;
  } | null;
}

// Types for recent tweets
interface RecentTweet {
  id: string;
  text: string;
  date: string;
  hasVideo: boolean;
  metrics: TweetMetrics;
}

// Types for user data
interface UserData {
  username: string;
  displayName: string;
  profileImage: string;
  totalTweets: number;
  timeframe: string;
  attentionScore: number;
  metrics: {
    reach_score: number;
    engagement_score: number;
    influence_score: number;
    conversion_score: number;
    loyalty_score: number;
    consistency_score: number;
  };
  trend: {
    reach_score: number;
    engagement_score: number;
    influence_score: number;
    conversion_score: number;
    loyalty_score: number;
    consistency_score: number;
  };
  videoMetrics: VideoMetrics;
  consistencyMetrics: ConsistencyMetrics;
  monetizationEstimates: MonetizationEstimates;
  recentTweets: RecentTweet[];
}

// Type for tab ID
type TabId = "overview" | "metrics" | "tweets" | "video" | "monetization";

// Type for tooltip ID
type InfoTooltip = string | null;

// Props for the MetricCard component
interface MetricCardProps {
  metric: keyof UserData["metrics"];
}

// Props for TabButton component
interface TabButtonProps {
  id: TabId;
  label: string;
  icon: React.FC<{ size?: number | string; className?: string }>;
  active: boolean;
  onClick: (id: TabId) => void;
}

// Type for radar chart point
interface RadarChartPoint {
  x: number;
  y: number;
  label: string;
  value: number;
}

const TwitterUserRating: React.FC = () => {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [timeframe, setTimeframe] = useState<number>(30); // 30, 60, or 90 days
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [showInfoTooltip, setShowInfoTooltip] = useState<InfoTooltip>(null);
  const [realUserData, setRealUserData] = useState<any>(null);

  const params = useParams();
  const username = params.username as string;

  // Fetch real user data from database
  const fetchRealUserData = async () => {
    try {
      const response = await fetch(`/api/creators/${username}`);
      if (!response.ok) {
        throw new Error("Creator not found");
      }
      const data = await response.json();
      setRealUserData(data.socialAccount);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load creator");
      setRealUserData(null);
    }
  };

  // This would be replaced with your actual API fetch
  useEffect(() => {
    // First fetch real user data from database
    if (username) {
      fetchRealUserData();
      // Then simulate API data fetching for tweets within the selected timeframe
      fetchUserTweets(timeframe);
    }
  }, [timeframe, username]);

  const fetchUserTweets = (days: number): void => {
    setLoading(true);

    // Mock data - in reality, this would be an API call to fetch tweets
    setTimeout(() => {
      // Generate slightly different metrics based on timeframe
      // to show how metrics might change with different time windows
      const baseMetrics = {
        reach_score: 78,
        engagement_score: 65,
        influence_score: 72,
        conversion_score: 58,
        loyalty_score: 77,
        consistency_score: 83,
      };

      // Adjust metrics slightly based on timeframe to simulate different results
      const timeframeAdjustment = days === 30 ? 1 : days === 60 ? 0.95 : 0.9;

      const adjustedMetrics: Record<string, number> = {};
      Object.keys(baseMetrics).forEach((key) => {
        adjustedMetrics[key] = Math.round(
          baseMetrics[key as keyof typeof baseMetrics] *
            (timeframeAdjustment + (Math.random() * 0.1 - 0.05))
        );
      });

      // Calculate overall attention score (average of all metrics)
      const attentionScore = Math.round(
        Object.values(adjustedMetrics).reduce((a, b) => a + b, 0) /
          Object.keys(adjustedMetrics).length
      );

      // Simulate an aggregation of tweet metrics
      const mockAggregatedData: UserData = {
        username: `@${username}`,
        displayName: username
          .split("_")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" "),
        profileImage: "https://avatar.iran.liara.run/public",
        totalTweets: days === 30 ? 87 : days === 60 ? 176 : 245,
        timeframe: `Last ${days} days`,
        attentionScore: attentionScore,
        metrics: {
          reach_score: adjustedMetrics.reach_score,
          engagement_score: adjustedMetrics.engagement_score,
          influence_score: adjustedMetrics.influence_score,
          conversion_score: adjustedMetrics.conversion_score,
          loyalty_score: adjustedMetrics.loyalty_score,
          consistency_score: adjustedMetrics.consistency_score,
        },
        trend: {
          reach_score: days === 30 ? +5 : days === 60 ? +3 : +1,
          engagement_score: days === 30 ? -2 : days === 60 ? 0 : +1,
          influence_score: days === 30 ? +8 : days === 60 ? +5 : +2,
          conversion_score: days === 30 ? +3 : days === 60 ? +1 : -1,
          loyalty_score: days === 30 ? +6 : days === 60 ? +4 : +2,
          consistency_score: days === 30 ? +1 : days === 60 ? +3 : +4,
        },
        // Video metrics specifically
        videoMetrics: {
          total_videos: days === 30 ? 12 : days === 60 ? 26 : 35,
          playback_0_count: days === 30 ? 4800 : days === 60 ? 9700 : 15200,
          playback_25_count: days === 30 ? 3600 : days === 60 ? 7200 : 11400,
          playback_50_count: days === 30 ? 2900 : days === 60 ? 5800 : 9100,
          playback_75_count: days === 30 ? 2200 : days === 60 ? 4400 : 6900,
          playback_100_count: days === 30 ? 1800 : days === 60 ? 3600 : 5700,
          avg_view_count: days === 30 ? 3240 : days === 60 ? 2980 : 2750,
          avg_completion_rate: days === 30 ? 0.31 : days === 60 ? 0.29 : 0.27,
          quartile_rates: {
            q1: days === 30 ? 0.68 : days === 60 ? 0.65 : 0.63,
            q2: days === 30 ? 0.52 : days === 60 ? 0.49 : 0.48,
            q3: days === 30 ? 0.41 : days === 60 ? 0.38 : 0.36,
            q4: days === 30 ? 0.31 : days === 60 ? 0.29 : 0.27,
          },
        },
        // Consistency metrics
        consistencyMetrics: {
          posting_frequency:
            days === 30
              ? (87 / 30).toFixed(1)
              : days === 60
                ? (176 / 60).toFixed(1)
                : (245 / 90).toFixed(1),
          engagement_volatility:
            days === 30 ? "Low" : days === 60 ? "Low" : "Medium",
          content_diversity:
            days === 30 ? "High" : days === 60 ? "High" : "Medium",
          time_between_posts:
            days === 30 ? "8.3 hours" : days === 60 ? "8.2 hours" : "8.8 hours",
          posting_schedule_adherence:
            days === 30 ? "92%" : days === 60 ? "89%" : "85%",
        },
        // Monetization estimates
        monetizationEstimates: {
          sponsored_post: "$347",
          monthly_potential: "$1,250",
          per_video: "$520",
          monetization_tier: "Premium",
        },
        // Recent tweets with their individual metrics
        recentTweets: Array(5)
          .fill(null)
          .map((_, i) => ({
            id: `tweet-${i + 1}`,
            text: `Example tweet ${i + 1} with some text content that might be longer and need to be truncated...`,
            date: new Date(Date.now() - i * 86400000).toLocaleDateString(),
            hasVideo: i % 3 === 0,
            metrics: {
              impression_count: Math.floor(Math.random() * 5000) + 1000,
              like_count: Math.floor(Math.random() * 200) + 10,
              retweet_count: Math.floor(Math.random() * 50) + 5,
              reply_count: Math.floor(Math.random() * 30) + 2,
              url_link_clicks: Math.floor(Math.random() * 100) + 10,
              user_profile_clicks: Math.floor(Math.random() * 40) + 5,
              video_metrics:
                i % 3 === 0
                  ? {
                      view_count: Math.floor(Math.random() * 1000) + 500,
                      playback_100_count: Math.floor(Math.random() * 400) + 100,
                    }
                  : null,
            },
          })),
      };

      setUserData(mockAggregatedData);
      setLoading(false);
    }, 1000);
  };

  // Metric descriptions
  const metricDescriptions: Record<keyof UserData["metrics"], string> = {
    reach_score: "Average impressions per post, weighted by recency",
    engagement_score: "Likes, replies, and retweets relative to impressions",
    influence_score: "Content amplification through retweets and quotes",
    conversion_score: "URL and profile click-through rates",
    loyalty_score: "Video completion rates and repeat viewer engagement",
    consistency_score: "Regularity of posting and engagement stability",
  };

  // Metric icons
  const metricIcons: Record<
    keyof UserData["metrics"],
    React.FC<{ size?: number | string; className?: string }>
  > = {
    reach_score: Users,
    engagement_score: BarChart2,
    influence_score: Award,
    conversion_score: ExternalLink,
    loyalty_score: Play,
    consistency_score: Repeat,
  };

  const drawSpiderChart = (): React.ReactNode => {
    if (!userData) return null;

    // Chart configuration
    const metrics = Object.keys(userData.metrics) as Array<
      keyof UserData["metrics"]
    >;
    const values = Object.values(userData.metrics);
    const numPoints = metrics.length;

    // Chart dimensions
    const width = 500;
    const height = 500;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(centerX, centerY) - 60;

    // Calculate coordinates for each point on the web
    const angleStep = (Math.PI * 2) / numPoints;
    const points: RadarChartPoint[] = metrics.map((metric, i) => {
      const value = values[i] / 100; // Normalize to 0-1
      const angle = i * angleStep - Math.PI / 2; // Start from top
      return {
        x: centerX + radius * value * Math.cos(angle),
        y: centerY + radius * value * Math.sin(angle),
        label: metric,
        value: values[i],
      };
    });

    // Create path string for the radar chart
    const pathData =
      points
        .map((point, i) => {
          return (i === 0 ? "M" : "L") + point.x + "," + point.y;
        })
        .join(" ") + "Z";

    // Generate scales for the background web
    const webRings = [0.2, 0.4, 0.6, 0.8, 1];
    const webPaths = webRings.map((ringValue) => {
      const ringPoints = metrics.map((_, i) => {
        const angle = i * angleStep - Math.PI / 2;
        return {
          x: centerX + radius * ringValue * Math.cos(angle),
          y: centerY + radius * ringValue * Math.sin(angle),
        };
      });

      return (
        ringPoints
          .map((point, i) => {
            return (i === 0 ? "M" : "L") + point.x + "," + point.y;
          })
          .join(" ") + "Z"
      );
    });

    // Generate paths for grid lines from center to each corner
    const gridLines = metrics.map((_, i) => {
      const angle = i * angleStep - Math.PI / 2;
      return `M${centerX},${centerY} L${centerX + radius * Math.cos(angle)},${centerY + radius * Math.sin(angle)}`;
    });

    // Prettier display names for metrics
    const metricDisplayNames: Record<keyof UserData["metrics"], string> = {
      reach_score: "Reach",
      engagement_score: "Engagement",
      influence_score: "Influence",
      conversion_score: "Conversion",
      loyalty_score: "Loyalty",
      consistency_score: "Consistency",
    };

    // Draw the chart
    return (
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${width} ${height}`}
        className="mx-auto"
        style={{ maxHeight: "450px" }}
      >
        {/* Background web rings */}
        {webPaths.map((path, i) => (
          <path
            key={`web-${i}`}
            d={path}
            fill="none"
            stroke="#2f3336"
            strokeWidth="1"
          />
        ))}

        {/* Grid lines */}
        {gridLines.map((line, i) => (
          <path key={`grid-${i}`} d={line} stroke="#2f3336" strokeWidth="1" />
        ))}

        {/* Data path */}
        <path
          d={pathData}
          fill="rgba(29, 155, 240, 0.3)"
          stroke="#1d9bf0"
          strokeWidth="3"
        />

        {/* Data points */}
        {points.map((point, i) => (
          <circle
            key={`point-${i}`}
            cx={point.x}
            cy={point.y}
            r={6}
            fill="#1d9bf0"
          />
        ))}

        {/* Labels */}
        {points.map((point, i) => {
          const angle = i * angleStep - Math.PI / 2;
          const labelOffset = 30;
          const labelX = centerX + (radius + labelOffset) * Math.cos(angle);
          const labelY = centerY + (radius + labelOffset) * Math.sin(angle);

          // Adjust text-anchor based on position
          let textAnchor = "middle";
          if (labelX < centerX - 10) textAnchor = "end";
          if (labelX > centerX + 10) textAnchor = "start";

          return (
            <g key={`label-${i}`}>
              <text
                x={labelX}
                y={labelY}
                textAnchor={textAnchor}
                dominantBaseline="middle"
                fontWeight="bold"
                fontSize="16"
                fill="#e7e9ea"
              >
                {metricDisplayNames[point.label as keyof UserData["metrics"]]}
              </text>
              <text
                x={labelX}
                y={labelY + 24}
                textAnchor={textAnchor}
                dominantBaseline="middle"
                fontSize="14"
                fill="#71767b"
              >
                {point.value}
              </text>
            </g>
          );
        })}

        {/* Score rings labels */}
        {webRings.map((ring, i) => (
          <text
            key={`ring-label-${i}`}
            x={centerX + 5}
            y={centerY - ring * radius}
            fontSize="10"
            fill="#71767b"
          >
            {ring * 100}
          </text>
        ))}
      </svg>
    );
  };

  // Metric card component with Twitter styling
  const MetricCard: React.FC<MetricCardProps> = ({ metric }) => {
    if (!userData) return null;

    const Icon = metricIcons[metric];
    const value = userData.metrics[metric];
    const trend = userData.trend[metric];
    const description = metricDescriptions[metric];

    // Prettier display names for metrics
    const metricDisplayNames: Record<keyof UserData["metrics"], string> = {
      reach_score: "Reach",
      engagement_score: "Engagement",
      influence_score: "Influence",
      conversion_score: "Conversion",
      loyalty_score: "Loyalty",
      consistency_score: "Consistency",
    };

    return (
      <div className="bg-card rounded-xl border border-border p-3 hover:bg-accent transition-colors">
        <div className="flex items-center mb-1">
          <span className="text-blue-400 mr-2">
            <Icon size={16} />
          </span>
          <span className="text-sm font-medium text-muted-foreground">
            {metricDisplayNames[metric]}
          </span>
        </div>
        <div className="flex items-end">
          <span className="text-2xl font-bold text-foreground">{value}</span>
          <span
            className={`ml-2 text-sm ${
              trend > 0
                ? "text-green-400"
                : trend < 0
                  ? "text-red-400"
                  : "text-gray-500"
            }`}
          >
            {trend > 0 ? "↑" : trend < 0 ? "↓" : "–"}
            {Math.abs(trend)}
          </span>
        </div>
        <div className="text-xs text-gray-500 mt-1">{description}</div>
      </div>
    );
  };

  // Twitter-styled tab button
  const TabButton: React.FC<TabButtonProps> = ({
    id,
    label,
    icon,
    active,
    onClick,
  }) => {
    const Icon = icon;
    return (
      <button
        onClick={() => onClick(id)}
        className={`px-4 py-2 text-sm font-medium border-b-2 ${
          active
            ? "border-blue-500 text-blue-500"
            : "border-transparent text-gray-500 hover:text-muted-foreground"
        } transition-colors`}
      >
        <div className="flex items-center">
          <Icon size={16} className="mr-2" />
          <span>{label}</span>
        </div>
      </button>
    );
  };

  // Video completion funnel visualization
  const VideoCompletionFunnel: React.FC = () => {
    if (!userData) return null;

    const videoData = userData.videoMetrics;
    const videoFunnel = [
      { stage: "Started", count: videoData.playback_0_count, percentage: 100 },
      {
        stage: "25%",
        count: videoData.playback_25_count,
        percentage: Math.round(
          (videoData.playback_25_count / videoData.playback_0_count) * 100
        ),
      },
      {
        stage: "50%",
        count: videoData.playback_50_count,
        percentage: Math.round(
          (videoData.playback_50_count / videoData.playback_0_count) * 100
        ),
      },
      {
        stage: "75%",
        count: videoData.playback_75_count,
        percentage: Math.round(
          (videoData.playback_75_count / videoData.playback_0_count) * 100
        ),
      },
      {
        stage: "100%",
        count: videoData.playback_100_count,
        percentage: Math.round(
          (videoData.playback_100_count / videoData.playback_0_count) * 100
        ),
      },
    ];

    return (
      <div className="bg-card rounded-xl border border-border p-4">
        <h3 className="text-lg font-bold text-foreground mb-4">Video Completion</h3>
        <div className="space-y-4">
          {videoFunnel.map((stage, i) => (
            <div key={`funnel-${i}`} className="relative">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-muted-foreground">{stage.stage}</span>
                <span className="text-muted-foreground">
                  {stage.count.toLocaleString()} ({stage.percentage}%)
                </span>
              </div>
              <div className="h-4 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full"
                  style={{ width: `${stage.percentage}%` }}
                ></div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-500 mt-4">
          Based on {videoData.total_videos} videos over {userData.timeframe}
        </p>
      </div>
    );
  };

  // Monetization potential box
  const MonetizationBox: React.FC = () => {
    if (!userData) return null;

    return (
      <div className="bg-card rounded-xl border border-border p-4">
        <h3 className="text-lg font-bold text-foreground mb-4">
          Monetization Potential
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 bg-muted rounded-lg text-center">
            <div className="text-sm text-muted-foreground mb-1">Sponsored Post</div>
            <div className="text-xl font-bold text-foreground">
              {userData.monetizationEstimates.sponsored_post}
            </div>
          </div>
          <div className="p-3 bg-muted rounded-lg text-center">
            <div className="text-sm text-muted-foreground mb-1">Monthly</div>
            <div className="text-xl font-bold text-foreground">
              {userData.monetizationEstimates.monthly_potential}
            </div>
          </div>
          <div className="p-3 bg-muted rounded-lg text-center">
            <div className="text-sm text-muted-foreground mb-1">Per Video</div>
            <div className="text-xl font-bold text-foreground">
              {userData.monetizationEstimates.per_video}
            </div>
          </div>
        </div>
        <div className="mt-3 text-center">
          <span className="text-sm text-muted-foreground">Monetization Tier: </span>
          <span className="text-sm font-semibold text-blue-400">
            {userData.monetizationEstimates.monetization_tier}
          </span>
        </div>
        <p className="text-xs text-gray-500 mt-2 text-center">
          Estimates based on {userData.totalTweets} tweets over {timeframe} days
        </p>
      </div>
    );
  };

  // Recent tweet table with Twitter styling
  const RecentTweetsSection: React.FC = () => {
    if (!userData) return null;

    return (
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="py-3 px-4 text-left text-sm font-medium text-muted-foreground">
                  Date
                </th>
                <th className="py-3 px-4 text-right text-sm font-medium text-muted-foreground">
                  Impressions
                </th>
                <th className="py-3 px-4 text-right text-sm font-medium text-muted-foreground">
                  Engagement
                </th>
                <th className="py-3 px-4 text-right text-sm font-medium text-muted-foreground">
                  Retweets
                </th>
                <th className="py-3 px-4 text-right text-sm font-medium text-muted-foreground">
                  Video
                </th>
              </tr>
            </thead>
            <tbody>
              {userData.recentTweets.map((tweet, i) => (
                <tr
                  key={tweet.id}
                  className={`${i !== userData.recentTweets.length - 1 ? "border-b border-border" : ""} hover:bg-accent transition-colors`}
                >
                  <td className="py-3 px-4 text-foreground">{tweet.date}</td>
                  <td className="py-3 px-4 text-right text-foreground">
                    {tweet.metrics.impression_count.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right text-foreground">
                    {tweet.metrics.like_count.toLocaleString()}
                    <span className="text-gray-500 ml-1">likes</span>
                  </td>
                  <td className="py-3 px-4 text-right text-foreground">
                    {tweet.metrics.retweet_count.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {tweet.hasVideo ? (
                      <div className="text-foreground">
                        {Math.round(
                          (tweet.metrics.video_metrics!.playback_100_count /
                            tweet.metrics.video_metrics!.view_count) *
                            100
                        )}
                        %<span className="text-gray-500 ml-1">completed</span>
                      </div>
                    ) : (
                      <span className="text-gray-500">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Loading skeleton for twitter-style loading
  const LoadingSkeleton: React.FC = () => (
    <div className="flex items-center justify-center py-16 px-4">
      <div className="text-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500 mx-auto" />
        <p className="mt-4 text-muted-foreground">Loading user metrics...</p>
      </div>
    </div>
  );

  if (loading)
    return (
      <div className="bg-background text-foreground min-h-screen">
        <div className="max-w-4xl mx-auto">
          <LoadingSkeleton />
        </div>
      </div>
    );

  if (error)
    return (
      <div className="bg-background text-foreground min-h-screen p-4 sm:p-6">
        <div className="max-w-4xl mx-auto text-center py-10">
          <div className="text-red-500 mb-2">Error loading data</div>
          <div className="text-muted-foreground">{error}</div>
          <button
            onClick={() => {
              fetchRealUserData();
              fetchUserTweets(timeframe);
            }}
            className="mt-4 inline-flex items-center justify-center rounded-full bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-blue-600"
          >
            Try Again
          </button>
        </div>
      </div>
    );

  return (
    <div className="bg-background text-foreground min-h-screen p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header with profile info and attention score */}
        <div className="rounded-xl border border-border bg-card p-4 mb-4">
          <div className="flex items-center">
            <img
              src={
                realUserData?.profileImageUrl ||
                userData?.profileImage ||
                "https://avatar.iran.liara.run/public"
              }
              alt="Profile"
              className="w-12 h-12 rounded-full mr-3 border border-border"
            />
            <div>
              <h2 className="font-bold text-xl">
                {realUserData?.displayName ||
                  realUserData?.user?.name ||
                  userData?.displayName}
              </h2>
              <p className="text-gray-500">
                @
                {realUserData?.username || userData?.username?.replace("@", "")}
              </p>
            </div>
            <div className="ml-auto text-right">
              <div className="text-sm text-muted-foreground">Attention Score</div>
              <div className="text-2xl font-bold text-blue-400">
                {realUserData?.metrics?.overallScore ||
                  userData?.attentionScore ||
                  0}
              </div>
            </div>
          </div>
        </div>

        {/* Time selector */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Profile Analytics</h2>
          <div className="flex overflow-hidden rounded-full border border-border bg-card">
            <button
              className={`px-4 py-1.5 text-sm font-medium transition-colors ${timeframe === 30 ? "bg-blue-500 text-white" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
              onClick={() => setTimeframe(30)}
            >
              30 days
            </button>
            <button
              className={`px-4 py-1.5 text-sm font-medium transition-colors ${timeframe === 60 ? "bg-blue-500 text-white" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
              onClick={() => setTimeframe(60)}
            >
              60 days
            </button>
            <button
              className={`px-4 py-1.5 text-sm font-medium transition-colors ${timeframe === 90 ? "bg-blue-500 text-white" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
              onClick={() => setTimeframe(90)}
            >
              90 days
            </button>
          </div>
        </div>

        {/* Spider chart in its own section */}
        <div className="rounded-xl border border-border bg-card p-4 mb-4">
          {drawSpiderChart()}
        </div>

        {/* Tabs */}
        <div className="border-b border-border mb-4">
          <div className="flex overflow-x-auto no-scrollbar">
            <TabButton
              id="overview"
              label="Overview"
              icon={BarChart3}
              active={activeTab === "overview"}
              onClick={setActiveTab}
            />
            <TabButton
              id="metrics"
              label="Metrics"
              icon={TrendingUp}
              active={activeTab === "metrics"}
              onClick={setActiveTab}
            />
            <TabButton
              id="tweets"
              label="Recent Posts"
              icon={Users}
              active={activeTab === "tweets"}
              onClick={setActiveTab}
            />
            <TabButton
              id="video"
              label="Video"
              icon={Play}
              active={activeTab === "video"}
              onClick={setActiveTab}
            />
            <TabButton
              id="monetization"
              label="Monetization"
              icon={Award}
              active={activeTab === "monetization"}
              onClick={setActiveTab}
            />
          </div>
        </div>

        {/* Overview Tab */}
        {activeTab === "overview" && userData && (
          <div>
            {/* Metrics cards in grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 mb-6">
              {Object.keys(userData.metrics).map((metric) => (
                <MetricCard
                  key={metric}
                  metric={metric as keyof UserData["metrics"]}
                />
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {/* Video Completion */}
              <VideoCompletionFunnel />

              {/* Monetization Potential */}
              <MonetizationBox />
            </div>

            {/* Recent Tweets */}
            <div className="mb-4">
              <h3 className="text-xl font-bold mb-3">Recent Performance</h3>
              <RecentTweetsSection />
            </div>
          </div>
        )}

        {/* Metrics Detail Tab */}
        {activeTab === "metrics" && userData && (
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {Object.keys(userData.metrics).map((metric) => (
                <div
                  key={metric}
                  className="bg-card rounded-xl border border-border p-4"
                >
                  <div className="flex items-center mb-3">
                    <span className="text-blue-400 mr-2">
                      {React.createElement(
                        metricIcons[metric as keyof UserData["metrics"]],
                        { size: 18 }
                      )}
                    </span>
                    <h3 className="text-lg font-bold text-foreground">
                      {metric === "reach_score"
                        ? "Reach"
                        : metric === "engagement_score"
                          ? "Engagement"
                          : metric === "influence_score"
                            ? "Influence"
                            : metric === "conversion_score"
                              ? "Conversion"
                              : metric === "loyalty_score"
                                ? "Loyalty"
                                : "Consistency"}
                    </h3>
                  </div>

                  <div className="flex items-center mb-3">
                    <div className="text-3xl font-bold text-foreground">
                      {userData.metrics[metric as keyof UserData["metrics"]]}
                    </div>
                    <div
                      className={`ml-2 text-sm ${
                        userData.trend[metric as keyof UserData["trend"]] > 0
                          ? "text-green-400"
                          : userData.trend[metric as keyof UserData["trend"]] <
                              0
                            ? "text-red-400"
                            : "text-gray-500"
                      }`}
                    >
                      {userData.trend[metric as keyof UserData["trend"]] > 0
                        ? "↑"
                        : userData.trend[metric as keyof UserData["trend"]] < 0
                          ? "↓"
                          : "–"}
                      {Math.abs(
                        userData.trend[metric as keyof UserData["trend"]]
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground mb-4">
                    {metricDescriptions[metric as keyof UserData["metrics"]]}
                  </p>

                  {/* Metric-specific visualization would go here */}
                  <div className="h-32 bg-muted rounded-lg flex items-center justify-center">
                    <span className="text-gray-500 text-xs">
                      Detailed {metric.split("_")[0]} trends
                    </span>
                  </div>

                  <div className="mt-3 text-xs text-gray-500">
                    Compared to accounts in your tier:
                    <span className="text-blue-400 ml-1">Above average</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-card rounded-xl border border-border p-4 mt-4">
              <h3 className="text-lg font-bold text-foreground mb-3">
                How This Rating Works
              </h3>
              <div className="space-y-4">
                <div>
                  <h4 className="font-semibold text-gray-200 mb-2">
                    Rating Dimensions
                  </h4>
                  <ul className="space-y-2">
                    {Object.keys(userData.metrics).map((metric) => (
                      <li key={metric} className="flex">
                        <span className="text-blue-400 mr-2 mt-0.5">
                          {React.createElement(
                            metricIcons[metric as keyof UserData["metrics"]],
                            {
                              size: 16,
                            }
                          )}
                        </span>
                        <div>
                          <div className="text-foreground font-medium">
                            {metric === "reach_score"
                              ? "Reach"
                              : metric === "engagement_score"
                                ? "Engagement"
                                : metric === "influence_score"
                                  ? "Influence"
                                  : metric === "conversion_score"
                                    ? "Conversion"
                                    : metric === "loyalty_score"
                                      ? "Loyalty"
                                      : "Consistency"}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {
                              metricDescriptions[
                                metric as keyof UserData["metrics"]
                              ]
                            }
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold text-gray-200 mb-2">
                    Calculation Method
                  </h4>
                  <ul className="space-y-1 text-sm text-muted-foreground">
                    <li>• All metrics normalized to 0-100 scores</li>
                    <li>• Posts from the last 7 days have 3x weight</li>
                    <li>• Posts from 8-14 days ago have 2x weight</li>
                    <li>• Time decay function applied to older content</li>
                    <li>
                      • Engagement quality factors in follower authenticity
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Recent Tweets Tab */}
        {activeTab === "tweets" && (
          <div>
            <h3 className="text-xl font-bold mb-4">Recent Activity</h3>
            <div className="mb-4">
              <RecentTweetsSection />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
              <div className="bg-card rounded-xl border border-border p-4">
                <h3 className="text-lg font-bold text-foreground mb-3">
                  Best Performing Content
                </h3>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Highest impressions</span>
                    <span className="text-foreground font-medium">
                      Video content
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Best engagement</span>
                    <span className="text-foreground font-medium">
                      Question tweets
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Most shares</span>
                    <span className="text-foreground font-medium">
                      Thread format
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-card rounded-xl border border-border p-4">
                <h3 className="text-lg font-bold text-foreground mb-3">
                  Performance Trends
                </h3>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Best posting time</span>
                    <span className="text-foreground font-medium">
                      8-10 AM weekdays
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Optimal frequency</span>
                    <span className="text-foreground font-medium">
                      2-3 posts per day
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Trending topics</span>
                    <span className="text-foreground font-medium">
                      Tech, AI, Data
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Video Tab */}
        {activeTab === "video" && userData && (
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="bg-card rounded-xl border border-border p-4">
                <div className="flex items-center mb-3">
                  <Play className="h-5 w-5 text-blue-400 mr-2" />
                  <h3 className="text-lg font-bold text-foreground">
                    Video Performance
                  </h3>
                </div>

                <div className="flex items-center mb-3">
                  <div className="text-3xl font-bold text-foreground">
                    {userData.metrics.loyalty_score}
                  </div>
                  <div
                    className={`ml-2 text-sm ${
                      userData.trend.loyalty_score > 0
                        ? "text-green-400"
                        : userData.trend.loyalty_score < 0
                          ? "text-red-400"
                          : "text-gray-500"
                    }`}
                  >
                    {userData.trend.loyalty_score > 0
                      ? "↑"
                      : userData.trend.loyalty_score < 0
                        ? "↓"
                        : "–"}
                    {Math.abs(userData.trend.loyalty_score)}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="bg-muted rounded-lg p-3">
                    <div className="text-xs text-muted-foreground mb-1">
                      Total Videos
                    </div>
                    <div className="text-lg font-bold text-foreground">
                      {userData.videoMetrics.total_videos}
                    </div>
                  </div>
                  <div className="bg-muted rounded-lg p-3">
                    <div className="text-xs text-muted-foreground mb-1">Avg. Views</div>
                    <div className="text-lg font-bold text-foreground">
                      {userData.videoMetrics.avg_view_count.toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted-foreground">Completion rate</span>
                  <span className="text-foreground">
                    {Math.round(
                      userData.videoMetrics.avg_completion_rate * 100
                    )}
                    %
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className="bg-blue-500 h-2 rounded-full"
                    style={{
                      width: `${userData.videoMetrics.avg_completion_rate * 100}%`,
                    }}
                  ></div>
                </div>
              </div>

              <VideoCompletionFunnel />
            </div>

            <div className="bg-card rounded-xl border border-border p-4 mb-6">
              <h3 className="text-lg font-bold text-foreground mb-3">
                Video Content Analysis
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-muted rounded-lg p-3">
                  <div className="text-xs text-muted-foreground mb-1">
                    Optimal Length
                  </div>
                  <div className="text-lg font-bold text-foreground">30-45 sec</div>
                  <div className="text-xs text-gray-500 mt-1">
                    For highest completion
                  </div>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <div className="text-xs text-muted-foreground mb-1">Best Format</div>
                  <div className="text-lg font-bold text-foreground">
                    With Captions
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    42% higher engagement
                  </div>
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <div className="text-xs text-muted-foreground mb-1">Top Category</div>
                  <div className="text-lg font-bold text-foreground">Tutorials</div>
                  <div className="text-xs text-gray-500 mt-1">
                    Highest view duration
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-card rounded-xl border border-border p-4">
              <h3 className="text-lg font-bold text-foreground mb-3">
                Improvement Opportunities
              </h3>
              <ul className="space-y-2 text-sm">
                <li className="flex">
                  <span className="text-blue-400 mr-2">•</span>
                  <div>
                    <span className="text-foreground font-medium">
                      Add strong hooks in first 3 seconds
                    </span>
                    <span className="text-muted-foreground ml-1">
                      to reduce 25% drop-off
                    </span>
                  </div>
                </li>
                <li className="flex">
                  <span className="text-blue-400 mr-2">•</span>
                  <div>
                    <span className="text-foreground font-medium">
                      Include captions on all videos
                    </span>
                    <span className="text-muted-foreground ml-1">
                      for 38% better retention
                    </span>
                  </div>
                </li>
                <li className="flex">
                  <span className="text-blue-400 mr-2">•</span>
                  <div>
                    <span className="text-foreground font-medium">
                      Create more tutorial-style content
                    </span>
                    <span className="text-muted-foreground ml-1">
                      which has your highest completion rate
                    </span>
                  </div>
                </li>
                <li className="flex">
                  <span className="text-blue-400 mr-2">•</span>
                  <div>
                    <span className="text-foreground font-medium">
                      Front-load key information
                    </span>
                    <span className="text-muted-foreground ml-1">
                      as 32% drop off after 25% mark
                    </span>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* Monetization Tab */}
        {activeTab === "monetization" && userData && (
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="bg-card rounded-xl border border-border p-4">
                <h3 className="text-lg font-bold text-foreground mb-4">
                  Monetization Summary
                </h3>
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <div className="text-sm text-muted-foreground">
                      Monetization Tier
                    </div>
                    <div className="text-xl font-bold text-blue-400">
                      {userData.monetizationEstimates.monetization_tier}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground text-right">
                      Influence Score
                    </div>
                    <div className="text-xl font-bold text-foreground text-right">
                      {userData.attentionScore}/100
                    </div>
                  </div>
                </div>

                <div className="space-y-4 mb-4">
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-muted-foreground">Reach quality</span>
                      <span className="text-foreground">High</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full"
                        style={{ width: "78%" }}
                      ></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-muted-foreground">Engagement value</span>
                      <span className="text-foreground">Medium</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full"
                        style={{ width: "65%" }}
                      ></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-muted-foreground">
                        Audience authenticity
                      </span>
                      <span className="text-foreground">Very High</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full"
                        style={{ width: "91%" }}
                      ></div>
                    </div>
                  </div>
                </div>

                <div className="text-xs text-gray-500">
                  Based on {userData.totalTweets} tweets over {timeframe} days
                </div>
              </div>

              <div className="bg-card rounded-xl border border-border p-4">
                <h3 className="text-lg font-bold text-foreground mb-4">
                  Earning Potential
                </h3>
                <div className="grid grid-cols-1 gap-3 mb-6">
                  <div className="bg-gradient-to-r from-blue-900 to-blue-600 rounded-lg p-4">
                    <div className="text-sm text-blue-100 mb-1">
                      Sponsored Post
                    </div>
                    <div className="text-3xl font-bold text-foreground">
                      {userData.monetizationEstimates.sponsored_post}
                    </div>
                    <div className="text-xs text-blue-200 mt-1">
                      Per single branded post
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-muted rounded-lg p-3">
                      <div className="text-sm text-muted-foreground mb-1">Monthly</div>
                      <div className="text-xl font-bold text-foreground">
                        {userData.monetizationEstimates.monthly_potential}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        Potential earnings
                      </div>
                    </div>
                    <div className="bg-muted rounded-lg p-3">
                      <div className="text-sm text-muted-foreground mb-1">
                        Per Video
                      </div>
                      <div className="text-xl font-bold text-foreground">
                        {userData.monetizationEstimates.per_video}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        Sponsored video rate
                      </div>
                    </div>
                  </div>
                </div>

                <div className="text-sm text-muted-foreground mb-1">
                  Industry rates for your metrics:
                </div>
                <div className="text-xs text-gray-500">
                  • Standard post: $250-450 per 100k followers
                </div>
                <div className="text-xs text-gray-500">
                  • Video content: $400-750 per 100k followers
                </div>
                <div className="text-xs text-gray-500">
                  • Month-long campaign: $1000-2000 per 100k followers
                </div>
              </div>
            </div>

            <div className="bg-card rounded-xl border border-border p-4 mb-6">
              <h3 className="text-lg font-bold text-foreground mb-3">
                Optimization Recommendations
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <h4 className="font-semibold text-gray-200 mb-2">
                    To Increase Rates
                  </h4>
                  <ul className="space-y-2 text-sm">
                    <li className="flex">
                      <span className="text-blue-400 mr-2">•</span>
                      <div>
                        <span className="text-foreground font-medium">
                          Improve video completion rates
                        </span>
                        <span className="text-muted-foreground ml-1">
                          to boost loyalty score
                        </span>
                      </div>
                    </li>
                    <li className="flex">
                      <span className="text-blue-400 mr-2">•</span>
                      <div>
                        <span className="text-foreground font-medium">
                          Increase URL click-through rate
                        </span>
                        <span className="text-muted-foreground ml-1">
                          for higher conversion value
                        </span>
                      </div>
                    </li>
                    <li className="flex">
                      <span className="text-blue-400 mr-2">•</span>
                      <div>
                        <span className="text-foreground font-medium">
                          Post at optimal times
                        </span>
                        <span className="text-muted-foreground ml-1">
                          to maximize engagement
                        </span>
                      </div>
                    </li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold text-gray-200 mb-2">
                    Content Strategy
                  </h4>
                  <ul className="space-y-2 text-sm">
                    <li className="flex">
                      <span className="text-blue-400 mr-2">•</span>
                      <div>
                        <span className="text-foreground font-medium">
                          Create more tutorial videos
                        </span>
                        <span className="text-muted-foreground ml-1">
                          which get highest completion
                        </span>
                      </div>
                    </li>
                    <li className="flex">
                      <span className="text-blue-400 mr-2">•</span>
                      <div>
                        <span className="text-foreground font-medium">
                          Use question formats
                        </span>
                        <span className="text-muted-foreground ml-1">
                          to boost engagement rate
                        </span>
                      </div>
                    </li>
                    <li className="flex">
                      <span className="text-blue-400 mr-2">•</span>
                      <div>
                        <span className="text-foreground font-medium">
                          Focus on tech topics
                        </span>
                        <span className="text-muted-foreground ml-1">
                          which have highest brand interest
                        </span>
                      </div>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* CTA section for monetization */}
            <div className="rounded-xl border border-border bg-gradient-to-r from-blue-900 to-blue-600 p-4 text-center">
              <h3 className="text-lg font-bold mb-2">
                Ready to monetize your audience?
              </h3>
              <p className="text-blue-100 mb-4">
                Connect your account to start receiving offers from brands.
              </p>
              <button className="px-5 py-2.5 bg-white text-blue-600 rounded-full font-medium hover:bg-gray-100 transition-colors">
                Connect Account
              </button>
            </div>
          </div>
        )}

        <div className="mt-8 border-t border-border pt-4 text-xs text-neutral-500 text-center">
          Twitter User Rating System • Data reflects activity from{" "}
          {new Date(Date.now() - timeframe * 86400000).toLocaleDateString()} to{" "}
          {new Date().toLocaleDateString()}
        </div>
      </div>
    </div>
  );
};

export default TwitterUserRating;
