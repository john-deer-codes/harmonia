import { NextRequest, NextResponse } from "next/server";
import {
  staggeredPostService,
  StaggerSettings,
} from "@/lib/db/services/staggered_posts_service";
import { prismaDb } from "@/lib/db/prisma_service";
import { getCurrentUser } from "@/lib/session";

// GET /api/staggered-posts/[draftId] - Get staggered posts for a draft
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ draftId: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { draftId } = await params;

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify user has access to this draft
    const draft = await prismaDb.drafts.findUnique({
      where: { id: draftId },
      include: {
        socialAccount: {
          select: {
            userId: true,
          },
        },
        team: {
          select: {
            id: true,
            owner: {
              select: {
                userId: true,
              },
            },
          },
        },
      },
    });

    if (!draft) {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    // Check access: user must be the draft creator OR the team owner
    const isOwner = draft.socialAccount.userId === user.user.id;
    const isTeamOwner = draft.team?.owner.userId === user.user.id;

    if (!isOwner && !isTeamOwner) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Get staggered posts for this draft
    const staggeredPosts =
      await staggeredPostService.getStaggeredPostsForDraft(draftId);
    const stats = await staggeredPostService.getStaggeredPostingStats(draftId);

    return NextResponse.json({
      staggeredPosts,
      stats,
    });
  } catch (error) {
    console.error("Error fetching staggered posts:", error);
    return NextResponse.json(
      { error: "Failed to fetch staggered posts" },
      { status: 500 }
    );
  }
}

// POST /api/staggered-posts/[draftId] - Create staggered post schedule
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ draftId: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { draftId } = await params;
    const body = await request.json();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const {
      firstPostTime,
      staggerSettings,
    }: {
      firstPostTime: string;
      staggerSettings: StaggerSettings;
    } = body;

    if (!firstPostTime || !staggerSettings) {
      return NextResponse.json(
        { error: "Missing required fields: firstPostTime, staggerSettings" },
        { status: 400 }
      );
    }

    // Verify user has access to this draft
    const draft = await prismaDb.drafts.findUnique({
      where: { id: draftId },
      include: {
        socialAccount: {
          select: {
            userId: true,
          },
        },
        team: {
          select: {
            id: true,
            owner: {
              select: {
                userId: true,
              },
            },
          },
        },
      },
    });

    if (!draft) {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    // Check access: user must be the draft creator OR the team owner
    const isOwner = draft.socialAccount.userId === user.user.id;
    const isTeamOwner = draft.team?.owner.userId === user.user.id;
    
    if (!isOwner && !isTeamOwner) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Validate stagger settings
    if (!staggerSettings.enabled) {
      return NextResponse.json(
        { error: "Staggered posting must be enabled" },
        { status: 400 }
      );
    }

    if (staggerSettings.intervalValue <= 0) {
      return NextResponse.json(
        { error: "Interval value must be positive" },
        { status: 400 }
      );
    }

    // Create staggered post schedule
    const firstPostDate = new Date(firstPostTime);
    if (isNaN(firstPostDate.getTime())) {
      return NextResponse.json(
        { error: "Invalid firstPostTime format" },
        { status: 400 }
      );
    }

    const staggeredPosts = await staggeredPostService.createStaggeredSchedule(
      draftId,
      firstPostDate,
      staggerSettings
    );

    // Update draft metadata with stagger settings
    await prismaDb.drafts.update({
      where: { id: draftId },
      data: {
        metadata: {
          ...(draft.metadata as any),
          staggerSettings,
        },
        status: "scheduled", // Mark draft as scheduled
        scheduledFor: firstPostDate,
      },
    });

    return NextResponse.json({
      success: true,
      staggeredPosts,
      message: `Created staggered schedule for ${staggeredPosts.length} posts`,
    });
  } catch (error) {
    console.error("Error creating staggered schedule:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to create staggered schedule",
      },
      { status: 500 }
    );
  }
}

// DELETE /api/staggered-posts/[draftId] - Cancel staggered posting
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ draftId: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { draftId } = await params;

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify user has access to this draft
    const draft = await prismaDb.drafts.findUnique({
      where: { id: draftId },
      include: {
        socialAccount: {
          select: {
            userId: true,
          },
        },
        team: {
          select: {
            id: true,
            owner: {
              select: {
                userId: true,
              },
            },
          },
        },
      },
    });

    if (!draft) {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    // Check access: user must be the draft creator OR the team owner
    const isOwner = draft.socialAccount.userId === user.user.id;
    const isTeamOwner = draft.team?.owner.userId === user.user.id;
    
    if (!isOwner && !isTeamOwner) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Cancel all staggered posts
    await staggeredPostService.cancelStaggeredPosts(draftId);

    // Update draft status back to draft and remove stagger settings
    const updatedMetadata = { ...(draft.metadata as any) };
    delete updatedMetadata.staggerSettings;

    await prismaDb.drafts.update({
      where: { id: draftId },
      data: {
        metadata: updatedMetadata,
        status: "draft", // Change back to draft
        scheduledFor: null,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Staggered posting cancelled",
    });
  } catch (error) {
    console.error("Error cancelling staggered posts:", error);
    return NextResponse.json(
      { error: "Failed to cancel staggered posts" },
      { status: 500 }
    );
  }
}
