import { Content } from "@/types/drafts";
import { DraftStatus } from "@prisma/client";
import { prismaDb } from "./db/prisma_service";
import { StaggeredPostService } from "./db/services/staggered_posts_service";

// Helper: Create draft_team_posts for cross-posting teams only (excluding main team)
async function createDraftTeamPostsForCrossPostTeams(content: Content) {
  const { id: draftId, teamId, metadata, scheduledFor, createdAt } = content;
  const crossTeamIds = (
    metadata?.crossPostingSettings?.enabled &&
    Array.isArray(metadata.crossPostingSettings.selectedTeams)
      ? metadata.crossPostingSettings.selectedTeams
      : []
  ).filter(
    (tid): tid is string => typeof tid === "string" && !!tid && tid !== teamId
  );
  if (crossTeamIds.length === 0) return [];
  // Batch create draft_team_posts for all cross-posting teams
  const data = crossTeamIds.map((tid) => {
    const base = {
      draftId,
      teamId: tid,
      status: DraftStatus.scheduled,
      metadata: {}, // Do not copy metadata
      createdAt: createdAt,
      updatedAt: new Date(),
    };
    if (scheduledFor) {
      return { ...base, scheduledFor: new Date(scheduledFor) };
    }
    return base;
  });
  const createdTeamPosts = await prismaDb.draft_team_posts.createMany({ data });
  return createdTeamPosts;
}

// Helper: Create staggered posts for a list of draft_team_posts (main + cross-posting) using a single metadata object
async function createStaggeredPostsForAllTeams(
  teamPosts: Array<{
    id: string;
    draftId: string;
    teamId: string;
    createdAt: Date;
    scheduledFor?: Date;
  }>,
  metadata: any
) {
  if (!metadata?.staggerSettings?.enabled) return;
  await Promise.all(
    teamPosts.map(async (post) => {
      const { draftId, teamId, createdAt, scheduledFor } = post;
      try {
        const staggeredPostService = new StaggeredPostService();
        await staggeredPostService.createStaggeredSchedule(
          draftId,
          teamId,
          createdAt,
          scheduledFor ? new Date(scheduledFor) : new Date(),
          metadata.staggerSettings
        );
      } catch (err) {
        console.error(
          `Error creating staggered posts for team ${teamId}:`,
          err
        );
      }
    })
  );
}

// Helper: Create auto retweets for a list of draft_team_posts (main + cross-posting)
async function createAutoRetweetsForAllTeams(
  teamPosts: Array<{
    id: string;
    draftId: string;
    teamId: string;
    createdAt: Date;
    scheduledFor?: Date;
  }>,
  metadata: any
) {
  if (
    !metadata?.autoRTSettings?.enabled ||
    !Array.isArray(metadata.autoRTSettings.retweets)
  )
    return;
  const { retweetsService } = await import("@/lib/db/services");
  await Promise.all(
    teamPosts.map(async (post) => {
      const { draftId, teamId, createdAt, scheduledFor } = post;
      const baseTime = scheduledFor ? new Date(scheduledFor) : new Date();
      const retweetInputs = metadata.autoRTSettings.retweets.map((rt: any) => {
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
          draftId,
          teamId,
          createdAtRef: createdAt,
          scheduledFor,
          metadata: rt,
          status: "scheduled",
        };
      });
      await retweetsService.createRetweetsForDraftTeamPost(
        draftId,
        teamId,
        createdAt,
        retweetInputs
      );
    })
  );
}
