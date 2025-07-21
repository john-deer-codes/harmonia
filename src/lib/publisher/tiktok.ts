import { refreshTikTokToken } from "../auth/tiktok";
import { prismaDb } from "../db/prisma_service";

import {
  Content,
  TIKTOK_CHARACTER_STANDARD_LIMIT,
  TIKTOK_MEDIA_LIMIT,
  TIKTOK_MEDIA_SIZE_LIMIT,
  TIKTOK_VIDEO_DURATION_LIMIT,
} from "@/types/drafts";

const TIKTOK_INIT_ENDPOINT =
  "https://open.tiktokapis.com/v2/post/publish/inbox/video/init";

// Helper to ensure we have a fresh TikTok access token
async function getValidTikTokAccessToken(socialAccountId: string) {
  const account = await prismaDb.social_accounts.findUnique({
    where: { id: socialAccountId },
  });

  if (!account || account.provider !== "tiktok") {
    throw new Error("TikTok social account not found");
  }

  let accessToken = account.accessToken;
  const now = Date.now();
  const expiresAt = account.expiresAt
    ? new Date(account.expiresAt).getTime()
    : 0;

  if (expiresAt && expiresAt - now < 60 * 1000 && account.refreshToken) {
    try {
      const { accessToken: newAccessToken, expiresIn } =
        await refreshTikTokToken(account.refreshToken);

      await prismaDb.social_accounts.update({
        where: { id: socialAccountId },
        data: {
          accessToken: newAccessToken,
          expiresAt: new Date(now + expiresIn * 1000),
        },
      });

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

// Helper: split buffer into chunks
function splitBuffer(buffer: Buffer, chunkSize: number): Buffer[] {
  const chunks = [];
  let offset = 0;
  while (offset < buffer.length) {
    const end = Math.min(offset + chunkSize, buffer.length);
    chunks.push(buffer.slice(offset, end));
    offset = end;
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

/**
 * Publishes a TikTok post using the unified Content type.
 * @param content The Content object (from drafts.ts)
 * @param mediaContent Optional: base64 video data by postId
 * @returns { success: boolean; postId?: string; error?: string }
 */
export async function publishTikTokContent(
  content: Content,
  mediaContent?: { [postId: string]: string[] }
): Promise<{ success: boolean; postId?: string; error?: string }> {
  try {
    // 1. Extract TikTok post
    const tiktokPosts = content.posts.tiktok || [];
    if (tiktokPosts.length === 0) {
      throw new Error("No TikTok posts found in content");
    }
    const post = tiktokPosts[0];

    // 2. Validate constraints
    const mediaIds = post.media?.mediaIds || [];
    if (mediaIds.length !== 1) {
      throw new Error("TikTok post must have exactly one video");
    }
    const videoData = mediaContent?.[post.id]?.[0];
    if (!videoData) {
      throw new Error("No video data found for TikTok post");
    }
    const videoBuffer = Buffer.from(videoData, "base64");
    const videoSize = videoBuffer.length;

    // 3. Get valid access token
    const { account, accessToken } = await getValidTikTokAccessToken(
      content.socialAccountId
    );
    const openId = account.providerUserId;
    if (!openId) {
      throw new Error(
        "TikTok openId not found. Please reconnect your TikTok account."
      );
    }

    // 4. INIT upload (determine chunking)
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

    // 5. Upload file (chunked if needed)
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

    // 6. Publish the post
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
