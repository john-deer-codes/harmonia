import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

// POST /api/notifications/mark-read - Mark notification as read
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();
    const { id, markAll } = body;

    if (markAll) {
      await notificationService.markAllAsRead(session.user.id);
      return NextResponse.json({ success: true });
    } else if (id) {
      await notificationService.markAsRead(id, session.user.id);
      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json(
        { error: "Missing id parameter" },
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
