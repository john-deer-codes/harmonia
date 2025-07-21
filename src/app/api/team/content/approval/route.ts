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
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";
import { createHash } from "crypto";
import { prismaDb } from "@/lib/db/prisma_service";
import { NotificationType, NotificationActor } from "@/types/notifications";

/**
 * POST - Submit content for team approval
 *
 * This endpoint allows team members to submit posts for review by team admins.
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
    // Ensure only one approval record per contentId
    let approval =
      await contentApprovalsService.getApprovalByContentId(draftId);
    if (approval) {
      // Update the existing approval record to pending_approval
      await contentApprovalsService.updateApprovalStatus(
        approval.id,
        "pending_approval",
        {
          currentApprovals: 0,
          approvers: [],
          status: "pending_approval",
          approvedAt: undefined,
        }
      );
    } else {
      approval = await contentApprovalsService.createApproval({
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
        approvedAt: undefined,
      });
    }

    // Save the content with status set to pending_approval (backend is source of truth)
    content.status = "pending_approval";
    await contentService.saveContent(content);

    // Deterministically compute the team approval share link token
    const tokenInput = `${draftId}_${teamId}_${creatorSocialAccountId}_${process.env.TOKEN_SECRET || "secret"}`;
    const deterministicToken = createHash("sha256")
      .update(tokenInput)
      .digest("hex");

    // Try to find an existing share link for this draft/team/creator (inline, not via sharedDraftsService)
    const existingShare = await prismaDb.shared_drafts.findFirst({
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

    // Notify team admins/reviewers
    const draftLink = `<a href="${shareUrl}">View Draft</a>`;
    const teamMembers = await prismaDb.team_members.findMany({
      where: {
        teamId,
        OR: [
          { role: "admin" },
          { role: "creator" },
          { canApproveContent: true },
        ],
      },
      select: { socialAccountId: true },
    });
    // Map socialAccountIds to userIds
    const socialAccountIds = teamMembers
      .map((m) => m.socialAccountId)
      .filter((id) => id && id !== creatorSocialAccountId);
    let recipientUserIds: string[] = [];
    if (socialAccountIds.length > 0) {
      const socialAccounts = await prismaDb.social_accounts.findMany({
        where: { id: { in: socialAccountIds } },
        select: { userId: true },
      });
      recipientUserIds = socialAccounts.map((a) => a.userId).filter(Boolean);
    }
    if (recipientUserIds.length > 0) {
      await notificationService.createNotification({
        userIds: recipientUserIds,
        type: "content_submitted",
        title: "Content Submitted for Approval",
        content: `A new draft has been submitted for team approval. ${draftLink}`,
        teamId,
        draftId,
        actor: {
          socialAccountId: creatorSocialAccountId,
          name: session.user.name || "",
          username: session.user.email || "",
          provider: "system",
        },
      });
    }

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
      accessToken,
      approve,
      sendBackForRevisions,
      rejectionReason,
      actorSocialAccountId,
      teamId,
    } = body;

    if (!accessToken) {
      return NextResponse.json(
        { error: "Missing required field: accessToken" },
        { status: 400 }
      );
    }
    if (!actorSocialAccountId) {
      return NextResponse.json(
        { error: "Missing required field: actorSocialAccountId" },
        { status: 400 }
      );
    }
    if (!teamId) {
      return NextResponse.json(
        { error: "Missing required field: teamId" },
        { status: 400 }
      );
    }

    // Look up the shared draft by accessToken
    const sharedDraft = await prismaDb.shared_drafts.findUnique({
      where: { accessToken },
      include: {
        draft: true,
      },
    });
    if (!sharedDraft || !sharedDraft.draft) {
      return NextResponse.json(
        { error: "Shared draft not found" },
        { status: 404 }
      );
    }
    const draftId = sharedDraft.draftId;

    // Build access context (copied from shared/[token]/route.ts)
    // Validate that the actorSocialAccountId belongs to the session user and is a member of the team
    let context;
    if (session) {
      const userWithAccounts = await prismaDb.users.findUnique({
        where: { id: session.user.id },
        include: {
          socialAccounts: {
            where: { isActive: true },
            include: {
              team_memberships: true,
            },
          },
        },
      });
      if (!userWithAccounts || userWithAccounts.socialAccounts.length === 0) {
        return NextResponse.json(
          { error: "No active social accounts found" },
          { status: 403 }
        );
      }
      // Find the social account for this team
      const actorAccount = userWithAccounts.socialAccounts.find(
        (account) =>
          account.id === actorSocialAccountId &&
          account.team_memberships.some(
            (membership) => membership.teamId === teamId
          )
      );
      if (!actorAccount) {
        return NextResponse.json(
          {
            error:
              "You are not a member of this team with the provided social account",
          },
          { status: 403 }
        );
      }
      const allTeamMemberships = userWithAccounts.socialAccounts.flatMap(
        (account) =>
          account.team_memberships.map((membership) => ({
            teamId: membership.teamId,
            role: membership.role,
            permissions: {
              canViewContent: true,
              canApproveContent: membership.canApproveContent,
              canEditContent: membership.role !== "viewer",
            },
            socialAccountId: account.id,
          }))
      );
      context = {
        userId: session.user.id,
        socialAccountId: actorSocialAccountId,
        teamMemberships: allTeamMemberships,
        ipAddress: "api",
        userAgent: "api",
      };
    } else {
      context = {
        userId: "",
        socialAccountId: "",
        teamMemberships: [],
        ipAddress: "api",
        userAgent: "api",
      };
    }

    // Check access permissions
    const accessResult = await draftAccessService.canAccessDraft(
      accessToken,
      context
    );
    if (!accessResult.allowed || !accessResult.permissions.canApprove) {
      return NextResponse.json(
        {
          error:
            "You do not have permission to approve or reject this content.",
        },
        { status: 403 }
      );
    }

    const approval =
      await contentApprovalsService.getApprovalByContentId(draftId);

    if (approve) {
      // Approve: increment approval count and add approver
      if (approval && approval.id) {
        const newApprovers = Array.isArray(approval.approvers)
          ? [...approval.approvers, session.user.id]
          : [session.user.id];
        const newCurrentApprovals = (approval.currentApprovals || 0) + 1;
        const requiredApprovals = approval.requiredApprovals || 1;
        let approvedAt = null;
        let approvalStatus = approval.status;
        // If required approvals met, set approvedAt and status
        if (newCurrentApprovals >= requiredApprovals) {
          approvedAt = new Date();
          approvalStatus = "approved";
        }
        const updates: any = {
          currentApprovals: newCurrentApprovals,
          approvers: newApprovers,
          status: approvalStatus,
        };
        if (approvedAt) {
          updates.approvedAt = approvedAt;
        }
        await contentApprovalsService.updateApprovalStatus(
          approval.id,
          approvalStatus as any,
          updates
        );
        // If final approval, update draft and revoke share
        if (newCurrentApprovals >= requiredApprovals) {
          await contentService.updateContentStatus(
            draftId,
            "approved",
            session.user.id
          );
          await prismaDb.shared_drafts.update({
            where: { accessToken },
            data: { status: "revoked" },
          });
        }
      }
      // Notification stub
      // TODO: Notify creator that content was approved
      // Find the creator's userId (from the approval record or draft)
      let creatorUserId: string | undefined = undefined;
      if (approval && approval.socialAccountId) {
        const creatorAccount = await prismaDb.social_accounts.findUnique({
          where: { id: approval.socialAccountId },
          select: { userId: true },
        });
        creatorUserId = creatorAccount?.userId;
      }
      // Reuse share link logic
      let shareUrl = "";
      if (approval) {
        const sharedDraft = await prismaDb.shared_drafts.findFirst({
          where: {
            draftId,
            restrictedToTeamId: approval.teamId,
            socialAccountId: approval.socialAccountId,
            status: "active",
          },
        });
        shareUrl = sharedDraft
          ? `${process.env.NEXT_PUBLIC_BASE_URL || ""}/shared/${sharedDraft.accessToken}`
          : "";
      }
      const draftLink = shareUrl ? `<a href="${shareUrl}">View Draft</a>` : "";
      if (creatorUserId) {
        await notificationService.createNotification({
          userIds: [creatorUserId],
          type: "content_approved",
          title: "Content Approved",
          content: `Your draft was approved by the team! ${draftLink}`,
          teamId: approval?.teamId,
          draftId,
          actor: {
            socialAccountId: actorSocialAccountId,
            name: session.user.name || "",
            username: session.user.email || "",
            provider: "system",
          },
        });
      }
      return NextResponse.json({
        success: true,
        message: `Content approved successfully`,
        status:
          approval &&
          approval.currentApprovals + 1 >= (approval.requiredApprovals || 1)
            ? "approved"
            : "pending_approval",
      });
    } else if (sendBackForRevisions) {
      // Send back for revisions: set draft status to 'draft',
      //  approval status to 'rejected',
      // shared draft status to 'revoked'
      // 1. Update the draft status to 'draft'
      await contentService.updateContentStatus(
        draftId,
        "draft",
        session.user.id,
        rejectionReason
      );
      // 2. Update the approval record status to 'rejected' and add to rejections array
      if (approval && approval.id) {
        await contentApprovalsService.updateApprovalStatus(
          approval.id,
          "rejected",
          {},
          session.user.id // rejectedBy
        );
      }
      // 3. Update the shared draft status to 'revoked'
      await prismaDb.shared_drafts.update({
        where: { accessToken },
        data: { status: "revoked" },
      });
      // Notification stub
      // TODO: Notify creator that content was sent back for revisions
      // Find the creator's userId (from the approval record or draft)
      let creatorUserId: string | undefined = undefined;
      if (approval && approval.socialAccountId) {
        const creatorAccount = await prismaDb.social_accounts.findUnique({
          where: { id: approval.socialAccountId },
          select: { userId: true },
        });
        creatorUserId = creatorAccount?.userId;
        console.log(
          "[DEBUG] Found creator socialAccountId:",
          approval.socialAccountId,
          "userId:",
          creatorUserId
        );
      } else {
        console.log(
          "[DEBUG] No approval or approval.socialAccountId missing",
          approval
        );
      }
      // Reuse share link logic
      let shareUrl = "";
      if (approval) {
        const sharedDraft = await prismaDb.shared_drafts.findFirst({
          where: {
            draftId,
            restrictedToTeamId: approval.teamId,
            socialAccountId: approval.socialAccountId,
            status: "active",
          },
        });
        shareUrl = sharedDraft
          ? `${process.env.NEXT_PUBLIC_BASE_URL || ""}/shared/${sharedDraft.accessToken}`
          : "";
        console.log("[DEBUG] shareUrl for draft:", shareUrl);
      }
      const draftLink = shareUrl ? `<a href="${shareUrl}">View Draft</a>` : "";
      const editorLink = `<a href=\"/content/editor?content=${draftId}\">Open in Editor</a>`;
      if (creatorUserId) {
        console.log(
          "[DEBUG] Sending revision notification to userId:",
          creatorUserId,
          "draftId:",
          draftId,
          "teamId:",
          approval?.teamId,
          "actorSocialAccountId:",
          actorSocialAccountId
        );
        try {
          await notificationService.createNotification({
            userIds: [creatorUserId],
            type: "revision_requested",
            title: "Revision Requested",
            content: `Your draft was sent back for revisions: <b>${rejectionReason || "No reason provided"}</b>. ${draftLink} ${editorLink}`,
            teamId: approval?.teamId,
            draftId,
            actor: {
              socialAccountId: actorSocialAccountId,
              name: session.user.name || "",
              username: session.user.email || "",
              provider: "system",
            },
          });
          console.log("[DEBUG] Revision notification sent successfully");
        } catch (notifyErr) {
          console.error(
            "[DEBUG] Error sending revision notification:",
            notifyErr
          );
        }
      } else {
        console.log(
          "[DEBUG] creatorUserId is undefined, notification not sent"
        );
      }
      return NextResponse.json({
        success: true,
        message: `Content sent back for revisions`,
        status: "draft",
        reason: rejectionReason,
      });
    } else {
      return NextResponse.json(
        { error: "Invalid action. Use 'approve' or 'sendBackForRevisions'." },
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
