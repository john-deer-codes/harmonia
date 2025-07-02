import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/users/notifications/stats - Get comprehensive notification statistics
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const url = new URL(req.url);

    // Optional filter parameters to scope the stats
    const category = url.searchParams.get("category") || undefined;
    const provider = url.searchParams.get("provider") || undefined;
    const socialAccountId =
      url.searchParams.get("socialAccountId") || undefined;
    const teamId = url.searchParams.get("teamId") || undefined;
    const campaignId = url.searchParams.get("campaignId") || undefined;

    // Date filters for time-scoped stats
    const startDate = url.searchParams.get("startDate")
      ? new Date(url.searchParams.get("startDate")!)
      : undefined;
    const endDate = url.searchParams.get("endDate")
      ? new Date(url.searchParams.get("endDate")!)
      : undefined;

    // Build filters object
    const filters = {
      category: category && category !== "all" ? category : undefined,
      provider,
      socialAccountId,
      teamId,
      campaignId,
      startDate,
      endDate,
    };

    // Get comprehensive stats
    const stats = await notificationService.getNotificationStats(
      session.user.id,
      filters
    );

    return NextResponse.json({
      success: true,
      stats,
      filters: {
        category: category || "all",
        provider,
        socialAccountId,
        teamId,
        campaignId,
        startDate: startDate?.toISOString(),
        endDate: endDate?.toISOString(),
      },
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("Error fetching notification stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch notification statistics" },
      { status: 500 }
    );
  }
}
