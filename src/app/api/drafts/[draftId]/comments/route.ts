import { NextRequest, NextResponse } from "next/server";
import { prismaDb } from "@/lib/db/prisma_service";

// GET /api/drafts/[draftId]/comments – Return all comments for the given draft
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ draftId: string }> }
) {
  try {
    const { draftId } = await params;

    // Find every shared draft that references this draft ID
    const sharedDrafts = await prismaDb.shared_drafts.findMany({
      where: { draftId },
      select: { id: true },
    });

    // If no shared drafts exist we can bail out early
    if (sharedDrafts.length === 0) {
      return NextResponse.json({ comments: [], hasSharedDraft: false });
    }

    const sharedDraftIds = sharedDrafts.map((d) => d.id);

    // Pull every comment that belongs to any of those shared drafts
    const rawComments = await prismaDb.draft_comments.findMany({
      where: {
        sharedDraftId: { in: sharedDraftIds },
      },
      orderBy: { createdAt: "asc" },
      include: {
        socialAccount: {
          select: {
            profileImageUrl: true,
          },
        },
      },
    });

    const comments = rawComments.map((comment) => {
      let metadata: any = {
        tweetId: "",
        highlightedContent: "",
        startOffset: 0,
        endOffset: 0,
      };

      try {
        if (comment.metadata) {
          metadata =
            typeof comment.metadata === "string"
              ? JSON.parse(comment.metadata as unknown as string)
              : (comment.metadata as any);
        }
      } catch (_err) {
        // If parsing fails we just keep the default shape
      }

      return {
        id: comment.id,
        sharedDraftId: comment.sharedDraftId,
        content: comment.content,
        authorId: comment.socialAccountId,
        authorName: comment.authorName,
        authorProfileUrl: comment.socialAccount?.profileImageUrl ?? undefined,
        createdAt: comment.createdAt.toISOString(),
        position: comment.position ?? undefined,
        metadata,
        resolved: comment.resolved,
        resolvedAt: comment.resolvedAt?.toISOString() ?? undefined,
        resolvedBy: comment.resolvedBy ?? undefined,
        parentCommentId: comment.parentCommentId ?? undefined,
      };
    });

    return NextResponse.json({ comments, hasSharedDraft: true });
  } catch (error) {
    console.error("Error fetching comments for draft:", error);
    return NextResponse.json(
      { error: "Failed to fetch comments" },
      { status: 500 }
    );
  }
}
