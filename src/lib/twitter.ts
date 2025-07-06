// lib/twitter.ts
import { TwitterApi } from "twitter-api-v2";
import { getSession } from "./session";
import { NextRequest, NextResponse } from "next/server";
import {
  getDefaultSocialAccount,
  updateSocialAccountTokens,
} from "./social-accounts";

interface TwitterTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  // OAuth 1.0a tokens for media upload
  oauth1AccessToken?: string;
  oauth1AccessSecret?: string;
}

interface TwitterSessionData {
  tokens: TwitterTokens;
  userData: any;
}

export async function getTwitterClient(
  sessionData: string,
  req?: NextRequest
): Promise<{ v1Client: TwitterApi; v2Client: TwitterApi }> {
  try {
    // Parse session data
    const parsedSession = JSON.parse(sessionData);
    const { tokens, userData } = parsedSession as TwitterSessionData;

    // Check if the token needs refresh
    const now = Date.now();
    const tokenExpiresAt = new Date(tokens.expiresAt!).getTime();

    // If token is expired or will expire in less than 5 minutes, refresh it
    if (tokenExpiresAt - now < 5 * 60 * 1000) {
      // Try to refresh from database first
      const dbTokens = await getDefaultSocialAccount(userData.id, "twitter");

      if (dbTokens && new Date(dbTokens.expiresAt!).getTime() > now) {
        // Use the fresh tokens from database if they're valid
        const v2Client = new TwitterApi(dbTokens.accessToken);

        // Update session if request is provided
        if (req) {
          const session = await getSession(req);
          parsedSession.tokens.accessToken = dbTokens.accessToken;
          parsedSession.tokens.expiresAt = dbTokens.expiresAt!.getTime();
          await session.update(
            "twitter_session",
            JSON.stringify(parsedSession)
          );
        }

        // Use OAuth 1.0a for v1 endpoints if available
        let v1Client = v2Client;
        if (tokens.oauth1AccessToken && tokens.oauth1AccessSecret) {
          v1Client = new TwitterApi({
            appKey: process.env.TWITTER_API_KEY!,
            appSecret: process.env.TWITTER_API_SECRET!,
            accessToken: tokens.oauth1AccessToken,
            accessSecret: tokens.oauth1AccessSecret,
          });
        }

        return { v1Client, v2Client };
      } else {
        // Refresh the token using refresh token
        try {
          const client = new TwitterApi({
            clientId: process.env.TWITTER_CLIENT_ID!,
            clientSecret: process.env.TWITTER_CLIENT_SECRET!,
          });

          const { accessToken, refreshToken, expiresIn } =
            await client.refreshOAuth2Token(tokens.refreshToken!);

          // Update tokens in both session and database
          if (req) {
            const session = await getSession(req);
            parsedSession.tokens.accessToken = accessToken;
            parsedSession.tokens.refreshToken = refreshToken;
            parsedSession.tokens.expiresAt = Date.now() + expiresIn * 1000;
            await session.update(
              "twitter_session",
              JSON.stringify(parsedSession)
            );
          }

          if (!refreshToken) {
            throw Error("Error: Twitter Refresh token is undefined");
          }

          // Update social account tokens
          if (dbTokens) {
            await updateSocialAccountTokens(dbTokens.id, {
              accessToken,
              refreshToken,
              expiresAt: new Date(Date.now() + expiresIn * 1000),
            });
          }

          const v2Client = new TwitterApi(accessToken);

          // Use OAuth 1.0a for v1 endpoints if available
          let v1Client = v2Client;
          if (tokens.oauth1AccessToken && tokens.oauth1AccessSecret) {
            v1Client = new TwitterApi({
              appKey: process.env.TWITTER_API_KEY!,
              appSecret: process.env.TWITTER_API_SECRET!,
              accessToken: tokens.oauth1AccessToken,
              accessSecret: tokens.oauth1AccessSecret,
            });
          }

          return { v1Client, v2Client };
        } catch (refreshError) {
          console.error("Error refreshing token in lib:", refreshError);
          throw new Error(
            "Failed to refresh Twitter token. Please log out and log in again."
          );
        }
      }
    }

    // Token is valid, use it directly
    const v2Client = new TwitterApi(tokens.accessToken);

    // Use OAuth 1.0a for v1 endpoints if available
    let v1Client = v2Client;
    if (tokens.oauth1AccessToken && tokens.oauth1AccessSecret) {
      v1Client = new TwitterApi({
        appKey: process.env.TWITTER_API_KEY!,
        appSecret: process.env.TWITTER_API_SECRET!,
        accessToken: tokens.oauth1AccessToken,
        accessSecret: tokens.oauth1AccessSecret,
      });
    }

    return { v1Client, v2Client };
  } catch (error) {
    console.error("Error getting Twitter client:", error);
    throw new Error("Failed to initialize Twitter client");
  }
}

