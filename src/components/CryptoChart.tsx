"use client";

import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  createChart,
  ColorType,
  CrosshairMode,
  IChartApi,
  ISeriesApi,
  Time,
  DeepPartial,
  ChartOptions,
  SeriesType,
} from "lightweight-charts";
import {
  Loader2,
  Info,
  TrendingUp,
  Users,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  Play,
  Clock,
  Repeat,
  Link,
  Award,
  ExternalLink,
  LucideIcon,
} from "lucide-react";

// Define interfaces for different data structures
interface MetricDetail {
  icon: LucideIcon;
  label: string;
  description: string;
}

interface MetricDetails {
  [key: string]: MetricDetail;
}

interface Metrics {
  reach_score: number;
  engagement_score: number;
  influence_score: number;
  conversion_score: number;
  loyalty_score: number;
  consistency_score: number;
  [key: string]: number;
}

interface MetricTrends {
  [key: string]: number;
}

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

interface MonetizationEstimates {
  sponsored_post: string;
  monthly_potential: string;
  per_video: string;
  monetization_tier: string;
}

interface VideoMetricsData {
  view_count: number;
  playback_100_count: number;
}

interface TweetMetrics {
  impression_count: number;
  like_count: number;
  retweet_count: number;
  reply_count: number;
  url_link_clicks: number;
  user_profile_clicks: number;
  video_metrics: VideoMetricsData | null;
}

interface Tweet {
  id: string;
  text: string;
  date: string;
  hasVideo: boolean;
  metrics: TweetMetrics;
}

interface UserData {
  username: string;
  displayName: string;
  profileImage: string;
  totalTweets: number;
  timeframe: string;
  attentionScore: number;
  metrics: Metrics;
  trend: MetricTrends;
  videoMetrics: VideoMetrics;
  consistencyMetrics: {
    posting_frequency: string;
    engagement_volatility: string;
    content_diversity: string;
    time_between_posts: string;
    posting_schedule_adherence: string;
  };
  monetizationEstimates: MonetizationEstimates;
  recentTweets: Tweet[];
}

interface TokenStats {
  price: number;
  marketCap: number;
  supply: number;
  volume24h: number;
}

interface Balance {
  usdc: number;
  tokens: number;
}

// Format large numbers (for market cap and volume)
const formatLargeNumber = (num: number): string => {
  if (num >= 1000000000) {
    return `${(num / 1000000000).toFixed(2)}B`;
  } else if (num >= 1000000) {
    return `${(num / 1000000).toFixed(2)}M`;
  } else if (num >= 1000) {
    return `${(num / 1000).toFixed(2)}K`;
  } else {
    return `${num.toFixed(2)}`;
  }
};

// Interface for creator metrics
interface CreatorMetricsProps {
  metrics: Metrics;
  trend: MetricTrends;
}

