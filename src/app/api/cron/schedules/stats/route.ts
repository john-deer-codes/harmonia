import { NextRequest, NextResponse } from "next/server";
import {
  masterSchedulingService,
  scheduledPostsService,
} from "../../../../../lib/db/services";

export async function GET(request: NextRequest) {
  try {
    // Get query parameters for date range
    const url = new URL(request.url);
    const fromDateParam = url.searchParams.get("fromDate");
    const toDateParam = url.searchParams.get("toDate");
    const detailed = url.searchParams.get("detailed") === "true";

    let fromDate: Date | undefined;
    let toDate: Date | undefined;

    if (fromDateParam) {
      fromDate = new Date(fromDateParam);
      if (isNaN(fromDate.getTime())) {
        return NextResponse.json(
          { error: "Invalid fromDate format" },
          { status: 400 }
        );
      }
    }

    if (toDateParam) {
      toDate = new Date(toDateParam);
      if (isNaN(toDate.getTime())) {
        return NextResponse.json(
          { error: "Invalid toDate format" },
          { status: 400 }
        );
      }
    }

    // Get comprehensive statistics
    const stats = await masterSchedulingService.getSchedulingStatistics(
      fromDate,
      toDate
    );

    const response: any = {
      timestamp: new Date().toISOString(),
      dateRange: {
        fromDate: fromDate?.toISOString(),
        toDate: toDate?.toISOString(),
      },
      statistics: stats,
    };

    // Add detailed information if requested
    if (detailed) {
      const [errorDrafts, healthCheck] = await Promise.all([
        scheduledPostsService.getDraftsWithErrors(50),
        masterSchedulingService.healthCheck(),
      ]);

      response.detailed = {
        errorDrafts: errorDrafts.map((draft) => ({
          id: draft.id,
          provider: draft.socialAccount.provider,
          username: draft.socialAccount.username,
          status: draft.status,
          scheduledFor: draft.scheduledFor,
          errors: draft.publishError,
          lastUpdated: draft.updatedAt,
        })),
        healthStatus: healthCheck,
        configuration: masterSchedulingService.getConfig(),
      };
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error fetching scheduling statistics:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to fetch statistics",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // Authentication check for config updates
    // const authHeader = request.headers.get("authorization");
    // if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    //   return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    // }

    // const body = await request.json();
    // const { action, config } = body;

    // if (action === "updateConfig" && config) {
    //   // Update scheduling configuration
    //   masterSchedulingService.updateConfig(config);

    //   return NextResponse.json({
    //     success: true,
    //     message: "Configuration updated successfully",
    //     newConfig: masterSchedulingService.getConfig(),
    //     timestamp: new Date().toISOString(),
    //   });
    // }

    // if (action === "manualRun") {
    //   // Manually trigger a scheduling run
    //   const results = await masterSchedulingService.processScheduledContent();

    //   return NextResponse.json({
    //     success: true,
    //     message: "Manual scheduling run completed",
    //     results,
    //     timestamp: new Date().toISOString(),
    //   });
    // }

    // if (action === "cleanupErrors") {
    //   // Clean up old publish errors
    //   const daysOld = body.daysOld || 30;
    //   const cleanedCount =
    //     await scheduledPostsService.cleanupOldErrors(daysOld);

    //   return NextResponse.json({
    //     success: true,
    //     message: `Cleaned up ${cleanedCount} old error records`,
    //     cleanedCount,
    //     timestamp: new Date().toISOString(),
    //   });
    // }

    // return NextResponse.json(
    //   {
    //     error:
    //       "Invalid action. Supported actions: updateConfig, manualRun, cleanupErrors",
    //   },
    //   { status: 400 }
    // );
  } catch (error) {
    console.error("Error in scheduling stats POST:", error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Operation failed",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