// Helper function to handle media uploads

export async function uploadTwitterMedia(
  client: TwitterApi,
  mediaData: string
): Promise<string> {
  try {
    // Remove data:image/jpeg;base64, prefix
    const base64Data = mediaData.split(";base64,").pop() || "";
    const buffer = Buffer.from(base64Data, "base64");

    // Determine media type from the data URL
    const mediaType = mediaData.split(";")[0].split("/")[1];

    // Upload to Twitter using v1 API
    const mediaId = await client.v1.uploadMedia(buffer, {
      mimeType: `image/${mediaType}`,
    });

    return mediaId;
  } catch (error) {
    console.error("Error uploading media to Twitter:", error);
    console.dir(error, { depth: null });
    throw new Error("Failed to upload media to Twitter");
  }
}

//
// Helper function to convert array to correct tuple type
export const getMediaIdsTuple = (ids: string[]) => {
  const mediaCount = ids.length;
  if (mediaCount === 1) return { media_ids: [ids[0]] as [string] };
  if (mediaCount === 2)
    return { media_ids: [ids[0], ids[1]] as [string, string] };
  if (mediaCount === 3)
    return {
      media_ids: [ids[0], ids[1], ids[2]] as [string, string, string],
    };
  if (mediaCount === 4)
    return {
      media_ids: [ids[0], ids[1], ids[2], ids[3]] as [
        string,
        string,
        string,
        string,
      ],
    };
  return undefined;
};

/**
 * Extracts tweet ID from various Twitter URL formats
 * Supports both twitter.com and x.com URLs
 */
export function extractTweetId(url: string): string | null {
  try {
    const parsedUrl = new URL(url);

    // Check if it's a valid Twitter/X domain
    if (!parsedUrl.hostname.match(/^((?:mobile\.)?(?:twitter\.com|x\.com))$/)) {
      return null;
    }

    // Extract tweet ID from path
    // Handles formats like:
    // - twitter.com/username/status/1234567890
    // - x.com/username/status/1234567890
    const match = parsedUrl.pathname.match(/\/status\/(\d+)/);
    return match ? match[1] : null;
  } catch (error) {
    return null;
  }
}

/**
 * Validates if a string is a valid tweet ID
 */
export function isValidTweetId(id: string): boolean {
  // Tweet IDs are numeric strings
  return /^\d+$/.test(id);
}

/**
 * Normalizes Twitter URLs to a standard format
 */
export function normalizeTweetUrl(url: string): string | null {
  const tweetId = extractTweetId(url);
  if (!tweetId) return null;

  return `https://twitter.com/i/web/status/${tweetId}`;
}

// // lib/twitter.ts
// import { TwitterApi } from "twitter-api-v2";
// import { getSession } from "./session";
// import { NextRequest, NextResponse } from "next/server";
// import { userTokensService } from "./db/services";

// interface TwitterTokens {
//   accessToken: string;
//   refreshToken?: string;
//   expiresAt?: number;
//   // OAuth 1.0a tokens for media upload
//   oauth1AccessToken?: string;
//   oauth1AccessSecret?: string;
// }

// interface TwitterSessionData {
//   tokens: TwitterTokens;
//   userData: any;
// }

// export async function getTwitterClient(
//   sessionData: string,
//   req?: NextRequest
// ): Promise<{ v1Client: TwitterApi; v2Client: TwitterApi }> {
//   try {
//     // Parse session data
//     const parsedSession = JSON.parse(sessionData);
//     const { tokens, userData } = parsedSession as TwitterSessionData;

//     // Validate required tokens exist
//     if (!tokens.accessToken) {
//       throw new Error("Missing access token");
//     }

//     // Check if the token needs refresh
//     const now = Date.now();
//     const tokenExpiresAt = tokens.expiresAt
//       ? new Date(tokens.expiresAt).getTime()
//       : 0;

