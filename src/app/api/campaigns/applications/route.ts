import { campaignService } from "@/lib/db/services";
import { getUserData } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);

    // Extract query parameters
    const userId = userData.userId;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const orderBy = searchParams.get("orderBy") || "createdAt";
    const orderDirection = (searchParams.get("orderDirection") || "desc") as
      | "asc"
      | "desc";

    // Validate required parameters
    if (!userId) {
      return NextResponse.json(
        { error: "userId is required" },
        { status: 400 }
      );
    }

    // Validate pagination parameters
    if (page < 1 || limit < 1 || limit > 100) {
      return NextResponse.json(
        {
          error:
            "Invalid pagination parameters. Page must be >= 1, limit must be between 1-100",
        },
        { status: 400 }
      );
    }

    // Create campaign service instance

    // Fetch user applications
    const result = await campaignService.getUserApplications(userId, {
      page,
      limit,
      orderBy: orderBy as any,
      orderDirection,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching user applications:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
