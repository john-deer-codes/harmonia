import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 5; // Limit function duration to 5 seconds

// GET /api/users/notifications/count - Get notification count with optional filters
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const url = new URL(req.url);

    // Filter parameters
    const unreadOnly = url.searchParams.get("unreadOnly") !== "false"; // Default to true for count
    const category = url.searchParams.get("category") || undefined;
    const provider = url.searchParams.get("provider") || undefined;
    const socialAccountId =
      url.searchParams.get("socialAccountId") || undefined;
    const teamId = url.searchParams.get("teamId") || undefined;
    const campaignId = url.searchParams.get("campaignId") || undefined;
    const isImportant =
      url.searchParams.get("isImportant") === "true"
        ? true
        : url.searchParams.get("isImportant") === "false"
          ? false
          : undefined;

    // Build filters object
    const filters = {
      unreadOnly,
      category: category && category !== "all" ? category : undefined,
      provider,
      socialAccountId,
      teamId,
      campaignId,
      isImportant,
    };

    const count = await notificationService.getNotificationCount(
      session.user.id,
      filters
    );

    return NextResponse.json(
      {
        success: true,
        count,
        timestamp: Date.now(),
        filters: {
          unreadOnly,
          category: category || "all",
          provider,
          socialAccountId,
          teamId,
          campaignId,
          isImportant,
        },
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
