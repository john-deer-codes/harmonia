// /app/api/shared-draft/[token]/comment/route.ts
import { NextRequest, NextResponse } from "next/server";
import {
  sharedDraftCommentsService,
  sharedDraftsService,
  notificationService,
} from "@/lib/db/services";
import { nanoid } from "nanoid";
import { getUserFromSession } from "@/lib/session";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const user = await getUserFromSession();
    const body = await request.json();

    const draft = await sharedDraftsService.getSharedDraftByToken(token);
    if (!draft) {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    if (!draft.canComment) {
      return NextResponse.json(
        { error: "Comments are disabled" },
        { status: 403 }
      );
    }

    const comment = {
      id: nanoid(),
      sharedDraftId: draft.id,
      content: body.content,
      authorId: user?.id || null,
      authorName: user?.name || "Anonymous",
      authorProfileUrl: user?.profile_image_url,
      createdAt: new Date().toISOString(),
      metadata: body.metadata,
      position: body.position !== undefined ? body.position : null, // Include the tweet position (handle 0 correctly)
      resolved: false,
      parentCommentId: body.parentCommentId || null,
    };

    await sharedDraftCommentsService.addComment(comment);

    // Send notification based on whether this is a reply or a new comment
    if (body.parentCommentId) {
      // This is a reply - get the parent comment's author
      const parentComment = await sharedDraftCommentsService.getCommentById(
        body.parentCommentId
      );
      if (parentComment?.authorId) {
        await notificationService.createCommentReplyNotification(
          draft.id,
          parentComment.authorId,
          comment.authorName,
          comment.authorId || "anonymous",
          token
        );
      }
    } else {
      // This is a new comment - notify the draft author
      await notificationService.createCommentNotification(
        draft.id,
        draft.creatorId,
        comment.authorName,
        comment.authorId || "anonymous",
        token
      );
    }

    return NextResponse.json({ comment });
  } catch (error) {
    console.error("Error adding comment:", error);
    return NextResponse.json(
      { error: "Failed to add comment" },
      { status: 500 }
    );
  }
}
