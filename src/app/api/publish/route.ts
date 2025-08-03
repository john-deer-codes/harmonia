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
import { ContentProvider } from "@/types/drafts";
import { TokenData } from "@/lib/db/schema";
import {
  logTwitterPublish,
  logLinkedInPublish,
  logTikTokPublish,
  logPublishingError,
} from "@/lib/publishing-utils";
import { staggeredPostService, StaggeredPostService } from "@/lib/db/services/staggered_posts_service";

// --- Helper Functions ---
function getUserTokens(
  teamId: string,
  ownedTeams: SelectedTeam[],
  userSocialAccounts: any[],
  membershipMap: Map<string, any>
): TokenData {
  // Check if team is owned
  const ownedTeam = ownedTeams.find((t) => t.id === teamId);

  if (ownedTeam) {
    const ownerTeam = userSocialAccounts
      .flatMap((sa) => sa.owned_teams)
      .find((t) => t.id === teamId);

    if (!ownerTeam || !ownerTeam.owner) {
      throw new Error("No owner social account found for owned team");
    }
    if (!ownerTeam.owner.accessToken || !ownerTeam.owner.expiresAt) {
      throw new Error("Missing credentials for owned team publishing");
    }

    // LinkedIn doesn't always provide refresh tokens, so make it optional
    if (!ownerTeam.owner.refreshToken) {
      console.log("Warning: No refresh token found for team", teamId);
    }
    return {
      accessToken: ownerTeam.owner.accessToken,
      refreshToken: ownerTeam.owner.refreshToken || null,
      expiresAt:
        ownerTeam.owner.expiresAt instanceof Date
          ? ownerTeam.owner.expiresAt.toISOString()
          : ownerTeam.owner.expiresAt,
      userId: ownerTeam.owner.userId,
      metadata: ownerTeam.owner.metadata,
      providerUserId: ownerTeam.owner.providerUserId,
    };
  } else {
    const membership = membershipMap.get(teamId);
    if (!membership) {
      throw new Error("No membership found for non-owned team");
    }
    const socialAccount = userSocialAccounts.find(
      (sa) => sa.id === membership.socialAccountId
    );
    if (!socialAccount) {
      throw new Error("No social account found for non-owned team");
    }
    if (!socialAccount.accessToken || !socialAccount.expiresAt) {
      throw new Error("Missing credentials for non-owned team publishing");
    }

    // LinkedIn doesn't always provide refresh tokens, so make it optional
    if (!socialAccount.refreshToken) {
      console.log(
        "Warning: No refresh token found for social account",
        socialAccount.id
      );
    }
    return {
      accessToken: socialAccount.accessToken,
      refreshToken: socialAccount.refreshToken || null,
      expiresAt:
        socialAccount.expiresAt instanceof Date
          ? socialAccount.expiresAt.toISOString()
          : socialAccount.expiresAt,
      userId: socialAccount.userId,
      metadata: socialAccount.metadata,
      providerUserId: socialAccount.providerUserId,
    };
  }
}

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
    console.dir(data, { depth: null });

    const {
      content,
    }: {
      content: Content & { mediaContent?: { [postId: string]: string[] } };
    } = data;

    const mediaContent = content.mediaContent;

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
      include: {
        owned_teams: {
          select: {
            id: true,
            owner: {
              select: {
                accessToken: true,
                refreshToken: true,
                expiresAt: true,
                userId: true,
                metadata: true,
                providerUserId: true,
              },
            },
          },
        },
      },
    });

    // Get all teams that the user's social accounts own
    const ownedTeamIds = new Set(
      userSocialAccounts.flatMap((sa: { owned_teams: { id: string }[] }) =>
        sa.owned_teams.map((team) => team.id)
      )
    );

    // Split selectedTeams into owned and non-owned
    const ownedTeams: SelectedTeam[] = [];
    const nonOwnedTeams: SelectedTeam[] = [];
    for (const team of selectedTeams) {
      if (ownedTeamIds.has(team.id)) {
        ownedTeams.push(team);
      } else {
        nonOwnedTeams.push(team);
      }
    }

    // Batch fetch memberships for non-owned teams
    let membershipMap = new Map();
    if (nonOwnedTeams.length > 0) {
      const nonOwnedTeamIds = nonOwnedTeams.map((team) => team.id);
      const memberships = await prismaDb.team_members.findMany({
        where: {
          teamId: { in: nonOwnedTeamIds },
          socialAccountId: content.socialAccountId,
        },
        include: {
          team: {
            select: {
              id: true,
              owner: {
                select: {
                  accessToken: true,
                  refreshToken: true,
                  expiresAt: true,
                  userId: true,
                  metadata: true,
                  providerUserId: true,
                },
              },
            },
          },
        },
      });
      for (const m of memberships) {
        membershipMap.set(m.teamId, m);
      }
    }

    // Check permissions for non-owned teams
    const roleHierarchy: { [key: string]: number } = {
      owner: 7,
      manager: 6,
      admin: 5,
      editor: 4,
      reviewer: 3,
      creator: 2,
      viewer: 1,
    };
    for (const team of nonOwnedTeams) {
      const membership = membershipMap.get(team.id);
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

    // 4. For each selected team/platform, run the correct publish logic in parallel
    const publishPromises = selectedTeams.map(async (team: SelectedTeam) => {
      let result: any;
      try {
        const userTokens = getUserTokens(
          team.id,
          ownedTeams,
          userSocialAccounts,
          membershipMap
        );
        switch (team.platform) {
          case "twitter": {
            if (
              !content.posts.twitter ||
              (content.posts.twitter as ContentPost[]).length === 0
            ) {
              throw new Error("No Twitter posts found in content");
            }
            
            const twitterPosts = content.posts.twitter as ContentPost[];
            const hasStaggeredSettings = content.metadata?.staggerSettings?.enabled === true;
            
            // Check if staggered posting is enabled and we have multiple posts
            if (hasStaggeredSettings && twitterPosts.length > 1) {
              // Only publish the first post immediately
              const firstPost = [twitterPosts[0]];
              const twitterContent: Content = {
                ...content,
                posts: { twitter: firstPost },
                teamId: team.id,
                socialAccountId: content.socialAccountId,
              };
              
              const publishResult = await publishThread(
                twitterContent,
                userTokens,
                mediaContent,
                content.metadata?.replyToTweetId || undefined
              );
              
              // Mark first post as published
              await logTwitterPublish(twitterContent, team, publishResult);
              
              // Add remaining posts to staggered service
              const staggerSettings = StaggeredPostService.getStaggerSettingsFromDraft(content);
              if (staggerSettings) {
                await staggeredPostService.createBatchStaggeredSchedules([
                  {
                    teamDraftDraftId: content.id,
                    teamDraftTeamId: team.id,
                    teamDraftCreatedAt: content.createdAt,
                    firstPostTime: new Date(),
                    staggerSettings,
                    posts: twitterPosts,
                    includeFirstPost: false, // Don't include first post since it's already published
                  },
                ]);
              }
              
              result = { success: true, publishResult, staggered: true };
            } else {
              // Normal publishing for single post or no staggered settings
              const twitterContent: Content = {
                ...content,
                posts: { twitter: content.posts.twitter },
                teamId: team.id,
                socialAccountId: content.socialAccountId,
              };
              const publishResult = await publishThread(
                twitterContent,
                userTokens,
                mediaContent,
                content.metadata?.replyToTweetId || undefined
              );
              // Mark as published
              await logTwitterPublish(twitterContent, team, publishResult);
              result = { success: true, publishResult };
            }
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
            const publishResult = await publishLinkedInContent(
              linkedInContent,
              userTokens,
              mediaContent
            );
            // Mark as published
            await logLinkedInPublish(linkedInContent, team, publishResult);
            result = { success: true, publishResult };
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
            const publishResult = await publishTikTokContent(
              tiktokContent,
              userTokens,
              mediaContent
            );
            // Mark as published
            await logTikTokPublish(tiktokContent, team, publishResult);
            result = { success: true, publishResult };
            break;
          }
          default: {
            throw new Error(`Platform ${team.platform} not supported yet.`);
          }
        }
      } catch (err: any) {
        // Log publishing error
        await logPublishingError(content, team, err);
        throw {
          success: false,
          error: err instanceof Error ? err.message : String(err),
          platform: team.platform,
          teamId: team.id,
        };
      }
      return { platform: team.platform, teamId: team.id, result };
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
