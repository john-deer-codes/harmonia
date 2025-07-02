import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../../../../lib/session";
import { prismaDb } from "../../../../../../lib/db/prisma_service";

// PATCH /api/shared/[tokenId]/comment/[commentId] - Resolve a comment
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ token: string; commentId: string }> }
) {
  try {
    const { token, commentId } = await params;
    const session = await getCurrentUser();
    const body = await req.json();

    if (!session) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { resolved, socialAccountId } = body;

    // Get the comment and verify permissions
    const comment = await prismaDb.draft_comments.findUnique({
      where: { id: commentId },
      include: {
        sharedDraft: {
          include: {
            draft: {
              include: {
                socialAccount: true,
                team: {
                  include: {
                    members: {
                      where: {
                        socialAccount: {
                          userId: session.user.id,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        socialAccount: true,
      },
    });

    if (!comment) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    // Get the specific social account if provided, otherwise fall back to user's accounts
    let currentSocialAccountId: string;

    if (socialAccountId) {
      // Verify the provided social account belongs to the user
      const specifiedAccount = await prismaDb.social_accounts.findFirst({
        where: {
          id: socialAccountId,
          userId: session.user.id,
          isActive: true,
        },
      });

      if (!specifiedAccount) {
        return NextResponse.json(
          { error: "Invalid or inaccessible social account" },
          { status: 403 }
        );
      }

      currentSocialAccountId = specifiedAccount.id;
    } else {
      // Fall back to user's primary social account
      const userSocialAccounts = await prismaDb.social_accounts.findMany({
        where: { userId: session.user.id, isActive: true },
      });

      if (userSocialAccounts.length === 0) {
        return NextResponse.json(
          { error: "No active social accounts found" },
          { status: 403 }
        );
      }

      currentSocialAccountId = userSocialAccounts[0].id;
    }

    // User can resolve if they are:
    // 1. The comment author
    // 2. The draft author
    // 3. A team member with appropriate permissions
    const canResolve =
      comment.socialAccountId === currentSocialAccountId ||
      comment.sharedDraft.draft.socialAccountId === currentSocialAccountId ||
      (comment.sharedDraft.draft.team &&
        comment.sharedDraft.draft.team.members.some(
          (member) => member.canApproveContent
        ));

    if (!canResolve) {
      return NextResponse.json({ error: "Permission denied" }, { status: 403 });
    }

    // Update the comment
    const updatedComment = await prismaDb.draft_comments.update({
      where: { id: commentId },
      data: {
        resolved: resolved,
        resolvedAt: resolved ? new Date() : null,
        resolvedBy: resolved ? currentSocialAccountId : null,
      },
    });

    return NextResponse.json({
      success: true,
      comment: {
        id: updatedComment.id,
        resolved: updatedComment.resolved,
        resolvedAt: updatedComment.resolvedAt,
        resolvedBy: updatedComment.resolvedBy,
      },
    });
  } catch (error) {
    console.error("Error resolving comment:", error);
    return NextResponse.json(
      { error: "Failed to resolve comment" },
      { status: 500 }
    );
  }
}

// DELETE /api/shared/comment/[commentId] - Delete a comment
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ token: string; commentId: string }> }
) {
  try {
    const { token, commentId } = await params;
    const session = await getCurrentUser();
    const body = await req.json();

    if (!session) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { socialAccountId } = body;

    // Get the comment and verify permissions
    const comment = await prismaDb.draft_comments.findUnique({
      where: { id: commentId },
      include: {
        sharedDraft: {
          include: {
            draft: {
              include: {
                socialAccount: true,
                team: {
                  include: {
                    members: {
                      where: {
                        socialAccount: {
                          userId: session.user.id,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        socialAccount: true,
      },
    });

    if (!comment) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    // Get the specific social account if provided, otherwise fall back to user's accounts
    let currentSocialAccountId: string;

    if (socialAccountId) {
      // Verify the provided social account belongs to the user
      const specifiedAccount = await prismaDb.social_accounts.findFirst({
        where: {
          id: socialAccountId,
          userId: session.user.id,
          isActive: true,
        },
      });

      if (!specifiedAccount) {
        return NextResponse.json(
          { error: "Invalid or inaccessible social account" },
          { status: 403 }
        );
      }

      currentSocialAccountId = specifiedAccount.id;
    } else {
      // Fall back to user's primary social account
      const userSocialAccounts = await prismaDb.social_accounts.findMany({
        where: { userId: session.user.id, isActive: true },
      });

      if (userSocialAccounts.length === 0) {
        return NextResponse.json(
          { error: "No active social accounts found" },
          { status: 403 }
        );
      }

      currentSocialAccountId = userSocialAccounts[0].id;
    }

    // User can delete if they are:
    // 1. The comment author
    // 2. The draft author
    // 3. A team admin/owner
    const canDelete =
      comment.socialAccountId === currentSocialAccountId ||
      comment.sharedDraft.draft.socialAccountId === currentSocialAccountId ||
      (comment.sharedDraft.draft.team &&
        comment.sharedDraft.draft.team.members.some(
          (member) => member.canApproveContent
        ));

    if (!canDelete) {
      return NextResponse.json({ error: "Permission denied" }, { status: 403 });
    }

    // Delete the comment (this will also delete replies due to cascade)
    await prismaDb.draft_comments.delete({
      where: { id: commentId },
    });

    return NextResponse.json({
      success: true,
      message: "Comment deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting comment:", error);
    return NextResponse.json(
      { error: "Failed to delete comment" },
      { status: 500 }
    );
  }
}
