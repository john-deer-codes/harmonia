import { refreshTikTokToken } from "../auth/tiktok";
import { TokenData } from "../db/schema";

import {
  Content,
  TIKTOK_CHARACTER_STANDARD_LIMIT,
  TIKTOK_MEDIA_SIZE_LIMIT,
  TIKTOK_VIDEO_DURATION_LIMIT,
  TIKTOK_IMAGE_LIMIT,
  isValidTiktokMedia,
} from "@/types/drafts";

// Helper function to check if TikTok account has required scopes
export async function checkTikTokScopes(
  userTokens: TokenData
): Promise<{ hasRequiredScopes: boolean; error?: string }> {
  try {
    const { accessToken } = await getValidTikTokAccessToken(userTokens);

    // Try to query creator info to check if we have video.publish scope
    const res = await fetch(
      "https://open.tiktokapis.com/v2/post/publish/creator_info/query/",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (res.ok) {
      return { hasRequiredScopes: true };
    } else {
      const err = await res.text();
      const errorData = JSON.parse(err);

      if (errorData.error?.code === "scope_not_authorized") {
        return {
          hasRequiredScopes: false,
          error:
            "TikTok account needs re-authorization. Please disconnect and reconnect your TikTok account to grant posting permissions.",
        };
      }

      return {
        hasRequiredScopes: false,
        error: `TikTok scope check failed: ${err}`,
      };
    }
  } catch (error) {
    return {
      hasRequiredScopes: false,
      error:
        error instanceof Error
          ? error.message
          : "Unknown error checking TikTok scopes",
    };
  }
}

const TIKTOK_INIT_ENDPOINT =
  "https://open.tiktokapis.com/v2/post/publish/video/init/";

// Helper to ensure we have a fresh TikTok access token
async function getValidTikTokAccessToken(userTokens: TokenData) {
  let accessToken = userTokens.accessToken;
  let refreshToken = userTokens.refreshToken;
  let expiresAt = userTokens.expiresAt;
  const account = { providerUserId: userTokens.providerUserId };

  const now = Date.now();
  const expiresAtMs = expiresAt ? new Date(expiresAt).getTime() : 0;
  if (expiresAtMs && expiresAtMs - now < 60 * 1000 && refreshToken) {
    try {
      const { accessToken: newAccessToken } =
        await refreshTikTokToken(refreshToken);
      accessToken = newAccessToken;
    } catch (err) {
      console.error("Failed to refresh TikTok token:", err);
      throw new Error("TikTok token refresh failed");
    }
  }

  return {
    account,
    accessToken,
  };
}

// TikTok Content Publishing API helpers
async function initTikTokFileUpload(
  accessToken: string,
  openId: string,
  videoSize: number,
  postContent: string
) {
  // For now, use a single chunk for files <64MB
  return await fetch(TIKTOK_INIT_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      open_id: openId,
      post_info: {
        title: postContent.slice(0, 150),
        privacy_level: "PUBLIC_TO_EVERYONE",
        disable_duet: false,
        disable_comment: false,
        disable_stitch: false,
      },
      source_info: {
        source: "FILE_UPLOAD",
        video_size: videoSize,
        chunk_size: videoSize, // single chunk
        total_chunk_count: 1,
      },
    }),
  });
}

async function uploadFileToTikTok(uploadUrl: string, videoBuffer: Buffer) {
  // For single chunk upload
  return await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": "video/mp4",
      "Content-Range": `bytes 0-${videoBuffer.length - 1}/${videoBuffer.length}`,
      "Content-Length": videoBuffer.length.toString(),
    },
    body: videoBuffer,
  });
}

async function createTikTokPost(
  accessToken: string,
  openId: string,
  videoId: string,
  caption: string
) {
  const res = await fetch("https://open.tiktokapis.com/v2/post/publish/", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      open_id: openId,
      video_id: videoId,
      text: caption.slice(0, 150),
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`TikTok publish error: ${err}`);
  }

  return res.json();
}

// Helper function to split buffer into chunks
function splitBuffer(buffer: Buffer, chunkSize: number): Buffer[] {
  const chunks: Buffer[] = [];
  for (let i = 0; i < buffer.length; i += chunkSize) {
    chunks.push(buffer.slice(i, i + chunkSize));
  }
  return chunks;
}

