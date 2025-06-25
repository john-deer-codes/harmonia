import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getUserData } from "@/lib/session";

// POST /api/notifications/action - Handle notification actions (pin, mark important, delete)
export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);

    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { id, action } = body;

    if (!id || !action) {
      return NextResponse.json(
        {
          error: "Missing required parameters",
        },
        { status: 400 }
      );
    }

    let result = false;

    switch (action) {
      case "pin":
        result = await notificationService.togglePin(id);
        break;
      case "important":
        result = await notificationService.toggleImportance(id);
        break;
      case "delete":
        result = await notificationService.deleteNotification(id, userData.userId);
        break;
      default:
        return NextResponse.json(
          {
            error: "Invalid action",
          },
          { status: 400 }
        );
    }

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (error) {
    console.error("Error performing notification action:", error);
    return NextResponse.json(
      { error: "Failed to perform action" },
      { status: 500 }
    );
  }
}
