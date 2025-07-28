// /app/api/cron/schedules/publish-scheduled-content/route.ts
import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import { masterSchedulingService } from "../../../../../lib/db/services";

export async function POST(request: NextRequest) {
  try {
    // // Authentication check
    // const authHeader = request.headers.get("authorization");
    // if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    //   return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    // }

    // const now = new Date();
    // logToFile("Starting scheduled publication check");

    // // Use the master scheduling service to process all scheduled content
    // // const results = await masterSchedulingService.processScheduledContent(now);

    // // Log detailed results
    // logToFile(
    //   `Scheduled publication completed: ${results.totalProcessed} total processed, ` +
    //     `${results.successful} successful, ${results.failed} failed, ` +
    //     `took ${results.performance.durationMs}ms`
    // );

    // // Log breakdown by type
    // if (results.regularDrafts.processed > 0) {
    //     logToFile(
    //     `Regular drafts: ${results.regularDrafts.processed} processed, ` +
    //       `${results.regularDrafts.successful} successful, ${results.regularDrafts.failed} failed`
    //   );
    // }

    // if (results.staggeredPosts.processed > 0) {
    //     logToFile(
    //     `Staggered posts: ${results.staggeredPosts.processed} processed, ` +
    //       `${results.staggeredPosts.successful} successful, ${results.staggeredPosts.failed} failed`
    //   );
    // }

    // // Log any failures for debugging
    // const failedRegularDrafts = results.regularDrafts.results.filter(
    //   (r) => !r.success
    // );
    // const failedStaggeredPosts = results.staggeredPosts.results.filter(
    //   (r) => !r.success
    // );

    // if (failedRegularDrafts.length > 0) {
    //   logError(
    //     new Error(
    //       `${failedRegularDrafts.length} regular drafts failed to publish`
    //     ),
    //     `Regular draft failures: ${failedRegularDrafts.map((f) => `${f.draftId}: ${f.error}`).join("; ")}`
    //   );
    // }

    // if (failedStaggeredPosts.length > 0) {
    //   logError(
    //     new Error(
    //       `${failedStaggeredPosts.length} staggered posts failed to publish`
    //     ),
    //     `Staggered post failures: ${failedStaggeredPosts.map((f) => `${f.postId}: ${f.error}`).join("; ")}`
    //   );
    // }

    // // Return appropriate response based on results
    // if (results.totalProcessed === 0) {
    //   logToFile("No pending publications found");
    //   return NextResponse.json({
    //     success: true,
    //     message: "No pending publications found",
    //     results,
    //   });
    // }

    // const successRate =
    //   results.totalProcessed > 0
    //     ? (results.successful / results.totalProcessed) * 100
    //     : 100;

    // return NextResponse.json({
    //   success: true,
    //   message: `Processed ${results.totalProcessed} items with ${successRate.toFixed(1)}% success rate`,
    //   results,
    //   statistics: {
    //     totalProcessed: results.totalProcessed,
    //     successful: results.successful,
    //     failed: results.failed,
    //     successRate: successRate,
    //     performance: results.performance,
    //   },
    // });
  } catch (error) {
    console.error("Error in scheduled publication:", error);
    logError(error, "Scheduled publication failed");

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to process scheduled content",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
