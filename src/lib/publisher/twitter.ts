// Update to /lib/publisher/twitter.ts
import { ScheduledTweet, ScheduledThread, TokenData } from "../db/schema";
import { TwitterApi } from "twitter-api-v2";
import { publishedContentService } from "../db/services";
import { getMediaIdsTuple } from "../twitter";
import { fileStorage } from "../storage";
import {
  updateSocialAccountTokens,
  getDefaultSocialAccount,
} from "../social-accounts";

import { Content, ContentPost } from "@/types/drafts";
import { prismaDb } from "../db/prisma_service";

/**
 * Converts a Content object and user/account info into an array of ScheduledTweet and a ScheduledThread.
 * This is used to bridge the Content model to the Twitter publisher logic.
 */
export async function contentToScheduledThread(
  content: Content,
  user: any
): Promise<{ thread: ScheduledThread; tweets: ScheduledTweet[] }> {
  // 1. Determine the publishing Twitter account (same logic as before)
  let publishingTwitterAccount: any;
  if (content.teamId) {
    const userSocialAccounts = await prismaDb.social_accounts.findMany({
      where: {
        userId: user.user.id,
        isActive: true,
        provider: { not: "google" },
      },
      select: { id: true },
    });
    if (userSocialAccounts.length === 0) {
      throw new Error(
        "No social accounts found. Please connect a social account."
      );
    }
    const teamMemberships = await prismaDb.team_members.findMany({
      where: {
        teamId: content.teamId,
        socialAccountId: { in: userSocialAccounts.map((sa: any) => sa.id) },
      },
      include: {
        team: { include: { owner: true } },
      },
    });
    if (teamMemberships.length === 0) {
      throw new Error("You don't have access to this team.");
    }
    const hasPublishPermission = teamMemberships.some((membership: any) => {
      const roleHierarchy: { [key: string]: number } = {
        owner: 7,
        manager: 6,
        admin: 5,
        editor: 4,
        reviewer: 3,
        creator: 2,
        viewer: 1,
      };
      return (
        roleHierarchy[membership.role] >= roleHierarchy.creator ||
        membership.canPublishDirectly
      );
    });
    if (!hasPublishPermission) {
      throw new Error(
        "You don't have permission to publish content for this team."
      );
    }
    const team = teamMemberships[0].team;
    if (!team.owner || team.owner.provider !== "twitter") {
      throw new Error("Team owner doesn't have a Twitter account connected.");
    }
    publishingTwitterAccount = team.owner;
  } else {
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
        throw new Error(
          "Specified Twitter account not found or access denied."
        );
      }
      publishingTwitterAccount = specifiedAccount;
    } else {
      const defaultAccount = await prismaDb.social_accounts.findFirst({
        where: {
          userId: user.user.id,
          provider: "twitter",
          isDefault: true,
          isActive: true,
        },
      });
      if (!defaultAccount) {
        throw new Error(
          "No default Twitter account found. Please connect Twitter."
        );
      }
      publishingTwitterAccount = defaultAccount;
    }
  }

  // 2. Prepare userTokens for publishing
  const userTokens = {
    userId: publishingTwitterAccount.userId,
    accessToken: publishingTwitterAccount.accessToken,
    refreshToken: publishingTwitterAccount.refreshToken,
    expiresAt: publishingTwitterAccount.expiresAt,
    username: publishingTwitterAccount.username,
    name: publishingTwitterAccount.displayName,
    profileImageUrl: publishingTwitterAccount.profileImageUrl,
    subscriptionType: publishingTwitterAccount.subscriptionType || "standard",
  };

  // 3. Map ContentPost[] to ScheduledTweet[]
  const posts = (content.posts.twitter as ContentPost[]).sort(
    (a, b) => a.position - b.position
  );
  const now = new Date().toISOString();
  const tweets: ScheduledTweet[] = posts.map((post, idx) => ({
    id: post.id,
    content: post.content,
    media: post.media
      ? {
          mediaIds: post.media.mediaIds || [],
          taggedUsers: post.media.taggedUsers,
          descriptions: post.media.descriptions,
        }
      : undefined,
    scheduledFor: content.scheduledFor?.toISOString?.() || now,
    threadId: content.id,
    position: post.position,
    status: "scheduled",
    createdAt: now,
    userId: publishingTwitterAccount.userId,
    teamId: content.teamId,
    userTokens,
    slotId: content.slotId,
  }));

  // 4. Build ScheduledThread
  const thread: ScheduledThread = {
    id: content.id,
    tweetIds: tweets.map((t) => t.id),
    scheduledFor: content.scheduledFor?.toISOString?.() || now,
    status: "scheduled",
    createdAt: now,
    userId: publishingTwitterAccount.userId,
    teamId: content.teamId,
    userTokens,
    slotId: content.slotId,
  };

  return { thread, tweets };
}

