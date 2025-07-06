// // // // https://claude.ai/chat/a52de07f-0212-47d6-afca-b6cc1fd37e6e
// // Update to app/api/twitter/post/route.ts
// import { getSession } from "@/lib/session";
// import {
//   getTwitterClient,
//   uploadTwitterMedia,
//   getMediaIdsTuple,
// } from "@/lib/twitter";
// import { TweetMedia } from "@/types/tweet";
// import { NextRequest, NextResponse } from "next/server";
// import {  publishedContentService } from "@/lib/services";

// interface TweetData {
//   content: string;
//   mediaContent?: string[];
//   media: TweetMedia;
// }

// export async function POST(request: NextRequest) {
//   try {
//     // Get auth tokens from session
//     const session = await getSession(request);
//     const sessionData = session.get("twitter_session");

//     if (!sessionData) {
//       return NextResponse.json(
//         { error: "Not authenticated with Twitter" },
//         { status: 401 }
//       );
//     }

//     // Parse session data to check validity
//     let parsedSession;
//     try {
//       parsedSession = JSON.parse(sessionData);
//       if (!parsedSession.tokens || !parsedSession.userData) {
//         return NextResponse.json(
//           { error: "Invalid session data. Please log in again." },
//           { status: 401 }
//         );
//       }

//       // Check database for fresh tokens
//       const dbTokens = await userTokensService.getUserTokens(
//         parsedSession.userData.id
//       );

//       if (!dbTokens) {
//         return NextResponse.json(
//           { error: "Twitter authentication expired. Please log in again." },
//           { status: 401 }
//         );
//       }
//     } catch (parseError) {
//       console.error("Error parsing session data:", parseError);
//       return NextResponse.json(
//         { error: "Invalid session format. Please log in again." },
//         { status: 401 }
//       );
//     }

//     // Can be a single tweet or array of tweets for thread
//     const data = await request.json();
//     const userId = parsedSession.userData.id;

//     console.log(data)

//     // Extract source ID and type from the data
//     const sourceId = data.data.id;
//     const contentType = data.type;
//     const teamId = data.data.teamId || null;

//     console.log(" i'm inside posting routes");

//     console.log(" we got here lol");

//     // Prepare tweets array
//     const tweets: TweetData[] = Array.isArray(data.data)
//       ? data.data
//       : [data.data];

//     try {
//       // Initialize Twitter clients
//       const { v1Client, v2Client } = await getTwitterClient(
//         sessionData,
//         request
//       );

//       let previousTweetId: string | undefined;
//       const postedTweets = [];
//       const twitterIds: string[] = [];

//       // Post tweets sequentially
//       for (const tweet of tweets) {
//         let mediaIds: string[] = [];

//         // Upload media if present using v1 client
//         if (tweet.mediaContent && tweet.mediaContent.length > 0) {
//           const mediaPromises = tweet.mediaContent.map(
//             async (mediaItem: string, index: number) => {
//               try {
//                 const uploadedMediaId = await uploadTwitterMedia(
//                   v1Client,
//                   mediaItem
//                 );

//                 // Add alt text/description if available
//                 if (tweet.media?.mediaIds && tweet.media.mediaIds[index]) {
//                   const mediaId = tweet.media.mediaIds[index];
//                   if (
//                     tweet.media.descriptions &&
//                     tweet.media.descriptions[mediaId]
//                   ) {
//                     await v1Client.v1.createMediaMetadata(uploadedMediaId, {
//                       alt_text: { text: tweet.media.descriptions[mediaId] },
//                     });
//                   }
//                 }

//                 return uploadedMediaId;
//               } catch (mediaError) {
//                 console.error("Error uploading media:", mediaError);
//                 // Return null for failed uploads
//                 return null;
//               }
//             }
//           );

//           // Await all media uploads
//           const results = await Promise.all(mediaPromises);

//           // Filter out failed uploads
//           mediaIds = results.filter((id) => id !== null) as string[];
//         }

//         // Prepare tagged users for the media
//         const taggedUserIds: string[] = [];
//         if (tweet.media?.mediaIds && tweet.media.taggedUsers) {
//           // Collect all unique user IDs from tagged users across all media
//           for (const mediaId of tweet.media.mediaIds) {
//             if (tweet.media.taggedUsers[mediaId]) {
//               const userIds = tweet.media.taggedUsers[mediaId].map(
//                 (user) => user.id
//               );
//               taggedUserIds.push(...userIds, "1882402746810478592");
//             }
//           }
//         }

