// Update to /lib/twitter/publisher.ts
import { ScheduledTweet, ScheduledThread, TokenData } from "../db/schema";
import { TwitterApi } from "twitter-api-v2";
import { userTokensService, publishedContentService } from "../db/services";
import { getMediaIdsTuple } from "../twitter";
import { fileStorage } from "../storage";

export async function refreshTokenIfNeeded(
  userTokens: TokenData
): Promise<string> {
  const now = Date.now();
  const tokenExpiresAt = new Date(userTokens.expiresAt).getTime();

  // If token expires in less than 5 minutes, refresh it
  if (tokenExpiresAt - now < 5 * 60 * 1000) {
    const client = new TwitterApi({
      clientId: process.env.TWITTER_CLIENT_ID!,
      clientSecret: process.env.TWITTER_CLIENT_SECRET!,
    });

    try {
      const { accessToken, refreshToken, expiresIn } =
        await client.refreshOAuth2Token(userTokens.refreshToken);

      if (!refreshToken) {
        throw new Error("No refresh token returned from Twitter API");
      }

      // Update tokens in database (accessToken, refreshToken, expiresAt)
      await userTokensService.refreshUserTokens({
        userId: userTokens.userId,
        accessToken,
        refreshToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
      });

      return accessToken;
    } catch (error) {
      console.error("Error refreshing token:", error);
      throw error;
    }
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

    // Log the published tweet
    try {
      await publishedContentService.logPublishedTweet(
        tweet.id,
        tweet.userId,
        response.data.id,
        tweet.teamId
      );
    } catch (logError) {
      console.error("Error logging published tweet:", logError);
      // Continue with the function even if logging fails
    }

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

    // All tweets posted successfully - log the published thread
    try {
      await publishedContentService.logPublishedThread(
        thread.id,
        thread.userId,
        publishedTwitterIds,
        tweets.length,
        thread.teamId
      );
    } catch (logError) {
      console.error("Error logging published thread:", logError);
      // Continue with the function even if logging fails
    }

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
