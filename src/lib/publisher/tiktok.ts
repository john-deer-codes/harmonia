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
import { StandardizedPublishResult } from "@/types/publishing";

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
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({}),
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

// Query creator info to get privacy level options and other account details
async function queryCreatorInfo(accessToken: string) {
  const res = await fetch(
    "https://open.tiktokapis.com/v2/post/publish/creator_info/query/",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({}),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Creator info query failed: ${err}`);
  }

  return res.json();
}

// Initialize video post
async function initVideoPost(
  accessToken: string,
  openId: string,
  postContent: string,
  videoSize: number,
  chunkSize: number,
  totalChunkCount: number
) {
  const res = await fetch(
    "https://open.tiktokapis.com/v2/post/publish/video/init/",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        open_id: openId,
        post_info: {
          title: postContent.slice(0, 2200), // TikTok allows up to 2200 characters
          privacy_level: "SELF_ONLY", // Changed from "PUBLIC_TO_EVERYONE" for unaudited clients
          disable_duet: false,
          disable_comment: false,
          disable_stitch: false,
          video_cover_timestamp_ms: 1000, // Use 1 second as cover
          brand_content_toggle: false,
          brand_organic_toggle: false,
          is_aigc: false,
        },
        source_info: {
          source: "FILE_UPLOAD",
          video_size: videoSize,
          chunk_size: chunkSize,
          total_chunk_count: totalChunkCount,
        },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Video init failed: ${err}`);
  }

  return res.json();
}

// Upload video chunks according to TikTok specifications
async function uploadVideoChunks(
  uploadUrl: string,
  videoBuffer: Buffer,
  chunkSize: number,
  totalChunkCount: number
) {
  const totalSize = videoBuffer.length;

  console.log(`🔄 Uploading ${totalChunkCount} chunks to TikTok...`);
  console.log(
    `📊 File size: ${totalSize} bytes, Base chunk size: ${chunkSize} bytes`
  );

  // Upload each chunk sequentially (TikTok requirement)
  for (let i = 0; i < totalChunkCount; i++) {
    const start = i * chunkSize;
    let end: number;
    let currentChunkSize: number;

    if (i === totalChunkCount - 1) {
      // Final chunk - include ALL remaining bytes (this is the key fix)
      end = totalSize;
      currentChunkSize = totalSize - start;
    } else {
      // Regular chunk
      end = start + chunkSize;
      currentChunkSize = chunkSize;
    }

    const chunk = videoBuffer.slice(start, end);
    const isLastChunk = i === totalChunkCount - 1;

    console.log(
      `📤 Uploading chunk ${i + 1}/${totalChunkCount}: bytes ${start}-${end - 1}/${totalSize} (${currentChunkSize} bytes) ${isLastChunk ? "[FINAL CHUNK - INCLUDES ALL REMAINING BYTES]" : ""}`
    );

    // Validate chunk size
    if (chunk.length !== currentChunkSize) {
      throw new Error(
        `Chunk ${i + 1} size mismatch: expected ${currentChunkSize}, got ${chunk.length}`
      );
    }

    // Double check our math
    if (end > totalSize) {
      throw new Error(
        `Chunk ${i + 1} end position ${end} exceeds file size ${totalSize}`
      );
    }

    const headers: Record<string, string> = {
      "Content-Type": "video/mp4",
      "Content-Range": `bytes ${start}-${end - 1}/${totalSize}`,
      "Content-Length": currentChunkSize.toString(),
    };

    console.log(`📋 Headers:`, {
      "Content-Range": headers["Content-Range"],
      "Content-Length": headers["Content-Length"],
    });

    const res = await fetch(uploadUrl, {
      method: "PUT",
      headers,
      body: chunk,
    });

    if (!res.ok) {
      const err = await res.text();
      console.error(`❌ Chunk ${i + 1} upload failed:`, {
        status: res.status,
        statusText: res.statusText,
        error: err,
        chunkSize: currentChunkSize,
        range: `${start}-${end - 1}/${totalSize}`,
        start,
        end: end - 1,
        totalSize,
        chunkActualSize: chunk.length,
        expectedChunkSize: currentChunkSize,
      });
      throw new Error(
        `Chunk upload failed (chunk ${i + 1}/${totalChunkCount}): Status ${res.status} - ${err}`
      );
    }

    // Check response status
    if (res.status === 201) {
      console.log(`✅ Final chunk uploaded successfully`);
    } else if (res.status === 206) {
      console.log(`✅ Chunk ${i + 1} uploaded successfully (partial content)`);
    } else {
      console.log(`⚠️ Unexpected response status: ${res.status}`);
    }

    // Check Content-Range header for uploaded bytes
    const contentRange = res.headers.get("Content-Range");
    if (contentRange) {
      console.log(`📊 Upload progress: ${contentRange}`);
    }

    // Add a small delay between chunks to avoid overwhelming the server
    if (!isLastChunk) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  console.log(`✅ All chunks uploaded successfully`);
}

// Check post status
async function checkPostStatus(
  accessToken: string,
  openId: string,
  publishId: string
) {
  const res = await fetch(
    "https://open.tiktokapis.com/v2/post/publish/status/fetch/",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        open_id: openId,
        publish_id: publishId,
      }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Status check failed: ${err}`);
  }

  return res.json();
}

// Initialize photo post
async function initPhotoPost(
  accessToken: string,
  openId: string,
  postContent: string,
  photoUrls: string[]
) {
  const res = await fetch(
    "https://open.tiktokapis.com/v2/post/publish/photo/init/",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        open_id: openId,
        post_info: {
          title: postContent.slice(0, 2200),
          privacy_level: "SELF_ONLY", // Changed from "PUBLIC_TO_EVERYONE" for unaudited clients
          disable_duet: false,
          disable_comment: false,
          disable_stitch: false,
          brand_content_toggle: false,
          brand_organic_toggle: false,
          is_aigc: false,
        },
        source_info: {
          source: "PULL_FROM_URL",
          photo_images: photoUrls,
        },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Photo init failed: ${err}`);
  }

  return res.json();
}