//         try {
//           // Post tweet using v2 client with media and tagged users
//           const postedTweet = await v2Client.v2.tweet(tweet.content, {
//             media:
//               mediaIds.length > 0
//                 ? {
//                     media_ids: getMediaIdsTuple(mediaIds.slice(0, 4))
//                       ?.media_ids,
//                     tagged_user_ids:
//                       taggedUserIds.length > 0 ? taggedUserIds : undefined,
//                   }
//                 : undefined,
//             reply: previousTweetId
//               ? {
//                   in_reply_to_tweet_id: previousTweetId,
//                 }
//               : undefined,
//           });

//           previousTweetId = postedTweet.data.id;
//           twitterIds.push(postedTweet.data.id);
//           postedTweets.push(postedTweet);
//         } catch (tweetError) {
//           console.error("Error posting tweet:", tweetError);

//           // If there are already posted tweets in this thread, try to delete them
//           if (twitterIds.length > 0) {
//             try {
//               console.log(
//                 "Attempting to delete already posted tweets in failed thread"
//               );

//               // Try to delete each already posted tweet in reverse order
//               for (let i = twitterIds.length - 1; i >= 0; i--) {
//                 try {
//                   await v2Client.v2.deleteTweet(twitterIds[i]);
//                   console.log(`Successfully deleted tweet: ${twitterIds[i]}`);
//                 } catch (deleteError) {
//                   console.error(
//                     `Failed to delete tweet ${twitterIds[i]}:`,
//                     deleteError
//                   );
//                   // Continue trying to delete others even if one fails
//                 }
//               }
//             } catch (cleanupError) {
//               console.error("Error during tweet cleanup:", cleanupError);
//             }
//           }

//           // Throw the original error to stop the process
//           throw tweetError;
//         }
//       }

//       // Log the published content
//       try {
//         if (contentType === "tweet") {
//           await publishedContentService.logPublishedTweet(
//             sourceId,
//             userId,
//             twitterIds[0],
//             teamId
//           );
//         } else {
//           await publishedContentService.logPublishedThread(
//             sourceId,
//             userId,
//             twitterIds,
//             tweets.length,
//             teamId
//           );
//         }
//       } catch (logError) {
//         console.error("Error logging published content:", logError);
//         // Continue even if logging fails
//       }

//       return NextResponse.json({
//         success: true,
//         tweets: postedTweets,
//         count: postedTweets.length,
//         twitterIds: twitterIds,
//       });
//     } catch (apiError: any) {
//       // Handle specific Twitter API errors
//       if (apiError.code === 401 || apiError.data?.error === "invalid_request") {
//         // Token is invalid or expired
//         return NextResponse.json(
//           { error: "Twitter authentication expired. Please log in again." },
//           { status: 401 }
//         );
//       }

//       throw apiError; // Let the general error handler catch other errors
//     }
//   } catch (error: any) {
//     console.error("Error posting to Twitter:", error);

//     // Provide helpful error messages based on the error type
//     let errorMessage = "Failed to post to Twitter";
//     let statusCode = 500;

//     if (
//       error.message?.includes("token") ||
//       error.message?.includes("authentication")
//     ) {
//       errorMessage = "Twitter authentication issue. Please log in again.";
//       statusCode = 401;
//     } else if (
//       error.code === 429 ||
//       (error.data &&
//         error.data.errors &&
//         error.data.errors.some((e: any) => e.code === 88))
//     ) {
//       errorMessage = "Twitter rate limit exceeded. Please try again later.";
//       statusCode = 429;
//     } else if (error.data && error.data.errors) {
//       // Extract specific error message from Twitter API
//       const twitterErrors = error.data.errors
//         .map((e: any) => e.message)
//         .join(", ");
//       errorMessage = `Twitter API error: ${twitterErrors}`;
//     }

//     return NextResponse.json({ error: errorMessage }, { status: statusCode });
//   }
// }

// app/api/twitter/post/route.ts
import { getSession } from "@/lib/session";
import {
  getTwitterClient,
  uploadTwitterMedia,
  getMediaIdsTuple,
} from "@/lib/twitter";
import { NextRequest, NextResponse } from "next/server";
import { getDefaultSocialAccount } from "@/lib/social-accounts";
// import { TweetMedia } from "@/types/tweet";

interface TweetData {
  content: string;
  mediaContent?: string[];
  media: TweetMedia;
}

