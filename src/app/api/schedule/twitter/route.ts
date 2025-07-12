// app/api/schedule/twitter/route.ts
import { getCurrentUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { StaggeredPostService } from "@/lib/db/services/staggered_posts_service";
import { Content, TeamRole } from "@/types/drafts";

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
    const {
      provider,
      teamId,
      posts,
      scheduledFor,
      metadata,
      id: draftId,
    } = requestBody;

    if (!posts || provider !== "twitter") {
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

    if (!posts || !Array.isArray(posts) || posts.length === 0) {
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
    const draft = await prismaDb.drafts.update({
      where: { id: draftId },
      data: {
        status: "scheduled",
        scheduledFor: scheduledDate,
        scheduledAt: new Date(),
        requiresApproval: false,
        metadata: metadata ? JSON.stringify(metadata) : undefined,
        content: JSON.stringify(posts.sort((a, b) => a.position - b.position)),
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
        socialAccount: draft.socialAccount,
        team: draft.team,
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
