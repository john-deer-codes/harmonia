import { NextRequest, NextResponse } from "next/server";
import { prismaDb } from "@/lib/db/prisma_service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await params;

    // Find social account by username (handle)
    const socialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        username: username,
        isActive: true,
        provider: { not: "google" }, // Only content accounts
      },
      select: {
        id: true,
        provider: true,
        username: true,
        displayName: true,
        profileImageUrl: true,
        metadata: true,
        user: {
          select: {
            id: true,
            name: true,
          },
        },
        // Get latest engagement aggregation for the account
        engagement_aggregations: {
          where: {
            timeframe: "monthly",
            isComplete: true,
          },
          orderBy: {
            periodEnd: "desc",
          },
          take: 1,
          select: {
            overallScore: true,
            reachScore: true,
            engagementScore: true,
            consistencyScore: true,
            totalPosts: true,
            totalEngagements: true,
            avgEngagementPerPost: true,
            avgEngagementRate: true,
            estimatedValue: true,
            monetizationTier: true,
            periodStart: true,
            periodEnd: true,
          },
        },
      },
    });

    if (!socialAccount) {
      return NextResponse.json({ error: "Creator not found" }, { status: 404 });
    }

    // Get the latest engagement aggregation or use defaults
    const latestAggregation = socialAccount.engagement_aggregations[0];

    return NextResponse.json({
      socialAccount: {
        id: socialAccount.id,
        provider: socialAccount.provider,
        username: socialAccount.username,
        displayName: socialAccount.displayName,
        profileImageUrl: socialAccount.profileImageUrl,
        metadata: socialAccount.metadata,
        user: socialAccount.user,
        metrics: latestAggregation
          ? {
              overallScore: latestAggregation.overallScore,
              reachScore: latestAggregation.reachScore,
              engagementScore: latestAggregation.engagementScore,
              consistencyScore: latestAggregation.consistencyScore,
              totalPosts: latestAggregation.totalPosts,
              totalEngagements: latestAggregation.totalEngagements,
              avgEngagementPerPost: latestAggregation.avgEngagementPerPost,
              avgEngagementRate: latestAggregation.avgEngagementRate,
              estimatedValue: latestAggregation.estimatedValue,
              monetizationTier: latestAggregation.monetizationTier,
              periodStart: latestAggregation.periodStart,
              periodEnd: latestAggregation.periodEnd,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Error fetching creator profile:", error);
    return NextResponse.json(
      { error: "Failed to fetch creator profile" },
      { status: 500 }
    );
  }
}
