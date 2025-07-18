// app/api/schedule/route.ts
import { getCurrentUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { prismaDb } from "@/lib/db/prisma_service";

import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { StaggeredPostService } from "@/lib/db/services/staggered_posts_service";
import { Content, TeamRole } from "@/types/drafts";
import { contentService } from "@/lib/db/services";
import {
  scheduledPostsService,
  masterSchedulingService,
} from "@/lib/db/services";

// GET - Retrieve scheduled drafts
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user?.user?.id) {
      return NextResponse.json(
        { error: "Not authenticated. Please log in." },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const teamId = url.searchParams.get("teamId");
    const status = url.searchParams.get("status") || "scheduled";
    const limit = parseInt(url.searchParams.get("limit") || "50");
    const includeStats = url.searchParams.get("includeStats") === "true";

    // Build where clause
    const whereClause: any = {
      status: status,
      scheduledFor: {
        gte: new Date(), // Only future scheduled posts
      },
    };

    // Add filters

    if (teamId) {
      whereClause.teamId = teamId;
    } else {
      // Personal posts - get user's social accounts and filter by those
      const userSocialAccounts = await prismaDb.social_accounts.findMany({
        where: {
          userId: user.user.id,
          isActive: true,
        },
        select: { id: true },
      });

      whereClause.OR = [
        { socialAccountId: { in: userSocialAccounts.map((sa) => sa.id) } },
        { createdBy: user.user.id },
      ];
    }

    // Get scheduled drafts
    const scheduledDrafts = await prismaDb.drafts.findMany({
      where: whereClause,
      include: {
        socialAccount: {
          select: {
            id: true,
            username: true,
            displayName: true,
            provider: true,
            profileImageUrl: true,
          },
        },
        team: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        scheduledFor: "asc",
      },
      take: limit,
    });

    // Get statistics if requested
    let stats = null;
    if (includeStats) {
      const now = new Date();
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const endOfWeek = new Date();
      endOfWeek.setDate(now.getDate() + (7 - now.getDay()));
      endOfWeek.setHours(23, 59, 59, 999);

      const todayCount = await prismaDb.drafts.count({
        where: {
          ...whereClause,
          scheduledFor: {
            gte: now,
            lte: endOfDay,
          },
        },
      });

      const thisWeekCount = await prismaDb.drafts.count({
        where: {
          ...whereClause,
          scheduledFor: {
            gte: now,
            lte: endOfWeek,
          },
        },
      });

      stats = {
        today: todayCount,
        thisWeek: thisWeekCount,
        total: scheduledDrafts.length,
      };
    }

    return NextResponse.json({
      success: true,
      drafts: scheduledDrafts,
      stats: stats,
      count: scheduledDrafts.length,
    });
  } catch (error: unknown) {
    if (error instanceof Error) {
      return NextResponse.json(
        { error: "Failed to fetch scheduled drafts" },
        { status: 500 }
      );
    }
  }
}

// POST - Schedule draft

