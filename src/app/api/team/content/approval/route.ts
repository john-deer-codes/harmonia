// /app/api/team/content/approval/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import {
  contentApprovalsService,
  teamInvitesService,
  notificationService,
  contentService,
  draftAccessService,
} from "@/lib/db/services";
import { nanoid } from "nanoid";
import { DraftStatus } from "@/types/drafts";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";
import { createHash } from "crypto";

/**
 * POST - Submit content for team approval
 *
 * This endpoint allows team members to submit tweets or threads for review by team admins.
 * It creates an approval record and updates the content status to "pending_approval".
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Accept the full content object from the client
    const content = await req.json();

    // Validate required fields in content
    if (
      !content ||
      !content.id ||
      !content.teamId ||
      !content.socialAccountId ||
      !content.posts
    ) {
      return NextResponse.json(
        {
          error:
            "Missing required fields in content: id, teamId, socialAccountId, posts",
        },
        { status: 400 }
      );
    }

    const draftId = content.id;
    const teamId = content.teamId;
    const creatorSocialAccountId = content.socialAccountId;

    // Check if user is a member of the team (at least reviewer)
    const isMember = await SocialAccountTeamService.userHasTeamPermission(
      session.user.id,
      teamId,
      TeamRole.creator
    );
    if (!isMember) {
      return NextResponse.json(
        { error: "You are not a member of this team" },
        { status: 403 }
      );
    }

    // Generate a deterministic content hash (SHA-256 of the content JSON)
    const contentString = JSON.stringify(content.posts);
    const finalContentHash = createHash("sha256")
      .update(contentString)
      .digest("hex");

    // Create approval record (using new schema fields)
    const approval = await contentApprovalsService.createApproval({
      socialAccountId: creatorSocialAccountId,
      contentId: draftId,
      contentType: "draft",
      teamId: teamId,
      blockchainId: finalContentHash,
      submittedAt: new Date(),
      status: "pending_approval",
      requiredApprovals: 1,
      currentApprovals: 0,
      approvers: [],
      rejectionReason: undefined,
      transactionSignature: undefined,
    });

    // Save the content with status set to pending_approval (backend is source of truth)
    content.status = "pending_approval";
    await contentService.saveContent(content);

    // Deterministically compute the team approval share link token
    const tokenInput = `${draftId}_${teamId}_${creatorSocialAccountId}_${process.env.TOKEN_SECRET || "secret"}`;
    const deterministicToken = createHash("sha256")
      .update(tokenInput)
      .digest("hex");

    // Try to find an existing share link for this draft/team/creator (inline, not via sharedDraftsService)
    const existingShare = await (
      await import("@/lib/db/prisma_service")
    ).prismaDb.shared_drafts.findFirst({
      where: {
        draftId,
        restrictedToTeamId: teamId,
        socialAccountId: creatorSocialAccountId,
        accessToken: deterministicToken,
        status: "active",
        expiresAt: { gt: new Date().toISOString() },
      },
    });
    let sharedDraftToken: string;
    let shareUrl: string;
    if (existingShare) {
      sharedDraftToken = existingShare.accessToken;
      shareUrl = `${process.env.NEXT_PUBLIC_BASE_URL || ""}/shared/${sharedDraftToken}`;
    } else {
      const shareConfig: import("@/services/sharing/draft-access-service").ShareConfig =
        {
          shareType: "team",
          accessLevel: "approve",
          requiresAuth: true,
          allowAnonymousComments: true,
          teamRestrictions: {
            teamId,
            requiredRole: TeamRole.creator,
          },
          trackViews: true,
          logAccess: false,
          preventScreenshots: false,
        };
      const shareResult = await draftAccessService.createSecureShare(
        draftId,
        creatorSocialAccountId,
        shareConfig
      );
      sharedDraftToken = shareResult.accessToken;
      shareUrl = shareResult.shareUrl;
    }

    // Log notification details (to be implemented later)
    console.log("[NOTIFY] Content submitted for approval", {
      teamId,
      draftId,
      submitterUserId: session.user.id,
      shareUrl,
      sharedDraftToken,
    });

    // Return success response
    return NextResponse.json({
      success: true,
      status: "pending_approval",
      approvalId: approval.id,
      shareLink: shareUrl,
      sharedDraftToken,
      teamId,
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
 * PATCH - Approve or reject content
 *
 * Handles approval or rejection of content by team admins.
 * Updates content status and approval records accordingly.
 */
export async function PATCH(req: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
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
      session.user.id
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
      await draftThreadsService.approveThread(draftId, session.user.id);

      // 2. Update approval record
      await contentApprovalsService.updateApprovalStatus(
        approval.id,
        "approved",
        {
          currentApprovals: 1,
          approvers: [session.user.id],
        }
      );

      // 3. Notify creator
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
          actorId: session.user.id,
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

      // 3. Notify creator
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
          actorId: session.user.id,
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
