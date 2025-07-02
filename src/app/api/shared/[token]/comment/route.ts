import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../../../lib/session";
import DraftAccessService, {
  AccessContext,
} from "../../../../../services/sharing/draft-access-service";
import { prismaDb } from "../../../../../lib/db/prisma_service";
import { TeamRole } from "@prisma/client";

const draftAccessService = new DraftAccessService();

// POST /api/shared/[token] - Add a comment to a shared draft
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const session = await getCurrentUser();
    const body = await req.json();

    const { content, position, parentCommentId, authorName, socialAccountId } =
      body;

    if (!content || content.trim().length === 0) {
      return NextResponse.json(
        { error: "Comment content is required" },
        { status: 400 }
      );
    }

    // Get client IP and user agent for logging
    const ipAddress =
      req.headers.get("x-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    // Build access context (similar to GET)
    let context: AccessContext;

    if (session) {
      const userWithAccounts = await prismaDb.users.findUnique({
        where: { id: session.user.id },
        include: {
          socialAccounts: {
            where: { isActive: true },
            include: {
              team_memberships: {
                include: {
                  team: {
                    select: { id: true, name: true },
                  },
                },
              },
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

      // Use the provided socialAccountId if available, otherwise fall back to primary
      let targetSocialAccount = null;
      if (socialAccountId) {
        // First check if it's actually a social account ID (not a user ID)
        targetSocialAccount = userWithAccounts.socialAccounts.find(
          (account) => account.id === socialAccountId
        );
        if (!targetSocialAccount) {
          // If socialAccountId doesn't match any social account, it might be a user ID
          // In that case, allow anonymous commenting (no social account)
          if (socialAccountId !== session.user.id) {
            return NextResponse.json(
              { error: "Specified social account not found or not accessible" },
              { status: 403 }
            );
          }
          // socialAccountId is the user ID, so comment anonymously
          targetSocialAccount = null;
        }
      } else {
        // No socialAccountId provided, use primary social account if available
        targetSocialAccount = userWithAccounts.socialAccounts[0] || null;
      }

      const teamMemberships =
        targetSocialAccount?.team_memberships.map((membership) => ({
          teamId: membership.teamId,
          role: membership.role,
          permissions: {
            canViewContent: true,
            canApproveContent: membership.canApproveContent,
            canEditContent: membership.role !== TeamRole.viewer,
          },
        })) || [];

      context = {
        userId: session.user.id,
        socialAccountId: targetSocialAccount?.id || "",
        teamMemberships,
        ipAddress,
        userAgent,
      };
    } else {
      context = {
        userId: "",
        socialAccountId: "",
        teamMemberships: [],
        ipAddress,
        userAgent,
      };
    }

    // Check access permissions
    const accessResult = await draftAccessService.canAccessDraft(
      token,
      context
    );

    if (!accessResult.allowed || !accessResult.permissions.canComment) {
      return NextResponse.json(
        {
          error: accessResult.permissions.canComment
            ? "Access denied"
            : "Commenting not allowed",
          requiresAuth: accessResult.reason === "Authentication required",
        },
        {
          status: accessResult.reason === "Authentication required" ? 401 : 403,
        }
      );
    }

    // Get the shared draft
    const sharedDraft = await prismaDb.shared_drafts.findUnique({
      where: { accessToken: token },
      select: { id: true },
    });

    if (!sharedDraft) {
      return NextResponse.json(
        { error: "Shared draft not found" },
        { status: 404 }
      );
    }

    // Create the comment
    const comment = await prismaDb.draft_comments.create({
      data: {
        sharedDraftId: sharedDraft.id,
        socialAccountId: context.socialAccountId || null,
        content: content.trim(),
        authorName: authorName || (session ? session.user.name : "Anonymous"),
        position,
        parentCommentId,
      },
      include: {
        socialAccount: {
          select: {
            displayName: true,
            username: true,
            profileImageUrl: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      comment: {
        id: comment.id,
        content: comment.content,
        authorName: comment.authorName,
        authorId: comment.socialAccountId,
        authorProfileUrl: comment.socialAccount?.profileImageUrl,
        position: comment.position,
        createdAt: comment.createdAt,
        parentCommentId: comment.parentCommentId,
        resolved: comment.resolved,
        resolvedAt: comment.resolvedAt,
        resolvedBy: comment.resolvedBy,
        metadata: comment.metadata,
      },
    });
  } catch (error) {
    console.error("Error adding comment to shared draft:", error);
    return NextResponse.json(
      { error: "Failed to add comment" },
      { status: 500 }
    );
  }
}
