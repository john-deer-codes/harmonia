import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/users/notifications/by-account/[socialAccountId] - Get notifications for a specific social account
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ socialAccountId: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { socialAccountId } = await params;

    if (!socialAccountId) {
      return NextResponse.json(
        { error: "Social account ID parameter is required" },
        { status: 400 }
      );
    }

    const url = new URL(req.url);

    // Pagination parameters
    const page = parseInt(url.searchParams.get("page") || "1");
    const limit = parseInt(url.searchParams.get("limit") || "20");

    // Additional filter parameters
    const unreadOnly = url.searchParams.get("unreadOnly") === "true";
    const category = url.searchParams.get("category") || undefined;
    const isImportant =
      url.searchParams.get("isImportant") === "true"
        ? true
        : url.searchParams.get("isImportant") === "false"
          ? false
          : undefined;

    // Get notifications for the specific social account
    const result = await notificationService.getNotificationsBySocialAccount(
      session.user.id,
      socialAccountId,
      page,
      limit
    );

    // Also get count for this social account
    const count = await notificationService.getNotificationCount(
      session.user.id,
      {
        socialAccountId,
        unreadOnly,
        category: category && category !== "all" ? category : undefined,
        isImportant,
      }
    );

    return NextResponse.json({
      success: true,
      socialAccountId,
      data: result.data,
      pagination: result.pagination,
      count,
      filters: {
        socialAccountId,
        unreadOnly,
        category: category || "all",
        isImportant,
      },
    });
  } catch (error) {
    console.error(
      `Error fetching notifications for social account ${await params.then((p) => p.socialAccountId)}:`,
      error
    );
    return NextResponse.json(
      { error: "Failed to fetch social account notifications" },
      { status: 500 }
    );
  }
}
