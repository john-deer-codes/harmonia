// /lib/cron/auctionScheduler.ts
import cron from "node-cron";
import { logToFile, logError } from "../../utils/logger";
import { auctionService, notificationService } from "../db/services";

/**
 * Check for auctions that have ended based on their end time
 * and update their status in the database
 */

export async function checkExpiredAuctions() {
  try {
    logToFile("Starting auction expiration check");

    // Find auctions that have ended but still have 'active' status
    const expiredAuctionIds = await auctionService.findExpiredActiveAuctions();

    if (expiredAuctionIds.length === 0) {
      logToFile("No expired auctions found");
      return;
    }

    logToFile(
      `Found ${expiredAuctionIds.length} expired auctions: ${expiredAuctionIds.join(", ")}`
    );

    // End each expired auction and create notifications
    for (const auctionId of expiredAuctionIds) {
      try {
        // Get auction details before ending it
        const auctionDetails = await auctionService.getAuctionById(auctionId);
        if (!auctionDetails) {
          logToFile(`Couldn't find auction details for ${auctionId}`);
          continue;
        }

        // End the auction
        await auctionService.endAuction(auctionId);

        logToFile(
          `Successfully ended auction ${auctionId} and sent notifications`
        );
      } catch (error) {
        logError(error, `Failed to end auction ${auctionId}`);
      }
    }
  } catch (error) {
    logError(error, "Error checking for expired auctions");
  }
}

export async function activateScheduledAuctions() {
  try {
    logToFile("Starting scheduled auction activation check");

    const auctionIdsToActivate =
      await auctionService.findInactiveAuctionsToActivate();

    if (auctionIdsToActivate.length === 0) {
      logToFile("No auctions to activate");
      return;
    }

    logToFile(
      `Found ${auctionIdsToActivate.length} auctions to activate: ${auctionIdsToActivate.join(", ")}`
    );

    for (const auctionId of auctionIdsToActivate) {
      try {
        await auctionService.updateAuctionStatus(auctionId, "active");

        const auctionDetails = await auctionService.getAuctionById(auctionId);
        if (auctionDetails) {
          await notificationService.createAuctionActivatedNotification(
            auctionDetails
          );
        }

        logToFile(`Successfully activated auction ${auctionId}`);
      } catch (error) {
        logError(error, `Failed to activate auction ${auctionId}`);
      }
    }
  } catch (error) {
    logError(error, "Error activating scheduled auctions");
  }
}

/**
 * Start the auction-related cron jobs
 */
export function startAuctionScheduler() {
  // Run every minute to check for expired auctions
  cron.schedule("* * * * *", async () => {
    await checkExpiredAuctions();
  });

  // Run every minute to check for auctions that need to be activated
  cron.schedule("* * * * *", async () => {
    await activateScheduledAuctions();
  });

  logToFile("Auction scheduler started");
  console.log("💰 Auction scheduler started");
}
