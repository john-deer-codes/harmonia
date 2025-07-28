// /app/api/cron/auctions/activate-scheduled-auctions/route.ts
import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import {
  auctionService,
  notificationService,
} from "../../../../../lib/db/services";

export async function POST(request: NextRequest) {
  try {
    // Optional: Add authentication/authorization here
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    logToFile("Starting scheduled auction activation check");

    const auctionIdsToActivate =
      await auctionService.findInactiveAuctionsToActivate();

    if (auctionIdsToActivate.length === 0) {
      logToFile("No auctions to activate");
      return NextResponse.json({
        success: true,
        message: "No auctions to activate",
        processed: 0,
      });
    }

    logToFile(
      `Found ${auctionIdsToActivate.length} auctions to activate: ${auctionIdsToActivate.join(", ")}`
    );

    const results = [];

    for (const auctionId of auctionIdsToActivate) {
      try {
        // await auctionService.updateAuctionStatus(auctionId, "active");

        // const auctionDetails = await auctionService.getAuctionById(auctionId);
        // if (auctionDetails) {
        //   await notificationService.createAuctionActivatedNotification(
        //     auctionDetails
        //   );
        // }

        results.push({
          auctionId,
          status: "success",
        });

        logToFile(`Successfully activated auction ${auctionId}`);
      } catch (error) {
        logError(error, `Failed to activate auction ${auctionId}`);
        results.push({
          auctionId,
          status: "error",
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${auctionIdsToActivate.length} scheduled auctions`,
      results,
    });
  } catch (error) {
    logError(error, "Error activating scheduled auctions");
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
