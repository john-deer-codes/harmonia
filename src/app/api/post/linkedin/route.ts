import { NextRequest, NextResponse } from "next/server";
import { prismaDb } from "@/lib/db/prisma_service";
import { refreshLinkedInToken } from "@/lib/auth/linkedin";

interface LinkedInPostBody {
  socialAccountId: string; // ID from social_accounts
  text: string; // Post text content
  mediaUrl?: string; // Optional URL to an image (only single image handled for MVP)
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

// Minimal LinkedIn share API (UGC) implementation – text-only for now
async function createLinkedInPost(
  accessToken: string,
  authorUrn: string,
  text: string
) {
  const url = "https://api.linkedin.com/v2/ugcPosts";

  const payload = {
    author: authorUrn,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: {
          text,
        },
        shareMediaCategory: "NONE",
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
    throw new Error(`LinkedIn API error: ${res.status} - ${errText}`);
  }

  return res.json();
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as LinkedInPostBody;

    if (!body.socialAccountId || !body.text) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Get valid token & account
    const { account, accessToken } = await getValidLinkedInAccessToken(
      body.socialAccountId
    );

    const authorUrn = `urn:li:person:${account.providerUserId}`;

    const responseData = await createLinkedInPost(
      accessToken,
      authorUrn,
      body.text
    );

    // TODO: Optionally log published post via publishedContentService

    return NextResponse.json({ success: true, data: responseData });
  } catch (err: any) {
    console.error("Error posting to LinkedIn:", err);
    return NextResponse.json(
      { error: err.message || "Failed to post to LinkedIn" },
      { status: 500 }
    );
  }
}
