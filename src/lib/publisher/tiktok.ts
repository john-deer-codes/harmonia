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

const TIKTOK_INIT_ENDPOINT =
  "https://open.tiktokapis.com/v2/post/publish/inbox/video/init";

// Helper to ensure we have a fresh TikTok access token
async function getValidTikTokAccessToken(userTokens: TokenData) {
  let accessToken = userTokens.accessToken;
  let refreshToken = userTokens.refreshToken;
  let expiresAt = userTokens.expiresAt;
  const account = { providerUserId: userTokens.metadata?.providerUserId };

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
  videoSize: number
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

// Helper function to determine media type from file extension
function getMediaType(fileName: string): "video" | "image" {
  const extension = fileName.split(".").pop()?.toLowerCase() || "";
  const videoExtensions = ["mp4", "mov", "avi", "mkv", "webm"];
  return videoExtensions.includes(extension) ? "video" : "image";
}

/**
 * Publishes a TikTok post using the unified Content type.
 * Supports both video posts and image carousel posts.
 * @param content The Content object (from drafts.ts)
 * @param mediaContent Optional: base64 video data by postId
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
          "TikTok openId not found in userTokens metadata. Please reconnect your TikTok account."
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

    // Determine media types to validate TikTok rules
    const mediaTypes = mediaIds.map((id) => getMediaType(id));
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
        "TikTok openId not found in userTokens metadata. Please reconnect your TikTok account."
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

      // 4.1. INIT upload (determine chunking)
      let chunkSize = videoSize;
      let totalChunkCount = 1;
      if (videoSize > 64 * 1024 * 1024) {
        // Use 64MB chunks for large files, last chunk can be up to 128MB
        chunkSize = 64 * 1024 * 1024;
        totalChunkCount = Math.ceil(videoSize / chunkSize);
      } else if (videoSize > 5 * 1024 * 1024) {
        // Use videoSize as chunk for 5MB < size <= 64MB
        chunkSize = videoSize;
        totalChunkCount = 1;
      }

      const initRes = await fetch(TIKTOK_INIT_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          open_id: openId,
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
        throw new Error(`TikTok INIT upload error: ${err}`);
      }
      const initData = await initRes.json();
      const uploadUrl = initData.data?.upload_url || initData.upload_url;
      const videoId = initData.data?.video_id || initData.video_id;
      if (!uploadUrl || !videoId) {
        throw new Error("TikTok INIT did not return upload_url or video_id");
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
        // Chunked upload
        await uploadChunksToTikTok(uploadUrl, videoBuffer, chunkSize);
      }

      // 4.3. Publish the video post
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
            video_id: videoId,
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
    } else if (images.length > 0 && images.length <= TIKTOK_IMAGE_LIMIT) {
      // Image carousel post
      // TODO: Implement image carousel publishing when TikTok API supports it
      // For now, we'll throw an error indicating this feature is not yet implemented
      throw new Error(
        "TikTok image carousel posts are not yet supported. Please use a video post instead."
      );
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
