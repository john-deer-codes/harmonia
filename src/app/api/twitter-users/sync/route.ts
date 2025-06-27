// app/api/twitter-users/sync/route.ts
import { twitterUserPoolService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";
import { getTwitterClient } from "@/lib/twitter";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { syncType = "both", batchSize = 1000 } = await request.json();

    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { v1Client, v2Client } = await getTwitterClient(
      session.twitter_session,
      request
    );

    let result;
    if (syncType === "followers") {
      result = {
        followers: await twitterUserPoolService.syncUserFollowers(
          v2Client,
          session.user.id,
          batchSize
        ),
      };
    } else if (syncType === "following") {
      result = {
        following: await twitterUserPoolService.syncUserFollowing(
          v2Client,
          session.user.id,
          batchSize
        ),
      };
    } else {
      result = await twitterUserPoolService.syncUserConnections(
        v2Client,
        session.user.id,
        batchSize
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Sync error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
