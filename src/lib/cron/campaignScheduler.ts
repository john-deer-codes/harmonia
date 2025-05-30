// /lib/cron/campaignScheduler.ts
import cron from "node-cron";
import { logToFile, logError } from "../../utils/logger";
import { campaignService, notificationService } from "../services";

/**
 * Process pending campaign update notifications
 * This handles bulk notifications to all approved creators when campaigns are updated
 */
export async function processCampaignUpdateNotifications() {
  try {
    logToFile("Starting campaign update notification processing");

    // Get campaigns that have pending notifications
    // You'll need to add a field to track this in your campaigns table
    const campaignsWithPendingNotifications =
      await campaignService.getCampaignsWithPendingNotifications();

    if (campaignsWithPendingNotifications.length === 0) {
      logToFile("No campaigns with pending notifications found");
      return;
    }

    logToFile(
      `Found ${campaignsWithPendingNotifications.length} campaigns with pending notifications`
    );

    for (const campaign of campaignsWithPendingNotifications) {
      try {
        // Get all approved creators for this campaign
        const approvedCreators =
          await campaignService.getApprovedCreatorsForCampaign(campaign.id);

        if (approvedCreators.length === 0) {
          logToFile(`No approved creators found for campaign ${campaign.id}`);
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

        logToFile(
          `Successfully sent update notifications to ${approvedCreators.length} creators for campaign ${campaign.id}`
        );
      } catch (error) {
        logError(
          error,
          `Failed to process notifications for campaign ${campaign.id}`
        );
      }
    }
  } catch (error) {
    logError(error, "Error processing campaign update notifications");
  }
}

/**
 * Check for campaigns that have ended and need final notifications
 */
export async function checkExpiredCampaigns() {
  try {
    logToFile("Starting campaign expiration check");

    const expiredCampaignIds =
      await campaignService.findExpiredActiveCampaigns();

    if (expiredCampaignIds.length === 0) {
      logToFile("No expired campaigns found");
      return;
    }

    logToFile(
      `Found ${expiredCampaignIds.length} expired campaigns: ${expiredCampaignIds.join(", ")}`
    );

    for (const campaignId of expiredCampaignIds) {
      try {
        const campaign = await campaignService.getCampaignById(campaignId);
        if (!campaign) {
          logToFile(`Couldn't find campaign details for ${campaignId}`);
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

        logToFile(
          `Successfully ended campaign ${campaignId} and sent notifications`
        );
      } catch (error) {
        logError(error, `Failed to end campaign ${campaignId}`);
      }
    }
  } catch (error) {
    logError(error, "Error checking for expired campaigns");
  }
}

/**
 * Check for campaigns starting soon and send reminder notifications
 */
export async function checkCampaignsStartingSoon() {
  try {
    logToFile("Starting campaigns starting soon check");

    // Find campaigns starting in the next 24 hours
    const campaignsStartingSoon =
      await campaignService.findCampaignsStartingSoon();

    if (campaignsStartingSoon.length === 0) {
      logToFile("No campaigns starting soon found");
      return;
    }

    logToFile(`Found ${campaignsStartingSoon.length} campaigns starting soon`);

    for (const campaign of campaignsStartingSoon) {
      try {
        // Get approved creators
        const approvedCreators =
          await campaignService.getApprovedCreatorsForCampaign(campaign.id);

        if (approvedCreators.length === 0) {
          continue;
        }

        // Send reminder notifications
        const reminderPromises = approvedCreators.map((creator) =>
          notificationService.createCampaignStartingReminderNotification(
            campaign.id,
            creator.creatorId,
            campaign.name,
            campaign.startDate
          )
        );

        await Promise.all(reminderPromises);

        // Mark as reminder sent to avoid duplicate notifications
        await campaignService.markReminderSent(campaign.id);

        logToFile(
          `Successfully sent starting reminders to ${approvedCreators.length} creators for campaign ${campaign.id}`
        );
      } catch (error) {
        logError(error, `Failed to send reminders for campaign ${campaign.id}`);
      }
    }
  } catch (error) {
    logError(error, "Error checking for campaigns starting soon");
  }
}

/**
 * Start the campaign-related cron jobs
 */
export function startCampaignScheduler() {
  // Process campaign update notifications every 2 minutes
  cron.schedule("*/2 * * * *", async () => {
    await processCampaignUpdateNotifications();
  });

  // Check for expired campaigns every 5 minutes
  cron.schedule("*/5 * * * *", async () => {
    await checkExpiredCampaigns();
  });

  // Check for campaigns starting soon every hour
  cron.schedule("0 * * * *", async () => {
    await checkCampaignsStartingSoon();
  });

  logToFile("Campaign scheduler started");
  console.log("📢 Campaign scheduler started");
}
