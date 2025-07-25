// app/api/publish/route.ts
import { getCurrentUser } from "@/lib/session";

import { NextRequest, NextResponse } from "next/server";
import { Content, ContentPost, SelectedTeam } from "@/types/drafts";
import { publishLinkedInContent } from "@/lib/publisher/linkedin";
import { publishTikTokContent } from "@/lib/publisher/tiktok";
import {
  contentToScheduledThread,
  publishThread,
} from "@/lib/publisher/twitter";
import { prismaDb } from "@/lib/db/prisma_service";

export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate user and check session
    const user = await getCurrentUser();
    if (!user?.user?.id) {
      return NextResponse.json(
        { error: "Not authenticated. Please log in." },
        { status: 401 }
      );
    }
    // 2. Parse request body and extract content
    const data = await request.json();
    // console.dir(data, { depth: null });

    const {
      content,
      mediaContent,
    }: {
      content: Content;
      mediaContent: { [postId: string]: string[] } | undefined;
    } = data;

    // 3. Extract selected teams/platforms from content metadata
    const selectedTeams: SelectedTeam[] =
      content?.metadata?.crossPostingSettings?.selectedTeams || [];
    if (!selectedTeams.length) {
      return NextResponse.json(
        { error: "No selected teams/platforms for publishing." },
        { status: 400 }
      );
    }

    // 3.5. Pre-check permissions for all selected teams/platforms (fail-fast, atomic)
    const userSocialAccounts = await prismaDb.social_accounts.findMany({
      where: { userId: user.user.id, isActive: true },
      select: { id: true },
    });
    const ownedTeams = await prismaDb.teams.findMany({
      where: {
        ownerSocialAccountId: {
          in: userSocialAccounts.map((sa: { id: string }) => sa.id),
        },
      },
      select: { id: true },
    });
    const ownedTeamIds = new Set(ownedTeams.map((t: { id: string }) => t.id));
    for (const team of selectedTeams) {
      if (ownedTeamIds.has(team.id)) {
        // User owns this team, always allowed
        continue;
      }
      // Otherwise, check if content.socialAccountId is a member with publish rights
      const membership = await prismaDb.team_members.findFirst({
        where: {
          teamId: team.id,
          socialAccountId: content.socialAccountId,
        },
      });
      const roleHierarchy: { [key: string]: number } = {
        owner: 7,
        manager: 6,
        admin: 5,
        editor: 4,
        reviewer: 3,
        creator: 2,
        viewer: 1,
      };
      if (
        !membership ||
        !(
          roleHierarchy[membership.role] >= roleHierarchy.creator ||
          membership.canPublishDirectly
        )
      ) {
        return NextResponse.json(
          {
            error: `No permission to publish to team ${team.id}`,
            teamId: team.id,
            success: false,
          },
          { status: 403 }
        );
      }
    }

    return;

    // 4. For each selected team/platform, run the correct publish logic in parallel
    const publishPromises = selectedTeams.map(async (team: SelectedTeam) => {
      // 4.1. Determine platform and prepare content for that platform
      const platform = team.platform;
      let result: any;
      try {
        switch (platform) {
          case "twitter": {
            if (
              !content.posts.twitter ||
              (content.posts.twitter as ContentPost[]).length === 0
            ) {
              throw new Error("No Twitter posts found in content");
            }
            const twitterContent: Content = {
              ...content,
              posts: { twitter: content.posts.twitter },
              teamId: team.id,
              socialAccountId: content.socialAccountId,
            };
            const { thread, tweets } = await contentToScheduledThread(
              twitterContent,
              user
            );
            const publishResult = await publishThread(thread, tweets);
            result = { success: true, publishResult };
            break;
          }
          case "linkedIn": {
            if (
              !content.posts.linkedIn ||
              (content.posts.linkedIn as ContentPost[]).length === 0
            ) {
              throw new Error("No LinkedIn posts found in content");
            }
            const linkedInContent: Content = {
              ...content,
              posts: { linkedIn: content.posts.linkedIn },
              teamId: team.id,
              socialAccountId: content.socialAccountId,
            };
            result = await publishLinkedInContent(
              linkedInContent,
              mediaContent
            );
            break;
          }
          case "tiktok": {
            if (
              !content.posts.tiktok ||
              (content.posts.tiktok as ContentPost[]).length === 0
            ) {
              throw new Error("No TikTok posts found in content");
            }
            const tiktokContent: Content = {
              ...content,
              posts: { tiktok: content.posts.tiktok },
              teamId: team.id,
              socialAccountId: content.socialAccountId,
            };
            result = await publishTikTokContent(tiktokContent, mediaContent);
            break;
          }
          default: {
            throw new Error(`Platform ${platform} not supported yet.`);
          }
        }
      } catch (err: any) {
        // Fail-fast: throw immediately if any team fails
        throw {
          success: false,
          error: err instanceof Error ? err.message : String(err),
          platform,
          teamId: team.id,
        };
      }
      return { platform, teamId: team.id, result };
    });

    // 5. Wait for all publish operations to complete (fail-fast)
    let results;
    try {
      results = await Promise.all(publishPromises);
    } catch (err: any) {
      // If any team fails, return error immediately
      return NextResponse.json(
        {
          error: err.error || "Publishing failed for one or more teams.",
          platform: err.platform,
          teamId: err.teamId,
          success: false,
        },
        { status: 400 }
      );
    }

    // 6. Aggregate and return results
    return NextResponse.json({ success: true, results });
  } catch (error: any) {
    // 7. Top-level error handling
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}
