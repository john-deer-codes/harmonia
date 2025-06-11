import { NextRequest, NextResponse } from "next/server";
import { DraftStatus } from "@prisma/client";
import { draftThreadsService } from "@/lib/db/services";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    // Extract filters
    const filters = {
      userId: searchParams.get("userId") || undefined,
      teamId: searchParams.get("teamId") || undefined,
      status: searchParams.get("status")
        ? (searchParams.get("status")!.split(",") as DraftStatus[])
        : undefined,
      slotId: searchParams.get("slotId") || undefined,
      campaignId: searchParams.get("campaignId") || undefined,
    };

    // Extract pagination options
    const options = {
      page: searchParams.get("page") ? parseInt(searchParams.get("page")!) : 1,
      limit: searchParams.get("limit")
        ? parseInt(searchParams.get("limit")!)
        : 10,
      orderBy:
        (searchParams.get("orderBy") as "createdAt" | "updatedAt") ||
        "updatedAt",
      orderDirection:
        (searchParams.get("orderDirection") as "asc" | "desc") || "desc",
    };

    const contentType = searchParams.get("type"); // "tweets", "threads", or "all"

    // Validation
    if (options.page < 1) {
      return NextResponse.json({ error: "Page must be >= 1" }, { status: 400 });
    }

    if (options.limit < 1 || options.limit > 100) {
      return NextResponse.json(
        { error: "Limit must be between 1 and 100" },
        { status: 400 }
      );
    }

    // Route to appropriate service based on content type
    switch (contentType) {
      case "tweets": {
        const result = await draftThreadsService.getPaginatedDraftThreads(
          filters,
          options
        );
        // Filter for single-tweet threads
        result.data = result.data.filter(
          (item) => item.thread.tweetIds.length === 1
        );
        return NextResponse.json(result);
      }
      case "threads": {
        const result = await draftThreadsService.getPaginatedDraftThreads(
          filters,
          options
        );
        // Filter for multi-tweet threads
        result.data = result.data.filter(
          (item) => item.thread.tweetIds.length > 1
        );
        return NextResponse.json(result);
      }
      case "all":
      default: {
        const result = await draftThreadsService.getPaginatedDraftThreads(
          filters,
          options
        );
        return NextResponse.json(result);
      }
    }
  } catch (error) {
    console.error("Error fetching content:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
