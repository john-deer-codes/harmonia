// app/api/twitter-users/[userId]/sync-status/route.ts
import { NextRequest, NextResponse } from "next/server";
import { twitterUserPoolService } from "@/lib/db/services";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const status = await twitterUserPoolService.getUserSyncStatus(
      (await params).userId
    );

    return NextResponse.json(status);
  } catch (error) {
    console.error("Get sync status error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
