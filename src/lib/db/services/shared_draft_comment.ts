import { PrismaClient } from "@prisma/client";
import { SharedDraftComment, CommentMetadata } from "../schema";

export class PrismaSharedDraftCommentsService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Add a comment to a shared draft
  async addComment(comment: SharedDraftComment): Promise<void> {
    try {
      // If this is a reply, check if the parent already has a reply (optional, for better UX)
      if (comment.parentCommentId) {
        const existingReply = await this.prisma.draft_comments.findFirst({
          where: { parentCommentId: comment.parentCommentId },
        });
        if (existingReply) {
          throw new Error("This comment already has a reply.");
        }
      }
      await this.prisma.draft_comments.create({
        data: {
          id: comment.id,
          sharedDraftId: comment.sharedDraftId,
          content: comment.content,
          socialAccountId: comment.authorId, // Map authorId to socialAccountId
          authorName: comment.authorName,
          createdAt: comment.createdAt,
          position: comment.position,
          metadata:
            comment.metadata as unknown as import("@prisma/client").Prisma.JsonObject,
          resolved: comment.resolved || false,
          resolvedAt:
            comment.resolvedAt === null ? undefined : comment.resolvedAt,
          resolvedBy:
            comment.resolvedBy === null ? undefined : comment.resolvedBy,
          parentCommentId: comment.parentCommentId || null,
        },
      });
    } catch (error) {
      console.error("Error adding shared draft comment:", error);
      throw new Error("Failed to add shared draft comment");
    }
  }

  // Resolve a comment
  async resolveComment(commentId: string, userId: string): Promise<void> {
    try {
      await this.prisma.draft_comments.update({
        where: { id: commentId },
        data: {
          resolved: true,
          resolvedAt: new Date().toISOString(),
          resolvedBy: userId,
        },
      });
    } catch (error) {
      console.error("Error resolving shared draft comment:", error);
      throw new Error("Failed to resolve shared draft comment");
    }
  }

  // Delete a comment
  async deleteComment(commentId: string): Promise<void> {
    try {
      await this.prisma.draft_comments.delete({
        where: { id: commentId },
      });
    } catch (error) {
      console.error("Error deleting shared draft comment:", error);
      throw new Error("Failed to delete shared draft comment");
    }
  }

  // Get comments for a shared draft
  async getComments(sharedDraftId: string): Promise<SharedDraftComment[]> {
    try {
      const comments = await this.prisma.draft_comments.findMany({
        where: { sharedDraftId },
        orderBy: { createdAt: "desc" },
        include: {
          socialAccount: {
            select: {
              profileImageUrl: true,
            },
          },
        },
      });

      return comments.map((comment) => {
        const parsedMetadata = comment.metadata
          ? (comment.metadata as unknown as CommentMetadata)
          : {
              tweetId: "",
              highlightedContent: "",
              startOffset: 0,
              endOffset: 0,
            };

        return {
          id: comment.id,
          sharedDraftId: comment.sharedDraftId,
          content: comment.content,
          authorId: comment.socialAccountId, // Add authorId for SharedDraftComment
          socialAccountId: comment.socialAccountId,
          authorName: comment.authorName,
          authorProfileUrl: comment.socialAccount?.profileImageUrl ?? undefined,
          createdAt: comment.createdAt.toISOString(),
          position: comment.position || undefined,
          metadata: parsedMetadata,
          resolved: comment.resolved,
          resolvedAt:
            comment.resolvedAt === null || comment.resolvedAt === undefined
              ? undefined
              : comment.resolvedAt.toISOString(),
          resolvedBy:
            comment.resolvedBy === null ? undefined : comment.resolvedBy,
          parentCommentId: comment.parentCommentId || undefined,
        };
      });
    } catch (error) {
      console.error("Error retrieving shared draft comments:", error);
      throw new Error("Failed to retrieve shared draft comments");
    }
  }

  // Check if a user can modify a comment
  async canModifyComment(commentId: string, userId: string): Promise<boolean> {
    try {
      const comment = await this.prisma.draft_comments.findUnique({
        where: { id: commentId },
        include: { sharedDraft: true },
      });

      return comment
        ? comment.socialAccountId === userId ||
            comment.sharedDraft?.socialAccountId === userId
        : false;
    } catch (error) {
      console.error("Error checking comment modification permissions:", error);
      throw new Error("Failed to check comment modification permissions");
    }
  }

  async getCommentById(commentId: string) {
    try {
      const comment = await this.prisma.draft_comments.findUnique({
        where: { id: commentId },
        include: {
          socialAccount: {
            select: {
              profileImageUrl: true,
            },
          },
        },
      });

      if (!comment) return null;

      const parsedMetadata = comment.metadata
        ? (comment.metadata as unknown as CommentMetadata)
        : {
            tweetId: "",
            highlightedContent: "",
            startOffset: 0,
            endOffset: 0,
          };

      return {
        id: comment.id,
        sharedDraftId: comment.sharedDraftId,
        content: comment.content,
        authorId: comment.socialAccountId, // Add authorId for SharedDraftComment
        socialAccountId: comment.socialAccountId,
        authorName: comment.authorName,
        authorProfileUrl: comment.socialAccount?.profileImageUrl ?? undefined,
        createdAt: comment.createdAt,
        position: comment.position || undefined,
        metadata: parsedMetadata,
        resolved: comment.resolved,
        resolvedAt:
          comment.resolvedAt === null ? undefined : comment.resolvedAt,
        resolvedBy:
          comment.resolvedBy === null ? undefined : comment.resolvedBy,
        parentCommentId: comment.parentCommentId || undefined,
      };
    } catch (error) {
      console.error("Error retrieving comment by ID:", error);
      throw new Error("Failed to retrieve comment");
    }
  }

  // Get comments by draft ID (for read-only display in editor)
  async getCommentsByDraftId(draftId: string): Promise<SharedDraftComment[]> {
    try {
      // First find the active shared draft for this draft ID
      const sharedDraft = await this.prisma.shared_drafts.findFirst({
        where: {
          draftId,
          status: "active",
        },
        orderBy: { createdAt: "desc" },
      });

      if (!sharedDraft) {
        return [];
      }

      // Get comments for this shared draft
      const comments = await this.prisma.draft_comments.findMany({
        where: { sharedDraftId: sharedDraft.id },
        orderBy: { createdAt: "asc" }, // Chronological order for better UX
        include: {
          socialAccount: {
            select: {
              profileImageUrl: true,
            },
          },
        },
      });

      return comments.map((comment) => {
        const parsedMetadata = comment.metadata
          ? (comment.metadata as unknown as CommentMetadata)
          : {
              tweetId: "",
              highlightedContent: "",
              startOffset: 0,
              endOffset: 0,
            };

        return {
          id: comment.id,
          sharedDraftId: comment.sharedDraftId,
          content: comment.content,
          authorId: comment.socialAccountId, // Add authorId for SharedDraftComment
          socialAccountId: comment.socialAccountId,
          authorName: comment.authorName,
          authorProfileUrl: comment.socialAccount?.profileImageUrl ?? undefined,
          createdAt: comment.createdAt.toISOString(),
          position: comment.position || undefined,
          metadata: parsedMetadata,
          resolved: comment.resolved,
          resolvedAt:
            comment.resolvedAt === null || comment.resolvedAt === undefined
              ? undefined
              : comment.resolvedAt.toISOString(),
          resolvedBy:
            comment.resolvedBy === null ? undefined : comment.resolvedBy,
          parentCommentId: comment.parentCommentId || undefined,
        };
      });
    } catch (error) {
      console.error("Error retrieving comments by draft ID:", error);
      throw new Error("Failed to retrieve comments by draft ID");
    }
  }

  // Check if a draft has a shared draft (for determining if comments are available)
  async getSharedDraftInfoByDraftId(draftId: string): Promise<{
    id: string;
    accessToken: string;
    canComment: boolean;
    expiresAt: string | null;
    status: string;
  } | null> {
    try {
      const draft = await this.prisma.shared_drafts.findFirst({
        where: {
          draftId,
          status: "active",
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          accessToken: true,
          canComment: true,
          expiresAt: true,
          status: true,
        },
      });

      if (!draft) return null;
      return {
        id: draft.id,
        accessToken: draft.accessToken,
        canComment: draft.canComment,
        expiresAt: draft.expiresAt ? draft.expiresAt.toISOString() : null,
        status: String(draft.status),
      };
    } catch (error) {
      console.error("Error retrieving shared draft info by draft ID:", error);
      throw new Error("Failed to retrieve shared draft info");
    }
  }
}

// Helper function to create the service with a singleton-like approach
export function createSharedDraftCommentsService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaSharedDraftCommentsService(client);
}
