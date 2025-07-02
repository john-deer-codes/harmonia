import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/users/notifications/by-provider/[provider] - Get notifications for a specific platform
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { provider } = await params;

    if (!provider) {
      return NextResponse.json(
        { error: "Provider parameter is required" },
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
    const socialAccountId =
      url.searchParams.get("socialAccountId") || undefined;
    const isImportant =
      url.searchParams.get("isImportant") === "true"
        ? true
        : url.searchParams.get("isImportant") === "false"
          ? false
          : undefined;

    // Validate provider
    const validProviders = [
      "twitter",
      "linkedin",
      "tiktok",
      "instagram",
      "facebook",
    ];
    if (!validProviders.includes(provider.toLowerCase())) {
      return NextResponse.json(
        {
          error: `Invalid provider. Supported providers: ${validProviders.join(", ")}`,
        },
        { status: 400 }
      );
    }

    // Get notifications for the specific provider
    const result = await notificationService.getNotificationsByProvider(
      session.user.id,
      provider,
      page,
      limit
    );

    // Also get count for this provider
    const count = await notificationService.getNotificationCount(
      session.user.id,
      {
        provider,
        unreadOnly,
        category: category && category !== "all" ? category : undefined,
        socialAccountId,
        isImportant,
      }
    );

    return NextResponse.json({
      success: true,
      provider,
      data: result.data,
      pagination: result.pagination,
      count,
      filters: {
        provider,
        unreadOnly,
        category: category || "all",
        socialAccountId,
        isImportant,
      },
    });
  } catch (error) {
    console.error(`Error fetching ${params} notifications:`, error);
    return NextResponse.json(
      { error: "Failed to fetch provider notifications" },
      { status: 500 }
    );
  }
}
