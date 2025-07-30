import { refreshLinkedInToken } from "@/lib/auth/linkedin";
import {
  Content,
  LINKEDIN_CHARACTER_STANDARD_LIMIT,
  LINKEDIN_MEDIA_LIMIT,
  LINKEDIN_MEDIA_SIZE_LIMIT,
  LINKEDIN_VIDEO_DURATION_LIMIT,
} from "@/types/drafts";
import { TokenData } from "../db/schema";
import { StandardizedPublishResult } from "@/types/publishing";

interface LinkedInMediaAsset {
  media: string; // URN of the uploaded media
  status: "READY" | "PROCESSING" | "FAILED";
  mediaType?: "image" | "video"; // Add media type
  title?: {
    text: string;
  };
  description?: {
    text: string;
  };
  thumbnails?: string[];
}

interface LinkedInPostRequest {
  author: string; // URN of the author
  lifecycleState: "PUBLISHED" | "DRAFT";
  specificContent: {
    "com.linkedin.ugc.ShareContent": {
      shareCommentary: {
        text: string;
        mentions?: Array<{
          id: string;
          text: string;
        }>;
      };
      shareMediaCategory: "NONE" | "IMAGE" | "VIDEO";
      media?: LinkedInMediaAsset[];
    };
  };
  visibility: {
    "com.linkedin.ugc.MemberNetworkVisibility":
      | "PUBLIC"
      | "CONNECTIONS"
      | "LOGGED_IN";
  };
}

async function getValidLinkedInAccessToken(userTokens: TokenData) {
  let accessToken = userTokens.accessToken;
  let refreshToken = userTokens.refreshToken;
  let expiresAt = userTokens.expiresAt;
  const account = { metadata: userTokens.metadata };

  // If token expired or expires within the next minute, refresh it
  const now = Date.now();
  const expiresAtMs = expiresAt ? new Date(expiresAt).getTime() : 0;
  if (expiresAtMs && expiresAtMs - now < 60 * 1000 && refreshToken) {
    try {
      const { accessToken: newAccessToken } =
        await refreshLinkedInToken(refreshToken);
      accessToken = newAccessToken;
    } catch (err) {
      console.error("Failed to refresh LinkedIn token:", err);
      throw new Error("LinkedIn token refresh failed");
    }
  }

  return {
    account,
    accessToken,
  };
}

// Upload media to LinkedIn
async function uploadLinkedInMedia(
  accessToken: string,
  authorUrn: string,
  mediaData: string, // base64 encoded media
  mediaType: "image" | "video",
  fileName: string
): Promise<string> {
  console.log(`🔍 uploadLinkedInMedia called with:`, {
    mediaType,
    fileName,
    mediaDataLength: mediaData.length,
    authorUrn,
  });

  // LinkedIn requires media to be uploaded to their assets API first
  const uploadUrl = "https://api.linkedin.com/v2/assets?action=registerUpload";

  // Determine file size and mime type
  const buffer = Buffer.from(mediaData, "base64");
  const fileSize = buffer.length;
  const mimeType = mediaType === "image" ? "image/jpeg" : "video/mp4"; // Default types

  console.log(`🔍 File details:`, {
    fileSize,
    mimeType,
    bufferLength: buffer.length,
  });

  const uploadRequest = {
    registerUploadRequest: {
      recipes:
        mediaType === "video"
          ? ["urn:li:digitalmediaRecipe:feedshare-video"]
          : ["urn:li:digitalmediaRecipe:feedshare-image"],
      owner: authorUrn, // Use the actual author URN
      serviceRelationships: [
        {
          relationshipType: "OWNER",
          identifier: "urn:li:userGeneratedContent",
        },
      ],
    },
  };

  console.log(`🔄 Registering upload with LinkedIn...`);
  const uploadResponse = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify(uploadRequest),
  });

  console.log(
    `🔍 Upload registration response status: ${uploadResponse.status}`
  );

  if (!uploadResponse.ok) {
    const errorText = await uploadResponse.text();
    console.error(`❌ LinkedIn upload registration failed:`, {
      status: uploadResponse.status,
      statusText: uploadResponse.statusText,
      error: errorText,
    });
    throw new Error(
      `LinkedIn upload registration failed: ${uploadResponse.status} - ${errorText}`
    );
  }

  const uploadData = await uploadResponse.json();
  console.log(`✅ Upload registration successful:`, {
    asset: uploadData.value.asset,
    uploadUrl:
      uploadData.value.uploadMechanism[
        "com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"
      ].uploadUrl,
  });

  const uploadUrlValue =
    uploadData.value.uploadMechanism[
      "com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"
    ].uploadUrl;
  const asset = uploadData.value.asset;

  // Upload the actual media file
  console.log(`🔄 Uploading media file to LinkedIn...`);
  const mediaUploadResponse = await fetch(uploadUrlValue, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": mimeType,
    },
    body: buffer,
  });

  console.log(`🔍 Media upload response status: ${mediaUploadResponse.status}`);

  if (!mediaUploadResponse.ok) {
    const errorText = await mediaUploadResponse.text();
    console.error(`❌ LinkedIn media upload failed:`, {
      status: mediaUploadResponse.status,
      statusText: mediaUploadResponse.statusText,
      error: errorText,
    });
    throw new Error(
      `LinkedIn media upload failed: ${mediaUploadResponse.status} - ${errorText}`
    );
  }

  console.log(`✅ Media upload successful, returning asset: ${asset}`);
  return asset;
}

