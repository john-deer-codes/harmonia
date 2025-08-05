import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import { retweetsService } from "../../../../../lib/db/services";

export async function POST(request: NextRequest) {
  try {
    // Authentication check
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    logToFile("Starting retweet cron execution");

    // Execute all pending retweets
    const results = await retweetsService.executePendingRetweets(now);

    // Log results
    const total = results.length;
    const successful = results.filter((r) => r.status === "completed").length;
    const failed = results.filter((r) => r.status === "failed").length;

    logToFile(
      `Retweet cron completed: ${total} processed, ${successful} successful, ${failed} failed`
    );

    if (failed > 0) {
      const failedDetails = results
        .filter((r) => r.status === "failed")
        .map((r) => `${r.retweetId}: ${r.error}`)
        .join("; ");
      logError(
        new Error(`${failed} retweets failed`),
        `Retweet failures: ${failedDetails}`
      );
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${total} retweets (${successful} successful, ${failed} failed)`,
      results,
      statistics: { total, successful, failed },
      timestamp: now.toISOString(),
    });
  } catch (error) {
    console.error("Error in retweet cron:", error);
    logError(error, "Retweet cron failed");
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to process retweets",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
