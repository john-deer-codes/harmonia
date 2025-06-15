// /app/api/team/content/approval/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import {
  draftThreadsService,
  contentApprovalsService,
  teamInvitesService,
  sharedDraftsService,
  notificationService,
  userTokensService,
} from "@/lib/db/services";
import { nanoid } from "nanoid";
import { DraftStatus } from "@/types/drafts";

/**
 * POST - Submit content for team approval
 *
 * This endpoint allows team members to submit tweets or threads for review by team admins.
 * It creates an approval record and updates the content status to "pending_approval".
 */
export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { id, teamId, contentHash } = body;

    // Validate required fields
    if (!id || !teamId) {
      return NextResponse.json(
        { error: "Missing required fields:  id, and teamId are required" },
        { status: 400 }
      );
    }

    // Verify the user is a member of this team
    const isMember = await teamInvitesService.getUserTeams(userData.userId);
    const belongsToTeam = isMember.some(
      (membership) => membership.teamId === teamId
    );

    if (!belongsToTeam) {
      return NextResponse.json(
        { error: "You are not a member of this team" },
        { status: 403 }
      );
    }

    // Determine if it's a tweet or thread and fetch it
    let content;
    let threadData;
    // console.log("=========");
    // console.dir({ type, id, teamId, contentHash }, { depth: null });
    // console.log("=========");

    threadData = await draftThreadsService.getDraftThread(id, userData.userId);
    console.log(" printing thread to drafts in approval stage: ", threadData);
    if (!threadData) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }
    content = threadData.thread;

    // Generate a content hash if not provided
    const finalContentHash = contentHash || nanoid();

    // Create approval record
    const approval = await contentApprovalsService.createApproval({
      contentId: id,
      blockchainId: finalContentHash,
      submittedAt: new Date().toISOString(),
      status: "pending_approval",
      requiredApprovals: 1, // Simplified to 1 required approval
      currentApprovals: 0,
      approvers: [],
      transactionSignature: body.transactionSignature || null,
    });

    // Update content status

    await draftThreadsService.submitThreadForApproval(
      id,
      userData.userId,
      approval.id
    );

    // Create or get existing shared draft for review
    let sharedDraft = await sharedDraftsService.getSharedDraftInfoByDraftId(id);
    let sharedDraftToken = sharedDraft?.accessToken;

    if (sharedDraft) {
      await sharedDraftsService.updateSharedDraftForApproval(
        sharedDraft.id,
        teamId,
        "pending_approval",
        false,
        "active"
      );
      sharedDraftToken = sharedDraft.accessToken;
    } else {
      // Create new shared draft (existing code)
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 14);

      sharedDraftToken = nanoid(32);

      const newSharedDraft = {
        id: nanoid(),
        draftId: id,
        createdAt: new Date().toISOString(),
        expiresAt: expiresAt.toISOString(),
        canComment: true,
        status: "pending_approval" as DraftStatus,
        creatorId: userData.userId,
        accessToken: sharedDraftToken,
        shareState: "active" as const,
        authorName: userData.userData.name,
        authorHandle: userData.userData.username,
        authorProfileUrl: userData.userData.profile_image_url,
        teamId: teamId,
      };

      await sharedDraftsService.createSharedDraft(newSharedDraft);
    }

    // Send notification to team admin
    await notificationService.createNotification({
      userId: teamId, // Team admin's user ID
      type: "content_submitted",
      title: "Content Submitted for Approval",
      content: `<a href='/profile/${userData.userData.username}'>${userData.userData.name}</a> has submitted a draft for your approval. <a href='/shared/${sharedDraftToken}'>Review the content</a>.`,
      sourceId: id,
      sourceType: "content",
      isRead: false,
      isPinned: false,
      isImportant: true,
      createdAt: new Date().toISOString(),
      actorId: userData.userId,
      teamId: teamId,
    });

    // Construct base URL for shared links
    const baseUrl =
      process.env.NEXT_PUBLIC_BASE_URL ||
      `${req.nextUrl.protocol}//${req.nextUrl.host}`;

    // Return success response
    return NextResponse.json({
      success: true,
      status: "pending_approval",
      approvalId: approval.id,
      shareLink: `${baseUrl}/shared/${sharedDraftToken}`,
      sharedDraftToken: sharedDraftToken,
      teamId: teamId,
    });
  } catch (error) {
    console.error("Error submitting for approval:", error);
    return NextResponse.json(
      {
        error: "Failed to submit for approval",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

/**
 * GET - Fetch pending approvals
 *
 * Returns all content pending approval for a specific team.
 * Admin-only endpoint.
 */
export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const teamId = searchParams.get("teamId");

    if (!teamId) {
      return NextResponse.json(
        { error: "Team ID is required" },
        { status: 400 }
      );
    }

    // Verify the user is a team admin
    const isAdmin = await teamInvitesService.isTeamAdmin(
      teamId,
      userData.userId
    );

    if (!isAdmin) {
      return NextResponse.json(
        { error: "Only team admins can view pending content" },
        { status: 403 }
      );
    }

    // Get pending tweets and threads for the team

    const pendingThreads =
      await draftThreadsService.getTeamPendingApprovalThreads(teamId);

    // For each item, get the approval information and shared draft link if available

    const pendingThreadsWithMeta = await Promise.all(
      pendingThreads.map(async (threadData) => {
        const approval = await contentApprovalsService.getApprovalByContentId(
          threadData.thread.id
        );
        const sharedDraft =
          await sharedDraftsService.getSharedDraftInfoByDraftId(
            threadData.thread.id
          );

        // Construct base URL for shared links
        const baseUrl =
          process.env.NEXT_PUBLIC_BASE_URL ||
          `${req.nextUrl.protocol}//${req.nextUrl.host}`;

        return {
          ...threadData,
          approval,
          shareLink: sharedDraft
            ? `${baseUrl}/shared/${sharedDraft.accessToken}`
            : null,
        };
      })
    );

    return NextResponse.json({
      threads: pendingThreadsWithMeta,
    });
  } catch (error) {
    console.error("Error fetching pending approvals:", error);
    return NextResponse.json(
      { error: "Failed to fetch pending approvals" },
      { status: 500 }
    );
  }
}

/**
 * PATCH - Approve or reject content
 *
 * Handles approval or rejection of content by team admins.
 * Updates content status and approval records accordingly.
 */
export async function PATCH(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      draftId,
      contentType,
      teamId,
      sendBackForRevisions,
      rejectionReason,
      approve,
    } = body;

    // Validate request
    if (!draftId || !teamId || !contentType) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Verify the user is a team admin
    const isAdmin = await teamInvitesService.isTeamAdmin(
      teamId,
      userData.userId
    );

    if (!isAdmin) {
      return NextResponse.json(
        { error: "Only team admins can approve or request for revision" },
        { status: 403 }
      );
    }

    // Fetch approval record
    const approval =
      await contentApprovalsService.getApprovalByContentId(draftId);
    if (!approval) {
      return NextResponse.json(
        { error: "No approval record found for this content" },
        { status: 404 }
      );
    }

    // Fetch shared draft
    const sharedDraft =
      await sharedDraftsService.getSharedDraftInfoByDraftId(draftId);

    // Fetch thread to get creatorId
    let threadData = null;
    let creatorId = null;
    try {
      // Try to get the thread with any userId (team content)
      // This is a workaround since getDraftThread requires userId, but we want the owner
      const possibleThreads =
        await draftThreadsService.getTeamPendingApprovalThreads(teamId);
      const found = possibleThreads.find((t) => t.thread.id === draftId);
      if (found) {
        threadData = found.thread;
        creatorId = found.thread.userId;
      }
    } catch (e) {
      // fallback: do nothing
    }

    if (!creatorId) {
      // fallback: try to get from approval record (not always present)
      creatorId =
        approval.approvers && approval.approvers.length > 0
          ? approval.approvers[0]
          : null;
    }

    if (approve) {
      // 1. Update thread status
      await draftThreadsService.approveThread(draftId, userData.userId);

      // 2. Update approval record
      await contentApprovalsService.updateApprovalStatus(
        approval.id,
        "approved",
        {
          currentApprovals: 1,
          approvers: [userData.userId],
        }
      );

      // 3. Update shared draft status
      if (sharedDraft) {
        await sharedDraftsService.updateSharedDraftForApproval(
          sharedDraft.id,
          teamId,
          "approved",
          false,
          "active"
        );
      }

      // 4. Notify creator
      if (creatorId) {
        await notificationService.createNotification({
          userId: creatorId,
          type: "content_approved",
          title: "Content Approved",
          content: `Your content has been approved by the team admin.`,
          sourceId: draftId,
          sourceType: "content",
          isRead: false,
          isPinned: false,
          isImportant: true,
          createdAt: new Date().toISOString(),
          actorId: userData.userId,
          teamId: teamId,
        });
      }

      return NextResponse.json({
        success: true,
        message: `${contentType} approved successfully`,
        status: "approved",
      });
    } else if (sendBackForRevisions) {
      // 1. Update thread status
      await draftThreadsService.requestRevisionForThread(draftId);

      // 2. Update approval record
      await contentApprovalsService.updateApprovalStatus(
        approval.id,
        "rejected",
        {
          rejectionReason,
        }
      );

      // 3. Update shared draft status
      if (sharedDraft) {
        await sharedDraftsService.updateSharedDraftForApproval(
          sharedDraft.id,
          teamId,
          "draft",
          false,
          "active"
        );
      }

      // 4. Notify creator
      if (creatorId) {
        await notificationService.createNotification({
          userId: creatorId,
          type: "revision_requested",
          title: "Revision Requested",
          content: `Your content was sent back for revisions. Reason: ${rejectionReason}`,
          sourceId: draftId,
          sourceType: "content",
          isRead: false,
          isPinned: false,
          isImportant: true,
          createdAt: new Date().toISOString(),
          actorId: userData.userId,
          teamId: teamId,
        });
      }

      return NextResponse.json({
        success: true,
        message: `${contentType} rejected successfully`,
        status: "rejected",
        reason: rejectionReason,
      });
    } else {
      return NextResponse.json(
        { error: "Invalid action. Use 'approve' or 'reject'." },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("Error handling approval action:", error);
    return NextResponse.json(
      { error: "Failed to process approval action" },
      { status: 500 }
    );
  }
}
