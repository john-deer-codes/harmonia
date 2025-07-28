import { NextRequest, NextResponse } from "next/server";
import { sharedDraftCommentsService } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ draftId: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { draftId } = await params;

    if (!draftId) {
      return NextResponse.json(
        { error: "Draft ID is required" },
        { status: 400 }
      );
    }

    // Get comments for this draft
    const comments =
      await sharedDraftCommentsService.getCommentsByDraftId(draftId);

    // Check if there's a shared draft (even if no comments yet)
    const sharedDraftInfo =
      await sharedDraftCommentsService.getSharedDraftInfoByDraftId(draftId);

    return NextResponse.json({
      comments,
      hasSharedDraft: !!sharedDraftInfo,
    });
  } catch (error) {
    console.error("Error fetching draft comments:", error);
    return NextResponse.json(
      { error: "Failed to fetch comments" },
      { status: 500 }
    );
  }
}
