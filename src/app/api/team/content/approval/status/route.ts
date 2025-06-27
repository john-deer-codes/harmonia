// /app/api/team/content/approval/status/route.ts
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import {
  draftThreadsService,
  contentApprovalsService,
  sharedDraftsService,
  teamInvitesService,
} from "@/lib/db/services";

/**
 * GET - Check the approval status of content
 *
 * This endpoint allows a user to check the status of content they have submitted for approval.
 * It returns the approval details and shared draft information.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const contentId = searchParams.get("id");
    const type = searchParams.get("type");

    if (!contentId || !type) {
      console.log("Missing required parameters: id and type");
      return NextResponse.json(
        { error: "Missing required parameters: id and type" },
        { status: 400 }
      );
    }

    // Verify content exists and user has access to it
    let isOwner = false;
    let isTeamAdmin = false;
    let teamId = null;

    const thread = await draftThreadsService.getDraftThread(
      contentId,
      session.user.id
    );
    isOwner = !!thread;
    if (thread?.thread.teamId) {
      teamId = thread.thread.teamId;
    }

    // If not the owner, check if user is a team admin (if teamId is available)
    if (!isOwner && teamId) {
      isTeamAdmin = await teamInvitesService.isTeamAdmin(
        teamId,
        session.user.id
      );
    }

    if (!isOwner && !isTeamAdmin) {
      // console.log( isOwner, " is ownerner")
      // console.log( isTeamAdmin, " is teamadmin")
      console.log("Content not found or you don't have permission to view it");

      return NextResponse.json(
        {
          error: "Content not found or you don't have permission to view it",
        },
        { status: 404 }
      );
    }

    // Get approval status
    const approval =
      await contentApprovalsService.getApprovalByContentId(contentId);

    console.log(" can't find content");
    if (!approval) {
      console.log("No approval record found for this content");
      return NextResponse.json(
        { error: "No approval record found for this content" },
        { status: 404 }
      );
    }

    // Get shared draft info if it exists
    const sharedDraft =
      await sharedDraftsService.getSharedDraftInfoByDraftId(contentId);

    // Construct base URL for shared links
    const baseUrl =
      process.env.NEXT_PUBLIC_BASE_URL ||
      `${req.nextUrl.protocol}//${req.nextUrl.host}`;

    // Include shared draft info in response if it exists
    return NextResponse.json({
      ...approval,
      teamId,
      sharedDraft: sharedDraft
        ? {
            token: sharedDraft.accessToken,
            shareLink: `${baseUrl}/shared/${sharedDraft.accessToken}`,
            canComment: sharedDraft.canComment,
            expiresAt: sharedDraft.expiresAt,
          }
        : null,
    });
  } catch (error) {
    console.error("Error fetching approval status:", error);
    return NextResponse.json(
      { error: "Failed to fetch approval status" },
      { status: 500 }
    );
  }
}
