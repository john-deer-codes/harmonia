// /app/api/cron/auctions/expired-auctions/route.ts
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
    const expiredAuctionIds = await auctionService.findExpiredActiveAuctions();

    if (expiredAuctionIds.length === 0) {
      logToFile("No expired auctions found");
      return NextResponse.json({
        success: true,
        message: "No expired auctions found",
        processed: 0,
      });
    }

    logToFile(
      `Found ${expiredAuctionIds.length} expired auctions: ${expiredAuctionIds.join(", ")}`
    );

    const results = [];

    // End each expired auction and create notifications
    for (const auctionId of expiredAuctionIds) {
      try {
        // Get auction details before ending it
        const auctionDetails = await auctionService.getAuctionById(auctionId);
        if (!auctionDetails) {
          logToFile(`Couldn't find auction details for ${auctionId}`);
          results.push({
            auctionId,
            status: "error",
            error: "Auction not found",
          });
          continue;
        }

        // End the auction
        await auctionService.endAuction(auctionId);

        results.push({
          auctionId,
          status: "success",
        });

        logToFile(
          `Successfully ended auction ${auctionId} and sent notifications`
        );
      } catch (error) {
        logError(error, `Failed to end auction ${auctionId}`);
        results.push({
          auctionId,
          status: "error",
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${expiredAuctionIds.length} expired auctions`,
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
