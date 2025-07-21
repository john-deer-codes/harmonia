import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";
export const dynamic = "force-dynamic";

// GET /api/users/notifications - Get user notifications with pagination and filters
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const url = new URL(req.url);

    // Pagination parameters
    const page = parseInt(url.searchParams.get("page") || "1");
    const limit = parseInt(url.searchParams.get("limit") || "20");

    // Filter parameters
    const unreadOnly = url.searchParams.get("unreadOnly") === "true";
    const category = url.searchParams.get("category") || "all";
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

    // Date filters
    const startDate = url.searchParams.get("startDate")
      ? new Date(url.searchParams.get("startDate")!)
      : undefined;
    const endDate = url.searchParams.get("endDate")
      ? new Date(url.searchParams.get("endDate")!)
      : undefined;

    // Build filters object
    const filters = {
      unreadOnly,
      category: category !== "all" ? category : undefined,
      provider,
      socialAccountId,
      teamId,
      campaignId,
      isImportant,
      startDate,
      endDate,
    };

    // Get notifications with pagination
    const result = await notificationService.getUserNotifications(
      session.user.id,
      page,
      limit,
      filters
    );

    // console.dir(result, { depth: null });
    return NextResponse.json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return NextResponse.json(
      { error: "Failed to fetch notifications" },
      { status: 500 }
    );
  }
}