// Helper function to determine media type from MIME type
function getMediaTypeFromMimeType(mimeType: string): "video" | "image" {
  if (mimeType.startsWith("video/")) {
    return "video";
  } else if (mimeType.startsWith("image/")) {
    return "image";
  }
  return "image";
}

// Helper function to determine media type from file extension (fallback)
function getMediaTypeFromFileName(fileName: string): "video" | "image" {
  const extension = fileName.split(".").pop()?.toLowerCase() || "";
  const videoExtensions = ["mp4", "mov", "avi", "mkv", "webm"];
  return videoExtensions.includes(extension) ? "video" : "image";
}

// Helper function to validate video dimensions and framerate
function validateVideoSpecs(videoBuffer: Buffer): void {
  // Note: This is a basic validation. In a production environment,
  // you would want to use a library like ffprobe to get actual video specs

  // TikTok requirements:
  // - Minimum 360x360 pixels
  // - Maximum 4096x4096 pixels
  // - Minimum 23 FPS, Maximum 60 FPS
  // - Supported codecs: H.264, H.265, VP8, VP9

  // For now, we'll just validate file size and format
  // In the future, you can add actual video metadata extraction

  if (videoBuffer.length === 0) {
    throw new Error("Video buffer is empty");
  }

  // Basic validation - in production, you'd want to extract actual video metadata
  console.log(
    "⚠️ Video specs validation: Basic size check only. Consider adding ffprobe for full validation."
  );
}

