// src/app/api/drafts/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getSession, getUserData } from "@/lib/session";
import {
  draftThreadsService,
  userTokensService,
  teamInvitesService,
} from "@/lib/db/services";
import { fileStorage } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // await userTokensService.saveUserTokens({
    //   userId: userData.userId,
    //   accessToken: userData.tokens.accessToken,
    //   refreshToken: userData.tokens.refreshToken,
    //   expiresAt: userData.tokens.expiresAt,
    //   username: userData.userData.username,
    //   name: userData.userData.name,
    //   profileImageUrl: userData.userData.profile_image_url,
    //   subscriptionType: userData.userData.
    // });

    const body = await req.json();
    const { type, data } = body;
    const now = new Date().toISOString();

    // console.dir(
    //   {
    //     type,
    //     data,
    //   },
    //   { depth: null }
    // );

    // console.log(" data checklist", data.checklist);

    if (type === "thread") {
      const thread = {
        ...data,
        userId: userData.userId,
        createdAt: data.createdAt || now,
        updatedAt: data.updatedAt || now,
        teamId: data.teamId || data.tweets[0]?.teamId || null,
        isSubmitted: data.isSubmitted || false,
        checklist: data.checklist || null,
        tags: data.tags || [],
      };

      const tweets = data.tweets.map((tweet: any) => ({
        ...tweet,
        userId: userData.userId,
        createdAt: tweet.createdAt || now,
        updatedAt: tweet.updatedAt || now,
        position: tweet.position,
        teamId: tweet.teamId || data.teamId || thread.teamId || null,
        isSubmitted: data.isSubmitted || false,
        media: tweet.media || null,
      }));

      await draftThreadsService.saveDraftThread(thread, tweets);
      return NextResponse.json({ thread, tweets });
    }

    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch (error) {
    console.error("Error saving draft:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
// Update the GET handler to filter by team
export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const teamId = searchParams.get("teamId"); // Get teamId from query params

    if (id) {
      const thread = await draftThreadsService.getDraftThread(
        id,
        userData.userId
      );
      return NextResponse.json(thread);
    }

    // If teamId is provided, filter by team
    if (teamId) {
      // Check if user is team admin for visibility of pending approvals
      const isAdmin = await teamInvitesService.isTeamAdmin(
        teamId,
        userData.userId
      );

      const threads = await draftThreadsService.getUserDraftThreadsByTeam(
        userData.userId,
        teamId
      );

      // If user is admin, also get pending approval items for this team
      if (isAdmin) {
        const pendingThreads =
          await draftThreadsService.getTeamPendingApprovalThreads(teamId);

        // Combine user's drafts with pending approvals
        return NextResponse.json({
          threads: [...threads, ...pendingThreads],
        });
      }

      return NextResponse.json({ threads });
    }

    // If no specific filters, return all user's drafts across teams
    const threads = await draftThreadsService.getUserDraftThreads(
      userData.userId
    );

    // console.log(" what i'm getting lol");
    // console.dir(tweets, { depth: null });
    // console.dir(threads, { depth: null });

    return NextResponse.json({ threads });
  } catch (error) {
    console.error("Error getting drafts:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const cleanup = searchParams.get("cleanup") === "true";

    if (!id) {
      return NextResponse.json(
        { error: "Missing type or id" },
        { status: 400 }
      );
    }

    if (cleanup) {
      // Get all tweets in thread and their media before deletion
      const threadData = await draftThreadsService.getDraftThread(
        id,
        userData.userId
      );
      if (threadData) {
        const mediaIds = threadData.tweets.flatMap(
          (tweet) => tweet.media?.mediaIds || []
        );

        // Delete all media files
        await Promise.allSettled(
          mediaIds.map((mediaId) =>
            fileStorage.deleteFile(userData.userId, mediaId)
          )
        );
      }
    }
    await draftThreadsService.deleteDraftThread(id, userData.userId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting draft:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
