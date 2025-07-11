import { NextRequest, NextResponse } from "next/server";
import { Buffer } from "buffer";
import { prismaDb } from "@/lib/db/prisma_service";
import { refreshTikTokToken } from "@/lib/auth/tiktok";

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

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as TikTokPostBody;

    if (!body.socialAccountId || !body.videoUrl || !body.caption) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const { account, accessToken } = await getValidTikTokAccessToken(
      body.socialAccountId
    );
    const openId = account.providerUserId;

    // Fetch video binary data (supports base64 data URL or remote URL)
    let videoBuffer: Buffer;
    if (body.videoUrl.startsWith("data:")) {
      const base64 = body.videoUrl.split(",").pop() || "";
      videoBuffer = Buffer.from(base64, "base64");
    } else {
      const fileRes = await fetch(body.videoUrl);
      if (!fileRes.ok) {
        throw new Error("Unable to fetch video from provided URL");
      }
      const arrayBuf = await fileRes.arrayBuffer();
      videoBuffer = Buffer.from(arrayBuf);
    }

    // Upload video then create post
    const videoId = await uploadVideoToTikTok(accessToken, openId, videoBuffer);
    const publishResponse = await createTikTokPost(
      accessToken,
      openId,
      videoId,
      body.caption
    );

    // TODO: Optionally log published content via publishedContentService

    return NextResponse.json({ success: true, data: publishResponse });
  } catch (err: any) {
    console.error("Error posting to TikTok:", err);
    return NextResponse.json(
      { error: err.message || "Failed to post to TikTok" },
      { status: 500 }
    );
  }
}
