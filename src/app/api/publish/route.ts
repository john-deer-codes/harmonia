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
import { TokenData } from "@/lib/db/schema";
import {
  logTwitterPublish,
  logLinkedInPublish,
  logTikTokPublish,
  logPublishingError,
} from "@/lib/publishing-utils";
import {
  staggeredPostService,
  StaggeredPostService,
} from "@/lib/db/services/staggered_posts_service";
import {
  getTeamPermissions,
  validateTeamPermissions,
} from "@/lib/team-permissions";

// --- Helper Functions ---
export async function publishToMultipleTeams(
  content: Content,
  selectedTeams: SelectedTeam[],
  ownedTeams: SelectedTeam[],
  userSocialAccounts: any[],
  membershipMap: Map<string, any>
): Promise<{ platform: string; teamId: string; result: any }[]> {
  const publishPromises = selectedTeams.map(async (team: SelectedTeam) => {
    let result: any;
    try {
      const userTokens = getUserTokens(
        team.id,
        ownedTeams,
        userSocialAccounts,
        membershipMap
      );

      // Fetch media content on server side instead of receiving it in request
      let mediaContent: { [mediaId: string]: string } = {};
      
      // Collect all media IDs from all posts across all platforms
      const allMediaIds = new Set<string>();
      Object.values(content.posts).forEach((posts: any) => {
        if (Array.isArray(posts)) {
          posts.forEach((post: ContentPost) => {
            if (post.media?.mediaIds) {
              post.media.mediaIds.forEach((id: string) => allMediaIds.add(id));
            }
          });
        }
      });

      // Fetch media content for all storedFileNames at once
      if (allMediaIds.size > 0) {
        try {
          const { mediaService } = await import("@/lib/storage/mediaService");
          const mediaFiles = await mediaService.getMediaFileContentsByStoredFileNames(
            Array.from(allMediaIds)
          );
          
          // Build mediaContent map using storedFileName as key
          mediaFiles.forEach((file) => {
            mediaContent[file.storedFileName] = file.content;
          });
          
          console.log(`Fetched ${mediaFiles.length} media files for publishing`);
        } catch (error) {
          console.error("Error fetching media content:", error);
          // Continue without media content rather than failing
        }
      }

      switch (team.platform) {
        case "twitter": {
          if (
            !content.posts.twitter ||
            (content.posts.twitter as ContentPost[]).length === 0
          ) {
            throw new Error("No Twitter posts found in content");
          }

          const twitterPosts = content.posts.twitter as ContentPost[];
          const hasStaggeredSettings =
            content.metadata?.staggerSettings?.enabled === true;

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
            const staggerSettings =
              StaggeredPostService.getStaggerSettingsFromDraft(content);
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

  return await Promise.all(publishPromises);
}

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
      content: Content;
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
    const { ownedTeams, nonOwnedTeams, membershipMap, userSocialAccounts } =
      await getTeamPermissions(
        user.user.id,
        selectedTeams,
        content.socialAccountId
      );

    // Check permissions for non-owned teams
    const permissionCheck = validateTeamPermissions(
      nonOwnedTeams,
      membershipMap
    );
    if (!permissionCheck.isValid) {
      return NextResponse.json(
        {
          error: `No permission to publish to team ${permissionCheck.errorTeamId}`,
          teamId: permissionCheck.errorTeamId,
          success: false,
        },
        { status: 403 }
      );
    }

    // 4. For each selected team/platform, run the correct publish logic in parallel
    let results;
    try {
      results = await publishToMultipleTeams(
        content,
        selectedTeams,
        ownedTeams,
        userSocialAccounts,
        membershipMap
      );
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