//     // If token is expired or will expire in less than 5 minutes, refresh it
//     if (tokenExpiresAt > 0 && tokenExpiresAt - now < 5 * 60 * 1000) {
//       console.log("Token expires soon, attempting refresh...");

//       // Try to refresh from database first
//       const dbTokens = await userTokensService.getUserTokens(userData.id);

//       if (dbTokens && new Date(dbTokens.expiresAt).getTime() > now) {
//         console.log("Using fresh tokens from database");
//         // Use the fresh tokens from database if they're valid
//         const v2Client = new TwitterApi(dbTokens.accessToken);

//         // Update session if request is provided
//         if (req) {
//           const session = await getSession(req);
//           parsedSession.tokens.accessToken = dbTokens.accessToken;
//           parsedSession.tokens.expiresAt = dbTokens.expiresAt;
//           await session.update(
//             "twitter_session",
//             JSON.stringify(parsedSession)
//           );
//         }

//         // Use OAuth 1.0a for v1 endpoints if available
//         let v1Client = v2Client;
//         if (tokens.oauth1AccessToken && tokens.oauth1AccessSecret) {
//           v1Client = new TwitterApi({
//             appKey: process.env.TWITTER_API_KEY!,
//             appSecret: process.env.TWITTER_API_SECRET!,
//             accessToken: tokens.oauth1AccessToken,
//             accessSecret: tokens.oauth1AccessSecret,
//           });
//         }

//         return { v1Client, v2Client };
//       } else {
//         // Refresh the token using refresh token
//         if (!tokens.refreshToken) {
//           throw new Error("No refresh token available for token refresh");
//         }

//         try {
//           console.log("Attempting to refresh OAuth2 token...");

//           // Validate environment variables
//           if (
//             !process.env.TWITTER_CLIENT_ID ||
//             !process.env.TWITTER_CLIENT_SECRET
//           ) {
//             throw new Error("Missing Twitter OAuth 2.0 client credentials");
//           }

//           const client = new TwitterApi({
//             clientId: process.env.TWITTER_CLIENT_ID!,
//             clientSecret: process.env.TWITTER_CLIENT_SECRET!,
//           });

//           // Add debugging information (remove in production)
//           console.log("Refresh token length:", tokens.refreshToken.length);
//           console.log("Client ID exists:", !!process.env.TWITTER_CLIENT_ID);

//           const refreshResult = await client.refreshOAuth2Token(
//             tokens.refreshToken
//           );

//           if (!refreshResult.accessToken) {
//             throw new Error("Refresh returned empty access token");
//           }

//           console.log("Token refresh successful");

//           const { accessToken, refreshToken, expiresIn } = refreshResult;
//           const newExpiresAt = Date.now() + (expiresIn || 7200) * 1000; // Default 2 hours if not provided

//           // Update tokens in both session and database
//           if (req) {
//             const session = await getSession(req);
//             parsedSession.tokens.accessToken = accessToken;
//             parsedSession.tokens.refreshToken =
//               refreshToken || tokens.refreshToken;
//             parsedSession.tokens.expiresAt = newExpiresAt;
//             await session.update(
//               "twitter_session",
//               JSON.stringify(parsedSession)
//             );
//           }

//           await userTokensService.refreshUserTokens({
//             userId: userData.id,
//             accessToken,
//             refreshToken,
//             expiresAt: new Date(newExpiresAt).toISOString(),
//           });

//           const v2Client = new TwitterApi(accessToken);

//           // Use OAuth 1.0a for v1 endpoints if available
//           let v1Client = v2Client;
//           if (tokens.oauth1AccessToken && tokens.oauth1AccessSecret) {
//             v1Client = new TwitterApi({
//               appKey: process.env.TWITTER_API_KEY!,
//               appSecret: process.env.TWITTER_API_SECRET!,
//               accessToken: tokens.oauth1AccessToken,
//               accessSecret: tokens.oauth1AccessSecret,
//             });
//           }

//           return { v1Client, v2Client };
//         } catch (refreshError: any) {
//           console.error("Error refreshing token in lib:", refreshError);

//           // Provide more detailed error information
//           if (refreshError.code === 400) {
//             console.error("400 Error Details:", {
//               message: refreshError.message,
//               data: refreshError.data,
//               errors: refreshError.errors,
//             });