export async function refreshTokenIfNeeded(
  userTokens: TokenData
): Promise<string> {
  const now = Date.now();
  const expiresAt = new Date(userTokens.expiresAt).getTime();

  // If token expires within 5 minutes, refresh it
  if (expiresAt - now < 5 * 60 * 1000) {
    const client = new TwitterApi({
      clientId: process.env.TWITTER_CLIENT_ID!,
      clientSecret: process.env.TWITTER_CLIENT_SECRET!,
    });

    const { accessToken, refreshToken, expiresIn } =
      await client.refreshOAuth2Token(userTokens.refreshToken);

    // Get the Twitter social account to update tokens
    const twitterAccount = await getDefaultSocialAccount(
      userTokens.userId,
      "twitter"
    );
    if (twitterAccount) {
      await updateSocialAccountTokens(twitterAccount.id, {
        accessToken,
        refreshToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
      });
    }

    return accessToken;
  }

  return userTokens.accessToken;
}

export async function getTwitterClient(
  userTokens: TokenData
): Promise<TwitterApi> {
  try {
    const accessToken = await refreshTokenIfNeeded(userTokens);
    return new TwitterApi(accessToken);
  } catch (error) {
    console.error("Error creating Twitter client:", error);
    throw error;
  }
}

export async function publishTweet(tweet: ScheduledTweet) {
  try {
    if (!tweet.userTokens) {
      throw new Error("No user tokens found for tweet");
    }

    const client = await getTwitterClient(tweet.userTokens);
    const v2Client = client.v2;

    // Upload media if present
    let mediaIds: string[] = [];
    if (tweet.media && tweet.media.mediaIds.length > 0) {
      mediaIds = await Promise.all(
        tweet.media.mediaIds.map(async (mediaId) => {
          // Get media from fileStorage instead of IndexedDB
          const mediaBuffer = await fileStorage.getFile(tweet.userId, mediaId);

          // Determine media type from file extension or stored metadata
          const fileExtension = mediaId.split(".").pop()?.toLowerCase() || "";
          const mimeType = getMimeType(fileExtension);

          // Upload to Twitter
          const mediaResponse = await client.v1.uploadMedia(mediaBuffer, {
            mimeType: mimeType,
          });

          // Add alt text if available
          if (tweet.media?.descriptions?.[mediaId]) {
            await client.v1.createMediaMetadata(mediaResponse, {
              alt_text: { text: tweet.media.descriptions[mediaId] },
            });
          }

          return mediaResponse;
        })
      );
    }

    // Prepare tagged users if available
    const taggedUserIds: string[] = [];
    if (tweet.media?.mediaIds && tweet.media.taggedUsers) {
      // Collect all unique user IDs from tagged users across all media
      for (const mediaId of tweet.media.mediaIds) {
        if (tweet.media.taggedUsers[mediaId]) {
          const userIds = tweet.media.taggedUsers[mediaId].map(
            (user) => user.id
          );
          taggedUserIds.push(...userIds);
        }
      }
    }

    // Post tweet
    const response = await v2Client.tweet(tweet.content, {
      media:
        mediaIds.length > 0
          ? {
              media_ids: getMediaIdsTuple(mediaIds.slice(0, 4))?.media_ids,
              tagged_user_ids:
                taggedUserIds.length > 0 ? taggedUserIds : undefined,
            }
          : undefined,
    });

    // // Log the published tweet
    // try {
    //   await publishedContentService.logPublishedTweet(
    //     tweet.id,
    //     tweet.userId,
    //     response.data.id,
    //     tweet.teamId
    //   );
    // } catch (logError) {
    //   console.error("Error logging published tweet:", logError);
    //   // Continue with the function even if logging fails
    // }

    return response;
  } catch (error) {
    console.error("Error publishing tweet:", error);
    throw error;
  }
}

