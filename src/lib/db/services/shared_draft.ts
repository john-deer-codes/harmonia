import { PrismaClient } from "@prisma/client";
import { createHash } from "crypto";
import { v4 as uuidv4 } from "uuid";
import {
  SharedDraftComment,
  SharedDraftInfo,
  CommentMetadata,
  SharedDraft,
} from "../schema";
import { DraftStatus } from "@/types/drafts";

export class PrismaSharedDraftsService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  // Create a new shared draft
  async createSharedDraft(draft: SharedDraft): Promise<void> {
    await this.prisma.shared_drafts.create({
      data: {
        id: draft.id,
        draftId: draft.draftId,
        createdAt: draft.createdAt,
        expiresAt: draft.expiresAt,
        canComment: draft.canComment,
        creatorId: draft.creatorId,
        accessToken: draft.accessToken,
        authorName: draft.authorName,
        authorHandle: draft.authorHandle,
        authorProfileUrl: draft.authorProfileUrl || null,
        shareState: draft.shareState,
        slotId: draft.slotId,
        campaignId: draft.campaignId,
        teamId: draft.teamId,
        status: draft.status,
      },
    });
  }

  // Get shared draft by access token
  async getSharedDraftByToken(
    accessToken: string
  ): Promise<SharedDraft | null> {
    const draft = await this.prisma.shared_drafts.findUnique({
      where: {
        accessToken,
        shareState: "active",
        expiresAt: {
          gt: new Date().toISOString(),
        },
      },
      include: {
        won_bids: true,
        campaignSlot: true,
        creator: {
          select: {
            verifiedType: true,
          },
        },
      },
    });

    return draft
      ? {
          id: draft.id,
          draftId: draft.draftId,
          createdAt: draft.createdAt,
          expiresAt: draft.expiresAt,
          canComment: draft.canComment,
          status: draft.status as DraftStatus,
          creatorId: draft.creatorId,
          accessToken: draft.accessToken,
          authorName: draft.authorName,
          authorHandle: draft.authorHandle,
          authorProfileUrl: draft.authorProfileUrl || undefined,
          authorVerifiedType: draft.creator?.verifiedType || "none",
          shareState: draft.shareState as "active" | "expired" | "revoked",
          slotId: draft.slotId || undefined,
          auctionCreatorId: draft.won_bids?.creatorId,
          auctionBuyerId: draft.won_bids?.buyerId,
          campaignId: draft.campaignId || undefined,
          campaignCreatorId: draft.campaignSlot?.acceptedCreatorId,
          campaignOwnerId: draft.campaignSlot?.campaignOwnerId,
          teamId: draft.teamId || undefined,
        }
      : null;
  }

  // Update existing shared draft for approval workflow
  async updateSharedDraftForApproval(
    id: string,
    teamId: string,
    status: DraftStatus,
    extendExpiration: boolean = true,
    shareState: string = "active"
  ): Promise<void> {
    const updateData: any = {
      canComment: true,
      shareState,
      status,
      teamId,
    };

    if (extendExpiration) {
      updateData.expiresAt = new Date(
        Date.now() + 14 * 24 * 60 * 60 * 1000
      ).toISOString();
    }

    await this.prisma.shared_drafts.update({
      where: { id },
      data: updateData,
    });
  }

  // Add a comment to a shared draft
  async addComment(comment: SharedDraftComment): Promise<void> {
    await this.prisma.shared_draft_comments.create({
      data: {
        id: comment.id,
        sharedDraftId: comment.sharedDraftId,
        content: comment.content,
        authorId: comment.authorId,
        authorName: comment.authorName,
        createdAt: comment.createdAt,
        position: comment.position,
        metadata: JSON.stringify(
          comment.metadata || {
            tweetId: "",
            highlightedContent: "",
            startOffset: 0,
            endOffset: 0,
          }
        ),
        resolved: comment.resolved || false,
        resolvedAt: comment.resolvedAt || undefined,
        resolvedBy: comment.resolvedBy || undefined,
      },
    });
  }

  // Resolve a comment
  async resolveComment(commentId: string, userId: string): Promise<void> {
    await this.prisma.shared_draft_comments.update({
      where: { id: commentId },
      data: {
        resolved: true,
        resolvedAt: new Date().toISOString(),
        resolvedBy: userId,
      },
    });
  }

  // Delete a comment
  async deleteComment(commentId: string): Promise<void> {
    await this.prisma.shared_draft_comments.delete({
      where: { id: commentId },
    });
  }

  // Get comments for a shared draft
  async getComments(sharedDraftId: string): Promise<SharedDraftComment[]> {
    const comments = await this.prisma.shared_draft_comments.findMany({
      where: { sharedDraftId },
      orderBy: { createdAt: "desc" },
    });

    return comments.map((comment) => {
      // Parse metadata and ensure it matches CommentMetadata
      const parsedMetadata = comment.metadata
        ? (JSON.parse(comment.metadata) as CommentMetadata)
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
        authorId: comment.authorId,
        authorName: comment.authorName,
        createdAt: comment.createdAt,
        position: comment.position || undefined,
        metadata: parsedMetadata,
        resolved: comment.resolved,
        resolvedAt:
          comment.resolvedAt === null ? undefined : comment.resolvedAt,
        resolvedBy:
          comment.resolvedBy === null ? undefined : comment.resolvedBy,
      };
    });
  }

  // Check if a user can modify a comment
  async canModifyComment(commentId: string, userId: string): Promise<boolean> {
    const comment = await this.prisma.shared_draft_comments.findUnique({
      where: { id: commentId },
      include: { sharedDraft: true },
    });

    return comment
      ? comment.authorId === userId || comment.sharedDraft.creatorId === userId
      : false;
  }

  // Delete expired shared drafts (this might be better handled by a background job)
  async cleanupExpiredDrafts(): Promise<void> {
    const now = new Date().toISOString();
    await this.prisma.shared_drafts.deleteMany({
      where: {
        expiresAt: { lte: now },
        shareState: "active",
      },
    });
  }

  // Get existing shared draft info
  async getSharedDraftInfoByDraftId(
    draftId: string
  ): Promise<SharedDraftInfo | null> {
    const draft = await this.prisma.shared_drafts.findFirst({
      where: {
        draftId,
        shareState: "active",
        expiresAt: {
          gt: new Date().toISOString(),
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return draft
      ? {
          id: draft.id,
          accessToken: draft.accessToken,
          canComment: draft.canComment,
          expiresAt: draft.expiresAt,
          shareState: draft.shareState as "active" | "expired" | "revoked",
        }
      : null;
  }

  // Update share settings
  async updateSharedDraftSettings(
    id: string,
    canComment: boolean
  ): Promise<void> {
    await this.prisma.shared_drafts.update({
      where: { id },
      data: { canComment },
    });
  }

  // Revoke a shared draft
  async revokeSharedDraft(id: string): Promise<void> {
    await this.prisma.shared_drafts.update({
      where: { id },
      data: { shareState: "revoked" },
    });
  }

  async createSharedDraftForWonBid(
    draftId: string,
    auctionCreatorId: string,
    auctionBuyerId: string,
    blockchainSlotId: string,
    expirationDays: number = 30,
    slotId?: string
  ): Promise<SharedDraft> {
    try {
      // Generate a unique access token based on the three IDs
      const accessToken = this.generateUniqueToken(
        auctionCreatorId,
        auctionBuyerId,
        blockchainSlotId
      );

      // Get team information for the buyer
      const auctionBuyerTeam = await this.prisma.teams.findUnique({
        where: { id: auctionBuyerId },
        include: {
          owner: {
            select: {
              displayName: true,
              username: true,
              profileImageUrl: true,
            },
          },
        },
      });

      if (!auctionBuyerTeam || !auctionBuyerTeam.owner) {
        throw new Error("Buyer team not found");
      }

      // Calculate expiration date (30 days from now by default)
      const now = new Date();
      const expiresAt = new Date(now);
      expiresAt.setDate(expiresAt.getDate() + expirationDays);

      // Create shared draft object
      const sharedDraft: SharedDraft = {
        id: uuidv4(),
        draftId,
        createdAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
        canComment: true, // Enable comments by default
        creatorId: auctionBuyerId,
        accessToken,
        status: "draft",
        authorName: auctionBuyerTeam.owner.displayName || auctionBuyerTeam.name,
        authorHandle: auctionBuyerTeam.owner.username,
        authorProfileUrl: auctionBuyerTeam.owner.profileImageUrl ?? undefined,
        shareState: "active",
        slotId,
        auctionBuyerId,
        auctionCreatorId,
      };

      // Create the shared draft in the database
      await this.createSharedDraft(sharedDraft);

      return sharedDraft;
    } catch (error) {
      console.error("Error creating shared draft for won bid:", error);
      throw error;
    }
  }

  async createSharedDraftForWonCampaignBid(
    draftId: string,
    campaignOwnerId: string,
    campaignCreatorId: string,
    campaignId: string,
    expirationDays: number = 30
  ): Promise<SharedDraft> {
    try {
      // Generate a unique access token based on the three IDs
      const accessToken = this.generateUniqueToken(
        campaignOwnerId,
        campaignCreatorId,
        campaignId
      );

      // Get team information for the creator
      const campaignCreatorTeam = await this.prisma.teams.findUnique({
        where: { id: campaignCreatorId },
        include: {
          owner: {
            select: {
              displayName: true,
              username: true,
              profileImageUrl: true,
            },
          },
        },
      });

      if (!campaignCreatorTeam || !campaignCreatorTeam.owner) {
        throw new Error("Creator team not found");
      }

      // Calculate expiration date (30 days from now by default)
      const now = new Date();
      const expiresAt = new Date(now);
      expiresAt.setDate(expiresAt.getDate() + expirationDays);

      console.log(" shared draft creating with", campaignId);

      // Create shared draft object
      const sharedDraft: SharedDraft = {
        id: uuidv4(),
        draftId,
        createdAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
        canComment: true, // Enable comments by default
        creatorId: campaignCreatorId,
        accessToken,
        status: "draft",
        authorName:
          campaignCreatorTeam.owner.displayName || campaignCreatorTeam.name,
        authorHandle: campaignCreatorTeam.owner.username,
        authorProfileUrl:
          campaignCreatorTeam.owner.profileImageUrl ?? undefined,
        shareState: "active",
        campaignId: campaignId,
        campaignCreatorId: campaignCreatorId,
        campaignOwnerId: campaignOwnerId,
      };

      // Create the shared draft in the database
      await this.createSharedDraft(sharedDraft);

      return sharedDraft;
    } catch (error) {
      console.error("Error creating shared draft for won bid:", error);
      throw error;
    }
  }

  // Helper method to generate a unique token based on the three IDs
  private generateUniqueToken(
    ownerId: string,
    secondParticipantId: string,
    blockchainResourceId: string
  ): string {
    // Create a deterministic hash from the three IDs
    // This ensures the same IDs always produce the same token
    const input = `${ownerId}_${secondParticipantId}_${blockchainResourceId}_${process.env.TOKEN_SECRET || "secret"}`;

    // Create a SHA-256 hash and return it as a hex string
    return createHash("sha256").update(input).digest("hex");
  }
}

// Helper function to create the service with a singleton-like approach
export function createSharedDraftsService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaSharedDraftsService(client);
}
