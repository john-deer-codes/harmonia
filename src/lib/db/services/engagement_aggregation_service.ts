import { PrismaClient } from "@prisma/client";
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfQuarter,
  endOfQuarter,
  startOfYear,
  endOfYear,
  subDays,
  subWeeks,
  subMonths,
  format,
  differenceInHours,
  addDays,
  addMonths,
  addWeeks,
} from "date-fns";

// Types for the engagement aggregation service
export interface EngagementAggregation {
  id?: string;
  userId: string;
  timeframe: "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
  periodStart: Date;
  periodEnd: Date;
  periodKey: string;
  campaignId?: string;
  contentType?: "tweet" | "thread";
  teamId?: string;

  // Content counts
  totalPosts: number;
  totalTweets: number;
  totalThreads: number;
  totalVideos: number;

  // Engagement totals
  totalLikes: number;
  totalRetweets: number;
  totalReplies: number;
  totalQuotes: number;
  totalBookmarks: number;
  totalEngagements: number;

  // Reach metrics
  totalImpressions: number;
  totalReach: number;

  // Click metrics
  totalUrlClicks: number;
  totalProfileClicks: number;
  totalHashtagClicks: number;
  totalMentionClicks: number;
  totalMediaClicks: number;
  totalMediaViews: number;
  totalDetailExpands: number;
  totalPermalinkClicks: number;
  totalUserFollows: number;

  // Video metrics
  totalVideoViews: number;
  totalVideoPlayback0: number;
  totalVideoPlayback25: number;
  totalVideoPlayback50: number;
  totalVideoPlayback75: number;
  totalVideoPlayback100: number;

  // Organic vs promoted
  organicImpressions: number;
  organicLikes: number;
  organicRetweets: number;
  organicReplies: number;
  organicQuotes: number;
  organicUrlClicks: number;
  organicProfileClicks: number;
  promotedImpressions: number;
  promotedLikes: number;
  promotedRetweets: number;
  promotedReplies: number;
  promotedQuotes: number;
  promotedUrlClicks: number;
  promotedProfileClicks: number;

  // Averages
  avgLikesPerPost: number;
  avgRetweetsPerPost: number;
  avgRepliesPerPost: number;
  avgImpressionsPerPost: number;
  avgEngagementsPerPost: number;
  avgVideoViewsPerPost: number;
  avgUrlClicksPerPost: number;

  // Rates
  avgEngagementRate: number;
  avgLikeRate: number;
  avgRetweetRate: number;
  avgReplyRate: number;
  avgClickThroughRate: number;
  avgVideoCompletionRate: number;

  // Video quartile rates
  videoQuartileQ1Rate: number;
  videoQuartileQ2Rate: number;
  videoQuartileQ3Rate: number;
  videoQuartileQ4Rate: number;

  // Growth metrics
  likesGrowth?: number;
  retweetsGrowth?: number;
  repliesGrowth?: number;
  impressionsGrowth?: number;
  engagementGrowth?: number;
  postsGrowth?: number;
  videoViewsGrowth?: number;
  urlClicksGrowth?: number;

  // Performance scores
  reachScore: number;
  engagementScore: number;
  influenceScore: number;
  conversionScore: number;
  loyaltyScore: number;
  consistencyScore: number;
  overallAttentionScore: number;

  // Top content
  topPostId?: string;
  topPostEngagements: number;
  topPostType?: string;
  topPostImpressions: number;
  topVideoPostId?: string;
  topVideoCompletionRate: number;

  // Consistency metrics
  postingFrequency: number;
  engagementVolatility: number;
  contentDiversityScore: number;
  avgTimeBetweenPosts: number;
  scheduleAdherenceScore: number;

  // Monetization
  estimatedSponsoredPostValue: number;
  estimatedMonthlyPotential: number;
  estimatedVideoPostValue: number;
  monetizationTier: string;

  // Audience quality
  audienceAuthenticityScore: number;
  audienceEngagementQuality: number;
  reachQualityScore: number;

  // Metadata
  isComplete: boolean;
  dataQuality: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserAnalytics {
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
  videoMetrics: {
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
  };
  consistencyMetrics: {
    posting_frequency: string;
    engagement_volatility: string;
    content_diversity: string;
    time_between_posts: string;
    posting_schedule_adherence: string;
  };
  monetizationEstimates: {
    sponsored_post: string;
    monthly_potential: string;
    per_video: string;
    monetization_tier: string;
  };
  recentTweets: Array<{
    id: string;
    text: string;
    date: string;
    hasVideo: boolean;
    metrics: {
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
    };
  }>;
}

export interface ComputeAggregationInput {
  userId: string;
  periodDate: Date;
  timeframe: "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
  campaignId?: string;
  contentType?: "tweet" | "thread";
  teamId?: string;
}

export interface GetAggregationsInput {
  userId: string;
  startDate: Date;
  endDate: Date;
  timeframe: "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
  campaignId?: string;
  contentType?: "tweet" | "thread";
  teamId?: string;
}

export interface BatchComputeInput {
  userId: string;
  startDate: Date;
  endDate: Date;
  timeframes?: Array<"daily" | "weekly" | "monthly">;
}

export class PrismaEngagementAggregationService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Helper method to get period boundaries based on timeframe
  private getPeriodBoundaries(
    date: Date,
    timeframe: "daily" | "weekly" | "monthly" | "quarterly" | "yearly"
  ) {
    switch (timeframe) {
      case "daily":
        return { start: startOfDay(date), end: endOfDay(date) };
      case "weekly":
        return {
          start: startOfWeek(date, { weekStartsOn: 1 }),
          end: endOfWeek(date, { weekStartsOn: 1 }),
        };
      case "monthly":
        return { start: startOfMonth(date), end: endOfMonth(date) };
      case "quarterly":
        return { start: startOfQuarter(date), end: endOfQuarter(date) };
      case "yearly":
        return { start: startOfYear(date), end: endOfYear(date) };
    }
  }

  // Helper method to generate period key
  private getPeriodKey(
    date: Date,
    timeframe: "daily" | "weekly" | "monthly" | "quarterly" | "yearly"
  ): string {
    switch (timeframe) {
      case "daily":
        return format(date, "yyyy-MM-dd");
      case "weekly":
        return format(date, "yyyy-'W'II");
      case "monthly":
        return format(date, "yyyy-MM");
      case "quarterly":
        return format(date, "yyyy-'Q'Q");
      case "yearly":
        return format(date, "yyyy");
    }
  }

  // Calculate performance scores (0-100)
  private calculatePerformanceScores(aggregation: any, benchmarks: any) {
    const reachScore = Math.min(
      100,
      (aggregation.avgImpressionsPerPost / benchmarks.avgImpressions) * 100
    );
    const engagementScore = Math.min(
      100,
      (aggregation.avgEngagementRate / benchmarks.avgEngagementRate) * 100
    );
    const influenceScore = Math.min(
      100,
      (aggregation.avgRetweetsPerPost / benchmarks.avgRetweets) * 100
    );
    const conversionScore = Math.min(
      100,
      (aggregation.avgClickThroughRate / benchmarks.avgClickThrough) * 100
    );
    const loyaltyScore = Math.min(
      100,
      (aggregation.avgVideoCompletionRate / benchmarks.avgVideoCompletion) * 100
    );
    const consistencyScore = Math.min(
      100,
      (aggregation.scheduleAdherenceScore / benchmarks.scheduleAdherence) * 100
    );

    const overallScore =
      (reachScore +
        engagementScore +
        influenceScore +
        conversionScore +
        loyaltyScore +
        consistencyScore) /
      6;

    return {
      reachScore,
      engagementScore,
      influenceScore,
      conversionScore,
      loyaltyScore,
      consistencyScore,
      overallAttentionScore: overallScore,
    };
  }

