import { NextRequest, NextResponse } from "next/server";

import { DraftStatus } from "@prisma/client";
import { draftThreadsService } from "@/lib/db/services";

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
        const result = await draftThreadsService.getPaginatedDraftTweets(
          filters,
          options
        );
        return NextResponse.json(result);
      }

      case "threads": {
        const result = await draftThreadsService.getPaginatedDraftThreads(
          filters,
          options
        );
        return NextResponse.json(result);
      }

      case "all":
      default: {
        // For combined content, you'll need to implement this in one of your services
        // or create a separate service that handles both

        // Get both types separately and combine
        const [tweetsResponse, threadsResponse] = await Promise.all([
          draftThreadsService.getPaginatedDraftTweets(
            { ...filters },
            { ...options, limit: Math.ceil(options.limit / 2) }
          ),
          draftThreadsService.getPaginatedDraftThreads(
            { ...filters },
            { ...options, limit: Math.ceil(options.limit / 2) }
          ),
        ]);

        // Simple merge (you might want to implement proper interleaving)
        const combined = {
          data: [...tweetsResponse.data, ...threadsResponse.data],
          pagination: {
            page: options.page,
            limit: options.limit,
            total:
              tweetsResponse.pagination.total +
              threadsResponse.pagination.total,
            totalPages: Math.ceil(
              (tweetsResponse.pagination.total +
                threadsResponse.pagination.total) /
                options.limit
            ),
            hasNext:
              tweetsResponse.pagination.hasNext ||
              threadsResponse.pagination.hasNext,
            hasPrev:
              tweetsResponse.pagination.hasPrev ||
              threadsResponse.pagination.hasPrev,
          },
        };

        return NextResponse.json(combined);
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
