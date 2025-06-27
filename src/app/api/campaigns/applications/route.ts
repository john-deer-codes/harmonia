import { campaignService } from "@/lib/db/services";
import { getUserData } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { PaginationOptions } from "@/lib/db/services/common";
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
    const teamId = searchParams.get("teamId");
    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }
    // Pagination
    const pagination: PaginationOptions = {
      page: parseInt(searchParams.get("page") || "1"),
      limit: parseInt(searchParams.get("limit") || "20"),
      orderBy: (searchParams.get("orderBy") || "createdAt") as any,
      orderDirection: (searchParams.get("orderDirection") || "desc") as
        | "asc"
        | "desc",
    };
    if (
      pagination.page! < 1 ||
      pagination.limit! < 1 ||
      pagination.limit! > 100
    ) {
      return NextResponse.json(
        {
          error:
            "Invalid pagination parameters. Page must be >= 1, limit must be between 1-100",
        },
        { status: 400 }
      );
    }
    // Use unified listApplications method for all team application queries
    const result = await campaignService.listApplications(
      { teamId },
      pagination
    );
    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching team applications:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
