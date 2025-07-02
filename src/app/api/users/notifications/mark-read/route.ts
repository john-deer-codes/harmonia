import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

// POST /api/users/notifications/mark-read - Mark notification(s) as read
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();
    const { id, ids, markAll, filters } = body;

    if (markAll) {
      // Mark all notifications as read with optional filters
      const markFilters = filters || {};
      const count = await notificationService.markAllAsRead(
        session.user.id,
        markFilters
      );

      return NextResponse.json({
        success: true,
        message: `Marked ${count} notifications as read`,
        count,
      });
    } else if (ids && Array.isArray(ids)) {
      // Mark multiple specific notifications as read
      await notificationService.markAsRead(ids, session.user.id);

      return NextResponse.json({
        success: true,
        message: `Marked ${ids.length} notifications as read`,
        count: ids.length,
      });
    } else if (id) {
      // Mark single notification as read
      await notificationService.markAsRead(id, session.user.id);

      return NextResponse.json({
        success: true,
        message: "Notification marked as read",
      });
    } else {
      return NextResponse.json(
        { error: "Missing required parameter: id, ids, or markAll" },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("Error marking notification as read:", error);
    return NextResponse.json(
      { error: "Failed to update notification" },
      { status: 500 }
    );
  }
}
