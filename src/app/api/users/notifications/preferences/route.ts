import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

// GET /api/notifications/preferences - Get user notification preferences
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const preferences = await notificationService.getNotificationPreferences(
      session.user.id
    );

    // If no preferences exist yet, return default values
    if (!preferences) {
      return NextResponse.json({
        preferences: {
          userId: session.user.id,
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
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const preferences = await req.json();

    await notificationService.updateNotificationPreferences(
      session.user.id,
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
