import { NextRequest, NextResponse } from "next/server";
import { publishTikTokContent } from "@/lib/publisher/tiktok";
import { Content } from "@/types/drafts";

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body = await request.json();
    const { content, mediaContent } = body;

    // Validate required fields
    if (!content) {
      return NextResponse.json(
        { error: "Content is required" },
        { status: 400 }
      );
    }

    // Validate content structure
    if (!content.socialAccountId) {
      return NextResponse.json(
        { error: "Social account ID is required" },
        { status: 400 }
      );
    }

    if (!content.posts?.tiktok || content.posts.tiktok.length === 0) {
      return NextResponse.json(
        { error: "No TikTok posts found in content" },
        { status: 400 }
      );
    }

    console.log("🚀 Publishing TikTok content:", {
      socialAccountId: content.socialAccountId,
      postContent: content.posts.tiktok[0].content,
      hasMedia: content.posts.tiktok[0].media?.mediaIds?.length > 0,
      mediaContent: mediaContent ? Object.keys(mediaContent) : "none",
    });

    // Publish to TikTok
    const result = await publishTikTokContent(content as Content, mediaContent);

    if (!result.success) {
      console.error("❌ TikTok publishing failed:", result.error);
      return NextResponse.json(
        { error: result.error || "TikTok publishing failed" },
        { status: 500 }
      );
    }

    console.log("✅ TikTok post published successfully:", result.postId);

    return NextResponse.json({
      success: true,
      postId: result.postId,
      message: "TikTok post published successfully",
    });
  } catch (error) {
    console.error("💥 TikTok publishing API error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}