async function uploadChunksToTikTok(
  uploadUrl: string,
  videoBuffer: Buffer,
  chunkSize: number
) {
  const totalSize = videoBuffer.length;
  const chunks = splitBuffer(videoBuffer, chunkSize);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const firstByte = offset;
    const lastByte = offset + chunk.length - 1;
    const isLastChunk = i === chunks.length - 1;
    const contentRange = `bytes ${firstByte}-${lastByte}/${totalSize}`;
    const res = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Range": contentRange,
        "Content-Length": chunk.length.toString(),
      },
      body: chunk,
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(
        `TikTok chunk upload error (chunk ${i + 1}/${chunks.length}): ${err}`
      );
    }
    offset += chunk.length;
  }
}

// Helper function to determine media type from MIME type
function getMediaTypeFromMimeType(mimeType: string): "video" | "image" {
  if (mimeType.startsWith("video/")) {
    return "video";
  } else if (mimeType.startsWith("image/")) {
    return "image";
  }
  // Default to image for unknown types
  return "image";
}

// Helper function to determine media type from file extension (fallback)
function getMediaTypeFromFileName(fileName: string): "video" | "image" {
  const extension = fileName.split(".").pop()?.toLowerCase() || "";
  const videoExtensions = ["mp4", "mov", "avi", "mkv", "webm"];
  return videoExtensions.includes(extension) ? "video" : "image";
}

// Helper function to calculate correct chunking parameters according to TikTok API rules
function calculateChunkingParams(videoSize: number): {
  chunkSize: number;
  totalChunkCount: number;
} {
  const MIN_CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
  const MAX_CHUNK_SIZE = 64 * 1024 * 1024; // 64MB
  const SMALL_FILE_THRESHOLD = 5 * 1024 * 1024; // 5MB
  const LARGE_FILE_THRESHOLD = 64 * 1024 * 1024; // 64MB

  // Case 1: Files less than 5MB must be uploaded as a whole
  if (videoSize < SMALL_FILE_THRESHOLD) {
    return {
      chunkSize: videoSize,
      totalChunkCount: 1,
    };
  }

  // Case 2: Files between 5MB and 64MB - upload as single chunk
  if (videoSize <= LARGE_FILE_THRESHOLD) {
    return {
      chunkSize: videoSize,
      totalChunkCount: 1,
    };
  }

  // Case 3: Files greater than 64MB MUST be uploaded in multiple chunks
  // Based on TikTok's example: 50,000,123 bytes with 10MB chunks = 5 total chunks
  // The calculation is: Math.floor(videoSize / chunkSize) + (remainder > 0 ? 1 : 0)
  // But we need to be smart about chunk size to avoid tiny final chunks
  
  // For files > 64MB, try to use chunk sizes that avoid small final chunks
  // Start with a smaller chunk size to ensure we don't violate the 5MB minimum rule
  
  // For your case: 89,414,599 bytes
  // If we use 45MB chunks: 89,414,599 / (45*1024*1024) = ~1.89, so 2 chunks
  // First chunk: 45MB, Second chunk: ~44MB - both > 5MB ✓
  
  let chunkSize: number;
  let totalChunkCount: number = 0;
  
  // Try different chunk sizes to find one that works
  const possibleChunkSizes = [
    45 * 1024 * 1024, // 45MB
    32 * 1024 * 1024, // 32MB  
    30 * 1024 * 1024, // 30MB
    25 * 1024 * 1024, // 25MB
    20 * 1024 * 1024, // 20MB
    15 * 1024 * 1024, // 15MB
    10 * 1024 * 1024, // 10MB
    8 * 1024 * 1024,  // 8MB
    5 * 1024 * 1024,  // 5MB
  ];
  
  for (const testChunkSize of possibleChunkSizes) {
    const chunks = Math.floor(videoSize / testChunkSize);
    const remainder = videoSize % testChunkSize;
    
    // If no remainder, we're good
    if (remainder === 0) {
      chunkSize = testChunkSize;
      totalChunkCount = chunks;
      break;
    }
    
    // If remainder is >= 5MB, we can have a separate final chunk
    if (remainder >= MIN_CHUNK_SIZE) {
      chunkSize = testChunkSize;
      totalChunkCount = chunks + 1;
      break;
    }
  }
  
  // Fallback: if we couldn't find a good chunk size, use the TikTok approach
  // Use a chunk size that when combined with remainder makes sense
  if (!chunkSize!) {
    // For large files, try to split into roughly equal chunks
    const idealChunkCount = Math.ceil(videoSize / (40 * 1024 * 1024)); // Aim for ~40MB chunks
    chunkSize = Math.floor(videoSize / idealChunkCount);
    
    // Ensure chunk size is within bounds
    chunkSize = Math.max(MIN_CHUNK_SIZE, Math.min(MAX_CHUNK_SIZE, chunkSize));
    totalChunkCount = Math.ceil(videoSize / chunkSize);
  }

  // Ensure we have at least 1 chunk and maximum 1000 chunks
  totalChunkCount = Math.max(1, Math.min(1000, totalChunkCount));

  return {
    chunkSize,
    totalChunkCount,
  };
}

