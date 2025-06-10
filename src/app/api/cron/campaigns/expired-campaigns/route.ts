// /app/api/cron/campaigns/expired-campaigns/route.ts
import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import {
  campaignService,
  notificationService,
} from "../../../../../lib/db/services";

/**
 * Check for campaigns that have ended and need final notifications
 */
export async function POST(request: NextRequest) {
  try {
    // Optional: Add authentication/authorization here
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    logToFile("Starting campaign expiration check");

    const expiredCampaignIds =
      await campaignService.findExpiredActiveCampaigns();

    if (expiredCampaignIds.length === 0) {
      logToFile("No expired campaigns found");
      return NextResponse.json({
        success: true,
        message: "No expired campaigns found",
        processed: 0,
      });
    }

    logToFile(
      `Found ${expiredCampaignIds.length} expired campaigns: ${expiredCampaignIds.join(", ")}`
    );

    const results = [];
    let totalNotificationsSent = 0;

    for (const campaignId of expiredCampaignIds) {
      try {
        const campaign = await campaignService.getCampaignById(campaignId);
        if (!campaign) {
          logToFile(`Couldn't find campaign details for ${campaignId}`);
          results.push({
            campaignId,
            status: "error",
            error: "Campaign not found",
          });
          continue;
        }

        // Update campaign status to ended
        await campaignService.updateCampaignStatus(campaignId, "ended");

        // Get approved creators and send final notifications
        const approvedCreators =
          await campaignService.getApprovedCreatorsForCampaign(campaignId);

        const finalNotificationPromises = approvedCreators.map((creator) =>
          notificationService.createCampaignEndedNotification(
            campaignId,
            creator.creatorId,
            campaign.name
          )
        );

        // Also notify campaign owner
        finalNotificationPromises.push(
          notificationService.createCampaignEndedNotification(
            campaignId,
            campaign.ownerId,
            campaign.name,
            true // isOwner flag
          )
        );

        await Promise.all(finalNotificationPromises);

        const notificationCount = approvedCreators.length + 1; // +1 for owner
        totalNotificationsSent += notificationCount;

        results.push({
          campaignId,
          status: "success",
          notificationsSent: notificationCount,
        });

        logToFile(
          `Successfully ended campaign ${campaignId} and sent notifications`
        );
      } catch (error) {
        logError(error, `Failed to end campaign ${campaignId}`);
        results.push({
          campaignId,
          status: "error",
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${expiredCampaignIds.length} expired campaigns`,
      totalNotificationsSent,
      results,
    });
  } catch (error) {
    logError(error, "Error checking for expired campaigns");
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
