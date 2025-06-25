import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getUserData } from "@/lib/session";
export const dynamic = "force-dynamic";

// GET /api/notifications - Get user notifications with pagination and filters
export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);

    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(req.url);
    const page = parseInt(url.searchParams.get("page") || "1");
    const limit = parseInt(url.searchParams.get("limit") || "10");
    const unreadOnly = url.searchParams.get("unreadOnly") === "true";
    const category = url.searchParams.get("category") || "all";

    const { notifications, total } =
      await notificationService.getUserNotifications(userData.userId, {
        page,
        limit,
        unreadOnly,
        category,
      });

    return NextResponse.json({
      notifications,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return NextResponse.json(
      { error: "Failed to fetch notifications" },
      { status: 500 }
    );
  }
}
