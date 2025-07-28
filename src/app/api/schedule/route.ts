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
import { DraftStatus } from "@prisma/client";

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

    if (
      !posts ||
      !Object.values(posts).some((arr) => Array.isArray(arr) && arr.length > 0)
    ) {
      return NextResponse.json(
        { error: "No content posts provided for any supported platform" },
        { status: 400 }
      );
    }

    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required for scheduling" },
        { status: 400 }
      );
    }

    // Helper to count total posts across all platforms
    const totalPostsCount = Object.values(posts).reduce(
      (acc, arr) => (Array.isArray(arr) ? acc + arr.length : acc),
      0
    );

    // 3. Team-based scheduling: Validate permissions using helper service
    // Collect all team IDs to check: main teamId + cross-posting teams
    let allTeamIds: string[] = [];
    if (teamId) allTeamIds.push(teamId);

    // TODO: Implement cross-posting don't delete
    // if (
    //   metadata?.crossPostingSettings?.enabled &&
    //   Array.isArray(metadata.crossPostingSettings.selectedTeams)
    // ) {
    //   allTeamIds = Array.from(
    //     new Set([...allTeamIds, ...metadata.crossPostingSettings.selectedTeams])
    //   );
    // }

    // Check permissions for all teams
    const permissionResults = await Promise.all(
      allTeamIds.map(async (tid) => {
        if (!tid) return false;
        return SocialAccountTeamService.userHasTeamPermission(
          user.user.id,
          tid,
          TeamRole.editor
        );
      })
    );

    // Find teams where permission is missing
    const teamsWithoutPermission = allTeamIds.filter(
      (tid, idx) => !permissionResults[idx]
    );
    if (teamsWithoutPermission.length > 0) {
      return NextResponse.json(
        {
          error: `You don't have permission to schedule content for the following team(s): ${teamsWithoutPermission.join(", ")}`,
        },
        { status: 403 }
      );
    }

    // 4. Log the scheduled content for analytics
    try {
      let schedulingInfo = "";
      if (metadata?.staggerSettings?.enabled && totalPostsCount > 1) {
        schedulingInfo = ` with staggered posting (${totalPostsCount} posts)`;
      } else if (metadata?.staggerSettings?.enabled && totalPostsCount === 1) {
        schedulingInfo = ` (staggered posting enabled but only 1 post)`;
      }

      console.log(
        `Successfully scheduled Twitter content for ${scheduledDate.toISOString()}${schedulingInfo}`
      );
    } catch (logError) {
      console.error("Error logging scheduled content:", logError);
    }

    // 5. Save the draft (exclude mediaContent)
    const { mediaContent: _, ...contentWithoutMediaContent } = requestBody;
    const draft = await contentService.saveContent(contentWithoutMediaContent);

    return NextResponse.json({
      success: true,
      draft: {
        id: draft.id,
        scheduledFor: draft.scheduledFor,
        status: draft.status,
        postsCount: totalPostsCount,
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