//             // Common 400 error causes
//             const errorMsg =
//               refreshError.data?.error_description || refreshError.message;
//             if (errorMsg?.includes("invalid_grant")) {
//               throw new Error(
//                 "Refresh token is invalid or expired. Please re-authenticate."
//               );
//             } else if (errorMsg?.includes("invalid_client")) {
//               throw new Error(
//                 "Invalid client credentials. Check your Twitter app settings."
//               );
//             } else if (errorMsg?.includes("unsupported_grant_type")) {
//               throw new Error(
//                 "OAuth 2.0 refresh not properly configured for this app."
//               );
//             }
//           }

//           throw new Error(
//             `Failed to refresh Twitter token: ${refreshError.message}. Please log out and log in again.`
//           );
//         }
//       }
//     }

//     // Token is valid, use it directly
//     console.log("Using existing valid token");
//     const v2Client = new TwitterApi(tokens.accessToken);

//     // Use OAuth 1.0a for v1 endpoints if available
//     let v1Client = v2Client;
//     if (tokens.oauth1AccessToken && tokens.oauth1AccessSecret) {
//       v1Client = new TwitterApi({
//         appKey: process.env.TWITTER_API_KEY!,
//         appSecret: process.env.TWITTER_API_SECRET!,
//         accessToken: tokens.oauth1AccessToken,
//         accessSecret: tokens.oauth1AccessSecret,
//       });
//     }

//     return { v1Client, v2Client };
//   } catch (error: any) {
//     console.error("Error getting Twitter client:", error);
//     throw new Error(`Failed to initialize Twitter client: ${error.message}`);
//   }
// }

// // Helper function to validate token before operations
// export async function validateTwitterToken(
//   accessToken: string
// ): Promise<boolean> {
//   try {
//     const client = new TwitterApi(accessToken);
//     await client.v2.me();
//     return true;
//   } catch (error) {
//     console.error("Token validation failed:", error);
//     return false;
//   }
// }

// // Helper function to handle media uploads
// export async function uploadTwitterMedia(
//   client: TwitterApi,
//   mediaData: string
// ): Promise<string> {
//   try {
//     // Remove data:image/jpeg;base64, prefix
//     const base64Data = mediaData.split(";base64,").pop() || "";
//     const buffer = Buffer.from(base64Data, "base64");

//     // Determine media type from the data URL
//     const mediaType = mediaData.split(";")[0].split("/")[1];

//     // Upload to Twitter using v1 API
//     const mediaId = await client.v1.uploadMedia(buffer, {
//       mimeType: `image/${mediaType}`,
//     });

//     return mediaId;
//   } catch (error) {
//     console.error("Error uploading media to Twitter:", error);
//     throw new Error("Failed to upload media to Twitter");
//   }
// }

// // Helper function to convert array to correct tuple type
// export const getMediaIdsTuple = (ids: string[]) => {
//   const mediaCount = ids.length;
//   if (mediaCount === 1) return { media_ids: [ids[0]] as [string] };
//   if (mediaCount === 2)
//     return { media_ids: [ids[0], ids[1]] as [string, string] };
//   if (mediaCount === 3)
//     return {
//       media_ids: [ids[0], ids[1], ids[2]] as [string, string, string],
//     };
//   if (mediaCount === 4)
//     return {
//       media_ids: [ids[0], ids[1], ids[2], ids[3]] as [
//         string,
//         string,
//         string,
//         string,
//       ],
//     };
//   return undefined;
// };

// /**
//  * Extracts tweet ID from various Twitter URL formats
//  * Supports both twitter.com and x.com URLs
//  */
// export function extractTweetId(url: string): string | null {
//   try {
//     const parsedUrl = new URL(url);

//     // Check if it's a valid Twitter/X domain
//     if (!parsedUrl.hostname.match(/^((?:mobile\.)?(?:twitter\.com|x\.com))$/)) {
//       return null;
//     }

//     // Extract tweet ID from path
//     const match = parsedUrl.pathname.match(/\/status\/(\d+)/);
//     return match ? match[1] : null;
//   } catch (error) {
//     return null;
//   }
// }

// /**
//  * Validates if a string is a valid tweet ID
//  */
// export function isValidTweetId(id: string): boolean {
//   return /^\d+$/.test(id);
// }

// /**
//  * Normalizes Twitter URLs to a standard format
//  */
// export function normalizeTweetUrl(url: string): string | null {
//   const tweetId = extractTweetId(url);
//   if (!tweetId) return null;

//   return `https://twitter.com/i/web/status/${tweetId}`;
// }