// Validate LinkedIn content constraints
function validateLinkedInContent(
  content: string,
  mediaCount: number = 0
): void {
  if (content.length > LINKEDIN_CHARACTER_STANDARD_LIMIT) {
    throw new Error(
      `LinkedIn post content exceeds ${LINKEDIN_CHARACTER_STANDARD_LIMIT} characters`
    );
  }

  if (mediaCount > LINKEDIN_MEDIA_LIMIT) {
    throw new Error(
      `LinkedIn posts can have maximum ${LINKEDIN_MEDIA_LIMIT} media items`
    );
  }
}

// Create LinkedIn post with media support
async function createLinkedInPost(
  accessToken: string,
  authorUrn: string,
  text: string,
  mediaAssets?: LinkedInMediaAsset[],
  mediaType?: "image" | "video"
): Promise<any> {
  const url = "https://api.linkedin.com/v2/ugcPosts";

  // Determine media category based on media type
  let shareMediaCategory: "NONE" | "IMAGE" | "VIDEO" = "NONE";
  if (mediaAssets && mediaAssets.length > 0) {
    shareMediaCategory = mediaType === "video" ? "VIDEO" : "IMAGE";
  }

  const payload: LinkedInPostRequest = {
    author: authorUrn,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: {
          text,
        },
        shareMediaCategory,
        ...(mediaAssets && mediaAssets.length > 0 && { media: mediaAssets }),
      },
    },
    visibility: {
      "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
    },
  };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("LinkedIn API Error Details:", {
      status: res.status,
      statusText: res.statusText,
      headers: Object.fromEntries(res.headers.entries()),
      body: errText,
    });
    throw new Error(`LinkedIn API error: ${res.status} - ${errText}`);
  }

  return res.json();
}

// Helper to poll LinkedIn asset status for video readiness
async function waitForLinkedInVideoReady(
  assetUrn: string,
  accessToken: string,
  maxAttempts = 20,
  intervalMs = 3000
): Promise<void> {
  const assetId = assetUrn.split(":").pop();
  const assetUrl = `https://api.linkedin.com/v2/assets/${assetId}`;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(assetUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "X-Restli-Protocol-Version": "2.0.0",
        },
      });
      if (!res.ok) {
        const errText = await res.text();
        console.error(`❌ Failed to fetch asset status:`, {
          status: res.status,
          body: errText,
        });
        throw new Error(`Failed to fetch asset status: ${res.status}`);
      }
      const data = await res.json();
      const status = data.value?.status || data.status;
      console.log(`🔄 LinkedIn asset status [attempt ${attempt}]:`, status);

      // For videos, we can proceed with READY, PROCESSING, or ALLOWED status
      // LinkedIn allows posting with these statuses for videos
      if (
        status === "READY" ||
        status === "PROCESSING" ||
        status === "ALLOWED"
      ) {
        console.log(
          `✅ Video asset is ${status} - proceeding with post creation`
        );
        return;
      }

      // If status is FAILED or other error states, throw error
      if (status === "FAILED" || status === "REJECTED") {
        throw new Error(`Video asset processing failed with status: ${status}`);
      }
    } catch (err) {
      console.error("Error polling LinkedIn asset status:", err);
    }
    await new Promise((res) => setTimeout(res, intervalMs));
  }
  throw new Error("Video asset not ready after polling");
}

