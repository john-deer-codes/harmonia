import { refreshTikTokToken } from "../auth/tiktok";
import { prismaDb } from "../db/prisma_service";

interface TikTokPostBody {
  socialAccountId: string; // ID from social_accounts table
  videoUrl: string; // Base64 data URL *or* remote publicly accessible URL of video (mp4)
  caption: string; // Caption text (max 150 characters)
}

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
async function uploadVideoToTikTok(
  accessToken: string,
  openId: string,
  videoBuffer: Buffer
) {
  // Step 1: Get upload URL
  const uploadInfoRes = await fetch(
    `https://open.tiktokapis.com/v2/post/publish/video/upload_url/?open_id=${openId}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!uploadInfoRes.ok) {
    const err = await uploadInfoRes.text();
    throw new Error(`TikTok upload_url error: ${err}`);
  }

  const uploadInfo = await uploadInfoRes.json();
  const { upload_url, video_id } = uploadInfo.data || uploadInfo;

  if (!upload_url || !video_id) {
    throw new Error("Invalid upload_url response from TikTok");
  }

  // Step 2: Upload the binary video file to the returned URL
  const uploadRes = await fetch(upload_url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/octet-stream",
    },
    body: videoBuffer,
  });

  if (!uploadRes.ok) {
    const err = await uploadRes.text();
    throw new Error(`TikTok video upload failed: ${err}`);
  }

  return video_id;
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