// Helper function to calculate chunking parameters according to TikTok API rules
function calculateChunkingParams(videoSize: number): {
  chunkSize: number;
  totalChunkCount: number;
} {
  console.log(
    `🔍 Calculating chunking params for video size: ${videoSize} bytes (${Math.round(videoSize / 1024 / 1024)}MB)`
  );

  // TikTok chunking rules from Media Transfer Guide:
  // - Files < 5MB: single chunk (whole upload)
  // - Files 5MB-64MB: can be single chunk or multiple chunks
  // - Files > 64MB: must use multiple chunks
  // - Minimum chunk size: 5MB
  // - Maximum chunk size: 64MB
  // - Final chunk can be up to 128MB to accommodate trailing bytes
  // - total_chunk_count = Math.floor(video_size / chunk_size)
  // - Maximum total chunks: 1000

  const MIN_CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
  const MAX_CHUNK_SIZE = 64 * 1024 * 1024; // 64MB
  const MAX_FINAL_CHUNK_SIZE = 128 * 1024 * 1024; // 128MB
  const MAX_TOTAL_CHUNKS = 1000;

  // For files smaller than 5MB, must upload as whole
  if (videoSize < MIN_CHUNK_SIZE) {
    console.log(`📦 Whole upload (< 5MB): size=${videoSize}, chunks=1`);
    return {
      chunkSize: videoSize,
      totalChunkCount: 1,
    };
  }

  // For files 5MB-64MB, can upload as single chunk
  if (videoSize <= MAX_CHUNK_SIZE) {
    console.log(`📦 Single chunk upload (≤ 64MB): size=${videoSize}, chunks=1`);
    return {
      chunkSize: videoSize,
      totalChunkCount: 1,
    };
  }

  // For files > 64MB, must use multiple chunks
  // Choose chunk size and calculate total_chunk_count according to TikTok formula
  let chunkSize = 10 * 1024 * 1024; // Start with 10MB chunks

  // Ensure we don't exceed max chunks limit
  while (
    Math.floor(videoSize / chunkSize) > MAX_TOTAL_CHUNKS &&
    chunkSize < MAX_CHUNK_SIZE
  ) {
    chunkSize += 1024 * 1024; // Increase by 1MB
  }

  // Calculate total_chunk_count using TikTok's formula: Math.floor(video_size / chunk_size)
  const totalChunkCount = Math.floor(videoSize / chunkSize);

  // Calculate what the final chunk size will be
  const remainingBytes = videoSize % chunkSize;
  const finalChunkSize =
    remainingBytes > 0 ? chunkSize + remainingBytes : chunkSize;

  // Validate final chunk doesn't exceed 128MB limit
  if (finalChunkSize > MAX_FINAL_CHUNK_SIZE) {
    // If final chunk would be too large, increase chunk size to distribute better
    chunkSize = Math.ceil(videoSize / MAX_TOTAL_CHUNKS);
    const newTotalChunkCount = Math.floor(videoSize / chunkSize);
    const newFinalChunkSize = chunkSize + (videoSize % chunkSize);

    console.log(
      `📦 Adjusted for final chunk size: chunkSize=${Math.round(chunkSize / 1024 / 1024)}MB, totalChunkCount=${newTotalChunkCount}`
    );

    return {
      chunkSize,
      totalChunkCount: newTotalChunkCount,
    };
  }

  console.log(
    `📦 Multi-chunk upload: chunkSize=${Math.round(chunkSize / 1024 / 1024)}MB, totalChunkCount=${totalChunkCount}`
  );

  console.log(
    `📦 Final chunk will be: ${Math.round(finalChunkSize / 1024 / 1024)}MB (${remainingBytes} remaining bytes + ${Math.round(chunkSize / 1024 / 1024)}MB chunk)`
  );

  const result = { chunkSize, totalChunkCount };
  console.log(`📦 Final chunking params:`, {
    videoSizeMB: Math.round(videoSize / 1024 / 1024),
    chunkSizeMB: Math.round(chunkSize / 1024 / 1024),
    totalChunkCount,
    finalChunkSizeMB: Math.round(finalChunkSize / 1024 / 1024),
    // NOTE: We upload exactly totalChunkCount chunks, not more
    actualChunksToUpload: totalChunkCount,
  });

  return result;
}

/**
 * Publishes a TikTok post using the unified Content type.
 * Supports both video posts and image carousel posts.
 * @param content The Content object (from drafts.ts)
 * @returns StandardizedPublishResult
 */
