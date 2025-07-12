import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

// GET /api/users/notifications/preferences - Get user notification preferences
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const preferences = null;
    await notificationService.getNotificationPreferences(
      session.user.id
    );

    // If no preferences exist yet, return default values with provider-specific settings
    if (!preferences) {
      return NextResponse.json({
        success: true,
        preferences: {
          userId: session.user.id,
          emailNotifications: true,
          inAppNotifications: true,
          contentNotifications: true,
          campaignNotifications: true,
          auctionNotifications: true,
          teamNotifications: true,
          quietHoursEnabled: false,
          quietHoursStart: "22:00",
          quietHoursEnd: "08:00",
          providers: {
            twitter: { enabled: true, important: true },
            linkedin: { enabled: true, important: true },
            tiktok: { enabled: true, important: true },
            instagram: { enabled: true, important: true },
            facebook: { enabled: true, important: true },
          },
          categories: {
            mentions: true,
            likes: true,
            comments: true,
            follows: true,
            shares: true,
            campaigns: true,
            auctions: true,
            team: true,
            system: true,
          },
        },
      });
    }

    return NextResponse.json({
      success: true,
      preferences,
    });
  } catch (error) {
    console.error("Error fetching notification preferences:", error);
    return NextResponse.json(
      { error: "Failed to fetch notification preferences" },
      { status: 500 }
    );
  }
}

// POST /api/users/notifications/preferences - Update user notification preferences
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();
    const { preferences } = body;

    if (!preferences) {
      return NextResponse.json(
        { error: "Missing preferences in request body" },
        { status: 400 }
      );
    }

    const updatedPreferences =
      await notificationService.updateNotificationPreferences(
        session.user.id,
        preferences
      );

    return NextResponse.json({
      success: true,
      message: "Notification preferences updated successfully",
      preferences: updatedPreferences,
    });
  } catch (error) {
    console.error("Error updating notification preferences:", error);
    return NextResponse.json(
      { error: "Failed to update notification preferences" },
      { status: 500 }
    );
  }
}

// PATCH /api/users/notifications/preferences - Partially update user notification preferences
export async function PATCH(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();
    const { preferences } = body;

    if (!preferences || typeof preferences !== "object") {
      return NextResponse.json(
        { error: "Missing or invalid preferences in request body" },
        { status: 400 }
      );
    }

    // Get existing preferences first
    const existingPreferences =
      await notificationService.getNotificationPreferences(session.user.id);

    // Merge the updates with existing preferences
    const mergedPreferences = {
      ...existingPreferences,
      ...preferences,
      // Handle nested objects properly
      providers: {
        ...existingPreferences?.providers,
        ...preferences.providers,
      },
      categories: {
        ...existingPreferences?.categories,
        ...preferences.categories,
      },
    };

    const updatedPreferences =
      await notificationService.updateNotificationPreferences(
        session.user.id,
        mergedPreferences
      );

    return NextResponse.json({
      success: true,
      message: "Notification preferences partially updated",
      preferences: updatedPreferences,
    });
  } catch (error) {
    console.error("Error partially updating notification preferences:", error);
    return NextResponse.json(
      { error: "Failed to update notification preferences" },
      { status: 500 }
    );
  }
}
