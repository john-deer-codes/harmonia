// /app/api/cron/campaigns/campaigns-starting-soon/route.ts
import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import {
  campaignService,
  notificationService,
} from "../../../../../lib/db/services";

/**
 * Check for campaigns starting soon and send reminder notifications
 */
export async function POST(request: NextRequest) {
  try {
    // Optional: Add authentication/authorization here
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    logToFile("Starting campaigns starting soon check");

    // Find campaigns starting in the next 24 hours
    const campaignsStartingSoon =
      await campaignService.findCampaignsStartingSoon();

    if (campaignsStartingSoon.length === 0) {
      logToFile("No campaigns starting soon found");
      return NextResponse.json({
        success: true,
        message: "No campaigns starting soon found",
        processed: 0,
      });
    }

    logToFile(`Found ${campaignsStartingSoon.length} campaigns starting soon`);

    const results = [];
    let totalNotificationsSent = 0;

    for (const campaign of campaignsStartingSoon) {
      try {
        // Get approved creators
        const approvedCreators =
          await campaignService.getApprovedCreatorsForCampaign(campaign.id);

        if (approvedCreators.length === 0) {
          results.push({
            campaignId: campaign.id,
            status: "skipped",
            reason: "No approved creators",
          });
          continue;
        }

        // Send reminder notifications
        const reminderPromises = approvedCreators.map((creator) =>
          notificationService.createCampaignStartingReminderNotification(
            campaign.id,
            creator.creatorId,
            campaign.name
          )
        );

        await Promise.all(reminderPromises);

        // Mark as reminder sent to avoid duplicate notifications
        await campaignService.markReminderSent(campaign.id);

        totalNotificationsSent += approvedCreators.length;
        results.push({
          campaignId: campaign.id,
          status: "success",
          notificationsSent: approvedCreators.length,
        });

        logToFile(
          `Successfully sent starting reminders to ${approvedCreators.length} creators for campaign ${campaign.id}`
        );
      } catch (error) {
        logError(error, `Failed to send reminders for campaign ${campaign.id}`);
        results.push({
          campaignId: campaign.id,
          status: "error",
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${campaignsStartingSoon.length} campaigns starting soon`,
      totalNotificationsSent,
      results,
    });
  } catch (error) {
    logError(error, "Error checking for campaigns starting soon");
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
