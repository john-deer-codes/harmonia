import { NextRequest, NextResponse } from "next/server";
import { publishLinkedInContent } from "@/lib/publisher/linkedin";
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

    if (!content.posts?.linkedIn || content.posts.linkedIn.length === 0) {
      return NextResponse.json(
        { error: "No LinkedIn posts found in content" },
        { status: 400 }
      );
    }

    console.log("🚀 Publishing LinkedIn content:", {
      socialAccountId: content.socialAccountId,
      postContent: content.posts.linkedIn[0].content,
      hasMedia: content.posts.linkedIn[0].media?.mediaIds?.length > 0,
      mediaContent: mediaContent ? Object.keys(mediaContent) : "none",
    });

    // Publish to LinkedIn
    const result = await publishLinkedInContent(
      content as Content,
      mediaContent
    );

    if (!result.success) {
      console.error("❌ LinkedIn publishing failed:", result.error);
      return NextResponse.json(
        { error: result.error || "LinkedIn publishing failed" },
        { status: 500 }
      );
    }

    console.log("✅ LinkedIn post published successfully:", result.postId);

    return NextResponse.json({
      success: true,
      postId: result.postId,
      message: "LinkedIn post published successfully",
    });
  } catch (error) {
    console.error("💥 LinkedIn publishing API error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}
