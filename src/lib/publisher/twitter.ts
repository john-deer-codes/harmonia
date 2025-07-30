// Update to /lib/publisher/twitter.ts
import { ScheduledTweet, ScheduledThread, TokenData } from "../db/schema";
import { TwitterApi } from "twitter-api-v2";
import { publishedContentService } from "../db/services";
import { getMediaIdsTuple } from "../twitter";
import {
  updateSocialAccountTokens,
  getDefaultSocialAccount,
} from "../social-accounts";

import { Content, ContentPost } from "@/types/drafts";
import { prismaDb } from "../db/prisma_service";
import { storage } from "../storage/fileStorage";
import { StandardizedPublishResult } from "@/types/publishing";

/**
 * Converts a Content object and user/account info into an array of ScheduledTweet and a ScheduledThread.
 * This is used to bridge the Content model to the Twitter publisher logic.
 */
export async function contentToScheduledThread(
  content: Content,
  userTokens: TokenData
): Promise<{ thread: ScheduledThread; tweets: ScheduledTweet[] }> {
  // Use the provided userTokens directly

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
    userId: userTokens.userId,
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
    userId: userTokens.userId,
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

  // console.log("🔍 Token refresh debug:", {
  //   hasAccessToken: !!userTokens.accessToken,
  //   hasRefreshToken: !!userTokens.refreshToken,
  //   expiresAt: userTokens.expiresAt,
  //   expiresInMinutes: Math.floor((expiresAt - now) / (60 * 1000)),
  //   needsRefresh: expiresAt - now < 5 * 60 * 1000,
  // });

  // If token expires within 5 minutes, refresh it
  if (expiresAt - now < 5 * 60 * 1000) {
    if (!userTokens.refreshToken) {
      console.log("⚠️ No refresh token available, using current access token");
      return userTokens.accessToken;
    }

    try {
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
    } catch (refreshError) {
      console.error("Error refreshing Twitter token:");
      console.dir(refreshError, { depth: null });
      console.log("⚠️ Using current access token despite refresh failure");
      return userTokens.accessToken;
    }
  }

  return userTokens.accessToken;
}

export async function getTwitterClient(
  userTokens: TokenData
): Promise<TwitterApi> {
  try {
    const accessToken = await refreshTokenIfNeeded(userTokens);
    // console.log("🔍 Twitter auth debug:", {
    //   hasAccessToken: !!accessToken,
    //   tokenLength: accessToken?.length || 0,
    // });
    return new TwitterApi(accessToken);
  } catch (error) {
    console.error("Error creating Twitter client:", error);
    throw error;
  }
}