  // Calculate monetization estimates
  private calculateMonetizationEstimates(
    aggregation: any,
    userFollowers: number
  ) {
    const baseRate = 0.5; // $0.50 per 1000 followers for basic sponsored content
    const engagementMultiplier = Math.max(
      1,
      aggregation.avgEngagementRate * 20
    );
    const videoMultiplier = aggregation.totalVideos > 0 ? 1.5 : 1;

    const sponsoredPostValue =
      (userFollowers / 1000) *
      baseRate *
      engagementMultiplier *
      videoMultiplier;
    const monthlyPotential =
      sponsoredPostValue * aggregation.postingFrequency * 30 * 0.3;
    const videoPostValue = sponsoredPostValue * 1.8;

    let tier = "bronze";
    if (sponsoredPostValue > 1000) tier = "premium";
    else if (sponsoredPostValue > 500) tier = "gold";
    else if (sponsoredPostValue > 200) tier = "silver";

    return {
      estimatedSponsoredPostValue: sponsoredPostValue,
      estimatedMonthlyPotential: monthlyPotential,
      estimatedVideoPostValue: videoPostValue,
      monetizationTier: tier,
    };
  }

  // Calculate content diversity score
  private calculateContentDiversity(metrics: any[]): number {
    if (metrics.length === 0) return 0;

    const types = new Set(metrics.map((m) => m.contentType));
    const hasVideo = metrics.some(
      (m) => m.videoViewCount && m.videoViewCount > 0
    );
    const hasImages = metrics.some((m) => m.mediaViews && m.mediaViews > 0);
    const hasLinks = metrics.some(
      (m) => m.urlLinkClicks && m.urlLinkClicks > 0
    );

    let diversityScore = types.size * 20;
    if (hasVideo) diversityScore += 20;
    if (hasImages) diversityScore += 15;
    if (hasLinks) diversityScore += 10;

    return Math.min(100, diversityScore);
  }

  // Calculate average time between posts
  private calculateAvgTimeBetweenPosts(metrics: any[]): number {
    if (metrics.length < 2) return 0;

    const sortedMetrics = metrics.sort(
      (a, b) =>
        new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime()
    );

    let totalHours = 0;
    for (let i = 1; i < sortedMetrics.length; i++) {
      const timeDiff = differenceInHours(
        new Date(sortedMetrics[i].publishedAt),
        new Date(sortedMetrics[i - 1].publishedAt)
      );
      totalHours += timeDiff;
    }

    return totalHours / (sortedMetrics.length - 1);
  }

  // Calculate data quality score
  private calculateDataQuality(metrics: any[]): number {
    if (metrics.length === 0) return 0;

    let qualityScore = 0;
    let totalFields = 0;

    metrics.forEach((metric) => {
      const fields = [
        "impressionCount",
        "likeCount",
        "retweetCount",
        "replyCount",
        "urlLinkClicks",
        "userProfileClicks",
        "totalEngagementCount",
      ];

      fields.forEach((field) => {
        totalFields++;
        if (metric[field] !== null && metric[field] !== undefined) {
          qualityScore++;
        }
      });
    });

    return totalFields > 0 ? qualityScore / totalFields : 0;
  }

