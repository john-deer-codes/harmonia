import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

// POST /api/users/notifications/action - Handle notification actions (pin, mark important, delete)
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();
    const { id, ids, action } = body;

    if (!action) {
      return NextResponse.json(
        { error: "Missing required parameter: action" },
        { status: 400 }
      );
    }

    if (!id && !ids) {
      return NextResponse.json(
        { error: "Missing required parameter: id or ids" },
        { status: 400 }
      );
    }

    let result: any = false;
    const notificationIds = ids || [id];
    const isBulk = Array.isArray(ids) && ids.length > 1;

    try {
      switch (action) {
        case "pin":
          if (isBulk) {
            return NextResponse.json(
              { error: "Bulk pin operations not supported" },
              { status: 400 }
            );
          }
          result = await notificationService.togglePin(id, session.user.id);
          break;

        case "important":
          if (isBulk) {
            return NextResponse.json(
              { error: "Bulk importance operations not supported" },
              { status: 400 }
            );
          }
          result = await notificationService.toggleImportance(
            id,
            session.user.id
          );
          break;

        case "delete":
          const deleteCount = await notificationService.deleteNotifications(
            notificationIds,
            session.user.id
          );
          result = { deletedCount: deleteCount };
          break;

        default:
          return NextResponse.json(
            {
              error: `Invalid action: ${action}. Supported actions: pin, important, delete`,
            },
            { status: 400 }
          );
      }

      return NextResponse.json({
        success: true,
        action,
        result,
        ...(isBulk && {
          message: `${action} action performed on ${notificationIds.length} notifications`,
        }),
      });
    } catch (serviceError: any) {
      // Handle service-specific errors (e.g., notification not found)
      if (
        serviceError.message?.includes("not found") ||
        serviceError.message?.includes("access denied")
      ) {
        return NextResponse.json(
          { error: serviceError.message },
          { status: 404 }
        );
      }
      throw serviceError; // Re-throw for general error handling
    }
  } catch (error) {
    console.error("Error performing notification action:", error);
    return NextResponse.json(
      { error: "Failed to perform action" },
      { status: 500 }
    );
  }
}
