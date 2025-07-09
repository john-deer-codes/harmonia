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

      // Build team memberships with permissions for all social accounts
      const allTeamMemberships = userWithAccounts.socialAccounts.flatMap(
        (account) =>
          account.team_memberships.map((membership) => ({
            teamId: membership.teamId,
            role: membership.role,
            permissions: {
              canViewContent: true, // Base permission for team members
              canApproveContent: membership.canApproveContent,
              canEditContent: membership.role !== TeamRole.viewer,
            },
            socialAccountId: account.id,
          }))
      );

      context = {
        userId: session.user.id,
        socialAccountId: userWithAccounts.socialAccounts[0].id, // still provide one for legacy
        teamMemberships: allTeamMemberships,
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

    // console.dir(context, { depth: null });

    // Check access permissions
    const accessResult = await draftAccessService.canAccessDraft(
      token,
      context
    );

    // console.dir(accessResult, { depth: null });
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
              include: {
                owner: {
                  include: {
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
            slot: {
              include: {
                team: {
                  include: {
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
            team: {
              include: {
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
            content_approval: true,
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

    // If the share is not active, block access
    if (sharedDraft.status !== "active") {
      return NextResponse.json(
        {
          error:
            "This shared draft is being worked on and no longer open for viewing nor feedback.",
        },
        { status: 403 }
      );
    }

    // Increment view count if tracking is enabled
    if (sharedDraft.trackViews) {
      await prismaDb.shared_drafts.update({
        where: { accessToken: token },
        data: { currentViews: { increment: 1 } },
      });
    }

    // console.dir(sharedDraft, { depth: null });

    // Build teamInfo using creator's team social account details if slotId exists
    let teamInfo = null;
    if (sharedDraft.draft.slot && sharedDraft.draft.slotId) {
      teamInfo = {
        owner: {
          displayName: sharedDraft.draft.slot?.team.owner.displayName,
          username: sharedDraft.draft.slot?.team.owner.username,
          profileImageUrl: sharedDraft.draft.slot?.team.owner.profileImageUrl,
          provider: sharedDraft.draft.slot?.team.owner.provider,
          verifiedType: (sharedDraft.draft.slot?.team.owner.metadata as any)
            ?.verifiedType,
        },
      };
    } else if (sharedDraft.draft.campaignId) {
      teamInfo = {
        owner: {
          displayName: sharedDraft.draft.campaign?.owner.owner.displayName,
          username: sharedDraft.draft.campaign?.owner.owner.username,
          profileImageUrl:
            sharedDraft.draft.campaign?.owner.owner.profileImageUrl,
          provider: sharedDraft.draft.campaign?.owner.owner.provider,
          verifiedType: (
            sharedDraft.draft.campaign?.owner.owner.metadata as any
          )?.verifiedType,
        },
      };
    } else if (sharedDraft.draft.team && sharedDraft.draft.team.owner) {
      // Fallback to the draft's team owner
      teamInfo = {
        owner: {
          displayName: sharedDraft.draft.team.owner.displayName,
          username: sharedDraft.draft.team.owner.username,
          profileImageUrl: sharedDraft.draft.team.owner.profileImageUrl,
          provider: sharedDraft.draft.team.owner.provider,
          verifiedType: (sharedDraft.draft.team.owner.metadata as any)
            ?.verifiedType,
        },
      };
    }

    // Prepare response data
    let revisionInfo = null;
    if (sharedDraft.draft.content_approval) {
      revisionInfo = {
        revisionsUsed: sharedDraft.draft.content_approval.revisionsUsed || 0,
        maxRevisions:
          sharedDraft.draft.campaign?.maxRevisions ||
          sharedDraft.draft.slot?.maxRevisions ||
          0,
      };
    }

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
        teamId: sharedDraft.draft.teamId,
      },
      author: {
        displayName: sharedDraft.draft.socialAccount.displayName,
        username: sharedDraft.draft.socialAccount.username,
        profileImageUrl: sharedDraft.draft.socialAccount.profileImageUrl,
        provider: sharedDraft.draft.socialAccount.provider,
        verifiedType: (sharedDraft.draft.socialAccount.metadata as any)
          .verifiedType,
      },
      team: teamInfo,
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
      canComment: accessResult.permissions.canComment,
      expiresAt: sharedDraft.expiresAt,
      // Additional fields for approval workflows
      creatorId: sharedDraft.draft.socialAccountId,
      buyerId: null, // TODO: Add when auction system is connected
      slotId: sharedDraft.slotId,
      campaignId: sharedDraft.draft.campaignId,
      campaignOwnerId: sharedDraft.draft.campaign?.ownerTeamId || null,
      campaignCreatorId: null, // TODO: Add when campaign system is connected
      comments: sharedDraft.comments.map((comment) => ({
        id: comment.id,
        content: comment.content,
        authorName: comment.authorName,
        authorId: comment.socialAccountId,
        authorProfileUrl: comment.socialAccount?.profileImageUrl,
        position: comment.position,
        metadata: comment.metadata,
        resolved: comment.resolved,
        resolvedAt: comment.resolvedAt,
        resolvedBy: comment.resolvedBy,
        createdAt: comment.createdAt,
        parentCommentId: comment.parentCommentId,
      })),
      revisionInfo,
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