// Main LinkedIn publishing function that works with Content type
export async function publishLinkedInContent(
  content: Content,
  userTokens: TokenData,
  mediaContent?: { [postId: string]: string[] }
): Promise<StandardizedPublishResult> {
  try {
    // Get LinkedIn posts from the content
    const linkedInPosts = content.posts.linkedIn || [];

    if (linkedInPosts.length === 0) {
      throw new Error("No LinkedIn posts found in content");
    }

    // For now, we'll publish the first LinkedIn post
    // In the future, you might want to support multiple posts or threads
    const post = linkedInPosts[0];

    // Validate content
    validateLinkedInContent(post.content, post.media?.mediaIds?.length || 0);

    const { account, accessToken } =
      await getValidLinkedInAccessToken(userTokens);

    // Get author URN from stored metadata
    const metadata = account.metadata as { authorUrn?: string } | null;
    const authorUrn = metadata?.authorUrn;

    if (!authorUrn) {
      throw new Error(
        "LinkedIn author URN not found. Please reconnect your LinkedIn account."
      );
    }

    console.log("🔍 LinkedIn Publishing Debug:", {
      socialAccountId: content.socialAccountId,
      authorUrn,
      contentLength: post.content.length,
      hasMedia: (post.media?.mediaIds?.length || 0) > 0,
      mediaCount: post.media?.mediaIds?.length || 0,
    });

    // Process media if present
    let mediaAssets: LinkedInMediaAsset[] = [];
    if (post.media?.mediaIds && post.media.mediaIds.length > 0) {
      let mediaData = mediaContent?.[post.id] || [];

      // Fallback: if no media data found by post.id, try to find it by any available key
      if (
        mediaData.length === 0 &&
        mediaContent &&
        Object.keys(mediaContent).length > 0
      ) {
        const firstKey = Object.keys(mediaContent)[0];
        mediaData = mediaContent[firstKey] || [];
        console.log(
          `🔄 Fallback: Using first available media key: ${firstKey}`
        );
      }

      console.log("🔍 Media processing debug:", {
        mediaIds: post.media.mediaIds,
        mediaDataLength: mediaData.length,
        postId: post.id,
        hasMediaContent: !!mediaContent,
        mediaContentKeys: mediaContent ? Object.keys(mediaContent) : [],
        availablePostIds: linkedInPosts.map((p) => p.id),
        mediaContentType: typeof mediaContent,
        postIdType: typeof post.id,
        directAccess: mediaContent ? mediaContent[post.id] : "undefined",
      });

      if (mediaData.length > 0) {
        try {
          mediaAssets = await Promise.all(
            (post.media?.mediaIds || []).map(async (mediaId, index) => {
              console.log(
                `🔄 Processing media ${index + 1}/${post.media?.mediaIds?.length || 0}: ${mediaId}`
              );
              const mediaDataItem = mediaData[index];
              if (!mediaDataItem) {
                throw new Error(`Media data not found for mediaId: ${mediaId}`);
              }

              console.log(
                `🔍 Media data item length: ${mediaDataItem.length} characters`
              );

              // Always determine media type from data URL prefix
              let cleanMediaData = mediaDataItem;
              let mediaType: "image" | "video" = "image"; // default
              if (mediaDataItem.startsWith("data:")) {
                const prefix = mediaDataItem.slice(
                  5,
                  mediaDataItem.indexOf(";")
                );
                if (prefix.startsWith("video/")) {
                  mediaType = "video";
                } else if (prefix.startsWith("image/")) {
                  mediaType = "image";
                }
                const commaIndex = mediaDataItem.indexOf(",");
                if (commaIndex !== -1) {
                  cleanMediaData = mediaDataItem.substring(commaIndex + 1);
                  console.log(`🔍 Cleaned media data, removed data URL prefix`);
                }
              }
              console.log(
                `🔍 Determined media type: ${mediaType} from data URL prefix for file: ${mediaId}`
              );

              // Upload media to LinkedIn
              console.log(`🔄 Uploading media: ${mediaId} (${mediaType})`);
              const assetUrn = await uploadLinkedInMedia(
                accessToken,
                authorUrn,
                cleanMediaData,
                mediaType,
                mediaId
              );
              console.log(`✅ Media uploaded successfully: ${assetUrn}`);
              // If video, poll for readiness
              if (mediaType === "video") {
                console.log("⏳ Polling for LinkedIn video asset readiness...");
                await waitForLinkedInVideoReady(assetUrn, accessToken);
              }

              return {
                media: assetUrn,
                status: "READY",
                mediaType: mediaType, // Store the media type
                title: post.media?.descriptions?.[mediaId]
                  ? {
                      text: post.media.descriptions[mediaId],
                    }
                  : undefined,
                description: post.media?.descriptions?.[mediaId]
                  ? {
                      text: post.media.descriptions[mediaId],
                    }
                  : undefined,
              };
            })
          );
        } catch (error) {
          console.error("❌ Media upload failed:", error);
          throw error;
        }
      } else {
        console.log("⚠️ No media data found for post:", post.id);
      }
    } else {
      console.log("ℹ️ No media IDs found in post");
    }

    // Create the LinkedIn post
    try {
      console.log("🔄 Publishing LinkedIn post...");
      const detectedMediaType =
        mediaAssets.length > 0
          ? mediaAssets[0]?.mediaType || "image"
          : undefined;
      console.log("🔍 LinkedIn post payload:", {
        authorUrn,
        content: post.content,
        mediaAssets: mediaAssets.length > 0 ? mediaAssets : undefined,
        mediaType: detectedMediaType,
      });
      const result = await createLinkedInPost(
        accessToken,
        authorUrn,
        post.content,
        mediaAssets.length > 0 ? mediaAssets : undefined,
        detectedMediaType
      );
      console.log("✅ LinkedIn post published successfully:", result);
      return {
        success: true,
        postIds: [result.id],
      };
    } catch (error) {
      console.error("❌ LinkedIn post creation failed:", error);
      throw error instanceof Error
        ? error
        : new Error("Unknown LinkedIn publishing error");
    }
  } catch (error) {
    console.error("LinkedIn publishing error:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unknown LinkedIn publishing error",
    };
  }
}
