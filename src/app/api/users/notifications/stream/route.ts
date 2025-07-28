// app/api/notifications/stream/route.ts - Fixed version with one connection per user
import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 10; // Extended for better polling experience

// No longer using persistent connections - polling based approach

// Simple polling endpoint for real-time notification updates
export async function GET(request: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;
    const url = new URL(request.url);

    // Filter parameters for scoped polling
    const provider = url.searchParams.get("provider") || undefined;
    const socialAccountId =
      url.searchParams.get("socialAccountId") || undefined;
    const teamId = url.searchParams.get("teamId") || undefined;
    const campaignId = url.searchParams.get("campaignId") || undefined;
    const category = url.searchParams.get("category") || undefined;
    const includeStats = url.searchParams.get("includeStats") === "true";

    // Build filters for scoped counts
    const filters = {
      unreadOnly: true, // Always get unread count for stream
      provider,
      socialAccountId,
      teamId,
      campaignId,
      category: category && category !== "all" ? category : undefined,
    };

    // Get current notification count with filters
    const count = await notificationService.getNotificationCount(
      userId,
      filters
    );

    // Base response
    const response: any = {
      success: true,
      count,
      type: "count",
      timestamp: Date.now(),
      filters: {
        provider,
        socialAccountId,
        teamId,
        campaignId,
        category: category || "all",
      },
    };

    // Include comprehensive stats if requested
    if (includeStats) {
      const stats = await notificationService.getNotificationStats(userId, {
        ...filters,
        unreadOnly: false, // Get both read/unread for stats
      });
      response.stats = stats;
    }

    // For real-time feel, also get latest notification if any
    if (count > 0) {
      const latest = await notificationService.getUserNotifications(
        userId,
        1, // First page
        1, // Just one notification
        filters
      );

      if (latest.data.length > 0) {
        response.latest = latest.data[0];
      }
    }

    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    });
  } catch (error) {
    console.error("Error in notification stream:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch notification stream",
        timestamp: Date.now(),
      },
      { status: 500 }
    );
  }
}

// Optional: Helper function for debugging connection status
export async function POST(request: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // This could be used for heartbeat or connection management
    return NextResponse.json({
      success: true,
      message: "Heartbeat received",
      userId: session.user.id,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("Error in notification stream POST:", error);
    return NextResponse.json(
      { error: "Failed to process heartbeat" },
      { status: 500 }
    );
  }
}
