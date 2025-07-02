// /api/shared/[token]/route.ts - Token-based access to shared drafts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../../lib/session";
import DraftAccessService, {
  AccessContext,
} from "../../../../services/sharing/draft-access-service";
import { prismaDb } from "../../../../lib/db/prisma_service";
import { TeamRole } from "@prisma/client";

const draftAccessService = new DraftAccessService();

// GET /api/shared/[token] - Access a shared draft by token
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const session = await getCurrentUser();

    // Get client IP and user agent for logging
    const ipAddress =
      req.headers.get("x-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    // Build access context
    let context: AccessContext;

    if (session) {
      // Authenticated user - get their social accounts and team memberships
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

      // TODO: need to fix this part
      // Use the first active social account for context
      const primarySocialAccount = userWithAccounts.socialAccounts[0];

      // Build team memberships with permissions
      const teamMemberships = primarySocialAccount.team_memberships.map(
        (membership) => ({
          teamId: membership.teamId,
          role: membership.role,
          permissions: {
            canViewContent: true, // Base permission for team members
            canApproveContent: membership.canApproveContent,
            canEditContent: membership.role !== TeamRole.viewer,
          },
        })
      );

      context = {
        userId: session.user.id,
        socialAccountId: primarySocialAccount.id,
        teamMemberships,
        ipAddress,
        userAgent,
      };
    } else {
      // Anonymous user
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

    if (!accessResult.allowed) {
      return NextResponse.json(
        {
          error: accessResult.reason || "Access denied",
          requiresAuth: accessResult.reason === "Authentication required",
        },
        {
          status: accessResult.reason === "Authentication required" ? 401 : 403,
        }
      );
    }

    // If access is allowed, get the draft content
    const sharedDraft = await prismaDb.shared_drafts.findUnique({
      where: { accessToken: token },
      include: {
        draft: {
          include: {
            socialAccount: {
              select: {
                id: true,
                displayName: true,
                username: true,
                profileImageUrl: true,
                provider: true,
                metadata: true,
              },
            },
            campaign: {
              select: {
                id: true,
                name: true,
                description: true,
              },
            },
            slot: {
              select: {
                id: true,
                day: true,
                startTime: true,
              },
            },
            team: {
              select: {
                owner: {
                  select: {
                    id: true,
                    displayName: true,
                    username: true,
                    profileImageUrl: true,
                    provider: true,
                    metadata: true,
                  },
                },
              },
            },
          },
        },
        comments: {
          include: {
            socialAccount: {
              select: {
                displayName: true,
                username: true,
                profileImageUrl: true,
              },
            },
            replies: {
              include: {
                socialAccount: {
                  select: {
                    displayName: true,
                    username: true,
                    profileImageUrl: true,
                  },
                },
              },
            },
          },
          where: {
            parentCommentId: null, // Only top-level comments
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!sharedDraft) {
      return NextResponse.json(
        { error: "Shared draft not found" },
        { status: 404 }
      );
    }

    // Increment view count if tracking is enabled
    if (sharedDraft.trackViews) {
      await prismaDb.shared_drafts.update({
        where: { accessToken: token },
        data: { currentViews: { increment: 1 } },
      });
    }

    // Prepare response data
    const responseData = {
      draft: {
        id: sharedDraft.draft.id,
        content: sharedDraft.draft.content,
        provider: sharedDraft.draft.provider,
        createdAt: sharedDraft.draft.createdAt,
        updatedAt: sharedDraft.draft.updatedAt,
        tags: sharedDraft.draft.tags,
        status: sharedDraft.draft.status,
        campaign: sharedDraft.draft.campaign,
        slot: sharedDraft.draft.slot,
      },
      author: {
        displayName: sharedDraft.draft.socialAccount.displayName,
        username: sharedDraft.draft.socialAccount.username,
        profileImageUrl: sharedDraft.draft.socialAccount.profileImageUrl,
        provider: sharedDraft.draft.socialAccount.provider,
        verifiedType: (sharedDraft.draft.socialAccount.metadata as any)
          .verifiedType,
      },
      team: sharedDraft.draft.team
        ? {
            owner: {
              displayName: sharedDraft.draft.team.owner.displayName,
              username: sharedDraft.draft.team.owner.username,
              profileImageUrl: sharedDraft.draft.team.owner.profileImageUrl,
              provider: sharedDraft.draft.team.owner.provider,
              verifiedType: (sharedDraft.draft.team.owner.metadata as any)
                .verifiedType,
            },
          }
        : null,
      share: {
        id: sharedDraft.id,
        shareType: sharedDraft.shareType,
        accessLevel: sharedDraft.accessLevel,
        allowAnonymousComments: sharedDraft.allowAnonymousComments,
        currentViews: sharedDraft.currentViews + 1, // Include the current view
        maxViews: sharedDraft.maxViews,
        watermarkEnabled: sharedDraft.watermarkEnabled,
        watermarkText: sharedDraft.watermarkText,
        watermarkOpacity: sharedDraft.watermarkOpacity,
        preventScreenshots: sharedDraft.preventScreenshots,
        expiresAt: sharedDraft.expiresAt,
        createdAt: sharedDraft.createdAt,
      },
      permissions: accessResult.permissions,
      restrictions: accessResult.restrictions,
      comments: sharedDraft.comments.map((comment) => ({
        id: comment.id,
        content: comment.content,
        authorName: comment.authorName,
        position: comment.position,
        metadata: comment.metadata,
        resolved: comment.resolved,
        resolvedAt: comment.resolvedAt,
        createdAt: comment.createdAt,
        author: comment.socialAccount
          ? {
              displayName: comment.socialAccount.displayName,
              username: comment.socialAccount.username,
              profileImageUrl: comment.socialAccount.profileImageUrl,
            }
          : null,
        replies: comment.replies.map((reply) => ({
          id: reply.id,
          content: reply.content,
          authorName: reply.authorName,
          createdAt: reply.createdAt,
          author: reply.socialAccount
            ? {
                displayName: reply.socialAccount.displayName,
                username: reply.socialAccount.username,
                profileImageUrl: reply.socialAccount.profileImageUrl,
              }
            : null,
        })),
      })),
    };

    // console.dir(responseData, { depth: null });

    return NextResponse.json(responseData);
  } catch (error) {
    console.error("Error accessing shared draft:", error);
    return NextResponse.json(
      { error: "Failed to access shared draft" },
      { status: 500 }
    );
  }
}

// POST /api/shared/[token] - Add a comment to a shared draft
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const session = await getCurrentUser();
    const body = await req.json();

    const { content, position, parentCommentId, authorName } = body;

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

      const primarySocialAccount = userWithAccounts.socialAccounts[0];

      const teamMemberships = primarySocialAccount.team_memberships.map(
        (membership) => ({
          teamId: membership.teamId,
          role: membership.role,
          permissions: {
            canViewContent: true,
            canApproveContent: membership.canApproveContent,
            canEditContent: membership.role !== TeamRole.viewer,
          },
        })
      );

      context = {
        userId: session.user.id,
        socialAccountId: primarySocialAccount.id,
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
        position: comment.position,
        createdAt: comment.createdAt,
        author: comment.socialAccount
          ? {
              displayName: comment.socialAccount.displayName,
              username: comment.socialAccount.username,
              profileImageUrl: comment.socialAccount.profileImageUrl,
            }
          : null,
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
