// /api/shared/[token]/route.ts - Token-based access to shared drafts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "../../../../lib/session";
import DraftAccessService, {
  AccessContext,
} from "../../../../services/sharing/draft-access-service";
import { prismaDb } from "../../../../lib/db/prisma_service";
import { TeamRole } from "@prisma/client";
import { getMediaUrls } from "@/utils/mediaUrl";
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
            draft_team_posts: true, // include all team posts for this draft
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

    // Helper: get tags/checklist/approval from correct place
    const draft = sharedDraft.draft;
    let tags = [];
    let checklist = [];
    let approval = null;
    let revisionInfo = null;
    let status = (draft as any).status;
    let metadata = (draft as any).metadata || {};

    // If this is a team draft, use the first draft_team_post (or match by team if needed)
    let draftTeamPost =
      Array.isArray((draft as any).draft_team_posts) &&
      (draft as any).draft_team_posts.length > 0
        ? (draft as any).draft_team_posts[0]
        : null;
    if (draftTeamPost) {
      // Team draft: tags/checklist/approval/status/metadata from draft_team_post
      let teamMeta = draftTeamPost.metadata;
      if (typeof teamMeta === "string") {
        try {
          teamMeta = JSON.parse(teamMeta);
        } catch {
          teamMeta = {};
        }
      }
      tags = (teamMeta && teamMeta.tags) || [];
      checklist = (teamMeta && teamMeta.checklist) || [];
      approval = draftTeamPost.approvalId || null; // Only the id, unless you include more
      status = draftTeamPost.status;
      metadata = teamMeta || {};
    } else {
      // Personal draft: tags/checklist/metadata from draft.metadata
      let meta = (draft as any).metadata;
      if (typeof meta === "string") {
        try {
          meta = JSON.parse(meta);
        } catch {
          meta = {};
        }
      }
      tags = (meta && meta.tags) || [];
      checklist = (meta && meta.checklist) || [];
      metadata = meta || {};
    }

    // --- MEDIA URL RESOLUTION AND REPLACEMENT ---
    // Replace mediaIds with URLs in all posts for all platforms in draft.content
    if (draft.content && typeof draft.content === "object") {
      const contentByPlatform = draft.content as Record<string, any[]>;
      const platforms = Object.keys(contentByPlatform);
      for (const platform of platforms) {
        const postsArr = contentByPlatform[platform];
        if (Array.isArray(postsArr)) {
          for (const post of postsArr) {
            if (
              post.media &&
              Array.isArray(post.media.mediaIds) &&
              post.media.mediaIds.length > 0
            ) {
              const urls = await getMediaUrls(
                post.media.mediaIds,
                draft.socialAccountId
              );
              post.media.urls = urls;
              post.media.mediaIds = urls; // Optionally replace mediaIds with URLs
            }
          }
        }
      }
    }

    // Build teamInfo using creator's team social account details if slotId exists
    let teamInfo = null;
    if (draft.slot && draft.slotId) {
      teamInfo = {
        owner: {
          displayName: draft.slot?.team.owner.displayName,
          username: draft.slot?.team.owner.username,
          profileImageUrl: draft.slot?.team.owner.profileImageUrl,
          provider: draft.slot?.team.owner.provider,
          verifiedType: (draft.slot?.team.owner.metadata as any)?.verifiedType,
        },
      };
    } else if (draft.campaignId) {
      teamInfo = {
        owner: {
          displayName: draft.campaign?.owner.owner.displayName,
          username: draft.campaign?.owner.owner.username,
          profileImageUrl: draft.campaign?.owner.owner.profileImageUrl,
          provider: draft.campaign?.owner.owner.provider,
          verifiedType: (draft.campaign?.owner.owner.metadata as any)
            ?.verifiedType,
        },
      };
    } else if (draft.team && draft.team.owner) {
      // Fallback to the draft's team owner
      teamInfo = {
        owner: {
          displayName: draft.team.owner.displayName,
          username: draft.team.owner.username,
          profileImageUrl: draft.team.owner.profileImageUrl,
          provider: draft.team.owner.provider,
          verifiedType: (draft.team.owner.metadata as any)?.verifiedType,
        },
      };
    }

    const responseData = {
      draft: {
        id: draft.id,
        content: draft.content,
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,
        tags,
        checklist,
        status,
        campaign: draft.campaign,
        slot: draft.slot,
        teamId: draft.teamId,
        metadata,
      },
      author: {
        displayName: draft.socialAccount.displayName,
        username: draft.socialAccount.username,
        profileImageUrl: draft.socialAccount.profileImageUrl,
        provider: draft.socialAccount.provider,
        verifiedType: (draft.socialAccount.metadata as any).verifiedType,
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
      creatorId: draft.socialAccountId,
      buyerId: null, // TODO: Add when auction system is connected
      slotId: sharedDraft.slotId,
      campaignId: draft.campaignId,
      campaignOwnerId: draft.campaign?.ownerTeamId || null,
      campaignCreatorId: null, // TODO: Add when campaign system is connected
      comments: sharedDraft.comments.map((comment: any) => ({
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
