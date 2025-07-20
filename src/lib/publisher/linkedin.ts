import { refreshLinkedInToken } from "@/lib/auth/linkedin";
import { prismaDb } from "../db/prisma_service";
import {
  Content,
  LINKEDIN_CHARACTER_STANDARD_LIMIT,
  LINKEDIN_MEDIA_LIMIT,
  LINKEDIN_MEDIA_SIZE_LIMIT,
  LINKEDIN_VIDEO_DURATION_LIMIT,
} from "@/types/drafts";

interface LinkedInMediaAsset {
  media: string; // URN of the uploaded media
  status: "READY" | "PROCESSING" | "FAILED";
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

// Helper to refresh token if expired and return valid token
async function getValidLinkedInAccessToken(socialAccountId: string) {
  const account = await prismaDb.social_accounts.findUnique({
    where: { id: socialAccountId },
  });

  if (!account || account.provider !== "linkedin") {
    throw new Error("LinkedIn social account not found");
  }

  // If token expired or expires within the next minute, refresh it
  const now = Date.now();
  const expiresAt = account.expiresAt
    ? new Date(account.expiresAt).getTime()
    : 0;
  let accessToken = account.accessToken;

  if (expiresAt && expiresAt - now < 60 * 1000 && account.refreshToken) {
    try {
      const { accessToken: newAccessToken, expiresIn } =
        await refreshLinkedInToken(account.refreshToken);

      // Persist updated tokens
      await prismaDb.social_accounts.update({
        where: { id: socialAccountId },
        data: {
          accessToken: newAccessToken,
          expiresAt: new Date(now + expiresIn * 1000),
        },
      });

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
  // LinkedIn requires media to be uploaded to their assets API first
  const uploadUrl = "https://api.linkedin.com/v2/assets?action=registerUpload";

  // Determine file size and mime type
  const buffer = Buffer.from(mediaData, "base64");
  const fileSize = buffer.length;
  const mimeType = mediaType === "image" ? "image/jpeg" : "video/mp4"; // Default types

  const uploadRequest = {
    registerUploadRequest: {
      recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
      owner: authorUrn, // Use the actual author URN
      serviceRelationships: [
        {
          relationshipType: "OWNER",
          identifier: "urn:li:userGeneratedContent",
        },
      ],
    },
  };

  const uploadResponse = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify(uploadRequest),
  });

  if (!uploadResponse.ok) {
    const errorText = await uploadResponse.text();
    throw new Error(
      `LinkedIn upload registration failed: ${uploadResponse.status} - ${errorText}`
    );
  }

  const uploadData = await uploadResponse.json();
  const uploadUrlValue =
    uploadData.value.uploadMechanism[
      "com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"
    ].uploadUrl;
  const asset = uploadData.value.asset;

  // Upload the actual media file
  const mediaUploadResponse = await fetch(uploadUrlValue, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": mimeType,
    },
    body: buffer,
  });

  if (!mediaUploadResponse.ok) {
    const errorText = await mediaUploadResponse.text();
    throw new Error(
      `LinkedIn media upload failed: ${mediaUploadResponse.status} - ${errorText}`
    );
  }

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
  mediaAssets?: LinkedInMediaAsset[]
): Promise<any> {
  const url = "https://api.linkedin.com/v2/ugcPosts";

  // LinkedIn only supports single images, not carousels
  const shareMediaCategory =
    mediaAssets && mediaAssets.length > 0 ? "IMAGE" : "NONE";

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

// Main LinkedIn publishing function that works with Content type
export async function publishLinkedInContent(
  content: Content,
  mediaContent?: { [postId: string]: string[] }
): Promise<{ success: boolean; postId?: string; error?: string }> {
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

    // Get valid access token
    const { account, accessToken } = await getValidLinkedInAccessToken(
      content.socialAccountId
    );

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
      const mediaData = mediaContent?.[post.id] || [];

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

              // Determine media type from file extension or stored metadata
              const fileExtension =
                mediaId.split(".").pop()?.toLowerCase() || "";
              const isVideo = ["mp4", "mov", "avi", "mkv"].includes(
                fileExtension
              );
              const mediaType = isVideo ? "video" : "image";

              // Upload media to LinkedIn
              console.log(`🔄 Uploading media: ${mediaId} (${mediaType})`);
              const assetUrn = await uploadLinkedInMedia(
                accessToken,
                authorUrn,
                mediaDataItem,
                mediaType,
                mediaId
              );
              console.log(`✅ Media uploaded successfully: ${assetUrn}`);

              return {
                media: assetUrn,
                status: "READY",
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
      }
    }

    // Create the LinkedIn post
    const result = await createLinkedInPost(
      accessToken,
      authorUrn,
      post.content,
      mediaAssets.length > 0 ? mediaAssets : undefined
    );

    return {
      success: true,
      postId: result.id,
    };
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
