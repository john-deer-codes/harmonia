// src/app/api/campaigns/owner/applications/route.ts
import { campaignService } from "@/lib/db/services";
import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId");

    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // Extract filters
    const filters = {
      status: searchParams.get("status") as any,
      campaignId: searchParams.get("campaignId") || undefined,
      searchTerm: searchParams.get("searchTerm") || undefined,
      minFollowers: searchParams.get("minFollowers")
        ? parseInt(searchParams.get("minFollowers")!)
        : undefined,
      maxFollowers: searchParams.get("maxFollowers")
        ? parseInt(searchParams.get("maxFollowers")!)
        : undefined,
      verifiedOnly: searchParams.get("verifiedOnly") === "true" || undefined,
    };

    // Extract pagination
    const pagination = {
      page: parseInt(searchParams.get("page") || "1"),
      limit: parseInt(searchParams.get("limit") || "20"),
      orderBy: (searchParams.get("orderBy") || "createdAt") as any,
      orderDirection: (searchParams.get("orderDirection") || "desc") as any,
    };

    const result = await campaignService.listApplications(
      {
        ownerTeamId: teamId,
        ...filters,
      },
      pagination
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching team campaign applications:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
        details: process.env.NODE_ENV === "development" ? error : undefined,
      },
      { status: 500 }
    );
  }
}
