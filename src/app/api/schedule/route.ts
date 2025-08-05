// app/api/schedule/route.ts
import { getCurrentUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

import { Content, SelectedTeam } from "@/types/drafts";
import { contentService } from "@/lib/db/services";

import {
  getTeamPermissions,
  validateTeamPermissions,
} from "@/lib/team-permissions";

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

    // 3. Extract selected teams/platforms from content metadata for cross-posting validation
    const selectedTeams: SelectedTeam[] =
      requestBody?.metadata?.crossPostingSettings?.selectedTeams || [];

    if (!selectedTeams.length) {
      return NextResponse.json(
        { error: "No selected teams/platforms for scheduling." },
        { status: 400 }
      );
    }

    // 3.5. Pre-check permissions for all selected teams/platforms (fail-fast, atomic)
    const { nonOwnedTeams, membershipMap } = await getTeamPermissions(
      user.user.id,
      selectedTeams,
      requestBody.socialAccountId
    );

    // Check permissions for non-owned teams
    const permissionCheck = validateTeamPermissions(
      nonOwnedTeams,
      membershipMap
    );
    if (!permissionCheck.isValid) {
      return NextResponse.json(
        {
          error: `No permission to schedule content for team ${permissionCheck.errorTeamId}`,
          teamId: permissionCheck.errorTeamId,
          success: false,
        },
        { status: 403 }
      );
    }

    // 4. Save the draft (exclude mediaContent)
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
