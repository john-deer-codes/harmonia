// app/api/publish/twitter/route.ts
import { getCurrentUser } from "@/lib/session";
import {
  getTwitterClient,
  uploadTwitterMedia,
  getMediaIdsTuple,
} from "@/lib/twitter";
import { NextRequest, NextResponse } from "next/server";
import { prismaDb } from "@/lib/db/prisma_service";

// Define role hierarchy enum since we can't import from Prisma
enum TeamRole {
  owner = "owner",
  manager = "manager",
  admin = "admin",
  editor = "editor",
  reviewer = "reviewer",
  creator = "creator",
  viewer = "viewer",
}

interface TweetMedia {
  mediaIds?: string[];
  urls?: string[];
  descriptions?: { [mediaId: string]: string };
  taggedUsers?: { [mediaId: string]: any[] };
}

interface ContentPost {
  id: string;
  content: string;
  media?: TweetMedia;
  position: number;
}

interface PostRequest {
  content: {
    id: string;
    socialAccountId: string;
    provider: string;
    posts: ContentPost[];
    teamId?: string;
    // ... other content fields
  };
  mediaContent?: { [postId: string]: string[] }; // Base64 encoded media content by post ID
}

export async function POST(request: NextRequest) {
  try {
    // 1. Get Google session (main auth)
    const user = await getCurrentUser();

    if (!user?.user?.id) {
      return NextResponse.json(
        { error: "Not authenticated. Please log in." },
        { status: 401 }
      );
    }

    // 2. Parse the new content model payload
    const data: PostRequest = await request.json();
    const { content, mediaContent } = data;

    console.dir(data, { depth: null });
    console.dir(mediaContent, { depth: null });

    if (!content || content.provider !== "twitter") {
      return NextResponse.json(
        { error: "Invalid content or provider. Expected Twitter content." },
        { status: 400 }
      );
    }

    if (
      !content.posts ||
      !Array.isArray(content.posts) ||
      content.posts.length === 0
    ) {
      return NextResponse.json(
        { error: "No content posts provided" },
        { status: 400 }
      );
    }

    // 3. Determine which Twitter account to publish from
    let publishingTwitterAccount: any;

    if (content.teamId) {
      // Team-based publishing: Use the team owner's Twitter account

      // First, verify the user has permission to publish for this team
      const userSocialAccounts = await prismaDb.social_accounts.findMany({
        where: {
          userId: user.user.id,
          isActive: true,
          provider: { not: "google" },
        },
        select: { id: true },
      });

      if (userSocialAccounts.length === 0) {
        return NextResponse.json(
          {
            error: "No social accounts found. Please connect a social account.",
          },
          { status: 403 }
        );
      }

      // Check if any of the user's social accounts have permission to publish for this team
      const teamMemberships = await prismaDb.team_members.findMany({
        where: {
          teamId: content.teamId,
          socialAccountId: { in: userSocialAccounts.map((sa: any) => sa.id) },
        },
        include: {
          team: {
            include: {
              owner: true, // Get the team's owner social account
            },
          },
        },
      });

      if (teamMemberships.length === 0) {
        return NextResponse.json(
          { error: "You don't have access to this team." },
          { status: 403 }
        );
      }

      // Check if user has permission to publish content
      const hasPublishPermission = teamMemberships.some((membership: any) => {
        // Role hierarchy: owner > manager > admin > editor > reviewer > creator > viewer
        const roleHierarchy = {
          [TeamRole.owner]: 7,
          [TeamRole.manager]: 6,
          [TeamRole.admin]: 5,
          [TeamRole.editor]: 4,
          [TeamRole.reviewer]: 3,
          [TeamRole.creator]: 2,
          [TeamRole.viewer]: 1,
        };

        // Users need at least 'creator' role OR explicit canPublishDirectly permission
        return (
          roleHierarchy[membership.role as TeamRole] >=
            roleHierarchy[TeamRole.creator] || membership.canPublishDirectly
        );
      });

      if (!hasPublishPermission) {
        return NextResponse.json(
          {
            error:
              "You don't have permission to publish content for this team.",
          },
          { status: 403 }
        );
      }

      // Get the team owner's Twitter account (the account that will actually post)
      const team = teamMemberships[0].team;
      if (!team.owner || team.owner.provider !== "twitter") {
        return NextResponse.json(
          { error: "Team owner doesn't have a Twitter account connected." },
          { status: 400 }
        );
      }

      publishingTwitterAccount = team.owner;
    } else {
      // Personal publishing: Use the user's own Twitter account

      // If socialAccountId is provided, use that specific account
      if (content.socialAccountId) {
        const specifiedAccount = await prismaDb.social_accounts.findFirst({
          where: {
            id: content.socialAccountId,
            userId: user.user.id,
            provider: "twitter",
            isActive: true,
          },
        });

        if (!specifiedAccount) {
          return NextResponse.json(
            { error: "Specified Twitter account not found or access denied." },
            { status: 403 }
          );
        }

        publishingTwitterAccount = specifiedAccount;
      } else {
        // Use default Twitter account
        const defaultAccount = await prismaDb.social_accounts.findFirst({
          where: {
            userId: user.user.id,
            provider: "twitter",
            isDefault: true,
            isActive: true,
          },
        });

        if (!defaultAccount) {
          return NextResponse.json(
            {
              error:
                "No default Twitter account found. Please connect Twitter.",
            },
            { status: 401 }
          );
        }

        publishingTwitterAccount = defaultAccount;
      }
    }

    // 4. Initialize Twitter client with the publishing account's tokens
    // Extract OAuth 1.0a tokens from metadata if present
    let oauth1AccessToken: string | undefined = undefined;
    let oauth1AccessSecret: string | undefined = undefined;
    if (publishingTwitterAccount.metadata) {
      try {
        const meta =
          typeof publishingTwitterAccount.metadata === "string"
            ? JSON.parse(publishingTwitterAccount.metadata)
            : publishingTwitterAccount.metadata;
        oauth1AccessToken = meta.oauth1AccessToken || meta.oauth_token;
        oauth1AccessSecret = meta.oauth1AccessSecret || meta.oauth_token_secret;
      } catch (e) {
        // Ignore parse errors, treat as missing
      }
    }

    if (!oauth1AccessToken || !oauth1AccessSecret) {
      return NextResponse.json(
        {
          error:
            "Twitter account is missing OAuth 1.0a tokens required for media upload. Please reconnect your Twitter account with full permissions.",
        },
        { status: 400 }
      );
    }

    const twitterTokens = {
      accessToken: publishingTwitterAccount.accessToken,
      refreshToken: publishingTwitterAccount.refreshToken,
      expiresAt: publishingTwitterAccount.expiresAt,
      oauth1AccessToken,
      oauth1AccessSecret,
    };

    // Always call getTwitterClient, passing userData.id for DB refresh logic
    const userIdForSession = publishingTwitterAccount.userId || user.user.id;
    const { v1Client, v2Client } = await getTwitterClient(
      JSON.stringify({
        tokens: twitterTokens,
        userData: { id: userIdForSession },
      }),
      request
    );

    // 5. Process and post each content post as tweets (thread if multiple)
    let previousTweetId: string | undefined;
    const postedTweets: any[] = [];
    const twitterIds: string[] = [];

    // Sort posts by position to ensure correct thread order
    const sortedPosts = content.posts.sort((a, b) => a.position - b.position);

    for (const post of sortedPosts) {
      let mediaIds: string[] = [];

      // Upload media if present
      if (
        post.media?.mediaIds &&
        post.media.mediaIds.length > 0 &&
        mediaContent?.[post.id]
      ) {
        try {
          const mediaPromises = mediaContent[post.id].map(
            async (mediaItem: string, index: number) => {
              try {
                const uploadedMediaId = await uploadTwitterMedia(
                  v1Client,
                  mediaItem
                );

                // Add alt text/description if available
                if (post.media?.mediaIds && post.media.mediaIds[index]) {
                  const mediaId = post.media.mediaIds[index];
                  if (
                    post.media.descriptions &&
                    post.media.descriptions[mediaId]
                  ) {
                    await v1Client.v1.createMediaMetadata(uploadedMediaId, {
                      alt_text: { text: post.media.descriptions[mediaId] },
                    });
                  }
                }

                return uploadedMediaId;
              } catch (mediaError) {
                console.error("Error uploading media:", mediaError);
                return null;
              }
            }
          );

          const results = await Promise.all(mediaPromises);
          mediaIds = results.filter((id) => id !== null) as string[];
        } catch (mediaError) {
          console.error(
            "Error processing media for post:",
            post.id,
            mediaError
          );
          // Continue without media rather than failing the entire thread
        }
      }

      // Prepare tagged users
      const taggedUserIds: string[] = [];
      if (post.media?.taggedUsers) {
        for (const mediaId of Object.keys(post.media.taggedUsers)) {
          if (post.media.taggedUsers[mediaId]) {
            const userIds = post.media.taggedUsers[mediaId].map(
              (user: any) => user.id
            );
            taggedUserIds.push(
              ...userIds,
              "1882402746810478592" // Harmonia for retweet
            );
          }
        }
      }

      try {
        // Post tweet using v2 client
        const tweetOptions: any = {
          text: post.content,
        };

        // Add media if available
        if (mediaIds.length > 0) {
          tweetOptions.media = {
            media_ids: getMediaIdsTuple(mediaIds.slice(0, 4))?.media_ids,
          };

          if (taggedUserIds.length > 0) {
            tweetOptions.media.tagged_user_ids = taggedUserIds;
          }
        }

        // Add reply information for thread continuation
        if (previousTweetId) {
          tweetOptions.reply = {
            in_reply_to_tweet_id: previousTweetId,
          };
        }

        const postedTweet = await v2Client.v2.tweet(tweetOptions);

        previousTweetId = postedTweet.data.id;
        twitterIds.push(postedTweet.data.id);
        postedTweets.push(postedTweet);
      } catch (tweetError: any) {
        console.error("Error posting tweet:", tweetError);

        // If there are already posted tweets, try to clean them up
        if (twitterIds.length > 0) {
          console.log(
            "Attempting to delete already posted tweets due to failure"
          );

          // Try to delete in reverse order
          for (let i = twitterIds.length - 1; i >= 0; i--) {
            try {
              await v2Client.v2.deleteTweet(twitterIds[i]);
              console.log(`Deleted tweet: ${twitterIds[i]}`);
            } catch (deleteError) {
              console.error(
                `Failed to delete tweet ${twitterIds[i]}:`,
                deleteError
              );
            }
          }
        }

        // Return specific error based on the type
        if (tweetError.code === 401) {
          return NextResponse.json(
            {
              error:
                "Twitter authentication expired. Please reconnect your account.",
            },
            { status: 401 }
          );
        }

        throw tweetError;
      }
    }

    // 6. Log the published content for analytics/tracking
    try {
      // Update content status to published in your database if needed
      // This depends on your content management system
      console.log(
        `Successfully published ${postedTweets.length} tweets for content: ${content.id}`
      );
    } catch (logError) {
      console.error("Error logging published content:", logError);
      // Don't fail the request if logging fails
    }

    return NextResponse.json({
      success: true,
      tweets: postedTweets,
      count: postedTweets.length,
      twitterIds: twitterIds,
      publishedBy: {
        socialAccountId: publishingTwitterAccount.id,
        username: publishingTwitterAccount.username,
        displayName: publishingTwitterAccount.displayName,
      },
    });
  } catch (error: any) {
    console.error("Error posting to Twitter:", error);

    // Provide helpful error messages
    let errorMessage = "Failed to post to Twitter";
    let statusCode = 500;

    if (
      error.message?.includes("token") ||
      error.message?.includes("authentication")
    ) {
      errorMessage =
        "Twitter authentication issue. Please reconnect your account.";
      statusCode = 401;
    } else if (
      error.code === 429 ||
      error.data?.errors?.some((e: any) => e.code === 88)
    ) {
      errorMessage = "Twitter rate limit exceeded. Please try again later.";
      statusCode = 429;
    } else if (error.data?.errors) {
      const twitterErrors = error.data.errors
        .map((e: any) => e.message)
        .join(", ");
      errorMessage = `Twitter API error: ${twitterErrors}`;
    }

    return NextResponse.json({ error: errorMessage }, { status: statusCode });
  }
}