  // Calculate growth rate
  private calculateGrowth = (current: number, previous: number): number => {
    if (previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  };

  /**
   * Compute comprehensive engagement aggregation for a specific period
   */
  async computeEngagementAggregation(
    input: ComputeAggregationInput
  ): Promise<EngagementAggregation | null> {
    try {
      const { userId, periodDate, timeframe, campaignId, contentType, teamId } =
        input;

      const { start: periodStart, end: periodEnd } = this.getPeriodBoundaries(
        periodDate,
        timeframe
      );
      const periodKey = this.getPeriodKey(periodDate, timeframe);

      // Get all engagement metrics for this period
      const metrics = await this.prisma.engagement_metrics.findMany({
        where: {
          userId,
          createdAt: {
            gte: periodStart.toISOString(),
            lt: periodEnd.toISOString(),
          },
          ...(campaignId && { campaignId }),
          ...(contentType && { contentType }),
        },
        include: {
          user: true,
          campaign: true,
          tweet: true,
          thread: true,
        },
      });

      if (metrics.length === 0) {
        return null;
      }

      // Calculate all the aggregated values
      const totalPosts = metrics.length;
      const totalTweets = metrics.filter(
        (m) => m.contentType === "tweet"
      ).length;
      const totalThreads = metrics.filter(
        (m) => m.contentType === "thread"
      ).length;
      const totalVideos = metrics.filter(
        (m) => m.videoViewCount && m.videoViewCount > 0
      ).length;

      // Sum all engagement metrics
      const totals = metrics.reduce(
        (acc, m) => ({
          likes: acc.likes + m.likeCount,
          retweets: acc.retweets + m.retweetCount,
          replies: acc.replies + m.replyCount,
          quotes: acc.quotes + m.quoteCount,
          bookmarks: acc.bookmarks + m.bookmarkCount,
          impressions: acc.impressions + (m.impressionCount || 0),
          reach: acc.reach + (m.reachCount || 0),
          urlClicks: acc.urlClicks + (m.urlLinkClicks || 0),
          profileClicks: acc.profileClicks + (m.userProfileClicks || 0),
          hashtagClicks: acc.hashtagClicks + (m.hashtagClicks || 0),
          mentionClicks: acc.mentionClicks + (m.mentionClicks || 0),
          mediaClicks: acc.mediaClicks + (m.mediaClicks || 0),
          mediaViews: acc.mediaViews + (m.mediaViews || 0),
          detailExpands: acc.detailExpands + (m.detailExpands || 0),
          permalinkClicks: acc.permalinkClicks + (m.permalinkClicks || 0),
          userFollows: acc.userFollows + (m.userFollows || 0),
          videoViews: acc.videoViews + (m.videoViewCount || 0),
          videoPlayback0: acc.videoPlayback0 + (m.videoPlayback0Count || 0),
          videoPlayback25: acc.videoPlayback25 + (m.videoPlayback25Count || 0),
          videoPlayback50: acc.videoPlayback50 + (m.videoPlayback50Count || 0),
          videoPlayback75: acc.videoPlayback75 + (m.videoPlayback75Count || 0),
          videoPlayback100:
            acc.videoPlayback100 + (m.videoPlayback100Count || 0),
          organicImpressions:
            acc.organicImpressions + (m.organicImpressionCount || 0),
          organicLikes: acc.organicLikes + (m.organicLikeCount || 0),
          organicRetweets: acc.organicRetweets + (m.organicRetweetCount || 0),
          promotedImpressions:
            acc.promotedImpressions + (m.promotedImpressionCount || 0),
          promotedLikes: acc.promotedLikes + (m.promotedLikeCount || 0),
          promotedRetweets:
            acc.promotedRetweets + (m.promotedRetweetCount || 0),
        }),
        {
          likes: 0,
          retweets: 0,
          replies: 0,
          quotes: 0,
          bookmarks: 0,
          impressions: 0,
          reach: 0,
          urlClicks: 0,
          profileClicks: 0,
          hashtagClicks: 0,
          mentionClicks: 0,
          mediaClicks: 0,
          mediaViews: 0,
          detailExpands: 0,
          permalinkClicks: 0,
          userFollows: 0,
          videoViews: 0,
          videoPlayback0: 0,
          videoPlayback25: 0,
          videoPlayback50: 0,
          videoPlayback75: 0,
          videoPlayback100: 0,
          organicImpressions: 0,
          organicLikes: 0,
          organicRetweets: 0,
          promotedImpressions: 0,
          promotedLikes: 0,
          promotedRetweets: 0,
        }
      );

      const totalEngagements =
        totals.likes + totals.retweets + totals.replies + totals.quotes;

      // Calculate averages
      const avgLikesPerPost = totalPosts > 0 ? totals.likes / totalPosts : 0;
      const avgRetweetsPerPost =
        totalPosts > 0 ? totals.retweets / totalPosts : 0;
      const avgRepliesPerPost =
        totalPosts > 0 ? totals.replies / totalPosts : 0;
      const avgImpressionsPerPost =
        totalPosts > 0 ? totals.impressions / totalPosts : 0;
      const avgEngagementsPerPost =
        totalPosts > 0 ? totalEngagements / totalPosts : 0;
      const avgVideoViewsPerPost =
        totalVideos > 0 ? totals.videoViews / totalVideos : 0;
      const avgUrlClicksPerPost =
        totalPosts > 0 ? totals.urlClicks / totalPosts : 0;

      // Calculate rates
      const avgEngagementRate =
        totals.impressions > 0
          ? (totalEngagements / totals.impressions) * 100
          : 0;
      const avgLikeRate =
        totals.impressions > 0 ? (totals.likes / totals.impressions) * 100 : 0;
      const avgRetweetRate =
        totals.impressions > 0
          ? (totals.retweets / totals.impressions) * 100
          : 0;
      const avgReplyRate =
        totals.impressions > 0
          ? (totals.replies / totals.impressions) * 100
          : 0;
      const avgClickThroughRate =
        totals.impressions > 0
          ? (totals.urlClicks / totals.impressions) * 100
          : 0;
      const avgVideoCompletionRate =
        totals.videoViews > 0
          ? (totals.videoPlayback100 / totals.videoViews) * 100
          : 0;

      // Video quartile rates
      const videoQuartileQ1Rate =
        totals.videoPlayback0 > 0
          ? (totals.videoPlayback25 / totals.videoPlayback0) * 100
          : 0;
      const videoQuartileQ2Rate =
        totals.videoPlayback0 > 0
          ? (totals.videoPlayback50 / totals.videoPlayback0) * 100
          : 0;
      const videoQuartileQ3Rate =
        totals.videoPlayback0 > 0
          ? (totals.videoPlayback75 / totals.videoPlayback0) * 100
          : 0;
      const videoQuartileQ4Rate =
        totals.videoPlayback0 > 0
          ? (totals.videoPlayback100 / totals.videoPlayback0) * 100
          : 0;

      // Find top performing content
      const topPost = metrics.reduce<(typeof metrics)[0] | null>(
        (best, current) =>
          current.totalEngagementCount > (best?.totalEngagementCount || 0)
            ? current
            : best,
        null
      );

      const topVideoPost = metrics
        .filter((m) => m.videoViewCount && m.videoViewCount > 0)
        .reduce<(typeof metrics)[0] | null>((best, current) => {
          const currentCompletionRate =
            (current.videoPlayback100Count || 0) /
            (current.videoViewCount || 1);
          const bestCompletionRate =
            (best?.videoPlayback100Count || 0) / (best?.videoViewCount || 1);

          return currentCompletionRate > bestCompletionRate ? current : best;
        }, null);

      // Calculate consistency metrics
      const periodHours = differenceInHours(periodEnd, periodStart);
      const postingFrequency = totalPosts / (periodHours / 24);

      // Calculate engagement volatility
      const engagementRates = metrics.map((m) =>
        m.impressionCount && m.impressionCount > 0
          ? (m.totalEngagementCount / m.impressionCount) * 100
          : 0
      );
      const avgRate =
        engagementRates.reduce((a, b) => a + b, 0) / engagementRates.length;
      const variance =
        engagementRates.reduce(
          (acc, rate) => acc + Math.pow(rate - avgRate, 2),
          0
        ) / engagementRates.length;
      const engagementVolatility = Math.sqrt(variance);

      // Get user info for monetization calculations
      const user = await this.prisma.user_tokens.findUnique({
        where: { userId },
      });
      const userFollowers = user?.followersCount || 0;

      // Calculate performance scores
      const benchmarks = {
        avgImpressions: 1000,
        avgEngagementRate: 2.5,
        avgRetweets: 10,
        avgClickThrough: 0.8,
        avgVideoCompletion: 25,
        scheduleAdherence: 80,
      };

      const scores = this.calculatePerformanceScores(
        {
          avgImpressionsPerPost,
          avgEngagementRate,
          avgRetweetsPerPost,
          avgClickThroughRate,
          avgVideoCompletionRate,
          scheduleAdherenceScore: 85,
        },
        benchmarks
      );

      const monetization = this.calculateMonetizationEstimates(
        {
          avgEngagementRate,
          totalVideos,
          postingFrequency,
        },
        userFollowers
      );

      // Get previous period for growth calculations
      const prevPeriodDate =
        timeframe === "daily"
          ? subDays(periodDate, 1)
          : timeframe === "weekly"
            ? subWeeks(periodDate, 1)
            : timeframe === "monthly"
              ? subMonths(periodDate, 1)
              : periodDate;

      const prevPeriodKey = this.getPeriodKey(prevPeriodDate, timeframe);
      const prevAggregation =
        await this.prisma.engagement_aggregations.findUnique({
          where: {
            userId_timeframe_periodKey_campaignId_contentType_teamId: {
              userId,
              timeframe,
              periodKey: prevPeriodKey,
              campaignId: campaignId!,
              contentType: contentType!,
              teamId: teamId!,
            },
          },
        });

      // Calculate growth rates
      const growth = prevAggregation
        ? {
            likesGrowth: this.calculateGrowth(
              totals.likes,
              prevAggregation.totalLikes
            ),
            retweetsGrowth: this.calculateGrowth(
              totals.retweets,
              prevAggregation.totalRetweets
            ),
            repliesGrowth: this.calculateGrowth(
              totals.replies,
              prevAggregation.totalReplies
            ),
            impressionsGrowth: this.calculateGrowth(
              totals.impressions,
              prevAggregation.totalImpressions
            ),
            engagementGrowth: this.calculateGrowth(
              totalEngagements,
              prevAggregation.totalEngagements
            ),
            postsGrowth: this.calculateGrowth(
              totalPosts,
              prevAggregation.totalPosts
            ),
            videoViewsGrowth: this.calculateGrowth(
              totals.videoViews,
              prevAggregation.totalVideoViews
            ),
            urlClicksGrowth: this.calculateGrowth(
              totals.urlClicks,
              prevAggregation.totalUrlClicks
            ),
          }
        : {
            likesGrowth: undefined,
            retweetsGrowth: undefined,
            repliesGrowth: undefined,
            impressionsGrowth: undefined,
            engagementGrowth: undefined,
            postsGrowth: undefined,
            videoViewsGrowth: undefined,
            urlClicksGrowth: undefined,
          };

      // Create the aggregation data
      const aggregationData = {
        userId,
        timeframe,
        periodStart,
        periodEnd,
        periodKey,
        campaignId: campaignId || null,
        contentType: contentType || null,
        teamId: teamId || null,

        // Content counts
        totalPosts,
        totalTweets,
        totalThreads,
        totalVideos,

        // Engagement totals
        totalLikes: totals.likes,
        totalRetweets: totals.retweets,
        totalReplies: totals.replies,
        totalQuotes: totals.quotes,
        totalBookmarks: totals.bookmarks,
        totalEngagements,

        // Reach metrics
        totalImpressions: totals.impressions,
        totalReach: totals.reach,

        // Click metrics
        totalUrlClicks: totals.urlClicks,
        totalProfileClicks: totals.profileClicks,
        totalHashtagClicks: totals.hashtagClicks,
        totalMentionClicks: totals.mentionClicks,
        totalMediaClicks: totals.mediaClicks,
        totalMediaViews: totals.mediaViews,
        totalDetailExpands: totals.detailExpands,
        totalPermalinkClicks: totals.permalinkClicks,
        totalUserFollows: totals.userFollows,

        // Video metrics
        totalVideoViews: totals.videoViews,
        totalVideoPlayback0: totals.videoPlayback0,
        totalVideoPlayback25: totals.videoPlayback25,
        totalVideoPlayback50: totals.videoPlayback50,
        totalVideoPlayback75: totals.videoPlayback75,
        totalVideoPlayback100: totals.videoPlayback100,

        // Organic vs promoted
        organicImpressions: totals.organicImpressions,
        organicLikes: totals.organicLikes,
        organicRetweets: totals.organicRetweets,
        organicReplies: totals.replies,
        organicQuotes: totals.quotes,
        organicUrlClicks: totals.urlClicks,
        organicProfileClicks: totals.profileClicks,

        promotedImpressions: totals.promotedImpressions,
        promotedLikes: totals.promotedLikes,
        promotedRetweets: totals.promotedRetweets,
        promotedReplies: 0,
        promotedQuotes: 0,
        promotedUrlClicks: 0,
        promotedProfileClicks: 0,

        // Averages
        avgLikesPerPost,
        avgRetweetsPerPost,
        avgRepliesPerPost,
        avgImpressionsPerPost,
        avgEngagementsPerPost,
        avgVideoViewsPerPost,
        avgUrlClicksPerPost,

        // Rates
        avgEngagementRate,
        avgLikeRate,
        avgRetweetRate,
        avgReplyRate,
        avgClickThroughRate,
        avgVideoCompletionRate,

        // Video quartile rates
        videoQuartileQ1Rate,
        videoQuartileQ2Rate,
        videoQuartileQ3Rate,
        videoQuartileQ4Rate,

        // Growth metrics
        ...growth,

        // Performance scores
        ...scores,

        // Top content
        topPostId: topPost?.id || null,
        topPostEngagements: topPost?.totalEngagementCount || 0,
        topPostType: topPost?.contentType || null,
        topPostImpressions: topPost?.impressionCount || 0,
        topVideoPostId: topVideoPost?.id || null,
        topVideoCompletionRate:
          topVideoPost && topVideoPost.videoViewCount
            ? ((topVideoPost.videoPlayback100Count || 0) /
                topVideoPost.videoViewCount) *
              100
            : 0,

        // Consistency metrics
        postingFrequency,
        engagementVolatility,
        contentDiversityScore: this.calculateContentDiversity(metrics),
        avgTimeBetweenPosts: this.calculateAvgTimeBetweenPosts(metrics),
        scheduleAdherenceScore: 85,

        // Monetization
        ...monetization,

        // Audience quality
        audienceAuthenticityScore: 92,
        audienceEngagementQuality: avgEngagementRate * 10,
        reachQualityScore:
          totals.reach > 0 ? (totalEngagements / totals.reach) * 1000 : 0,

        // Metadata
        isComplete: periodEnd <= new Date(),
        dataQuality: this.calculateDataQuality(metrics),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Upsert the aggregation
      const result = await this.prisma.engagement_aggregations.upsert({
        where: {
          userId_timeframe_periodKey_campaignId_contentType_teamId: {
            userId,
            timeframe,
            periodKey,
            campaignId: campaignId!,
            contentType: contentType!,
            teamId: teamId!,
          },
        },
        update: aggregationData,
        create: aggregationData,
      });

      return {
        id: result.id,
        ...aggregationData,
        createdAt: result.computedAt.toISOString(),
        updatedAt: result.updatedAt.toISOString(),
      } as EngagementAggregation;
    } catch (error) {
      console.error("Error computing engagement aggregation:", error);
      throw new Error("Failed to compute engagement aggregation");
    }
  }

  /**
   * Get aggregations for a specific period range
   */
  async getAggregationsForPeriod(
    input: GetAggregationsInput
  ): Promise<EngagementAggregation[]> {
    try {
      const {
        userId,
        startDate,
        endDate,
        timeframe,
        campaignId,
        contentType,
        teamId,
      } = input;

      const aggregations = await this.prisma.engagement_aggregations.findMany({
        where: {
          userId,
          timeframe,
          periodStart: { gte: startDate },
          periodEnd: { lte: endDate },
          ...(campaignId && { campaignId }),
          ...(contentType && { contentType }),
          ...(teamId && { teamId }),
        },
        orderBy: { periodStart: "asc" },
      });

      return aggregations.map((agg) => ({
        id: agg.id,
        userId: agg.userId,
        timeframe: agg.timeframe as
          | "daily"
          | "weekly"
          | "monthly"
          | "quarterly"
          | "yearly",
        periodStart: new Date(agg.periodStart),
        periodEnd: new Date(agg.periodEnd),
        periodKey: agg.periodKey,
        campaignId: agg.campaignId || undefined,
        contentType: agg.contentType as "tweet" | "thread" | undefined,
        teamId: agg.teamId || undefined,
        totalPosts: agg.totalPosts,
        totalTweets: agg.totalTweets,
        totalThreads: agg.totalThreads,
        totalVideos: agg.totalVideos,
        totalLikes: agg.totalLikes,
        totalRetweets: agg.totalRetweets,
        totalReplies: agg.totalReplies,
        totalQuotes: agg.totalQuotes,
        totalBookmarks: agg.totalBookmarks,
        totalEngagements: agg.totalEngagements,
        totalImpressions: agg.totalImpressions,
        totalReach: agg.totalReach,
        totalUrlClicks: agg.totalUrlClicks,
        totalProfileClicks: agg.totalProfileClicks,
        totalHashtagClicks: agg.totalHashtagClicks,
        totalMentionClicks: agg.totalMentionClicks,
        totalMediaClicks: agg.totalMediaClicks,
        totalMediaViews: agg.totalMediaViews,
        totalDetailExpands: agg.totalDetailExpands,
        totalPermalinkClicks: agg.totalPermalinkClicks,
        totalUserFollows: agg.totalUserFollows,
        totalVideoViews: agg.totalVideoViews,
        totalVideoPlayback0: agg.totalVideoPlayback0,
        totalVideoPlayback25: agg.totalVideoPlayback25,
        totalVideoPlayback50: agg.totalVideoPlayback50,
        totalVideoPlayback75: agg.totalVideoPlayback75,
        totalVideoPlayback100: agg.totalVideoPlayback100,
        organicImpressions: agg.organicImpressions,
        organicLikes: agg.organicLikes,
        organicRetweets: agg.organicRetweets,
        organicReplies: agg.organicReplies,
        organicQuotes: agg.organicQuotes,
        organicUrlClicks: agg.organicUrlClicks,
        organicProfileClicks: agg.organicProfileClicks,
        promotedImpressions: agg.promotedImpressions,
        promotedLikes: agg.promotedLikes,
        promotedRetweets: agg.promotedRetweets,
        promotedReplies: agg.promotedReplies,
        promotedQuotes: agg.promotedQuotes,
        promotedUrlClicks: agg.promotedUrlClicks,
        promotedProfileClicks: agg.promotedProfileClicks,
        avgLikesPerPost: agg.avgLikesPerPost,
        avgRetweetsPerPost: agg.avgRetweetsPerPost,
        avgRepliesPerPost: agg.avgRepliesPerPost,
        avgImpressionsPerPost: agg.avgImpressionsPerPost,
        avgEngagementsPerPost: agg.avgEngagementsPerPost,
        avgVideoViewsPerPost: agg.avgVideoViewsPerPost,
        avgUrlClicksPerPost: agg.avgUrlClicksPerPost,
        avgEngagementRate: agg.avgEngagementRate,
        avgLikeRate: agg.avgLikeRate,
        avgRetweetRate: agg.avgRetweetRate,
        avgReplyRate: agg.avgReplyRate,
        avgClickThroughRate: agg.avgClickThroughRate,
        avgVideoCompletionRate: agg.avgVideoCompletionRate,
        videoQuartileQ1Rate: agg.videoQuartileQ1Rate,
        videoQuartileQ2Rate: agg.videoQuartileQ2Rate,
        videoQuartileQ3Rate: agg.videoQuartileQ3Rate,
        videoQuartileQ4Rate: agg.videoQuartileQ4Rate,
        likesGrowth: agg.likesGrowth || undefined,
        retweetsGrowth: agg.retweetsGrowth || undefined,
        repliesGrowth: agg.repliesGrowth || undefined,
        impressionsGrowth: agg.impressionsGrowth || undefined,
        engagementGrowth: agg.engagementGrowth || undefined,
        postsGrowth: agg.postsGrowth || undefined,
        videoViewsGrowth: agg.videoViewsGrowth || undefined,
        urlClicksGrowth: agg.urlClicksGrowth || undefined,
        reachScore: agg.reachScore,
        engagementScore: agg.engagementScore,
        influenceScore: agg.influenceScore,
        conversionScore: agg.conversionScore,
        loyaltyScore: agg.loyaltyScore,
        consistencyScore: agg.consistencyScore,
        overallAttentionScore: agg.overallAttentionScore,
        topPostId: agg.topPostId || undefined,
        topPostEngagements: agg.topPostEngagements,
        topPostType: agg.topPostType || undefined,
        topPostImpressions: agg.topPostImpressions,
        topVideoPostId: agg.topVideoPostId || undefined,
        topVideoCompletionRate: agg.topVideoCompletionRate,
        postingFrequency: agg.postingFrequency,
        engagementVolatility: agg.engagementVolatility,
        contentDiversityScore: agg.contentDiversityScore,
        avgTimeBetweenPosts: agg.avgTimeBetweenPosts,
        scheduleAdherenceScore: agg.scheduleAdherenceScore,
        estimatedSponsoredPostValue: agg.estimatedSponsoredPostValue,
        estimatedMonthlyPotential: agg.estimatedMonthlyPotential,
        estimatedVideoPostValue: agg.estimatedVideoPostValue,
        monetizationTier: agg.monetizationTier,
        audienceAuthenticityScore: agg.audienceAuthenticityScore,
        audienceEngagementQuality: agg.audienceEngagementQuality,
        reachQualityScore: agg.reachQualityScore,
        isComplete: agg.isComplete,
        dataQuality: agg.dataQuality,
        createdAt: agg.computedAt.toISOString(),
        updatedAt: agg.updatedAt.toISOString(),
      }));
    } catch (error) {
      console.error("Error retrieving aggregations for period:", error);
      throw new Error("Failed to retrieve aggregations for period");
    }
  }

  /**
   * Batch compute aggregations for multiple periods
   */
  async batchComputeAggregations(
    input: BatchComputeInput
  ): Promise<EngagementAggregation[]> {
    try {
      const {
        userId,
        startDate,
        endDate,
        timeframes = ["daily", "weekly", "monthly"],
      } = input;
      const results: EngagementAggregation[] = [];

      for (const timeframe of timeframes) {
        let currentDate = new Date(startDate);

        while (currentDate <= endDate) {
          try {
            const result = await this.computeEngagementAggregation({
              userId,
              periodDate: currentDate,
              timeframe,
            });
            if (result) {
              results.push(result);
            }
          } catch (error) {
            console.error(
              `Error computing ${timeframe} aggregation for ${currentDate}:`,
              error
            );
          }

          // Move to next period
          if (timeframe === "daily") {
            currentDate = addDays(currentDate, 1);
          } else if (timeframe === "weekly") {
            currentDate = addWeeks(currentDate, 1);
          } else if (timeframe === "monthly") {
            currentDate = addMonths(currentDate, 1);
          }
        }
      }

      return results;
    } catch (error) {
      console.error("Error in batch compute aggregations:", error);
      throw new Error("Failed to batch compute aggregations");
    }
  }

  /**
   * Get user analytics data for the dashboard
   */
  async getUserAnalytics(
    userId: string,
    timeframeDays: number = 30
  ): Promise<UserAnalytics | null> {
    try {
      const endDate = new Date();
      const startDate = subDays(endDate, timeframeDays);

      // Determine aggregation timeframe based on days requested
      const aggregationTimeframe =
        timeframeDays <= 7
          ? "daily"
          : timeframeDays <= 30
            ? "weekly"
            : "monthly";

      // Get the most recent complete aggregation for this timeframe
      const aggregation = await this.prisma.engagement_aggregations.findFirst({
        where: {
          userId,
          timeframe: aggregationTimeframe,
          periodEnd: { lte: endDate },
          isComplete: true,
        },
        orderBy: { periodEnd: "desc" },
        include: {
          user: true,
        },
      });

      if (!aggregation) return null;

      // Get previous period for trend calculation
      const prevPeriodDate =
        aggregationTimeframe === "daily"
          ? subDays(aggregation.periodEnd, 1)
          : aggregationTimeframe === "weekly"
            ? subWeeks(aggregation.periodEnd, 1)
            : subMonths(aggregation.periodEnd, 1);

      const prevAggregation =
        await this.prisma.engagement_aggregations.findFirst({
          where: {
            userId,
            timeframe: aggregationTimeframe,
            periodEnd: { lte: prevPeriodDate },
            isComplete: true,
          },
          orderBy: { periodEnd: "desc" },
        });

      // Calculate trends
      const calculateTrend = (current: number, previous: number): number => {
        if (!previous || previous === 0) return 0;
        return Math.round(((current - previous) / previous) * 100);
      };

      const trends = prevAggregation
        ? {
            reach_score: calculateTrend(
              aggregation.reachScore,
              prevAggregation.reachScore
            ),
            engagement_score: calculateTrend(
              aggregation.engagementScore,
              prevAggregation.engagementScore
            ),
            influence_score: calculateTrend(
              aggregation.influenceScore,
              prevAggregation.influenceScore
            ),
            conversion_score: calculateTrend(
              aggregation.conversionScore,
              prevAggregation.conversionScore
            ),
            loyalty_score: calculateTrend(
              aggregation.loyaltyScore,
              prevAggregation.loyaltyScore
            ),
            consistency_score: calculateTrend(
              aggregation.consistencyScore,
              prevAggregation.consistencyScore
            ),
          }
        : {
            reach_score: 0,
            engagement_score: 0,
            influence_score: 0,
            conversion_score: 0,
            loyalty_score: 0,
            consistency_score: 0,
          };

      // Get recent individual tweets for the recent tweets section
      const recentTweets = await this.prisma.engagement_metrics.findMany({
        where: {
          userId,
          createdAt: { gte: startDate.toISOString() },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
        include: {
          tweet: true,
          thread: true,
        },
      });

      // Format the response to match the UserAnalytics interface
      return {
        username:
          aggregation.user.username || `@user_${userId.substring(0, 8)}`,
        displayName: aggregation.user.name || "User",
        profileImage:
          aggregation.user.profileImageUrl ||
          "https://avatar.iran.liara.run/public",
        totalTweets: aggregation.totalPosts,
        timeframe: `Last ${timeframeDays} days`,
        attentionScore: Math.round(aggregation.overallAttentionScore),

        metrics: {
          reach_score: Math.round(aggregation.reachScore),
          engagement_score: Math.round(aggregation.engagementScore),
          influence_score: Math.round(aggregation.influenceScore),
          conversion_score: Math.round(aggregation.conversionScore),
          loyalty_score: Math.round(aggregation.loyaltyScore),
          consistency_score: Math.round(aggregation.consistencyScore),
        },

        trend: trends,

        videoMetrics: {
          total_videos: aggregation.totalVideos,
          playback_0_count: aggregation.totalVideoPlayback0,
          playback_25_count: aggregation.totalVideoPlayback25,
          playback_50_count: aggregation.totalVideoPlayback50,
          playback_75_count: aggregation.totalVideoPlayback75,
          playback_100_count: aggregation.totalVideoPlayback100,
          avg_view_count: Math.round(aggregation.avgVideoViewsPerPost),
          avg_completion_rate: aggregation.avgVideoCompletionRate / 100,
          quartile_rates: {
            q1: aggregation.videoQuartileQ1Rate / 100,
            q2: aggregation.videoQuartileQ2Rate / 100,
            q3: aggregation.videoQuartileQ3Rate / 100,
            q4: aggregation.videoQuartileQ4Rate / 100,
          },
        },

        consistencyMetrics: {
          posting_frequency: aggregation.postingFrequency.toFixed(1),
          engagement_volatility:
            aggregation.engagementVolatility < 5
              ? "Low"
              : aggregation.engagementVolatility < 15
                ? "Medium"
                : "High",
          content_diversity:
            aggregation.contentDiversityScore > 70
              ? "High"
              : aggregation.contentDiversityScore > 40
                ? "Medium"
                : "Low",
          time_between_posts: `${aggregation.avgTimeBetweenPosts.toFixed(1)} hours`,
          posting_schedule_adherence: `${Math.round(aggregation.scheduleAdherenceScore)}%`,
        },

        monetizationEstimates: {
          sponsored_post: `$${Math.round(aggregation.estimatedSponsoredPostValue)}`,
          monthly_potential: `$${Math.round(aggregation.estimatedMonthlyPotential).toLocaleString()}`,
          per_video: `$${Math.round(aggregation.estimatedVideoPostValue)}`,
          monetization_tier:
            aggregation.monetizationTier.charAt(0).toUpperCase() +
            aggregation.monetizationTier.slice(1),
        },

        recentTweets: recentTweets.map((tweet) => ({
          id: tweet.id,
          text:
            tweet.tweet?.content || "Thread Content" || "Content unavailable",
          date: new Date(tweet.createdAt).toLocaleDateString(),
          hasVideo: Boolean(tweet.videoViewCount && tweet.videoViewCount > 0),
          metrics: {
            impression_count: tweet.impressionCount || 0,
            like_count: tweet.likeCount,
            retweet_count: tweet.retweetCount,
            reply_count: tweet.replyCount,
            url_link_clicks: tweet.urlLinkClicks || 0,
            user_profile_clicks: tweet.userProfileClicks || 0,
            video_metrics: tweet.videoViewCount
              ? {
                  view_count: tweet.videoViewCount,
                  playback_100_count: tweet.videoPlayback100Count || 0,
                }
              : null,
          },
        })),
      };
    } catch (error) {
      console.error("Error retrieving user analytics:", error);
      throw new Error("Failed to retrieve user analytics");
    }
  }

  /**
   * Get aggregation by specific criteria
   */
  async getAggregationById(
    aggregationId: string
  ): Promise<EngagementAggregation | null> {
    try {
      const aggregation = await this.prisma.engagement_aggregations.findUnique({
        where: { id: aggregationId },
      });

      if (!aggregation) return null;

      return {
        id: aggregation.id,
        userId: aggregation.userId,
        timeframe: aggregation.timeframe as
          | "daily"
          | "weekly"
          | "monthly"
          | "quarterly"
          | "yearly",
        periodStart: new Date(aggregation.periodStart),
        periodEnd: new Date(aggregation.periodEnd),
        periodKey: aggregation.periodKey,
        campaignId: aggregation.campaignId || undefined,
        contentType: aggregation.contentType as "tweet" | "thread" | undefined,
        teamId: aggregation.teamId || undefined,
        totalPosts: aggregation.totalPosts,
        totalTweets: aggregation.totalTweets,
        totalThreads: aggregation.totalThreads,
        totalVideos: aggregation.totalVideos,
        totalLikes: aggregation.totalLikes,
        totalRetweets: aggregation.totalRetweets,
        totalReplies: aggregation.totalReplies,
        totalQuotes: aggregation.totalQuotes,
        totalBookmarks: aggregation.totalBookmarks,
        totalEngagements: aggregation.totalEngagements,
        totalImpressions: aggregation.totalImpressions,
        totalReach: aggregation.totalReach,
        totalUrlClicks: aggregation.totalUrlClicks,
        totalProfileClicks: aggregation.totalProfileClicks,
        totalHashtagClicks: aggregation.totalHashtagClicks,
        totalMentionClicks: aggregation.totalMentionClicks,
        totalMediaClicks: aggregation.totalMediaClicks,
        totalMediaViews: aggregation.totalMediaViews,
        totalDetailExpands: aggregation.totalDetailExpands,
        totalPermalinkClicks: aggregation.totalPermalinkClicks,
        totalUserFollows: aggregation.totalUserFollows,
        totalVideoViews: aggregation.totalVideoViews,
        totalVideoPlayback0: aggregation.totalVideoPlayback0,
        totalVideoPlayback25: aggregation.totalVideoPlayback25,
        totalVideoPlayback50: aggregation.totalVideoPlayback50,
        totalVideoPlayback75: aggregation.totalVideoPlayback75,
        totalVideoPlayback100: aggregation.totalVideoPlayback100,
        organicImpressions: aggregation.organicImpressions,
        organicLikes: aggregation.organicLikes,
        organicRetweets: aggregation.organicRetweets,
        organicReplies: aggregation.organicReplies,
        organicQuotes: aggregation.organicQuotes,
        organicUrlClicks: aggregation.organicUrlClicks,
        organicProfileClicks: aggregation.organicProfileClicks,
        promotedImpressions: aggregation.promotedImpressions,
        promotedLikes: aggregation.promotedLikes,
        promotedRetweets: aggregation.promotedRetweets,
        promotedReplies: aggregation.promotedReplies,
        promotedQuotes: aggregation.promotedQuotes,
        promotedUrlClicks: aggregation.promotedUrlClicks,
        promotedProfileClicks: aggregation.promotedProfileClicks,
        avgLikesPerPost: aggregation.avgLikesPerPost,
        avgRetweetsPerPost: aggregation.avgRetweetsPerPost,
        avgRepliesPerPost: aggregation.avgRepliesPerPost,
        avgImpressionsPerPost: aggregation.avgImpressionsPerPost,
        avgEngagementsPerPost: aggregation.avgEngagementsPerPost,
        avgVideoViewsPerPost: aggregation.avgVideoViewsPerPost,
        avgUrlClicksPerPost: aggregation.avgUrlClicksPerPost,
        avgEngagementRate: aggregation.avgEngagementRate,
        avgLikeRate: aggregation.avgLikeRate,
        avgRetweetRate: aggregation.avgRetweetRate,
        avgReplyRate: aggregation.avgReplyRate,
        avgClickThroughRate: aggregation.avgClickThroughRate,
        avgVideoCompletionRate: aggregation.avgVideoCompletionRate,
        videoQuartileQ1Rate: aggregation.videoQuartileQ1Rate,
        videoQuartileQ2Rate: aggregation.videoQuartileQ2Rate,
        videoQuartileQ3Rate: aggregation.videoQuartileQ3Rate,
        videoQuartileQ4Rate: aggregation.videoQuartileQ4Rate,
        likesGrowth: aggregation.likesGrowth || undefined,
        retweetsGrowth: aggregation.retweetsGrowth || undefined,
        repliesGrowth: aggregation.repliesGrowth || undefined,
        impressionsGrowth: aggregation.impressionsGrowth || undefined,
        engagementGrowth: aggregation.engagementGrowth || undefined,
        postsGrowth: aggregation.postsGrowth || undefined,
        videoViewsGrowth: aggregation.videoViewsGrowth || undefined,
        urlClicksGrowth: aggregation.urlClicksGrowth || undefined,
        reachScore: aggregation.reachScore,
        engagementScore: aggregation.engagementScore,
        influenceScore: aggregation.influenceScore,
        conversionScore: aggregation.conversionScore,
        loyaltyScore: aggregation.loyaltyScore,
        consistencyScore: aggregation.consistencyScore,
        overallAttentionScore: aggregation.overallAttentionScore,
        topPostId: aggregation.topPostId || undefined,
        topPostEngagements: aggregation.topPostEngagements,
        topPostType: aggregation.topPostType || undefined,
        topPostImpressions: aggregation.topPostImpressions,
        topVideoPostId: aggregation.topVideoPostId || undefined,
        topVideoCompletionRate: aggregation.topVideoCompletionRate,
        postingFrequency: aggregation.postingFrequency,
        engagementVolatility: aggregation.engagementVolatility,
        contentDiversityScore: aggregation.contentDiversityScore,
        avgTimeBetweenPosts: aggregation.avgTimeBetweenPosts,
        scheduleAdherenceScore: aggregation.scheduleAdherenceScore,
        estimatedSponsoredPostValue: aggregation.estimatedSponsoredPostValue,
        estimatedMonthlyPotential: aggregation.estimatedMonthlyPotential,
        estimatedVideoPostValue: aggregation.estimatedVideoPostValue,
        monetizationTier: aggregation.monetizationTier,
        audienceAuthenticityScore: aggregation.audienceAuthenticityScore,
        audienceEngagementQuality: aggregation.audienceEngagementQuality,
        reachQualityScore: aggregation.reachQualityScore,
        isComplete: aggregation.isComplete,
        dataQuality: aggregation.dataQuality,
        createdAt: aggregation.computedAt.toISOString(),
        updatedAt: aggregation.updatedAt.toISOString(),
      };
    } catch (error) {
      console.error(`Error retrieving aggregation ${aggregationId}:`, error);
      throw new Error("Failed to retrieve aggregation");
    }
  }

  /**
   * Delete an aggregation
   */
  async deleteAggregation(aggregationId: string): Promise<void> {
    try {
      await this.prisma.engagement_aggregations.delete({
        where: { id: aggregationId },
      });
    } catch (error) {
      console.error(`Error deleting aggregation ${aggregationId}:`, error);
      throw new Error("Failed to delete aggregation");
    }
  }

  /**
   * Get aggregations by user with optional filters
   */
  async getAggregationsByUser(
    userId: string,
    filters?: {
      timeframe?: "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
      campaignId?: string;
      contentType?: "tweet" | "thread";
      teamId?: string;
      startDate?: Date;
      endDate?: Date;
      limit?: number;
      offset?: number;
    }
  ): Promise<EngagementAggregation[]> {
    try {
      const whereClause: any = { userId };

      if (filters?.timeframe) {
        whereClause.timeframe = filters.timeframe;
      }
      if (filters?.campaignId) {
        whereClause.campaignId = filters.campaignId;
      }
      if (filters?.contentType) {
        whereClause.contentType = filters.contentType;
      }
      if (filters?.teamId) {
        whereClause.teamId = filters.teamId;
      }
      if (filters?.startDate) {
        whereClause.periodStart = { gte: filters.startDate };
      }
      if (filters?.endDate) {
        if (whereClause.periodEnd) {
          whereClause.periodEnd.lte = filters.endDate;
        } else {
          whereClause.periodEnd = { lte: filters.endDate };
        }
      }

      const aggregations = await this.prisma.engagement_aggregations.findMany({
        where: whereClause,
        orderBy: { periodStart: "desc" },
        take: filters?.limit || 50,
        skip: filters?.offset || 0,
      });

      return aggregations.map((agg) => ({
        id: agg.id,
        userId: agg.userId,
        timeframe: agg.timeframe as
          | "daily"
          | "weekly"
          | "monthly"
          | "quarterly"
          | "yearly",
        periodStart: new Date(agg.periodStart),
        periodEnd: new Date(agg.periodEnd),
        periodKey: agg.periodKey,
        campaignId: agg.campaignId || undefined,
        contentType: agg.contentType as "tweet" | "thread" | undefined,
        teamId: agg.teamId || undefined,
        totalPosts: agg.totalPosts,
        totalTweets: agg.totalTweets,
        totalThreads: agg.totalThreads,
        totalVideos: agg.totalVideos,
        totalLikes: agg.totalLikes,
        totalRetweets: agg.totalRetweets,
        totalReplies: agg.totalReplies,
        totalQuotes: agg.totalQuotes,
        totalBookmarks: agg.totalBookmarks,
        totalEngagements: agg.totalEngagements,
        totalImpressions: agg.totalImpressions,
        totalReach: agg.totalReach,
        totalUrlClicks: agg.totalUrlClicks,
        totalProfileClicks: agg.totalProfileClicks,
        totalHashtagClicks: agg.totalHashtagClicks,
        totalMentionClicks: agg.totalMentionClicks,
        totalMediaClicks: agg.totalMediaClicks,
        totalMediaViews: agg.totalMediaViews,
        totalDetailExpands: agg.totalDetailExpands,
        totalPermalinkClicks: agg.totalPermalinkClicks,
        totalUserFollows: agg.totalUserFollows,
        totalVideoViews: agg.totalVideoViews,
        totalVideoPlayback0: agg.totalVideoPlayback0,
        totalVideoPlayback25: agg.totalVideoPlayback25,
        totalVideoPlayback50: agg.totalVideoPlayback50,
        totalVideoPlayback75: agg.totalVideoPlayback75,
        totalVideoPlayback100: agg.totalVideoPlayback100,
        organicImpressions: agg.organicImpressions,
        organicLikes: agg.organicLikes,
        organicRetweets: agg.organicRetweets,
        organicReplies: agg.organicReplies,
        organicQuotes: agg.organicQuotes,
        organicUrlClicks: agg.organicUrlClicks,
        organicProfileClicks: agg.organicProfileClicks,
        promotedImpressions: agg.promotedImpressions,
        promotedLikes: agg.promotedLikes,
        promotedRetweets: agg.promotedRetweets,
        promotedReplies: agg.promotedReplies,
        promotedQuotes: agg.promotedQuotes,
        promotedUrlClicks: agg.promotedUrlClicks,
        promotedProfileClicks: agg.promotedProfileClicks,
        avgLikesPerPost: agg.avgLikesPerPost,
        avgRetweetsPerPost: agg.avgRetweetsPerPost,
        avgRepliesPerPost: agg.avgRepliesPerPost,
        avgImpressionsPerPost: agg.avgImpressionsPerPost,
        avgEngagementsPerPost: agg.avgEngagementsPerPost,
        avgVideoViewsPerPost: agg.avgVideoViewsPerPost,
        avgUrlClicksPerPost: agg.avgUrlClicksPerPost,
        avgEngagementRate: agg.avgEngagementRate,
        avgLikeRate: agg.avgLikeRate,
        avgRetweetRate: agg.avgRetweetRate,
        avgReplyRate: agg.avgReplyRate,
        avgClickThroughRate: agg.avgClickThroughRate,
        avgVideoCompletionRate: agg.avgVideoCompletionRate,
        videoQuartileQ1Rate: agg.videoQuartileQ1Rate,
        videoQuartileQ2Rate: agg.videoQuartileQ2Rate,
        videoQuartileQ3Rate: agg.videoQuartileQ3Rate,
        videoQuartileQ4Rate: agg.videoQuartileQ4Rate,
        likesGrowth: agg.likesGrowth || undefined,
        retweetsGrowth: agg.retweetsGrowth || undefined,
        repliesGrowth: agg.repliesGrowth || undefined,
        impressionsGrowth: agg.impressionsGrowth || undefined,
        engagementGrowth: agg.engagementGrowth || undefined,
        postsGrowth: agg.postsGrowth || undefined,
        videoViewsGrowth: agg.videoViewsGrowth || undefined,
        urlClicksGrowth: agg.urlClicksGrowth || undefined,
        reachScore: agg.reachScore,
        engagementScore: agg.engagementScore,
        influenceScore: agg.influenceScore,
        conversionScore: agg.conversionScore,
        loyaltyScore: agg.loyaltyScore,
        consistencyScore: agg.consistencyScore,
        overallAttentionScore: agg.overallAttentionScore,
        topPostId: agg.topPostId || undefined,
        topPostEngagements: agg.topPostEngagements,
        topPostType: agg.topPostType || undefined,
        topPostImpressions: agg.topPostImpressions,
        topVideoPostId: agg.topVideoPostId || undefined,
        topVideoCompletionRate: agg.topVideoCompletionRate,
        postingFrequency: agg.postingFrequency,
        engagementVolatility: agg.engagementVolatility,
        contentDiversityScore: agg.contentDiversityScore,
        avgTimeBetweenPosts: agg.avgTimeBetweenPosts,
        scheduleAdherenceScore: agg.scheduleAdherenceScore,
        estimatedSponsoredPostValue: agg.estimatedSponsoredPostValue,
        estimatedMonthlyPotential: agg.estimatedMonthlyPotential,
        estimatedVideoPostValue: agg.estimatedVideoPostValue,
        monetizationTier: agg.monetizationTier,
        audienceAuthenticityScore: agg.audienceAuthenticityScore,
        audienceEngagementQuality: agg.audienceEngagementQuality,
        reachQualityScore: agg.reachQualityScore,
        isComplete: agg.isComplete,
        dataQuality: agg.dataQuality,
        createdAt: agg.computedAt.toISOString(),
        updatedAt: agg.updatedAt.toISOString(),
      }));
    } catch (error) {
      console.error(`Error retrieving aggregations for user ${userId}:`, error);
      throw new Error("Failed to retrieve aggregations for user");
    }
  }

  /**
   * Update aggregation data
   */
  async updateAggregation(
    aggregationId: string,
    updateData: Partial<EngagementAggregation>
  ): Promise<void> {
    try {
      const dataToUpdate: any = {
        ...updateData,
        updatedAt: new Date().toISOString(),
      };

      // Remove fields that shouldn't be updated directly
      delete dataToUpdate.id;
      delete dataToUpdate.createdAt;

      await this.prisma.engagement_aggregations.update({
        where: { id: aggregationId },
        data: dataToUpdate,
      });
    } catch (error) {
      console.error(`Error updating aggregation ${aggregationId}:`, error);
      throw new Error("Failed to update aggregation");
    }
  }

  /**
   * Check if aggregation exists for specific criteria
   */
  async aggregationExists(
    userId: string,
    timeframe: "daily" | "weekly" | "monthly" | "quarterly" | "yearly",
    periodKey: string,
    campaignId?: string,
    contentType?: "tweet" | "thread",
    teamId?: string
  ): Promise<boolean> {
    try {
      const aggregation = await this.prisma.engagement_aggregations.findUnique({
        where: {
          userId_timeframe_periodKey_campaignId_contentType_teamId: {
            userId,
            timeframe,
            periodKey,
            campaignId: campaignId!,
            contentType: contentType!,
            teamId: teamId!,
          },
        },
        select: { id: true },
      });

      return !!aggregation;
    } catch (error) {
      console.error("Error checking aggregation existence:", error);
      throw new Error("Failed to check aggregation existence");
    }
  }

  /**
   * Get aggregation statistics for a user
   */
  async getAggregationStats(userId: string): Promise<{
    totalAggregations: number;
    aggregationsByTimeframe: Record<string, number>;
    latestAggregation: Date | null;
    oldestAggregation: Date | null;
  }> {
    try {
      const aggregations = await this.prisma.engagement_aggregations.findMany({
        where: { userId },
        select: {
          timeframe: true,
          periodStart: true,
        },
        orderBy: { periodStart: "desc" },
      });

      const totalAggregations = aggregations.length;
      const aggregationsByTimeframe = aggregations.reduce(
        (acc, agg) => {
          acc[agg.timeframe] = (acc[agg.timeframe] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>
      );

      const latestAggregation =
        aggregations.length > 0 ? new Date(aggregations[0].periodStart) : null;
      const oldestAggregation =
        aggregations.length > 0
          ? new Date(aggregations[aggregations.length - 1].periodStart)
          : null;

      return {
        totalAggregations,
        aggregationsByTimeframe,
        latestAggregation,
        oldestAggregation,
      };
    } catch (error) {
      console.error(
        `Error retrieving aggregation stats for user ${userId}:`,
        error
      );
      throw new Error("Failed to retrieve aggregation statistics");
    }
  }

  /**
   * Get trending metrics across all users for a specific timeframe
   */
  async getTrendingMetrics(
    timeframe: "daily" | "weekly" | "monthly" | "quarterly" | "yearly",
    periodKey: string,
    limit: number = 10
  ): Promise<
    Array<{
      userId: string;
      overallAttentionScore: number;
      totalEngagements: number;
      avgEngagementRate: number;
      totalImpressions: number;
    }>
  > {
    try {
      const trending = await this.prisma.engagement_aggregations.findMany({
        where: {
          timeframe,
          periodKey,
          isComplete: true,
        },
        select: {
          userId: true,
          overallAttentionScore: true,
          totalEngagements: true,
          avgEngagementRate: true,
          totalImpressions: true,
        },
        orderBy: { overallAttentionScore: "desc" },
        take: limit,
      });

      return trending;
    } catch (error) {
      console.error("Error retrieving trending metrics:", error);
      throw new Error("Failed to retrieve trending metrics");
    }
  }

  /**
   * Bulk delete aggregations by criteria
   */
  async bulkDeleteAggregations(filters: {
    userId?: string;
    timeframe?: "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
    beforeDate?: Date;
    campaignId?: string;
    contentType?: "tweet" | "thread";
    teamId?: string;
  }): Promise<number> {
    try {
      const whereClause: any = {};

      if (filters.userId) {
        whereClause.userId = filters.userId;
      }
      if (filters.timeframe) {
        whereClause.timeframe = filters.timeframe;
      }
      if (filters.beforeDate) {
        whereClause.periodEnd = { lt: filters.beforeDate };
      }
      if (filters.campaignId) {
        whereClause.campaignId = filters.campaignId;
      }
      if (filters.contentType) {
        whereClause.contentType = filters.contentType;
      }
      if (filters.teamId) {
        whereClause.teamId = filters.teamId;
      }

      const result = await this.prisma.engagement_aggregations.deleteMany({
        where: whereClause,
      });

      return result.count;
    } catch (error) {
      console.error("Error bulk deleting aggregations:", error);
      throw new Error("Failed to bulk delete aggregations");
    }
  }

  /**
   * Recalculate aggregation for existing period (force update)
   */
  async recalculateAggregation(
    input: ComputeAggregationInput
  ): Promise<EngagementAggregation | null> {
    try {
      const { userId, periodDate, timeframe, campaignId, contentType, teamId } =
        input;
      const periodKey = this.getPeriodKey(periodDate, timeframe);

      // Delete existing aggregation if it exists
      await this.prisma.engagement_aggregations.deleteMany({
        where: {
          userId,
          timeframe,
          periodKey,
          campaignId: campaignId || null,
          contentType: contentType || null,
          teamId: teamId || null,
        },
      });

      // Recompute the aggregation
      return await this.computeEngagementAggregation(input);
    } catch (error) {
      console.error("Error recalculating aggregation:", error);
      throw new Error("Failed to recalculate aggregation");
    }
  }

  /**
   * Get performance comparison between periods
   */
  async getPerformanceComparison(
    userId: string,
    currentPeriodKey: string,
    previousPeriodKey: string,
    timeframe: "daily" | "weekly" | "monthly" | "quarterly" | "yearly"
  ): Promise<{
    current: EngagementAggregation | null;
    previous: EngagementAggregation | null;
    comparison: {
      engagementGrowth: number;
      impressionGrowth: number;
      reachGrowth: number;
      scoreGrowth: number;
    } | null;
  }> {
    try {
      const [current, previous] = await Promise.all([
        this.prisma.engagement_aggregations.findFirst({
          where: { userId, timeframe, periodKey: currentPeriodKey },
        }),
        this.prisma.engagement_aggregations.findFirst({
          where: { userId, timeframe, periodKey: previousPeriodKey },
        }),
      ]);

      const currentAgg = current
        ? await this.getAggregationById(current.id)
        : null;
      const previousAgg = previous
        ? await this.getAggregationById(previous.id)
        : null;

      let comparison = null;
      if (currentAgg && previousAgg) {
        comparison = {
          engagementGrowth: this.calculateGrowth(
            currentAgg.totalEngagements,
            previousAgg.totalEngagements
          ),
          impressionGrowth: this.calculateGrowth(
            currentAgg.totalImpressions,
            previousAgg.totalImpressions
          ),
          reachGrowth: this.calculateGrowth(
            currentAgg.totalReach,
            previousAgg.totalReach
          ),
          scoreGrowth: this.calculateGrowth(
            currentAgg.overallAttentionScore,
            previousAgg.overallAttentionScore
          ),
        };
      }

      return {
        current: currentAgg,
        previous: previousAgg,
        comparison,
      };
    } catch (error) {
      console.error("Error getting performance comparison:", error);
      throw new Error("Failed to get performance comparison");
    }
  }
}

// Helper function to create the service with a singleton-like approach
export function createEngagementAggregationService(
  prismaClient?: PrismaClient
) {
  const client = prismaClient || new PrismaClient();
  return new PrismaEngagementAggregationService(client);
}
