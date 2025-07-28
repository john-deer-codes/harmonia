// /app/api/cron/auctions/expired/route.ts
import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import { auctionService } from "../../../../../lib/db/services";

/**
 * Check for auctions that have ended based on their end time
 * and update their status in the database
 */
export async function POST(request: NextRequest) {
  try {
    // Optional: Add authentication/authorization here
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    logToFile("Starting auction expiration check");

    // Find auctions that have ended but still have 'active' status
    const results = await auctionService.endAllExpiredAuctions();

    if (results.endedAuctionIds.length === 0) {
      logToFile("No expired auctions found");
      return NextResponse.json({
        success: true,
        message: "No expired auctions found",
        processed: 0,
      });
    }

    logToFile(
      `Found ${results.endedAuctionIds.length} expired auctions: ${results.endedAuctionIds.join(", ")}`
    );

    return NextResponse.json({
      success: true,
      message: `Processed ${results.endedAuctionIds.length} expired auctions`,
      results,
    });
  } catch (error) {
    logError(error, "Error checking for expired auctions");
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
