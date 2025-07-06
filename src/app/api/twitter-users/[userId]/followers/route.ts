// app/api/twitter-users/[userId]/followers/route.ts
import { NextRequest, NextResponse } from "next/server";
import { twitterUserPoolService } from "@/lib/db/services";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "1000");
    const offset = parseInt(searchParams.get("offset") || "0");

    const followers = await twitterUserPoolService.getUserFollowers(
      (await params).userId,
      limit,
      offset
    );

    return NextResponse.json({ followers });
  } catch (error) {
    console.error("Get followers error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
