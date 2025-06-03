// app/api/twitter-users/sync/route.ts
import { twitterUserPoolService } from "@/lib/db/services";
import { getSession, getUserData } from "@/lib/session";
import { getTwitterClient } from "@/lib/twitter";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { syncType = "both", batchSize = 1000 } = await request.json();

    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    } // Get auth tokens from session
    const session = await getSession(request);
    const sessionData = session.get("twitter_session");

    if (!sessionData) {
      return NextResponse.json(
        { error: "Not authenticated with Twitter" },
        { status: 401 }
      );
    }

    const { v1Client, v2Client } = await getTwitterClient(sessionData, request);

    let result;
    if (syncType === "followers") {
      result = {
        followers: await twitterUserPoolService.syncUserFollowers(
          v2Client,
          userData.userId,
          batchSize
        ),
      };
    } else if (syncType === "following") {
      result = {
        following: await twitterUserPoolService.syncUserFollowing(
          v2Client,
          userData.userId,
          batchSize
        ),
      };
    } else {
      result = await twitterUserPoolService.syncUserConnections(
        v2Client,
        userData.userId,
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
