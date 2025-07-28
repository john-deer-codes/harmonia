import { NextRequest, NextResponse } from "next/server";
import { masterSchedulingService } from "../../../../../lib/db/services";

export async function GET(request: NextRequest) {
  try {
    // Optional: Add authentication check if needed
    // const authHeader = request.headers.get("authorization");
    // if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    //   return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    // }

    // Perform health check
    const healthCheck = await masterSchedulingService.healthCheck();

    // Get scheduling statistics for the last 24 hours
    const last24Hours = new Date();
    last24Hours.setHours(last24Hours.getHours() - 24);
    const stats =
      await masterSchedulingService.getSchedulingStatistics(last24Hours);

    // Get current configuration
    const config = masterSchedulingService.getConfig();

    const response = {
      status: healthCheck.status,
      timestamp: new Date().toISOString(),
      checks: healthCheck.checks,
      statistics: {
        last24Hours: stats,
      },
      configuration: config,
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || "development",
    };

    // Return appropriate HTTP status based on health
    const httpStatus =
      healthCheck.status === "healthy"
        ? 200
        : healthCheck.status === "warning"
          ? 200
          : 503;

    return NextResponse.json(response, { status: httpStatus });
  } catch (error) {
    console.error("Error in scheduling health check:", error);

    return NextResponse.json(
      {
        status: "critical",
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : "Health check failed",
        checks: [
          {
            name: "health_check_execution",
            status: "fail",
            message: `Health check failed: ${error instanceof Error ? error.message : "Unknown error"}`,
          },
        ],
      },
      { status: 503 }
    );
  }
}