export async function publishThread(
  thread: ScheduledThread,
  tweets: ScheduledTweet[]
) {
  try {
    if (!thread.userTokens) {
      throw new Error("No user tokens found for thread");
    }

    const client = await getTwitterClient(thread.userTokens);
    const v2Client = client.v2;
    let previousTweetId: string | undefined;
    const responses = [];
    const publishedTwitterIds: string[] = [];

    // Post tweets sequentially
    for (let i = 0; i < tweets.length; i++) {
      const tweet = tweets[i];
      try {
        // Upload media if present
        let mediaIds: string[] = [];
        if (tweet.media && tweet.media.mediaIds.length > 0) {
          mediaIds = await Promise.all(
            tweet.media.mediaIds.map(async (mediaId) => {
              // Get media from fileStorage instead of IndexedDB
              const mediaBuffer = await fileStorage.getFile(
                tweet.userId,
                mediaId
              );

              // Determine media type from file extension or stored metadata
              const fileExtension =
                mediaId.split(".").pop()?.toLowerCase() || "";
              const mimeType = getMimeType(fileExtension);

              // Upload to Twitter
              const mediaResponse = await client.v1.uploadMedia(mediaBuffer, {
                mimeType: mimeType,
              });

              // Add alt text if available
              if (tweet.media?.descriptions?.[mediaId]) {
                await client.v1.createMediaMetadata(mediaResponse, {
                  alt_text: { text: tweet.media.descriptions[mediaId] },
                });
              }

              return mediaResponse;
            })
          );
        }

        // Prepare tagged users if available
        const taggedUserIds: string[] = [];
        if (tweet.media?.mediaIds && tweet.media.taggedUsers) {
          // Collect all unique user IDs from tagged users across all media
          for (const mediaId of tweet.media.mediaIds) {
            if (tweet.media.taggedUsers[mediaId]) {
              const userIds = tweet.media.taggedUsers[mediaId].map(
                (user) => user.id
              );
              taggedUserIds.push(...userIds);
            }
          }
        }

        // Post tweet
        const response = await v2Client.tweet(tweet.content, {
          media:
            mediaIds.length > 0
              ? {
                  media_ids: getMediaIdsTuple(mediaIds.slice(0, 4))?.media_ids,
                  tagged_user_ids:
                    taggedUserIds.length > 0 ? taggedUserIds : undefined,
                }
              : undefined,
          reply: previousTweetId
            ? {
                in_reply_to_tweet_id: previousTweetId,
              }
            : undefined,
        });

        previousTweetId = response.data.id;
        responses.push(response);
        publishedTwitterIds.push(response.data.id);
      } catch (tweetError) {
        console.error(`Error posting tweet ${i + 1} in thread:`, tweetError);

        // If we've already posted some tweets, try to delete them
        if (publishedTwitterIds.length > 0) {
          console.log("Attempting to clean up partial thread posts...");

          // Delete in reverse order to maintain Twitter's reply chain integrity
          for (let j = publishedTwitterIds.length - 1; j >= 0; j--) {
            try {
              await v2Client.deleteTweet(publishedTwitterIds[j]);
              console.log(
                `Successfully deleted tweet ${publishedTwitterIds[j]}`
              );
            } catch (deleteError) {
              console.error(
                `Failed to delete tweet ${publishedTwitterIds[j]}:`,
                deleteError
              );
              // Continue trying to delete other tweets
            }
          }
        }

        // Throw original error to indicate thread posting failed
        throw new Error(
          `Failed to post tweet ${i + 1} in thread: ${(tweetError as Error).message}`
        );
      }
    }

    // // All tweets posted successfully - log the published thread
    // try {
    //   await publishedContentService.logPublishedThread(
    //     thread.id,
    //     thread.userId,
    //     publishedTwitterIds,
    //     tweets.length,
    //     thread.teamId
    //   );
    // } catch (logError) {
    //   console.error("Error logging published thread:", logError);
    //   // Continue with the function even if logging fails
    // }

    return responses;
  } catch (error) {
    console.error("Error publishing thread:", error);
    throw error;
  }
}

// Helper function to determine MIME type from file extension
function getMimeType(extension: string): string {
  switch (extension) {
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "gif":
      return "image/gif";
    case "webp":
      return "image/webp";
    case "mp4":
      return "video/mp4";
    case "mov":
      return "video/quicktime";
    default:
      return "application/octet-stream";
  }
}

// Publish a single post from a staggered thread
export async function publishSinglePost(
  postContent: string,
  socialAccount: any,
  replyToTweetId?: string,
  mediaIds: string[] = []
): Promise<any> {
  try {
    const userTokens = {
      userId: socialAccount.userId,
      accessToken: socialAccount.accessToken,
      refreshToken: socialAccount.refreshToken,
      expiresAt: socialAccount.expiresAt,
    };

    const client = await getTwitterClient(userTokens);
    const v2Client = client.v2;

    // Post single tweet/post
    const response = await v2Client.tweet(postContent, {
      reply: replyToTweetId
        ? { in_reply_to_tweet_id: replyToTweetId }
        : undefined,
      media:
        mediaIds.length > 0
          ? {
              media_ids: getMediaIdsTuple(mediaIds.slice(0, 4))?.media_ids,
            }
          : undefined,
    });

    return response;
  } catch (error) {
    console.error("Error publishing single post:", error);
    throw error;
  }
}
