import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getUserData } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 5; // Limit function duration to 5 seconds

// GET /api/notifications/count - Get notification count (unread or total)
export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);

    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(req.url);
    const unreadOnly = url.searchParams.get("unreadOnly") === "true";

    const count = await notificationService.getNotificationCount(
      userData.userId,
      unreadOnly
    );

    return NextResponse.json(
      {
        count,
        timestamp: Date.now(),
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Error fetching notification count:", error);
    return NextResponse.json(
      { error: "Failed to fetch notification count" },
      { status: 500 }
    );
  }
}