export async function publishTweet(
  tweet: ScheduledTweet
): Promise<StandardizedPublishResult> {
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
          const mediaBuffer = await storage.getFile(tweet.userId, mediaId);

          // Determine media type from file extension or stored metadata
          const fileExtension = mediaId.split(".").pop()?.toLowerCase() || "";
          const mimeType = getMimeType(fileExtension);

          // Upload to Twitter using v2 API
          const mediaResponse = await client.v2.uploadMedia(
            mediaBuffer as Buffer,
            {
              media_type: mimeType as any,
            }
          );

          // Add alt text if available
          if (tweet.media?.descriptions?.[mediaId]) {
            await client.v2.createMediaMetadata(mediaResponse, {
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

    return {
      success: true,
      postIds: [response.data.id],
    };
  } catch (error) {
    console.error("Error publishing tweet:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unknown Twitter publishing error",
    };
  }
}

export async function publishThread(
  thread: ScheduledThread,
  tweets: ScheduledTweet[],
  mediaContent?: { [postId: string]: string[] }
): Promise<StandardizedPublishResult> {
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
          // Get media data from mediaContent instead of fileStorage
          const mediaData = mediaContent?.[tweet.id] || [];

          if (mediaData.length === 0) {
            console.log(`⚠️ No media data found for tweet: ${tweet.id}`);
          } else {
            // console.log(`🔍 Twitter media upload debug:`, {
            //   tweetId: tweet.id,
            //   mediaDataLength: mediaData.length,
            //   mediaIds: tweet.media.mediaIds,
            // });

            mediaIds = await Promise.all(
              tweet.media.mediaIds.map(async (mediaId, index) => {
                const mediaDataItem = mediaData[index];
                if (!mediaDataItem) {
                  throw new Error(
                    `No media data found for mediaId: ${mediaId}`
                  );
                }

                // console.log(`🔍 Processing media ${index + 1}:`, {
                //   mediaId,
                //   dataLength: mediaDataItem.length,
                //   startsWithData: mediaDataItem.startsWith("data:"),
                // });

                // Remove data URL prefix if present
                let cleanMediaData = mediaDataItem;
                if (mediaDataItem.startsWith("data:")) {
                  const commaIndex = mediaDataItem.indexOf(",");
                  if (commaIndex !== -1) {
                    cleanMediaData = mediaDataItem.substring(commaIndex + 1);
                    // console.log(
                    //   `🔍 Cleaned media data, removed data URL prefix`
                    // );
                  }
                }

                // Convert base64 to buffer
                const mediaBuffer = Buffer.from(cleanMediaData, "base64");
                // console.log(`🔍 Media buffer created:`, {
                //   bufferLength: mediaBuffer.length,
                //   bufferSizeKB: Math.round(mediaBuffer.length / 1024),
                // });

                // Determine media type from data URL or default to jpeg
                let mimeType = "image/jpeg";
                if (mediaDataItem.startsWith("data:")) {
                  const mimeMatch = mediaDataItem.match(/data:([^;]+);/);
                  if (mimeMatch) {
                    mimeType = mimeMatch[1];
                  }
                }
                // console.log(`🔍 Determined MIME type: ${mimeType}`);

                try {
                  // Upload to Twitter
                  // console.log(`🔍 Uploading media to Twitter...`);
                  // console.log(`🔍 Using client:`, {
                  //   hasClient: !!client,
                  //   hasV1: !!client.v1,
                  //   hasV2: !!client.v2,
                  // });

                  // Twitter API v2 media upload using the v2 endpoint
                  const mediaResponse = await client.v2.uploadMedia(
                    mediaBuffer as Buffer,
                    {
                      media_type: mimeType as any,
                    }
                  );
                  // console.log(`🔍 Media uploaded successfully:`, {
                  //   mediaId: mediaResponse,
                  // });

                  // Add alt text if available using v2 API
                  if (tweet.media?.descriptions?.[mediaId]) {
                    await client.v2.createMediaMetadata(mediaResponse, {
                      alt_text: { text: tweet.media.descriptions[mediaId] },
                    });
                    // console.log(`🔍 Alt text added for media`);
                  }

                  return mediaResponse;
                } catch (uploadError) {
                  console.error(`🔍 Media upload failed:`, uploadError);
                  console.dir(uploadError, { depth: null });

                  // Try to get more details about the error
                  if (
                    uploadError &&
                    typeof uploadError === "object" &&
                    "data" in uploadError
                  ) {
                    console.error(`🔍 Error data:`, uploadError.data);
                  }

                  throw uploadError;
                }
              })
            );
          }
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

        // Debug the tweet content and media
        // console.log("🔍 Twitter debug:", {
        //   content: tweet.content,
        //   contentLength: tweet.content.length,
        //   hasMedia: mediaIds.length > 0,
        //   mediaCount: mediaIds.length,
        //   hasReply: !!previousTweetId,
        //   replyToId: previousTweetId,
        // });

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

    return {
      success: true,
      postIds: publishedTwitterIds,
    };
  } catch (error) {
    console.error("Error publishing thread:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unknown Twitter publishing error",
    };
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
): Promise<StandardizedPublishResult> {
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

    return {
      success: true,
      postIds: [response.data.id],
    };
  } catch (error) {
    console.error("Error publishing single post:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unknown Twitter publishing error",
    };
  }
}
