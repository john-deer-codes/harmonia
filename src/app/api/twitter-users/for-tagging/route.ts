// app/api/twitter-users/for-tagging/route.ts
import { NextRequest, NextResponse } from "next/server";
import { twitterUserPoolService } from "@/lib/db/services";
export const dynamic = "force-dynamic";


export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const since = searchParams.get("since");
    const limit = parseInt(searchParams.get("limit") || "10000");

    const sinceDate = since ? new Date(since) : undefined;

    const result = await twitterUserPoolService.getUsersForTagging(
      sinceDate,
      limit
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("Get users for tagging error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
