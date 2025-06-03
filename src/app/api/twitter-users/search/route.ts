// app/api/twitter-users/search/route.ts
import { NextRequest, NextResponse } from "next/server";
import { twitterUserPoolService } from "@/lib/db/services";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q");
    const limit = parseInt(searchParams.get("limit") || "50");

    if (!query) {
      return NextResponse.json(
        { error: "Query parameter required" },
        { status: 400 }
      );
    }

    const users = await twitterUserPoolService.searchUsersForTagging(
      query,
      limit
    );

    return NextResponse.json({ users });
  } catch (error) {
    console.error("Search users error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