/**
 * Publishes a TikTok post using the unified Content type.
 * Supports both video posts and image carousel posts.
 * @param content The Content object (from drafts.ts)
 * @returns { success: boolean; postId?: string; error?: string }
 */
export async function publishTikTokContent(
  content: Content,
  userTokens: TokenData,
  mediaContent?: { [postId: string]: string[] }
): Promise<{ success: boolean; postId?: string; error?: string }> {
  try {
    // 1. Extract TikTok post
    const tiktokPosts = content.posts.tiktok || [];
    if (tiktokPosts.length === 0) {
      throw new Error("No TikTok posts found in content");
    }
    const post = tiktokPosts[0];

    // 2. Validate media constraints
    const mediaIds = post.media?.mediaIds || [];

    // TikTok supports text-only posts, so no media is allowed
    if (mediaIds.length === 0) {
      // Text-only post - publish directly without media
      const { account, accessToken } =
        await getValidTikTokAccessToken(userTokens);
      const openId = account.providerUserId;
      if (!openId) {
        throw new Error(
          "TikTok openId not found in userTokens. Please reconnect your TikTok account."
        );
      }

      // Publish text-only post
      const publishRes = await fetch(
        "https://open.tiktokapis.com/v2/post/publish/",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            open_id: openId,
            text: post.content.slice(0, 150),
          }),
        }
      );
      if (!publishRes.ok) {
        const err = await publishRes.text();
        throw new Error(`TikTok publish error: ${err}`);
      }
      const result = await publishRes.json();
      return {
        success: true,
        postId: result.data?.publish_id || result.publish_id || undefined,
      };
    }

    // Get media data from mediaContent parameter
    const mediaData = mediaContent?.[post.id] || [];

    // Determine media types from the actual media data
    const mediaTypes = mediaIds.map((mediaId, index) => {
      const mediaDataItem = mediaData[index];
      if (mediaDataItem && mediaDataItem.startsWith("data:")) {
        const mimeMatch = mediaDataItem.match(/data:([^;]+);/);
        if (mimeMatch) {
          const mimeType = mimeMatch[1];
          return getMediaTypeFromMimeType(mimeType);
        }
      }
      // Fallback to file extension if no data URL
      return getMediaTypeFromFileName(mediaId);
    });

    const videos = mediaTypes.filter((type) => type === "video");
    const images = mediaTypes.filter((type) => type === "image");

    // Validate TikTok media rules: either 1 video OR up to 35 images, not both
    if (
      !isValidTiktokMedia(
        mediaTypes.map((type) => ({
          type: type === "video" ? "video/mp4" : "image/jpeg",
        }))
      )
    ) {
      throw new Error(
        "TikTok allows either 1 video (no images) or up to 35 images (no videos) per post"
      );
    }

    // 3. Get valid access token
    const { account, accessToken } =
      await getValidTikTokAccessToken(userTokens);
    const openId = account.providerUserId;
    if (!openId) {
      throw new Error(
        "TikTok openId not found in userTokens. Please reconnect your TikTok account."
      );
    }

    // 4. Handle different media types
    if (videos.length === 1) {
      // Video post
      const videoData = mediaContent?.[post.id]?.[0];
      if (!videoData) {
        throw new Error("No video data found for TikTok post");
      }
      const videoBuffer = Buffer.from(videoData, "base64");
      const videoSize = videoBuffer.length;

      // Validate video size (TikTok has limits)
      if (videoSize === 0) {
        throw new Error("Video data is empty");
      }

      // TikTok video size limits (check if this is correct)
      const maxVideoSize = 500 * 1024 * 1024; // 500MB
      if (videoSize > maxVideoSize) {
        throw new Error(
          `Video size (${videoSize} bytes) exceeds TikTok limit (${maxVideoSize} bytes)`
        );
      }

      // 4.1. Calculate correct chunking parameters
      const { chunkSize, totalChunkCount } = calculateChunkingParams(videoSize);

      console.log(
        `TikTok upload: videoSize=${videoSize}, chunkSize=${chunkSize}, totalChunkCount=${totalChunkCount}`
      );

      const initRes = await fetch(TIKTOK_INIT_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          open_id: openId,
          post_info: {
            title: post.content.slice(0, 150),
            privacy_level: "PUBLIC_TO_EVERYONE",
            disable_duet: false,
            disable_comment: false,
            disable_stitch: false,
          },
          source_info: {
            source: "FILE_UPLOAD",
            video_size: videoSize,
            chunk_size: chunkSize,
            total_chunk_count: totalChunkCount,
          },
        }),
      });
      if (!initRes.ok) {
        const err = await initRes.text();
        const errorData = JSON.parse(err);

        if (errorData.error?.code === "scope_not_authorized") {
          throw new Error(
            "TikTok account needs re-authorization. Please disconnect and reconnect your TikTok account to grant posting permissions."
          );
        }

        throw new Error(`TikTok INIT upload error: ${err}`);
      }
      const initData = await initRes.json();
      const uploadUrl = initData.data?.upload_url || initData.upload_url;
      const publishId = initData.data?.publish_id || initData.publish_id;
      if (!uploadUrl || !publishId) {
        throw new Error("TikTok INIT did not return upload_url or publish_id");
      }

      // 4.2. Upload file (chunked if needed)
      if (totalChunkCount === 1) {
        // Single chunk
        const uploadRes = await fetch(uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type": "video/mp4",
            "Content-Range": `bytes 0-${videoBuffer.length - 1}/${videoBuffer.length}`,
            "Content-Length": videoBuffer.length.toString(),
          },
          body: videoBuffer,
        });
        if (!uploadRes.ok) {
          const err = await uploadRes.text();
          throw new Error(`TikTok file upload error: ${err}`);
        }
      } else {
        // Chunked upload - use calculated chunk size
        await uploadChunksToTikTok(uploadUrl, videoBuffer, chunkSize);
      }

      // 4.3. Check post status
      const statusRes = await fetch(
        "https://open.tiktokapis.com/v2/post/publish/status/fetch/",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            open_id: openId,
            publish_id: publishId,
          }),
        }
      );
      if (!statusRes.ok) {
        const err = await statusRes.text();
        throw new Error(`TikTok status check error: ${err}`);
      }
      const result = await statusRes.json();
      return {
        success: true,
        postId: publishId,
      };
    } else if (images.length > 0 && images.length <= TIKTOK_IMAGE_LIMIT) {
      // Photo post
      const photoUrls = images.map((imageData) => {
        // Convert base64 data URL to a URL that TikTok can access
        // For now, we'll use the data URL directly, but in production you'd want to upload to a CDN
        return imageData;
      });

      const photoRes = await fetch(
        "https://open.tiktokapis.com/v2/post/publish/content/init/",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            open_id: openId,
            post_info: {
              title: post.content.slice(0, 150),
              description: post.content.slice(0, 150),
              privacy_level: "PUBLIC_TO_EVERYONE",
              disable_comment: false,
              auto_add_music: true,
            },
            source_info: {
              source: "PULL_FROM_URL",
              photo_cover_index: 1,
              photo_images: photoUrls,
            },
            post_mode: "DIRECT_POST",
            media_type: "PHOTO",
          }),
        }
      );
      if (!photoRes.ok) {
        const err = await photoRes.text();
        const errorData = JSON.parse(err);

        if (errorData.error?.code === "scope_not_authorized") {
          throw new Error(
            "TikTok account needs re-authorization. Please disconnect and reconnect your TikTok account to grant posting permissions."
          );
        }

        throw new Error(`TikTok photo post error: ${err}`);
      }
      const photoResult = await photoRes.json();
      return {
        success: true,
        postId:
          photoResult.data?.publish_id || photoResult.publish_id || undefined,
      };
    } else {
      throw new Error("Invalid TikTok media configuration");
    }
  } catch (error) {
    console.error("TikTok publishing error:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unknown TikTok publishing error",
    };
  }
}