const CreatorMetrics: React.FC<CreatorMetricsProps> = ({ metrics, trend }) => {
  // Metrics with icons and descriptions
  const metricDetails: MetricDetails = {
    reach_score: {
      icon: Users,
      label: "Reach",
      description: "Average impressions per post, weighted by recency",
    },
    engagement_score: {
      icon: BarChart3,
      label: "Engagement",
      description: "Likes, replies, and retweets relative to impressions",
    },
    influence_score: {
      icon: Award,
      label: "Influence",
      description: "Content amplification through retweets and quotes",
    },
    conversion_score: {
      icon: ExternalLink,
      label: "Conversion",
      description: "URL and profile click-through rates",
    },
    loyalty_score: {
      icon: Play,
      label: "Loyalty",
      description: "Video completion rates and repeat viewer engagement",
    },
    consistency_score: {
      icon: Repeat,
      label: "Consistency",
      description: "Regularity of posting and engagement stability",
    },
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
      {Object.keys(metrics).map((key) => {
        const IconComponent = metricDetails[key].icon;
        return (
          <div
            key={key}
            className="bg-card rounded-xl border border-border p-3 hover:bg-accent transition-colors"
          >
            <div className="flex items-center mb-1">
              <span className="text-blue-400 mr-2">
                <IconComponent size={16} />
              </span>
              <span className="text-sm font-medium text-muted-foreground">
                {metricDetails[key].label}
              </span>
            </div>
            <div className="flex items-end">
              <span className="text-2xl font-bold text-foreground">
                {metrics[key]}
              </span>
              <span
                className={`ml-2 text-sm ${
                  trend[key] > 0
                    ? "text-green-400"
                    : trend[key] < 0
                      ? "text-red-400"
                      : "text-gray-500"
                }`}
              >
                {trend[key] > 0 ? "↑" : trend[key] < 0 ? "↓" : "–"}
                {Math.abs(trend[key])}
              </span>
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {metricDetails[key].description}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// Video Completion Funnel Component
interface VideoCompletionFunnelProps {
  videoMetrics: VideoMetrics;
}

const VideoCompletionFunnel: React.FC<VideoCompletionFunnelProps> = ({
  videoMetrics,
}) => {
  const videoFunnel = [
    { stage: "Started", count: videoMetrics.playback_0_count, percentage: 100 },
    {
      stage: "25%",
      count: videoMetrics.playback_25_count,
      percentage: Math.round(
        (videoMetrics.playback_25_count / videoMetrics.playback_0_count) * 100
      ),
    },
    {
      stage: "50%",
      count: videoMetrics.playback_50_count,
      percentage: Math.round(
        (videoMetrics.playback_50_count / videoMetrics.playback_0_count) * 100
      ),
    },
    {
      stage: "75%",
      count: videoMetrics.playback_75_count,
      percentage: Math.round(
        (videoMetrics.playback_75_count / videoMetrics.playback_0_count) * 100
      ),
    },
    {
      stage: "100%",
      count: videoMetrics.playback_100_count,
      percentage: Math.round(
        (videoMetrics.playback_100_count / videoMetrics.playback_0_count) * 100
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
        Based on {videoMetrics.total_videos} videos over the last 30 days
      </p>
    </div>
  );
};

// MonetizationBox Component
interface MonetizationBoxProps {
  monetizationEstimates: MonetizationEstimates;
}

const MonetizationBox: React.FC<MonetizationBoxProps> = ({
  monetizationEstimates,
}) => {
  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <h3 className="text-lg font-bold text-foreground mb-4">
        Monetization Potential
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3 bg-muted rounded-lg text-center">
          <div className="text-sm text-muted-foreground mb-1">Sponsored Post</div>
          <div className="text-xl font-bold text-foreground">
            {monetizationEstimates.sponsored_post}
          </div>
        </div>
        <div className="p-3 bg-muted rounded-lg text-center">
          <div className="text-sm text-muted-foreground mb-1">Monthly</div>
          <div className="text-xl font-bold text-foreground">
            {monetizationEstimates.monthly_potential}
          </div>
        </div>
        <div className="p-3 bg-muted rounded-lg text-center">
          <div className="text-sm text-muted-foreground mb-1">Per Video</div>
          <div className="text-xl font-bold text-foreground">
            {monetizationEstimates.per_video}
          </div>
        </div>
      </div>
      <div className="mt-3 text-center">
        <span className="text-sm text-muted-foreground">Monetization Tier: </span>
        <span className="text-sm font-semibold text-blue-400">
          {monetizationEstimates.monetization_tier}
        </span>
      </div>
    </div>
  );
};

// Recent Tweets Table
interface RecentTweetsSectionProps {
  recentTweets: Tweet[];
}

const RecentTweetsSection: React.FC<RecentTweetsSectionProps> = ({
  recentTweets,
}) => {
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
            {recentTweets.map((tweet: Tweet, i: number) => (
              <tr
                key={tweet.id}
                className={`${i !== recentTweets.length - 1 ? "border-b border-border" : ""} hover:bg-accent transition-colors`}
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

// Main trading component
const CreatorTokenChart: React.FC = () => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const candleSeries = useRef<ISeriesApi<SeriesType> | null>(null);
  const resizeObserver = useRef<ResizeObserver | null>(null);

  // User data for the creator
  const [userData, setUserData] = useState<UserData>({
    username: "@DisturbedCoin",
    displayName: "The Enigma",
    profileImage: "https://avatar.iran.liara.run/public/1",
    totalTweets: 87,
    timeframe: "Last 30 days",
    attentionScore: 76,
    metrics: {
      reach_score: 94,
      engagement_score: 85,
      influence_score: 92,
      conversion_score: 78,
      loyalty_score: 67,
      consistency_score: 63,
    },
    trend: {
      reach_score: +8,
      engagement_score: +3,
      influence_score: +5,
      conversion_score: -2,
      loyalty_score: +4,
      consistency_score: -1,
    },
    // Video metrics specifically
    videoMetrics: {
      total_videos: 12,
      playback_0_count: 4800,
      playback_25_count: 3600,
      playback_50_count: 2900,
      playback_75_count: 2200,
      playback_100_count: 1800,
      avg_view_count: 3240,
      avg_completion_rate: 0.31,
      quartile_rates: {
        q1: 0.68,
        q2: 0.52,
        q3: 0.41,
        q4: 0.31,
      },
    },
    // Consistency metrics
    consistencyMetrics: {
      posting_frequency: "2.9",
      engagement_volatility: "Low",
      content_diversity: "High",
      time_between_posts: "8.3 hours",
      posting_schedule_adherence: "92%",
    },
    // Monetization estimates
    monetizationEstimates: {
      sponsored_post: "$4,750",
      monthly_potential: "$128,000",
      per_video: "$12,500",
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
          impression_count: Math.floor(Math.random() * 5000000) + 1000000,
          like_count: Math.floor(Math.random() * 200000) + 10000,
          retweet_count: Math.floor(Math.random() * 50000) + 5000,
          reply_count: Math.floor(Math.random() * 30000) + 2000,
          url_link_clicks: Math.floor(Math.random() * 100000) + 10000,
          user_profile_clicks: Math.floor(Math.random() * 40000) + 5000,
          video_metrics:
            i % 3 === 0
              ? {
                  view_count: Math.floor(Math.random() * 1000000) + 500000,
                  playback_100_count:
                    Math.floor(Math.random() * 400000) + 100000,
                }
              : null,
        },
      })),
  });

  // Define type for candlestick data
  type CandleData = {
    time: string;
    open: number;
    high: number;
    low: number;
    close: number;
  };

  // Generate sample data with proper dates
  const generateCandlestickData = (): CandleData[] => {
    const data: CandleData[] = [];
    // Start with recent dates (working backward from today)
    const endDate = new Date();
    let time = new Date(endDate);
    time.setDate(time.getDate() - 200); // Start 200 days back

    let basePrice = 0.002;
    let volatility = 0.0001;

    for (let i = 0; i < 200; i++) {
      const open = basePrice;
      const high = open + Math.random() * volatility;
      const low = Math.max(open - Math.random() * volatility, 0.0015);
      const close = low + Math.random() * (high - low);

      // Format time as required by lightweight-charts (YYYY-MM-DD)
      const year = time.getFullYear();
      const month = String(time.getMonth() + 1).padStart(2, "0");
      const day = String(time.getDate()).padStart(2, "0");
      const timeStr = `${year}-${month}-${day}`;

      data.push({
        time: timeStr,
        open,
        high,
        low,
        close,
      });

      // Add 1 day to time
      time.setDate(time.getDate() + 1);

      // Adjust base price for next candle
      basePrice = close;

      // Occasionally add larger price movements
      if (i % 20 === 0) {
        basePrice = basePrice * (1 + (Math.random() * 0.1 - 0.05));
      }
    }

    return data;
  };

  const [data, setData] = useState<CandleData[]>(() =>
    generateCandlestickData()
  );
  const [currentPrice, setCurrentPrice] = useState<number>(() => {
    const generatedData = generateCandlestickData();
    return generatedData.length > 0
      ? generatedData[generatedData.length - 1].close
      : 0.002423;
  });
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [timeFrame, setTimeFrame] = useState<string>("1D");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"price" | "marketCap">("price");
  const [tokenStats, setTokenStats] = useState<TokenStats>({
    price: 0.002423,
    marketCap: 2423000, // $2.423 million market cap (assuming 1 billion tokens)
    supply: 1000000000, // 1 billion supply
    volume24h: 150000, // $150k 24h volume
  });
  const [amount, setAmount] = useState<number>(1);
  const [action, setAction] = useState<"buy" | "sell">("buy");
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [balance, setBalance] = useState<Balance>({
    usdc: 10000.0,
    tokens: 5000.0,
  });
  const [tab, setTab] = useState<string>("metrics");

  // Format price for display with full precision for small values
  const formatPrice = (price: number): string => {
    if (price < 0.001) {
      // Show more decimals for very small values
      return price.toFixed(8);
    } else if (price < 0.01) {
      return price.toFixed(6);
    } else if (price < 1) {
      return price.toFixed(4);
    } else {
      return price.toFixed(2);
    }
  };

  // Handle time frame changes
  const handleTimeFrameChange = (tf: string): void => {
    setTimeFrame(tf);

    if (!chart.current) return;

    // Adjust visible range based on time frame
    const now = new Date();
    const visibleRange = {
      from: now.getTime() / 1000,
      to: now.getTime() / 1000,
    };

    switch (tf) {
      case "1D":
        visibleRange.from -= 86400; // 1 day in seconds
        break;
      case "1W":
        visibleRange.from -= 86400 * 7; // 7 days in seconds
        break;
      case "1M":
        visibleRange.from -= 86400 * 30; // ~1 month in seconds
        break;
      case "ALL":
        visibleRange.from -= 86400 * 200; // Show all data
        break;
      default:
        visibleRange.from -= 86400; // Default to 1 day
    }

    chart.current.timeScale().setVisibleRange({
      from: new Date(visibleRange.from * 1000).toISOString().split("T")[0],
      to: new Date(visibleRange.to * 1000).toISOString().split("T")[0],
    });
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const value = parseFloat(e.target.value);
    if (!isNaN(value) && value > 0) {
      setAmount(value);
    }
  };

  const handleTrade = async (): Promise<void> => {
    try {
      setIsProcessing(true);
      // Simulate API call delay
      await new Promise((resolve) => setTimeout(resolve, 1500));

      const totalCost = currentPrice * amount;

      if (action === "buy") {
        if (balance.usdc >= totalCost) {
          setBalance({
            usdc: balance.usdc - totalCost,
            tokens: balance.tokens + amount,
          });
        } else {
          toast.error("Insufficient USDC balance");
          setIsProcessing(false);
          return;
        }
      } else {
        if (balance.tokens >= amount) {
          setBalance({
            usdc: balance.usdc + totalCost,
            tokens: balance.tokens - amount,
          });
        } else {
          toast.error("Insufficient token balance");
          setIsProcessing(false);
          return;
        }
      }

      // Simulate price impact
      const priceImpact = action === "buy" ? 0.0001 : -0.0001;
      const newPrice = currentPrice + priceImpact * amount;
      setCurrentPrice(newPrice);

      // Update market cap and volume
      setTokenStats((prev) => ({
        ...prev,
        price: newPrice,
        marketCap: newPrice * prev.supply,
        volume24h: prev.volume24h + amount * currentPrice,
      }));

      // Reset amount after successful trade
      setAmount(1);
    } catch (error) {
      console.error("Trade failed:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  // Setup chart
  useEffect(() => {
    if (!chartContainerRef.current) {
      return;
    }

    // Create chart options with proper types
    const chartOptions: DeepPartial<ChartOptions> = {
      layout: {
        background: { type: ColorType.Solid, color: "#000000" }, // Twitter black
        textColor: "#e7e9ea", // Twitter light text color
      },
      width: chartContainerRef.current.clientWidth,
      height: 500, // Make chart taller for hero-style display
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      grid: {
        vertLines: {
          color: "rgba(47, 51, 54, 0.6)", // Twitter dark grid lines
        },
        horzLines: {
          color: "rgba(47, 51, 54, 0.6)", // Twitter dark grid lines
        },
      },
      timeScale: {
        borderColor: "#2f3336", // Twitter border color
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 12,
        barSpacing: 3,
        fixLeftEdge: true,
        lockVisibleTimeRangeOnResize: true,
      },
      rightPriceScale: {
        borderColor: "#2f3336", // Twitter border color
        autoScale: true,
        entireTextOnly: false,
        // Show more price labels
        ticksVisible: true,
        scaleMargins: {
          top: 0.1,
          bottom: 0.1,
        },
      },
    };

    // Create chart
    const newChart = createChart(chartContainerRef.current, chartOptions);

    // Create candlestick series with proper typing
    // Based on official documentation: chart.addCandlestickSeries returns ISeriesApi<"Candlestick">
    const newSeries = newChart.addCandlestickSeries({
      upColor: "#1d9bf0", // Twitter blue
      downColor: "#f4212e", // Red for down
      borderVisible: false,
      wickUpColor: "#1d9bf0", // Twitter blue
      wickDownColor: "#f4212e", // Red for down
      priceFormat: {
        type: "price",
        precision: 8,
        minMove: 0.00000001,
      },
    });

    // Set data
    newSeries.setData(data);

    // Save references
    chart.current = newChart;
    candleSeries.current = newSeries;

    // Update current price
    if (data.length > 0) {
      setCurrentPrice(data[data.length - 1].close);
    }

    // Setup resize handler using ResizeObserver
    const observer = new ResizeObserver((entries) => {
      if (entries.length === 0 || !chart.current) return;
      const { width, height } = entries[0].contentRect;
      chart.current.applyOptions({ width, height: 500 }); // Keep height fixed for consistent hero size
      chart.current.timeScale().fitContent();
    });

    resizeObserver.current = observer;

    if (chartContainerRef.current) {
      observer.observe(chartContainerRef.current);
    }

    // Set initial time frame
    handleTimeFrameChange("1M");

    // Cleanup
    return () => {
      if (resizeObserver.current && chartContainerRef.current) {
        resizeObserver.current.unobserve(chartContainerRef.current);
      }
      if (chart.current) {
        chart.current.remove();
      }
    };
  }, []);

  // Simulate real-time updates
  useEffect(() => {
    // Create a function to update the chart with new data
    const updateChart = () => {
      if (!candleSeries.current || data.length === 0) return;

      const lastPoint = { ...data[data.length - 1] };

      // Generate a small price movement
      const priceChange = (Math.random() - 0.5) * 0.0001;
      const newClose = Math.max(lastPoint.close + priceChange, 0.0015);

      // Update high/low if needed
      const newHigh = Math.max(lastPoint.high, newClose);
      const newLow = Math.min(lastPoint.low, newClose);

      // Create updated candle
      const updatedCandle = {
        ...lastPoint,
        high: newHigh,
        low: newLow,
        close: newClose,
      };

      // Update the data state
      setData((prevData) => {
        const newData = [...prevData.slice(0, -1), updatedCandle];
        return newData;
      });

      // Update the series
      candleSeries.current.update(updatedCandle);

      // Update current price
      setCurrentPrice(newClose);

      // Update market cap based on new price
      setTokenStats((prev) => ({
        ...prev,
        price: newClose,
        marketCap: newClose * prev.supply,
      }));

      // Update timestamp
      setLastUpdate(new Date());
    };

    // Set up the interval for updates
    const interval = setInterval(updateChart, 3000);

    // Clean up the interval
    return () => clearInterval(interval);
  }, [data]);

  // Calculate price and percentage changes
  const openPrice = data.length > 0 ? data[0].open : 0;
  const priceChange = currentPrice - openPrice;
  const percentChange = openPrice > 0 ? (priceChange / openPrice) * 100 : 0;

  // Get high and low prices
  const highPrice = data.length > 0 ? Math.max(...data.map((d) => d.high)) : 0;
  const lowPrice = data.length > 0 ? Math.min(...data.map((d) => d.low)) : 0;

  // Create a periodic function to add a new candle
  useEffect(() => {
    // Function to add a new candle every day
    const addNewCandle = () => {
      if (!candleSeries.current || data.length === 0) return;

      const lastPoint = data[data.length - 1];

      // Get the next day
      const lastDate = new Date(lastPoint.time);
      lastDate.setDate(lastDate.getDate() + 1);

      // Format as YYYY-MM-DD
      const year = lastDate.getFullYear();
      const month = String(lastDate.getMonth() + 1).padStart(2, "0");
      const day = String(lastDate.getDate()).padStart(2, "0");
      const timeStr = `${year}-${month}-${day}`;

      // Starting price is the last close
      const open = lastPoint.close;

      // Generate new candle
      const high = open * (1 + Math.random() * 0.02);
      const low = open * (1 - Math.random() * 0.02);
      const close = low + Math.random() * (high - low);

      const newCandle = {
        time: timeStr,
        open,
        high,
        low,
        close,
      };

      // Update data state with the new candle
      setData((prevData) => [...prevData, newCandle]);

      // Add to the chart
      candleSeries.current.update(newCandle);

      // Update current price
      setCurrentPrice(close);
    };

    // This would normally be triggered by a real-time data feed
    // For demo purposes, we'll add a new candle every 30 seconds
    const newCandleInterval = setInterval(addNewCandle, 30000);

    return () => clearInterval(newCandleInterval);
  }, [data]);

  const totalCost = (currentPrice * amount).toFixed(2);

  return (
    <div className="flex flex-col h-screen bg-background text-foreground">
      {/* Header with creator profile */}
      <div className="border-b border-border p-4">
        <div className="flex items-center justify-between max-w-screen-2xl mx-auto">
          <div className="flex items-center">
            <img
              src={userData.profileImage}
              alt="Profile"
              className="w-12 h-12 rounded-full mr-3 border border-border"
            />
            <div>
              <h2 className="font-bold text-xl">{userData.displayName}</h2>
              <p className="text-gray-500">{userData.username}</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm text-muted-foreground">Attention Score</div>
            <div className="text-2xl font-bold text-blue-400">
              {userData.attentionScore}
            </div>
          </div>
        </div>
      </div>

      {/* Main chart and trading section */}
      <div className="flex-grow flex flex-col">
        <div className="flex-grow flex flex-col md:flex-row">
          {/* Chart area - takes 70% of the width on larger screens */}
          <div className="relative w-full md:w-8/12 flex flex-col">
            {/* Chart header with price/market cap toggle and info */}
            <div className="p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xl font-bold mr-2">
                  {userData.displayName}/USDC
                </h2>

                {/* Toggle between Price and Market Cap views */}
                <div className="flex bg-card rounded-full p-1">
                  <button
                    className={`px-3 py-1 text-sm rounded-full transition-colors ${
                      viewMode === "price"
                        ? "bg-blue-500 text-white"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    onClick={() => setViewMode("price")}
                  >
                    Price
                  </button>
                  <button
                    className={`px-3 py-1 text-sm rounded-full transition-colors ${
                      viewMode === "marketCap"
                        ? "bg-blue-500 text-white"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    onClick={() => setViewMode("marketCap")}
                  >
                    Market Cap
                  </button>
                </div>
              </div>

              {viewMode === "price" ? (
                <>
                  <div className="text-2xl font-bold text-foreground mb-1">
                    ${formatPrice(currentPrice)}
                    <span
                      className={`text-sm ml-2 ${priceChange >= 0 ? "text-green-400" : "text-red-400"}`}
                    >
                      {priceChange >= 0 ? "+" : ""}
                      {percentChange.toFixed(2)}%
                    </span>
                  </div>

                  <div className="flex gap-4 text-sm text-muted-foreground">
                    <span>
                      O
                      <span className="text-blue-400 ml-1">
                        ${formatPrice(openPrice)}
                      </span>
                    </span>
                    <span>
                      H
                      <span className="text-blue-400 ml-1">
                        ${formatPrice(highPrice)}
                      </span>
                    </span>
                    <span>
                      L
                      <span className="text-blue-400 ml-1">
                        ${formatPrice(lowPrice)}
                      </span>
                    </span>
                    <span>
                      24h Vol
                      <span className="text-blue-400 ml-1">
                        {formatLargeNumber(tokenStats.volume24h)}
                      </span>
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-2xl font-bold text-foreground mb-1">
                    ${formatLargeNumber(tokenStats.marketCap)}
                    <span
                      className={`text-sm ml-2 ${priceChange >= 0 ? "text-green-400" : "text-red-400"}`}
                    >
                      {priceChange >= 0 ? "+" : ""}
                      {percentChange.toFixed(2)}%
                    </span>
                  </div>

                  <div className="flex gap-4 text-sm text-muted-foreground">
                    <span>
                      Price
                      <span className="text-blue-400 ml-1">
                        ${formatPrice(currentPrice)}
                      </span>
                    </span>
                    <span>
                      Supply
                      <span className="text-blue-400 ml-1">
                        {(tokenStats.supply / 1000000).toFixed(2)}M
                      </span>
                    </span>
                    <span>
                      24h Vol
                      <span className="text-blue-400 ml-1">
                        {formatLargeNumber(tokenStats.volume24h)}
                      </span>
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Main Chart */}
            <div className="flex-grow relative">
              <div ref={chartContainerRef} className="w-full h-full" />
            </div>

            {/* Bottom toolbar */}
            <div className="flex justify-between items-center p-4 border-t border-border">
              <div className="flex gap-2">
                {["1D", "1W", "1M", "ALL"].map((tf) => (
                  <button
                    key={tf}
                    className={`px-3 py-1 rounded-full ${
                      timeFrame === tf
                        ? "bg-blue-500 text-white"
                        : "bg-muted text-muted-foreground hover:bg-neutral-700"
                    }`}
                    onClick={() => handleTimeFrameChange(tf)}
                  >
                    {tf}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>Last update: {lastUpdate.toLocaleTimeString()}</span>
              </div>
            </div>
          </div>

          {/* Trading component - takes 30% of the width */}
          <div className="w-full md:w-4/12 p-4 border-t md:border-t-0 md:border-l border-border">
            <div className="bg-background h-full flex flex-col">
              <h3 className="text-foreground font-bold mb-3">
                Trade {userData.displayName} Token
              </h3>

              {/* User balance display */}
              <div className="bg-card rounded-lg p-3 mb-4">
                <h4 className="text-sm text-muted-foreground mb-2">Your Balance</h4>
                <div className="flex justify-between mb-1">
                  <span className="text-foreground">USDC</span>
                  <span className="text-foreground">${balance.usdc.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-foreground">
                    {userData.displayName} Tokens
                  </span>
                  <span className="text-foreground">
                    {balance.tokens.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex gap-3 mb-4">
                <button
                  className={`flex-1 py-2 rounded-full text-sm font-medium ${
                    action === "buy"
                      ? "bg-blue-500 text-white"
                      : "bg-muted text-muted-foreground hover:bg-neutral-700"
                  }`}
                  onClick={() => setAction("buy")}
                >
                  Buy
                </button>
                <button
                  className={`flex-1 py-2 rounded-full text-sm font-medium ${
                    action === "sell"
                      ? "bg-blue-500 text-white"
                      : "bg-muted text-muted-foreground hover:bg-neutral-700"
                  }`}
                  onClick={() => setAction("sell")}
                >
                  Sell
                </button>
              </div>

              <div className="mb-4">
                <label className="block text-muted-foreground text-sm mb-1">
                  Amount
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={handleAmountChange}
                  min="0.01"
                  step="0.01"
                  className="w-full bg-muted border border-border rounded-lg p-2 text-foreground focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Quick amount buttons */}
              <div className="grid grid-cols-4 gap-2 mb-4">
                {[25, 50, 75, "Max"].map((val) => (
                  <button
                    key={val}
                    className="py-1 bg-muted text-muted-foreground hover:bg-neutral-700 rounded text-sm"
                    onClick={() => {
                      if (val === "Max") {
                        if (action === "buy") {
                          setAmount(
                            Math.floor((balance.usdc / currentPrice) * 100) /
                              100
                          );
                        } else {
                          setAmount(balance.tokens);
                        }
                      } else {
                        if (action === "buy") {
                          setAmount(
                            Math.floor(
                              ((balance.usdc * (Number(val) / 100)) /
                                currentPrice) *
                                100
                            ) / 100
                          );
                        } else {
                          setAmount(
                            Math.floor(
                              balance.tokens * (Number(val) / 100) * 100
                            ) / 100
                          );
                        }
                      }
                    }}
                  >
                    {val === "Max" ? val : `${val}%`}
                  </button>
                ))}
              </div>

              <div className="flex justify-between mb-2 text-sm">
                <span className="text-muted-foreground">Price per token:</span>
                <span className="text-foreground">
                  ${formatPrice(currentPrice)} USDC
                </span>
              </div>

              <div className="flex justify-between mb-4 text-sm">
                <span className="text-muted-foreground">Total:</span>
                <span className="text-foreground">${totalCost} USDC</span>
              </div>

              {/* Advanced trading options (collapsible) */}
              <div className="border-t border-border py-3 mb-4">
                <button className="text-sm text-blue-400 mb-2 flex items-center">
                  <span>Advanced options</span>
                  <svg className="w-4 h-4 ml-1" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M6 9L12 15L18 9"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                <div className="text-xs text-neutral-500">
                  Set limit orders, stop losses, and more
                </div>
              </div>

              {/* Price impact warning when amount is large */}
              {amount > 1000 && (
                <div className="bg-card rounded p-2 mb-4 text-xs text-yellow-400 flex items-start">
                  <Info size={14} className="mr-1 mt-0.5 flex-shrink-0" />
                  <span>
                    Large trade detected. This may impact the token price by
                    approximately {(amount * 0.0001 * 100).toFixed(2)}%.
                  </span>
                </div>
              )}

              <div className="mt-auto">
                <button
                  onClick={handleTrade}
                  disabled={isProcessing}
                  className="w-full bg-blue-500 hover:bg-blue-600 text-white py-2.5 rounded-full font-medium disabled:opacity-70"
                >
                  {isProcessing ? (
                    <span className="flex items-center justify-center">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </span>
                  ) : (
                    `${action === "buy" ? "Buy" : "Sell"} ${userData.displayName} Token`
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Creator info and metrics section */}
        <div className="p-4 border-t border-border">
          <div className="max-w-screen-2xl mx-auto">
            {/* Tabs */}
            <div className="border-b border-border mb-4">
              <div className="flex overflow-x-auto">
                <button
                  onClick={() => setTab("metrics")}
                  className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === "metrics" ? "border-blue-500 text-blue-500" : "border-transparent text-gray-500 hover:text-muted-foreground"}`}
                >
                  <div className="flex items-center">
                    <BarChart3 size={16} className="mr-2" />
                    <span>Influence Metrics</span>
                  </div>
                </button>
                <button
                  onClick={() => setTab("video")}
                  className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === "video" ? "border-blue-500 text-blue-500" : "border-transparent text-gray-500 hover:text-muted-foreground"}`}
                >
                  <div className="flex items-center">
                    <Play size={16} className="mr-2" />
                    <span>Video Performance</span>
                  </div>
                </button>
                <button
                  onClick={() => setTab("monetization")}
                  className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === "monetization" ? "border-blue-500 text-blue-500" : "border-transparent text-gray-500 hover:text-muted-foreground"}`}
                >
                  <div className="flex items-center">
                    <Award size={16} className="mr-2" />
                    <span>Value Potential</span>
                  </div>
                </button>
                <button
                  onClick={() => setTab("activity")}
                  className={`px-4 py-2 text-sm font-medium border-b-2 ${tab === "activity" ? "border-blue-500 text-blue-500" : "border-transparent text-gray-500 hover:text-muted-foreground"}`}
                >
                  <div className="flex items-center">
                    <TrendingUp size={16} className="mr-2" />
                    <span>Recent Activity</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Tab content */}
            {tab === "metrics" && (
              <>
                <CreatorMetrics
                  metrics={userData.metrics}
                  trend={userData.trend}
                />
                <div className="bg-card rounded-xl border border-border p-4 mb-4">
                  <h3 className="text-lg font-bold text-foreground mb-3">
                    Consistency Metrics
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-muted rounded-lg p-3">
                      <div className="text-xs text-muted-foreground mb-1">
                        Posting Frequency
                      </div>
                      <div className="text-lg font-bold text-foreground">
                        {userData.consistencyMetrics.posting_frequency}{" "}
                        posts/day
                      </div>
                    </div>
                    <div className="bg-muted rounded-lg p-3">
                      <div className="text-xs text-muted-foreground mb-1">
                        Content Diversity
                      </div>
                      <div className="text-lg font-bold text-foreground">
                        {userData.consistencyMetrics.content_diversity}
                      </div>
                    </div>
                    <div className="bg-muted rounded-lg p-3">
                      <div className="text-xs text-muted-foreground mb-1">
                        Schedule Adherence
                      </div>
                      <div className="text-lg font-bold text-foreground">
                        {userData.consistencyMetrics.posting_schedule_adherence}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {tab === "video" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <VideoCompletionFunnel videoMetrics={userData.videoMetrics} />
                <div className="bg-card rounded-xl border border-border p-4">
                  <h3 className="text-lg font-bold text-foreground mb-3">
                    Video Content Analysis
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-muted rounded-lg p-3">
                      <div className="text-xs text-muted-foreground mb-1">
                        Optimal Length
                      </div>
                      <div className="text-lg font-bold text-foreground">
                        30-45 sec
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        For highest completion
                      </div>
                    </div>
                    <div className="bg-muted rounded-lg p-3">
                      <div className="text-xs text-muted-foreground mb-1">
                        Best Format
                      </div>
                      <div className="text-lg font-bold text-foreground">
                        With Captions
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        42% higher engagement
                      </div>
                    </div>
                    <div className="bg-muted rounded-lg p-3">
                      <div className="text-xs text-muted-foreground mb-1">
                        Top Category
                      </div>
                      <div className="text-lg font-bold text-foreground">
                        Tech/AI
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        Highest view duration
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === "monetization" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <MonetizationBox
                  monetizationEstimates={userData.monetizationEstimates}
                />
                <div className="bg-card rounded-xl border border-border p-4">
                  <h3 className="text-lg font-bold text-foreground mb-4">
                    Creator Token Fundamentals
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between bg-muted p-3 rounded-lg">
                      <span className="text-sm text-muted-foreground">
                        Total Supply
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        1,000,000,000 tokens
                      </span>
                    </div>
                    <div className="flex justify-between bg-muted p-3 rounded-lg">
                      <span className="text-sm text-muted-foreground">
                        Creator Allocation
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        35%
                      </span>
                    </div>
                    <div className="flex justify-between bg-muted p-3 rounded-lg">
                      <span className="text-sm text-muted-foreground">
                        Community Allocation
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        45%
                      </span>
                    </div>
                    <div className="flex justify-between bg-muted p-3 rounded-lg">
                      <span className="text-sm text-muted-foreground">
                        Reserve Fund
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        20%
                      </span>
                    </div>
                    <div className="flex justify-between bg-muted p-3 rounded-lg">
                      <span className="text-sm text-muted-foreground">
                        Token Utility
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        Access, Governance, Rewards
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === "activity" && (
              <div>
                <h3 className="text-xl font-bold mb-4">Recent Activity</h3>
                <RecentTweetsSection recentTweets={userData.recentTweets} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreatorTokenChart;