export async function publishTikTokContent(
  content: Content,
  userTokens: TokenData,
  mediaContent?: { [mediaId: string]: string }
): Promise<StandardizedPublishResult> {
  try {
    // 1. Extract TikTok post
    const tiktokPosts = content.posts.tiktok || [];
    if (tiktokPosts.length === 0) {
      throw new Error("No TikTok posts found in content");
    }
    const post = tiktokPosts[0];

    // 2. Get valid access token and open_id
    const { account, accessToken } =
      await getValidTikTokAccessToken(userTokens);
    const openId = account.providerUserId;

    if (!openId) {
      throw new Error(
        "TikTok openId not found in userTokens. Please reconnect your TikTok account."
      );
    }

    // 3. Query creator info to get privacy level options
    console.log("🔍 Querying TikTok creator info...");
    const creatorInfo = await queryCreatorInfo(accessToken);
    console.log("✅ Creator info retrieved:", creatorInfo);

    // 4. Validate media constraints
    const mediaIds = post.media?.mediaIds || [];

    // TikTok requires at least one media item per post
    if (mediaIds.length === 0) {
      throw new Error("TikTok requires at least one media item per post");
    }

    // Get media data from mediaContent parameter
    const mediaData: string[] = [];

    // Collect media data for all mediaIds in this post
    for (const mediaId of mediaIds) {
      if (mediaContent?.[mediaId]) {
        mediaData.push(mediaContent[mediaId]);
      }
    }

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

    // 5. Handle different media types
    if (videos.length === 1) {
      // Video post
      const videoData = mediaData[0];
      if (!videoData) {
        throw new Error("No video data found for TikTok post");
      }

      // Clean the media data - remove data URL prefix if present
      let cleanVideoData = videoData;
      if (videoData.startsWith("data:")) {
        const commaIndex = videoData.indexOf(",");
        if (commaIndex !== -1) {
          cleanVideoData = videoData.substring(commaIndex + 1);
        }
      }

      const videoBuffer = Buffer.from(cleanVideoData, "base64");
      const videoSize = videoBuffer.length;

      // Validate video size
      if (videoSize === 0) {
        throw new Error("Video data is empty");
      }

      console.log(
        `📹 Video details: ${videoSize} bytes (${Math.round(videoSize / 1024 / 1024)}MB)`
      );

      // Validate video specs (dimensions, framerate, etc.)
      validateVideoSpecs(videoBuffer);

      // TikTok video size limits (4GB maximum according to Media Transfer Guide)
      const maxVideoSize = 4 * 1024 * 1024 * 1024; // 4GB
      if (videoSize > maxVideoSize) {
        throw new Error(
          `Video size (${videoSize} bytes) exceeds TikTok limit (${maxVideoSize} bytes)`
        );
      }

      // Validate video format (TikTok supports MP4, WebM, MOV)
      // Extract format from MIME type in data URL
      let videoFormat = "mp4"; // default fallback
      if (videoData.startsWith("data:")) {
        const mimeMatch = videoData.match(/data:([^;]+);/);
        if (mimeMatch) {
          const mimeType = mimeMatch[1];
          if (mimeType === "video/mp4") {
            videoFormat = "mp4";
          } else if (mimeType === "video/webm") {
            videoFormat = "webm";
          } else if (
            mimeType === "video/quicktime" ||
            mimeType === "video/mov"
          ) {
            videoFormat = "mov";
          } else {
            throw new Error(
              `Video MIME type ${mimeType} is not supported. TikTok supports: video/mp4, video/webm, video/quicktime`
            );
          }
        }
      }

      const supportedFormats = ["mp4", "webm", "mov"];
      if (!supportedFormats.includes(videoFormat)) {
        throw new Error(
          `Video format ${videoFormat} is not supported. TikTok supports: ${supportedFormats.join(", ")}`
        );
      }

      // Calculate chunking parameters
      const { chunkSize, totalChunkCount } = calculateChunkingParams(videoSize);

      console.log(
        `📦 TikTok video upload: videoSize=${videoSize}, chunkSize=${chunkSize}, totalChunkCount=${totalChunkCount}`
      );

      // Initialize video post
      const initData = await initVideoPost(
        accessToken,
        openId,
        post.content,
        videoSize,
        chunkSize,
        totalChunkCount
      );

      const uploadUrl = initData.data?.upload_url;
      const publishId = initData.data?.publish_id;

      if (!uploadUrl || !publishId) {
        console.error("❌ Init response:", initData);
        throw new Error("TikTok init did not return upload_url or publish_id");
      }

      console.log("✅ Video post initialized:", {
        publishId,
        uploadUrl: uploadUrl.substring(0, 50) + "...",
      });

      // Upload video chunks
      if (totalChunkCount === 1) {
        // Single chunk upload
        console.log("📤 Uploading single chunk...");
        const res = await fetch(uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type": "video/mp4",
            "Content-Range": `bytes 0-${videoBuffer.length - 1}/${videoBuffer.length}`,
            "Content-Length": videoBuffer.length.toString(),
          },
          body: videoBuffer,
        });

        if (!res.ok) {
          const err = await res.text();
          console.error("❌ Single chunk upload failed:", {
            status: res.status,
            statusText: res.statusText,
            error: err,
          });
          throw new Error(`Video upload failed: Status ${res.status} - ${err}`);
        }
        console.log("✅ Single chunk uploaded successfully");
      } else {
        // Multi-chunk upload
        await uploadVideoChunks(
          uploadUrl,
          videoBuffer,
          chunkSize,
          totalChunkCount
        );
      }

      console.log("✅ Video uploaded successfully");

      // Add a delay before checking status
      console.log("⏳ Waiting before status check...");
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Check post status
      const statusData = await checkPostStatus(accessToken, openId, publishId);
      console.log("✅ Post status checked:", statusData);

      return {
        success: true,
        postIds: [publishId],
      };
    } else if (images.length > 0 && images.length <= TIKTOK_IMAGE_LIMIT) {
      // Photo post using Pull from URL method
      // TikTok supports pulling photos from publicly accessible URLs
      // For now, we'll require the user to provide publicly accessible URLs
      // In the future, we can implement automatic CDN upload

      const photoUrls = mediaIds.map((mediaId, index) => {
        // Extract owner and filename from mediaId to compose URL
        // mediaId format is typically like: "cmdlypvtv000asajnqjnecfrn/5e3d1199-10ed-407c-b3c5-010d224b94f0.png"
        const [owner, filename] = mediaId.split('/');
        
        if (!owner || !filename) {
          throw new Error(`Invalid mediaId format: ${mediaId}. Expected format: owner/filename`);
        }
        
        // Compose the publicly accessible URL using the media route
        // This will use our fixed media route that handles the storage properly
        const mediaUrl = `${process.env.NEXT_PUBLIC_APP_URL}/media/${owner}/${filename}`;
        
        console.log(`🖼️ TikTok photo URL ${index + 1}:`, mediaUrl);
        
        return mediaUrl;
      });

      // Validate image formats (TikTok supports WebP, JPEG)
      const supportedImageFormats = ["webp", "jpeg", "jpg"];
      for (let i = 0; i < mediaData.length; i++) {
        const imageData = mediaData[i];
        let imageFormat = "jpeg"; // default fallback

        if (imageData.startsWith("data:")) {
          const mimeMatch = imageData.match(/data:([^;]+);/);
          if (mimeMatch) {
            const mimeType = mimeMatch[1];
            if (mimeType === "image/webp") {
              imageFormat = "webp";
            } else if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
              imageFormat = "jpeg";
            } else {
              throw new Error(
                `Image MIME type ${mimeType} is not supported. TikTok supports: image/webp, image/jpeg`
              );
            }
          }
        }

        if (!supportedImageFormats.includes(imageFormat)) {
          throw new Error(
            `Image format ${imageFormat} is not supported. TikTok supports: ${supportedImageFormats.join(", ")}`
          );
        }
      }

      // Validate image size (max 20MB per image)
      const maxImageSize = 20 * 1024 * 1024; // 20MB
      for (let i = 0; i < mediaData.length; i++) {
        if (mediaData[i].startsWith("data:")) {
          // For base64 data, calculate size
          const commaIndex = mediaData[i].indexOf(",");
          if (commaIndex !== -1) {
            const base64Data = mediaData[i].substring(commaIndex + 1);
            const imageSize = Math.ceil((base64Data.length * 3) / 4); // Approximate base64 to binary size
            if (imageSize > maxImageSize) {
              throw new Error(
                `Image ${i + 1} size (${imageSize} bytes) exceeds TikTok limit (${maxImageSize} bytes)`
              );
            }
          }
        }
      }

      console.log("🔄 Initializing TikTok photo post with URLs:", photoUrls);

      // Initialize photo post using Pull from URL
      const initData = await initPhotoPost(
        accessToken,
        openId,
        post.content,
        photoUrls
      );

      const publishId = initData.data?.publish_id;
      if (!publishId) {
        throw new Error("TikTok photo init did not return publish_id");
      }

      console.log("✅ Photo post initialized:", { publishId });

      // Check post status
      const statusData = await checkPostStatus(accessToken, openId, publishId);
      console.log("✅ Photo post status checked:", statusData);

      return {
        success: true,
        postIds: [publishId],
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
