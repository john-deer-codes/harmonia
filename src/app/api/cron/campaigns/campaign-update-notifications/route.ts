// /app/api/cron/campaigns/campaign-update-notifications/route.ts
import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import {
  campaignService,
  notificationService,
} from "../../../../../lib/db/services";

/**
 * Process pending campaign update notifications
 * This handles bulk notifications to all approved creators when campaigns are updated
 */
export async function POST(request: NextRequest) {
  try {
    // Optional: Add authentication/authorization here
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    logToFile("Starting campaign update notification processing");

    // Get campaigns that have pending notifications
    const campaignsWithPendingNotifications =
      await campaignService.getCampaignsWithPendingNotifications();

    if (campaignsWithPendingNotifications.length === 0) {
      logToFile("No campaigns with pending notifications found");
      return NextResponse.json({
        success: true,
        message: "No campaigns with pending notifications found",
        processed: 0,
      });
    }

    logToFile(
      `Found ${campaignsWithPendingNotifications.length} campaigns with pending notifications`
    );

    let totalNotificationsSent = 0;
    const results = [];

    for (const campaign of campaignsWithPendingNotifications) {
      try {
        // Get all approved creators for this campaign
        const approvedCreators =
          await campaignService.getApprovedCreatorsForCampaign(campaign.id);

        if (approvedCreators.length === 0) {
          logToFile(`No approved creators found for campaign ${campaign.id}`);
          results.push({
            campaignId: campaign.id,
            status: "skipped",
            reason: "No approved creators",
          });
          continue;
        }

        // Send notifications to all approved creators
        const notificationPromises = approvedCreators.map((creator) =>
          notificationService.createCampaignUpdatedNotification(
            campaign.id,
            creator.creatorId,
            campaign.name,
            campaign.pendingUpdateFields || ["campaign details"]
          )
        );

        await Promise.all(notificationPromises);

        // Clear the pending notification flag
        await campaignService.clearPendingNotifications(campaign.id);

        totalNotificationsSent += approvedCreators.length;
        results.push({
          campaignId: campaign.id,
          status: "success",
          notificationsSent: approvedCreators.length,
        });

        logToFile(
          `Successfully sent update notifications to ${approvedCreators.length} creators for campaign ${campaign.id}`
        );
      } catch (error) {
        logError(
          error,
          `Failed to process notifications for campaign ${campaign.id}`
        );
        results.push({
          campaignId: campaign.id,
          status: "error",
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${campaignsWithPendingNotifications.length} campaigns`,
      totalNotificationsSent,
      results,
    });
  } catch (error) {
    logError(error, "Error processing campaign update notifications");
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