export async function POST(request: NextRequest) {
  try {
    // 1. Get user session
    const user = await getCurrentUser();

    if (!user?.user?.id) {
      return NextResponse.json(
        { error: "Not authenticated. Please log in." },
        { status: 401 }
      );
    }

    // 2. Parse the schedule request
    const requestBody: Content = await request.json();
    const { teamId, posts, scheduledFor, metadata, id: draftId } = requestBody;

    console.dir(requestBody, { depth: null });

    if (!posts) {
      return NextResponse.json(
        { error: "Invalid content or provider. Expected Twitter content." },
        { status: 400 }
      );
    }

    if (!draftId) {
      return NextResponse.json(
        { error: "draftId is required for scheduling" },
        { status: 400 }
      );
    }

    if (!scheduledFor) {
      return NextResponse.json(
        { error: "scheduledFor date is required" },
        { status: 400 }
      );
    }

    const scheduledDate = new Date(scheduledFor);
    if (isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
      return NextResponse.json(
        { error: "Invalid scheduledFor date. Must be a future date." },
        { status: 400 }
      );
    }

    if (!posts || !Array.isArray(posts.twitter) || posts.twitter.length === 0) {
      return NextResponse.json(
        { error: "No content posts provided" },
        { status: 400 }
      );
    }

    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required for scheduling" },
        { status: 400 }
      );
    }

    return;

    // 3. Team-based scheduling: Validate permissions using helper service
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      teamId,
      TeamRole.editor // Users need at least 'editor' role to schedule content
    );

    if (!hasPermission) {
      return NextResponse.json(
        {
          error: "You don't have permission to schedule content for this team.",
        },
        { status: 403 }
      );
    }

    // 4. Update existing draft with scheduling information
    const draft = await contentService.saveContent(requestBody);

    // 4.5. Create retweet records if autoRTSettings is enabled
    if (
      metadata?.autoRTSettings?.enabled &&
      Array.isArray(metadata.autoRTSettings.retweets)
    ) {
      const baseTime = scheduledDate;
      const retweetInputs = metadata.autoRTSettings.retweets.map((rt) => {
        let scheduledFor = new Date(baseTime);
        if (rt.type === "hours" && rt.value) {
          scheduledFor = new Date(
            baseTime.getTime() + rt.value * 60 * 60 * 1000
          );
        } else if (
          rt.type === "days-hours" &&
          rt.days !== undefined &&
          rt.hours !== undefined
        ) {
          scheduledFor = new Date(
            baseTime.getTime() + (rt.days * 24 + rt.hours) * 60 * 60 * 1000
          );
        } else if (
          rt.type === "days-time" &&
          rt.days !== undefined &&
          rt.time
        ) {
          scheduledFor = new Date(
            baseTime.getTime() + rt.days * 24 * 60 * 60 * 1000
          );
          const [h, m] = rt.time.split(":").map(Number);
          scheduledFor.setHours(h, m, 0, 0);
        }
        return {
          draftId: draft.id,
          scheduledFor,
          metadata: rt,
          status: "scheduled",
        };
      });
      // Import retweetsService at the top if not already
      const { retweetsService } = await import("@/lib/db/services");
      await retweetsService.createRetweetsForDraft(draft.id, retweetInputs);
    }

    // 5. Handle staggered posting if enabled
    let staggeredPostsCreated = 0;
    if (metadata?.staggerSettings?.enabled) {
      console.log(
        `API: Staggered posting enabled for draft ${draft.id} with ${posts.length} posts`
      );

      if (posts.length > 1) {
        try {
          const staggeredPostService = new StaggeredPostService();
          await staggeredPostService.createStaggeredSchedule(
            draft.id,
            scheduledDate,
            metadata.staggerSettings
          );
          staggeredPostsCreated = posts.length;
          console.log(`Created staggered schedule for ${posts.length} posts`);
        } catch (staggerError) {
          console.error("Error creating staggered posts:", staggerError);
          // Don't fail the main request, just log the error
        }
      } else {
        console.log(
          "Staggered posting enabled but only 1 post - no staggering needed"
        );
      }
    }

    // 6. Log the scheduled content for analytics
    try {
      let schedulingInfo = "";
      if (metadata?.staggerSettings?.enabled && posts.length > 1) {
        schedulingInfo = ` with staggered posting (${posts.length} posts)`;
      } else if (metadata?.staggerSettings?.enabled && posts.length === 1) {
        schedulingInfo = ` (staggered posting enabled but only 1 post)`;
      }

      console.log(
        `Successfully scheduled Twitter content for ${scheduledDate.toISOString()}${schedulingInfo}`
      );
    } catch (logError) {
      console.error("Error logging scheduled content:", logError);
    }

    return NextResponse.json({
      success: true,
      draft: {
        id: draft.id,
        scheduledFor: draft.scheduledFor,
        status: draft.status,
        postsCount: posts.length,
        staggeredPosts: staggeredPostsCreated,
        autoRT: metadata?.autoRTSettings?.enabled || false,
        autoRTCount: metadata?.autoRTSettings?.retweets?.length || 0,
      },
    });
  } catch (error: unknown) {
    console.error("Error scheduling Twitter post:", error);

    let errorMessage = "Failed to schedule Twitter post";
    let statusCode = 500;

    if (error instanceof Error && error.message?.includes("authentication")) {
      errorMessage = "Authentication issue. Please log in again.";
      statusCode = 401;
    } else if (
      error instanceof Error &&
      error.message?.includes("permission")
    ) {
      errorMessage = "You don't have permission to schedule content.";
      statusCode = 403;
    } else if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as any).code === "P2002"
    ) {
      errorMessage = "A post is already scheduled for this exact time.";
      statusCode = 409;
    }

    return NextResponse.json({ error: errorMessage }, { status: statusCode });
  }
}

