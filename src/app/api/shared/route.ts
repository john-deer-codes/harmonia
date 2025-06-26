// /api/shared/route.ts - Enhanced sharing API using DraftAccessService
import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  getCurrentUserWithSocialAccounts,
} from "../../../lib/session";
import DraftAccessService, {
  ShareConfig,
  AccessContext,
} from "../../../services/sharing/draft-access-service";
import { TeamRole } from "@prisma/client";
import { prismaDb } from "../../../lib/db/prisma_service";

const draftAccessService = new DraftAccessService();

// POST /api/shared - Create a new share link
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUserWithSocialAccounts();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      draftId,
      socialAccountId,
      shareType = "external",
      accessLevel = "view",
      requiresAuth = false,
      allowAnonymousComments = true,
      sessionTimeoutMinutes,
      maxViews,
      teamRestrictions,
      trackViews = true,
      logAccess = false,
      preventScreenshots = false,
      watermark,
    } = body;

    // Validate required fields
    if (!draftId || !socialAccountId) {
      return NextResponse.json(
        { error: "Missing required fields: draftId, socialAccountId" },
        { status: 400 }
      );
    }

    // Verify the user owns the social account
    const socialAccount = session.socialAccounts.find(
      (acc) => acc.id === socialAccountId
    );
    if (!socialAccount) {
      return NextResponse.json(
        { error: "Social account not found or not owned by user" },
        { status: 403 }
      );
    }

    // Note: For now, we'll allow sharing any draftId since drafts are stored in IndexedDB
    // In a production app, you might want to validate draft existence differently
    // or sync drafts to the database when creating shares

    // Build share configuration
    const config: ShareConfig = {
      shareType,
      accessLevel,
      requiresAuth,
      allowAnonymousComments,
      sessionTimeout: sessionTimeoutMinutes,
      maxViews,
      teamRestrictions,
      trackViews,
      logAccess,
      preventScreenshots,
      watermark,
    };

    // Create the share
    const result = await draftAccessService.createSecureShare(
      draftId,
      socialAccountId,
      config
    );

    return NextResponse.json({
      success: true,
      id: result.id,
      accessToken: result.accessToken,
      shareUrl: result.shareUrl,
      config: {
        shareType,
        accessLevel,
        requiresAuth,
        allowAnonymousComments,
        trackViews,
        expiresInDays: sessionTimeoutMinutes
          ? sessionTimeoutMinutes / (60 * 24)
          : 14,
      },
    });
  } catch (error) {
    console.error("Error creating shared draft:", error);
    return NextResponse.json(
      { error: "Failed to create shared draft" },
      { status: 500 }
    );
  }
}

// GET /api/shared?socialAccountId={id} - Get all shares for a social account
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUserWithSocialAccounts();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const socialAccountId = searchParams.get("socialAccountId");

    if (!socialAccountId) {
      return NextResponse.json(
        { error: "Missing socialAccountId parameter" },
        { status: 400 }
      );
    }

    // Verify the user owns the social account
    const socialAccount = session.socialAccounts.find(
      (acc) => acc.id === socialAccountId
    );
    if (!socialAccount) {
      return NextResponse.json(
        { error: "Social account not found or not owned by user" },
        { status: 403 }
      );
    }

    // Get all active shares for this social account
    const shares = await prismaDb.shared_drafts.findMany({
      where: {
        socialAccountId,
        status: "active",
      },
      orderBy: { createdAt: "desc" },
    });

    const transformedShares = shares.map((share) => ({
      id: share.id,
      draftId: share.draftId, // Include draftId for filtering
      accessToken: share.accessToken,
      shareUrl: `${process.env.NEXT_PUBLIC_BASE_URL}/shared/${share.accessToken}`,
      shareType: share.shareType,
      accessLevel: share.accessLevel,
      requiresAuth: share.requiresAuth,
      allowAnonymousComments: share.allowAnonymousComments,
      viewCount: share.currentViews, // Renamed for consistency with modal
      maxViews: share.maxViews,
      trackViews: share.trackViews,
      watermarkEnabled: share.watermarkEnabled,
      expiresAt: share.expiresAt,
      createdAt: share.createdAt,
    }));

    return NextResponse.json({
      shares: transformedShares,
      total: shares.length,
    });
  } catch (error) {
    console.error("Error fetching shared drafts:", error);
    return NextResponse.json(
      { error: "Failed to fetch shared drafts" },
      { status: 500 }
    );
  }
}

// DELETE /api/shared - Revoke a share
export async function DELETE(req: NextRequest) {
  try {
    const session = await getCurrentUserWithSocialAccounts();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { shareId, accessToken, socialAccountId } = body;

    // Accept either shareId OR accessToken + socialAccountId for flexibility
    if (!shareId && (!accessToken || !socialAccountId)) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: either shareId OR accessToken + socialAccountId",
        },
        { status: 400 }
      );
    }

    if (shareId) {
      // Handle shareId case - find and revoke by ID
      const share = await prismaDb.shared_drafts.findUnique({
        where: { id: shareId },
      });

      if (!share) {
        return NextResponse.json({ error: "Share not found" }, { status: 404 });
      }

      // Verify ownership
      const socialAccount = session.socialAccounts.find(
        (acc) => acc.id === share.socialAccountId
      );
      if (!socialAccount) {
        return NextResponse.json(
          { error: "Share not owned by user" },
          { status: 403 }
        );
      }

      // Revoke the share
      await prismaDb.shared_drafts.update({
        where: { id: shareId },
        data: { status: "revoked" },
      });
    } else {
      // Handle accessToken case
      const socialAccount = session.socialAccounts.find(
        (acc) => acc.id === socialAccountId
      );
      if (!socialAccount) {
        return NextResponse.json(
          { error: "Social account not found or not owned by user" },
          { status: 403 }
        );
      }

      // Revoke by access token
      await prismaDb.shared_drafts.updateMany({
        where: {
          accessToken: accessToken,
          socialAccountId: socialAccountId,
        },
        data: { status: "revoked" },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error revoking shared draft:", error);
    return NextResponse.json(
      { error: "Failed to revoke shared draft" },
      { status: 500 }
    );
  }
}
