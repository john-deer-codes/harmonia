import { notificationService } from "../lib/db/services";
import { Notification, NotificationType } from "../types/notifications";

// TODO: dont delete
// Helper function to create notifications
// export async function notifyUser({
//   userId,
//   type,
//   title,
//   content,
//   sourceId,
//   sourceType,
//   isImportant = false,
//   actorData = null,
//   teamId = null,
//   metadata = null,
//   expiresInDays = 30,
// }: {
//   userId: string;
//   type: NotificationType;
//   title: string;
//   content: string;
//   sourceId?: string;
//   sourceType?: string;
//   isImportant?: boolean;
//   actorData?: {
//     id: string;
//     name: string;
//     username: string;
//     profileUrl?: string;
//     isVerified?: boolean;
//   } | null;
//   teamId?: string | null;
//   metadata?: Record<string, any> | null;
//   expiresInDays?: number;
// }): Promise<string | null> {
//   try {
//     // Check user notification preferences
//     const prefs = await notificationService.getNotificationPreferences(userId);

//     // If preferences exist and in-app notifications are disabled, don't create notification
//     if (prefs && !prefs.inAppNotifications) {
//       return null;
//     }

//     // Also check category-specific preferences
//     if (prefs) {
//       const typeCategory = getNotificationCategory(type);
//       const categoryPrefsMap: Record<string, keyof typeof prefs> = {
//         content: "contentNotifications",
//         campaigns: "campaignNotifications",
//         auctions: "auctionNotifications",
//         teams: "teamNotifications",
//       };

//       const categoryPrefKey = categoryPrefsMap[typeCategory];
//       if (categoryPrefKey && prefs[categoryPrefKey] === false) {
//         return null;
//       }

//       // Check quiet hours
//       if (
//         prefs.quietHoursEnabled &&
//         prefs.quietHoursStart &&
//         prefs.quietHoursEnd &&
//         isInQuietHours(prefs.quietHoursStart, prefs.quietHoursEnd)
//       ) {
//         // Only create notification if it's important
//         if (!isImportant) {
//           return null;
//         }
//       }
//     }

//     // Calculate expiration date
//     const expiresAt = new Date();
//     expiresAt.setDate(expiresAt.getDate() + expiresInDays);

//     // Create the notification
//     const notificationData: Omit<Notification, "id"> = {
//       userId,
//       type,
//       title,
//       content,
//       sourceId,
//       sourceType,
//       isRead: false,
//       isPinned: false,
//       isImportant,
//       createdAt: new Date().toISOString(),
//       expiresAt: expiresAt.toISOString(),
//       metadata: metadata ?? undefined,
//       teamId: teamId || undefined,
//     };

//     // Add actor data if provided
//     if (actorData) {
//       notificationData.actorId = actorData.id;
//       notificationData.actorName = actorData.name;
//       notificationData.actorUsername = actorData.username;
//       notificationData.actorProfileUrl = actorData.profileUrl;
//       notificationData.actorIsVerified = actorData.isVerified || false;
//     }

//     // Create notification
//     const notificationId =
//       await notificationService.createNotification(notificationData);

//     return notificationId;
//   } catch (error) {
//     console.error("Error creating notification:", error);
//     return null;
//   }
// }

// Helper to determine notification category
function getNotificationCategory(type: NotificationType): string {
  const categoryMap: Record<string, string[]> = {
    content: [
      "content_created",
      "content_submitted",
      "content_approved",
      "content_rejected",
      "content_published",
      "metrics_updated",
      "content_canceled",
      "revision_requested",
      "revision_completed",
    ],
    campaigns: [
      "campaign_created",
      "campaign_updated",
      "campaign_verified",
      "creator_joined",
      "payment_processed",
      "bonus_paid",
      "funds_reclaimed",
      "dispute_filed",
      "dispute_resolved",
    ],
    auctions: [
      "slot_created",
      "auction_created",
      "auction_activated",
      "bid_placed",
      "outbid",
      "auction_ended",
      "auction_won",
      "auction_canceled",
      "content_delivered",
      "delivery_confirmed",
    ],
    teams: ["team_invitation", "team_joined", "team_role_updated"],
  };

  for (const [category, types] of Object.entries(categoryMap)) {
    if (types.includes(type)) {
      return category;
    }
  }

  return "other";
}

// Helper to check if current time is in quiet hours
function isInQuietHours(start: string, end: string): boolean {
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();

  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);

  const currentTime = currentHour * 60 + currentMinute;
  const startTime = startHour * 60 + startMinute;
  const endTime = endHour * 60 + endMinute;

  // Handle overnight quiet hours (e.g., 22:00 to 06:00)
  if (startTime > endTime) {
    return currentTime >= startTime || currentTime <= endTime;
  }

  // Normal case (e.g., 01:00 to 06:00)
  return currentTime >= startTime && currentTime <= endTime;
}
