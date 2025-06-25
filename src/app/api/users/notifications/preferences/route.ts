import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getUserData } from "@/lib/session";

// GET /api/notifications/preferences - Get user notification preferences
export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);

    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const preferences = await notificationService.getNotificationPreferences(
      userData.userId
    );

    // If no preferences exist yet, return default values
    if (!preferences) {
      return NextResponse.json({
        preferences: {
          userId: userData.userId,
          emailNotifications: true,
          inAppNotifications: true,
          contentNotifications: true,
          campaignNotifications: true,
          auctionNotifications: true,
          teamNotifications: true,
          quietHoursEnabled: false,
        },
      });
    }

    return NextResponse.json({ preferences });
  } catch (error) {
    console.error("Error fetching notification preferences:", error);
    return NextResponse.json(
      { error: "Failed to fetch notification preferences" },
      { status: 500 }
    );
  }
}

// POST /api/notifications/preferences - Update user notification preferences
export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);

    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const preferences = await req.json();

    await notificationService.updateNotificationPreferences(
      userData.userId,
      preferences
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating notification preferences:", error);
    return NextResponse.json(
      { error: "Failed to update notification preferences" },
      { status: 500 }
    );
  }
}
