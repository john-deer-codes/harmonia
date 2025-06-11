// /app/api/cron/schedules/publish-scheduled-content/route.ts
import { NextRequest, NextResponse } from "next/server";
import {
  publishTweet,
  publishThread,
} from "../../../../../lib/twitter/publisher";
import { logToFile, logError } from "../../../../../utils/logger";
import { scheduledThreadsService } from "../../../../../lib/db/services";
import { ScheduledThread, ScheduledTweet } from "@/lib/db/schema";

export async function POST(request: NextRequest) {
  try {
    // Optional: Add authentication/authorization here
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    logToFile("Starting scheduled publication check");

    const pendingThreads =
      await scheduledThreadsService.getPendingScheduledThreads(now);

    // TODO:
    const res = pendingThreads.filter((eachThread) => {
      eachThread.tweetIds.length = 1;
    });
    const pendingTweets: ScheduledTweet[] = [];

    interface ProcessedResults {
      tweets: ScheduledTweet[]; // An array of Tweet objects
      threads: ScheduledThread[]; // An array of Thread objects
      totalProcessed: number;
    }

    const results: ProcessedResults = {
      tweets: [],
      threads: [],
      totalProcessed: 0,
    };

    // Process threads
    for (const thread of pendingThreads) {
      // Check for userTokens
      if (!thread.userTokens) {
        logError(
          new Error("No user tokens found for thread " + thread.id),
          `Thread ${thread.id}`
        );
        await scheduledThreadsService.updateThreadStatus(
          thread.id,
          "failed",
          "No user tokens found"
        );
        results.threads.push({
          ...thread,
          status: "failed",
          error: "No user tokens found",
        });
        continue;
      }
      try {
        // Get all tweets for this thread
        const threadTweets = pendingTweets
          .filter((t) => t.threadId === thread.id)
          .sort((a, b) => (a.position || 0) - (b.position || 0));

        // Make sure thread has userId and each tweet has userId
        if (!thread.userId) {
          throw new Error(`Thread ${thread.id} has no userId`);
        }

        // Ensure all tweets have the userId field
        threadTweets.forEach((tweet) => {
          if (!tweet.userId) {
            tweet.userId = thread.userId;
          }
        });

        await publishThread(thread, threadTweets);
        await scheduledThreadsService.updateThreadStatus(
          thread.id,
          "published"
        );

        results.threads.push({
          ...thread,
          status: "published",
        });
        results.totalProcessed++;

        logToFile(
          `Successfully published thread ${thread.id} with ${threadTweets.length} tweets`
        );
      } catch (error) {
        logError(error, `Failed to publish thread ${thread.id}`);
        await scheduledThreadsService.updateThreadStatus(
          thread.id,
          "failed",
          error instanceof Error ? error.message : "Unknown error"
        );
        results.threads.push({
          ...thread,
          status: "failed",
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    if (pendingTweets.length === 0 && pendingThreads.length === 0) {
      logToFile("No pending publications found");
      return NextResponse.json({
        success: true,
        message: "No pending publications found",
        results,
      });
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${results.totalProcessed} items`,
      results,
    });
  } catch (error) {
    logError(error, "Scheduler error");
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