// PUT - Update scheduled draft (change time, metadata, etc.)
export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user?.user?.id) {
      return NextResponse.json(
        { error: "Not authenticated. Please log in." },
        { status: 401 }
      );
    }

    const data = await request.json();
    const { draftId, scheduledFor, metadata } = data;

    if (!draftId) {
      return NextResponse.json(
        { error: "draftId is required" },
        { status: 400 }
      );
    }

    // Verify user has permission to update this draft
    const draft = await prismaDb.drafts.findFirst({
      where: {
        id: draftId,
        status: "scheduled",
      },
      include: {
        socialAccount: true,
        team: {
          include: {
            members: {
              where: {
                socialAccount: {
                  userId: user.user.id,
                },
              },
            },
          },
        },
      },
    });

    if (!draft) {
      return NextResponse.json(
        { error: "Scheduled draft not found" },
        { status: 404 }
      );
    }

    // Check permissions
    const hasPermission =
      ("createdBy" in draft && draft.createdBy === user.user.id) || // Creator
      ("socialAccount" in draft &&
        draft.socialAccount &&
        "userId" in draft.socialAccount &&
        draft.socialAccount.userId === user.user.id) || // Account owner
      (draft.team?.members && draft.team.members.length > 0); // Team member

    if (!hasPermission) {
      return NextResponse.json(
        { error: "You don't have permission to update this draft" },
        { status: 403 }
      );
    }

    // Validate new scheduled time if provided
    let newScheduledDate;
    if (scheduledFor) {
      newScheduledDate = new Date(scheduledFor);
      if (isNaN(newScheduledDate.getTime()) || newScheduledDate <= new Date()) {
        return NextResponse.json(
          { error: "Invalid scheduledFor date. Must be a future date." },
          { status: 400 }
        );
      }
    }

    // Update the draft
    const updatedDraft = await prismaDb.drafts.update({
      where: { id: draftId },
      data: {
        ...(newScheduledDate && { scheduledFor: newScheduledDate }),
        ...(metadata && { metadata }),
        updatedBy: user.user.id,
        updatedAt: new Date(),
      },
      include: {
        socialAccount: {
          select: {
            id: true,
            username: true,
            displayName: true,
            provider: true,
          },
        },
        team: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      draft: updatedDraft,
      message: "Schedule updated successfully",
    });
  } catch (error: unknown) {
    if (error instanceof Error) {
      return NextResponse.json(
        { error: "Failed to update scheduled draft" },
        { status: 500 }
      );
    }
  }
}

// DELETE - Cancel scheduled draft
export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user?.user?.id) {
      return NextResponse.json(
        { error: "Not authenticated. Please log in." },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const draftId = url.searchParams.get("draftId");

    if (!draftId) {
      return NextResponse.json(
        { error: "draftId is required" },
        { status: 400 }
      );
    }

    // Verify user has permission to cancel this draft
    const draft = await prismaDb.drafts.findFirst({
      where: {
        id: draftId,
        status: "scheduled",
      },
      include: {
        socialAccount: true,
        team: {
          include: {
            members: {
              where: {
                socialAccount: {
                  userId: user.user.id,
                },
              },
            },
          },
        },
      },
    });

    if (!draft) {
      return NextResponse.json(
        { error: "Scheduled draft not found" },
        { status: 404 }
      );
    }

    // Check permissions
    const hasPermission =
      ("createdBy" in draft && draft.createdBy === user.user.id) || // Creator
      ("socialAccount" in draft &&
        draft.socialAccount &&
        "userId" in draft.socialAccount &&
        draft.socialAccount.userId === user.user.id) || // Account owner
      (draft.team?.members && draft.team.members.length > 0); // Team member

    if (!hasPermission) {
      return NextResponse.json(
        { error: "You don't have permission to cancel this draft" },
        { status: 403 }
      );
    }

    // Cancel the scheduled draft by changing status to draft
    const cancelledDraft = await prismaDb.drafts.update({
      where: { id: draftId },
      data: {
        status: "draft",
        scheduledFor: null,

        updatedAt: new Date(),
      },
    });

    // Also cancel any related staggered posts
    await prismaDb.staggered_posts.updateMany({
      where: {
        draftId: draftId,
        status: "pending",
      },
      data: {
        status: "cancelled",
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Schedule cancelled successfully",
      draftId: cancelledDraft.id,
    });
  } catch (error: unknown) {
    if (error instanceof Error) {
      return NextResponse.json(
        { error: "Failed to cancel scheduled draft" },
        { status: 500 }
      );
    }
  }
}