export async function POST(request: NextRequest) {
  try {
    // Get auth tokens from session
    const session = await getSession(request);
    const sessionData = session.get("twitter_session");

    if (!sessionData) {
      return NextResponse.json(
        { error: "Not authenticated with Twitter" },
        { status: 401 }
      );
    }

    // Parse session data to check validity
    try {
      const parsedSession = JSON.parse(sessionData);
      if (!parsedSession.tokens || !parsedSession.userData) {
        return NextResponse.json(
          { error: "Invalid session data. Please log in again." },
          { status: 401 }
        );
      }

      // Check database for fresh tokens
      const dbTokens = await getDefaultSocialAccount(
        parsedSession.userData.id,
        "twitter"
      );
      if (!dbTokens) {
        return NextResponse.json(
          { error: "Twitter authentication expired. Please log in again." },
          { status: 401 }
        );
      }
    } catch (parseError) {
      console.error("Error parsing session data:", parseError);
      return NextResponse.json(
        { error: "Invalid session format. Please log in again." },
        { status: 401 }
      );
    }

    // Can be a single tweet or array of tweets for thread
    const data = await request.json();
    const tweets: TweetData[] = Array.isArray(data) ? data : [data];

    try {
      // Initialize Twitter clients
      const { v1Client, v2Client } = await getTwitterClient(
        sessionData,
        request
      );

      let previousTweetId: string | undefined;
      const postedTweets = [];

      // Post tweets sequentially
      for (const tweet of tweets) {
        let mediaIds: string[] = [];

        // Upload media if present using v1 client
        if (tweet.mediaContent && tweet.mediaContent.length > 0) {
          // Upload each media item
          const mediaPromises = tweet.mediaContent.map(
            async (mediaItem: string, index: number) => {
              try {
                const uploadedMediaId = await uploadTwitterMedia(
                  v1Client,
                  mediaItem
                );

                // Add alt text/description if available
                if (tweet.media?.mediaIds && tweet.media.mediaIds[index]) {
                  const mediaId = tweet.media.mediaIds[index];
                  if (
                    tweet.media.descriptions &&
                    tweet.media.descriptions[mediaId]
                  ) {
                    await v1Client.v1.createMediaMetadata(uploadedMediaId, {
                      alt_text: { text: tweet.media.descriptions[mediaId] },
                    });
                  }
                }

                return uploadedMediaId;
              } catch (mediaError) {
                console.error("Error uploading media:", mediaError);
                // Return null for failed uploads
                return null;
              }
            }
          );

          // Await all media uploads
          const results = await Promise.all(mediaPromises);

          // Filter out failed uploads
          mediaIds = results.filter((id) => id !== null) as string[];
        }

        // Prepare tagged users for the media
        const taggedUserIds: string[] = [];
        if (tweet.media?.mediaIds && tweet.media.taggedUsers) {
          // Collect all unique user IDs from tagged users across all media
          for (const mediaId of tweet.media.mediaIds) {
            if (tweet.media.taggedUsers[mediaId]) {
              const userIds = tweet.media.taggedUsers[mediaId].map(
                (user) => user.id
              );
              taggedUserIds.push(...userIds, "1882402746810478592");
            }
          }
        }

        try {
          // Post tweet using v2 client with media and tagged users
          const postedTweet = await v2Client.v2.tweet(tweet.content, {
            media:
              mediaIds.length > 0
                ? {
                    media_ids: getMediaIdsTuple(mediaIds.slice(0, 4))
                      ?.media_ids,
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

          previousTweetId = postedTweet.data.id;
          postedTweets.push(postedTweet);
        } catch (tweetError) {
          console.error("Error posting tweet:", tweetError);
          // If this is the first tweet and it fails, we can't continue the thread
          if (postedTweets.length === 0) {
            throw tweetError;
          }
          // For other tweets in thread, we continue with the rest
        }
      }

      return NextResponse.json({
        success: true,
        tweets: postedTweets,
        count: postedTweets.length,
      });
    } catch (apiError: any) {
      // Handle specific Twitter API errors
      if (apiError.code === 401 || apiError.data?.error === "invalid_request") {
        // Token is invalid or expired
        return NextResponse.json(
          { error: "Twitter authentication expired. Please log in again." },
          { status: 401 }
        );
      }

      throw apiError; // Let the general error handler catch other errors
    }
  } catch (error: any) {
    console.error("Error posting to Twitter:", error);

    // Provide helpful error messages based on the error type
    let errorMessage = "Failed to post to Twitter";
    let statusCode = 500;

    if (
      error.message?.includes("token") ||
      error.message?.includes("authentication")
    ) {
      errorMessage = "Twitter authentication issue. Please log in again.";
      statusCode = 401;
    } else if (
      error.code === 429 ||
      (error.data &&
        error.data.errors &&
        error.data.errors.some((e: any) => e.code === 88))
    ) {
      errorMessage = "Twitter rate limit exceeded. Please try again later.";
      statusCode = 429;
    } else if (error.data && error.data.errors) {
      // Extract specific error message from Twitter API
      const twitterErrors = error.data.errors
        .map((e: any) => e.message)
        .join(", ");
      errorMessage = `Twitter API error: ${twitterErrors}`;
    }

    return NextResponse.json({ error: errorMessage }, { status: statusCode });
  }
}
