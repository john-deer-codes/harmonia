// src/app/api/activity/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prismaDb } from "@/lib/db/prisma_service";
import { getCurrentUser } from "@/lib/session";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;
    const { searchParams } = new URL(req.url);
    const timeRange = searchParams.get("timeRange") || "year";

    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();

    switch (timeRange) {
      case "month":
        startDate.setMonth(endDate.getMonth() - 1);
        break;
      case "3months":
        startDate.setMonth(endDate.getMonth() - 3);
        break;
      case "6months":
        startDate.setMonth(endDate.getMonth() - 6);
        break;
      case "year":
      default:
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
    }

    // Format to ISO strings for database queries
    const startDateStr = startDate.toISOString();
    const endDateStr = endDate.toISOString();

    // Get posts (published tweets and threads)

    // Get drafts (created or edited)
    const draftTweets = await prismaDb.draft_tweets.findMany({
      where: {
        updatedAt: {
          gte: startDateStr,
          lte: endDateStr,
        },
      },
      select: {
        updatedAt: true,
      },
    });

    const draftThreads = await prismaDb.draft_threads.findMany({
      where: {
        userId: userId,
        status: "draft",
        updatedAt: {
          gte: startDateStr,
          lte: endDateStr,
        },
      },
      select: {
        updatedAt: true,
      },
    });

    // Process data to aggregate by day
    const activityMap = new Map();

    // Add drafts
    [...draftTweets, ...draftThreads].forEach((draft) => {
      const date = new Date(draft.updatedAt);
      const dateKey = date.toISOString().split("T")[0]; // YYYY-MM-DD format

      if (!activityMap.has(dateKey)) {
        activityMap.set(dateKey, { date: dateKey, type: "draft", count: 0 });
      }

      const activity = activityMap.get(dateKey);
      if (activity.type !== "post") {
        // Only increment if not already a post
        activity.count += 1;
        activity.type = "draft";
      }
    });

    // Convert map to array
    const activities = Array.from(activityMap.values());

    return NextResponse.json({ activities });
  } catch (error) {
    console.error("Error fetching activity data:", error);
    return NextResponse.json(
      { error: "Failed to fetch activity data" },
      { status: 500 }
    );
  }
}
