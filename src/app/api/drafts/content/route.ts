// src/app/api/drafts/content/route.ts

import { NextRequest, NextResponse } from "next/server";
import { DraftStatus } from "@prisma/client";
import { draftThreadsService } from "@/lib/db/services";
import { getUserData } from "@/lib/session";

export const dynamic = "force-dynamic";

type ContentType = "tweets" | "threads" | "all";
type OrderBy = "createdAt" | "updatedAt";
type OrderDirection = "asc" | "desc";

interface ContentFilters {
  userId?: string;
  teamId?: string;
  status?: DraftStatus[];
  slotId?: string;
  campaignId?: string;
  personalOnly?: boolean;
  viewerUserId: string;
  isTeamAdmin?: boolean;
}

interface PaginationOptions {
  page: number;
  limit: number;
  orderBy: OrderBy;
  orderDirection: OrderDirection;
}

function parseStatus(status: string | null): DraftStatus[] | undefined {
  if (!status) return undefined;
  return status.split(",") as DraftStatus[];
}

function parsePaginationOptions(
  searchParams: URLSearchParams
): PaginationOptions {
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit")) || 10)
  );
  const orderBy = (searchParams.get("orderBy") as OrderBy) || "updatedAt";
  const orderDirection =
    (searchParams.get("orderDirection") as OrderDirection) || "desc";

  return {
    page,
    limit,
    orderBy,
    orderDirection,
  };
}

function buildContentFilters(
  searchParams: URLSearchParams,
  userData: { userId: string }
): ContentFilters {
  const teamId = searchParams.get("teamId");
  const isTeamAdmin = searchParams.get("isTeamAdmin") === "true";
  const isPersonal = teamId === "personal";

  return {
    userId: isPersonal ? userData.userId : undefined,
    teamId: isPersonal ? undefined : teamId || undefined,
    status: parseStatus(searchParams.get("status")),
    slotId: searchParams.get("slotId") || undefined,
    campaignId: searchParams.get("campaignId") || undefined,
    personalOnly: isPersonal,
    viewerUserId: userData.userId,
    isTeamAdmin,
  };
}

export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const filters = buildContentFilters(searchParams, userData);
    const options = parsePaginationOptions(searchParams);
    const contentType = (searchParams.get("type") || "all") as ContentType;

    const result = await draftThreadsService.getPaginatedDraftThreads(
      filters,
      options
    );

    // Apply content type filtering if needed
    if (contentType === "tweets") {
      result.data = result.data.filter(
        (item) => item.thread.tweetIds.length === 1
      );
    } else if (contentType === "threads") {
      result.data = result.data.filter(
        (item) => item.thread.tweetIds.length > 1
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching content:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
