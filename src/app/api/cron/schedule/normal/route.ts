import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import {
  masterSchedulingService,
  scheduledPostsService,
} from "../../../../../lib/db/services";
import { ContentProvider, SelectedTeam, Content } from "@/types/drafts";
import { publishToMultipleTeams } from "../../../publish/route";
import {
  getTeamPermissions,
  validateTeamPermissions,
} from "@/lib/team-permissions";

export async function POST(request: NextRequest) {
  try {
    // Authentication check
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    // now.setHours(now.getHours() + 10); // add 10 hours for testing
    logToFile("Starting scheduled normal publication check");

    // Get pending scheduled drafts
    const pendingDrafts = await scheduledPostsService.getPendingScheduledDrafts(
      now,
      10
    );

    if (pendingDrafts.length === 0) {
      return NextResponse.json({
        success: true,
        timestamp: now.toISOString(),
        pendingDraftsCount: 0,
      });
    }

    logToFile(`Found ${pendingDrafts.length} pending scheduled drafts`);

    // Process all drafts in parallel
    const publishPromises = pendingDrafts.map(async (draft) => {
      try {
        // Extract selected teams/platforms from content metadata
        const selectedTeams: SelectedTeam[] =
          draft?.metadata?.crossPostingSettings?.selectedTeams || [];

        if (selectedTeams.length === 0) {
          logError(
            new Error(`No selected teams for draft ${draft.id}`),
            "Scheduled publication"
          );
          return {
            success: false,
            draftId: draft.id,
            error: "No selected teams",
          };
        }

        // Convert draft to Content format
        const content: Content & {
          mediaContent?: { [postId: string]: string[] };
        } = {
          id: draft.id,
          posts: draft.posts,
          metadata: draft.metadata,
          socialAccountId: draft.socialAccountId,
          createdAt: draft.createdAt,
          updatedAt: draft.updatedAt,
          status: draft.status,
          tags: draft.tags,
          requiresApproval: draft.requiresApproval,
          // TODO: Fetch actual media content for each draft
          mediaContent: {},
        };

        // Get team permissions for the draft owner
        const { ownedTeams, nonOwnedTeams, membershipMap, userSocialAccounts } =
          await getTeamPermissions(
            draft.socialAccount.userId,
            selectedTeams,
            draft.socialAccountId
          );

        // Check permissions for non-owned teams
        const permissionCheck = validateTeamPermissions(
          nonOwnedTeams,
          membershipMap
        );
        if (!permissionCheck.isValid) {
          logError(
            new Error(
              `No permission to publish to team ${permissionCheck.errorTeamId} for draft ${draft.id}`
            ),
            "Scheduled publication"
          );
          return {
            success: false,
            draftId: draft.id,
            error: `No permission to publish to team ${permissionCheck.errorTeamId}`,
          };
        }

        // Publish to multiple teams
        const results = await publishToMultipleTeams(
          content,
          selectedTeams,
          ownedTeams,
          userSocialAccounts,
          membershipMap
        );

        // Mark draft as published
        await scheduledPostsService.updateDraftAfterPublishing(
          draft.id,
          draft.teamId || "",
          draft.createdAt,
          true
        );

        logToFile(`Successfully published scheduled draft ${draft.id}`);

        return {
          success: true,
          draftId: draft.id,
          results,
          publishedAt: new Date().toISOString(),
        };
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        logError(error, `Failed to publish scheduled draft ${draft.id}`);

        // Mark draft as failed
        await scheduledPostsService.updateDraftAfterPublishing(
          draft.id,
          draft.teamId || "",
          draft.createdAt,
          false,
          undefined,
          errorMessage
        );

        return { success: false, draftId: draft.id, error: errorMessage };
      }
    });

    // Wait for all publishing operations to complete
    const results = await Promise.allSettled(publishPromises);

    const publishResults: Array<{
      success: boolean;
      draftId: string;
      results?: any;
      publishedAt?: string;
      error?: string;
    }> = [];
    const errors: Array<{
      draftId: string;
      error: string;
    }> = [];

    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        if (result.value.success) {
          publishResults.push(result.value);
        } else {
          errors.push({
            draftId: result.value.draftId,
            error: result.value.error || "Unknown error",
          });
        }
      } else {
        // Promise was rejected
        errors.push({
          draftId: pendingDrafts[index].id,
          error:
            result.reason instanceof Error
              ? result.reason.message
              : String(result.reason),
        });
      }
    });

    return NextResponse.json({
      success: true,
      timestamp: now.toISOString(),
      processedDrafts: pendingDrafts.length,
      successfulPublications: publishResults.length,
      errors: errors.length,
      publishResults,
      errorDetails: errors,
    });
  } catch (error) {
    console.error("Error in scheduled publication:", error);
    logError(error, "Scheduled publication failed");

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to process scheduled content",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
