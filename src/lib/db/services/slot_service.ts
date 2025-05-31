// src/services/slotService.ts
import { PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";
import { PublicKey } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import { notificationService, sharedDraftsService } from "@/lib/services";

export interface SlotWithMeta {
  id: string;
  date: string;
  time: string;
  expectedEngagement: number;
  maxRevisions: number;
  publicKey?: PublicKey;
  blockchainSlotId?: string;
  tag?: string;
}

export interface SoldSlotWithMetadata {
  id: string;
  slotDate: string;
  slotTime: string;
  expectedEngagement: number;
  maxRevisions: number;
  revisionsLeft: number;
  description: string;
  blockchainSlotId?: string;
  buyerId: string;
  creatorId: string;
  creatorName: string;
  creatorImgUrl: string;
  sharedDraftId?: string;
}

export class PrismaSlotService {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  /**
   * Fetch available slots for a user that can be auctioned
   * Only returns non-recurring slots with "available" status
   */
  async getAvailableSlotsForAuction(userId: string): Promise<SlotWithMeta[]> {
    try {
      const availableSlots = await this.prisma.user_slots.findMany({
        where: {
          userId,
          isRecurring: false,
          status: "available",
          // Only get future slots
          specificDate: {
            gte: new Date().toISOString().split("T")[0],
          },
        },
        orderBy: {
          specificDate: "asc",
        },
        include: {
          // Include tag data if needed
        },
      });

      // Transform to the expected format
      return availableSlots.map((slot) => ({
        id: slot.id,
        date: slot.specificDate ?? "",
        time: slot.startTime,
        expectedEngagement: slot.expectedEngagement ?? 4.5,
        maxRevisions: slot.maxRevisions,
        blockchainSlotId: slot.blockchainSlotId ?? undefined,
        tag: slot.tag ?? undefined,
      }));
    } catch (error) {
      console.error("Error fetching available slots:", error);
      throw error;
    }
  }

  /**
   * Create a new slot in the database
   */
  async createSlot(
    userId: string,
    slotData: {
      date: string;
      time: string;
      isRecurring: boolean;
      tag?: string;
      expectedEngagement?: number;
      maxRevisions?: number;
      day?: string;
    }
  ): Promise<string> {
    try {
      const now = new Date().toISOString();

      // For non-recurring slots, calculate day of week
      let day = slotData.day;
      if (!slotData.isRecurring && slotData.date && !day) {
        const date = new Date(slotData.date);
        day = [
          "Sunday",
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ][date.getDay()];
      }

      // Create the slot in the database
      const slot = await this.prisma.user_slots.create({
        data: {
          id: uuidv4(),
          userId,
          day: day || "Monday",
          startTime: slotData.time,
          tag: slotData.tag,
          isRecurring: slotData.isRecurring,
          specificDate: slotData.isRecurring ? null : slotData.date,
          status: "available",
          expectedEngagement: slotData.expectedEngagement ?? 4.5,
          maxRevisions: slotData.maxRevisions ?? 3,
          createdAt: now,
          updatedAt: now,
        },
      });

      return slot.id;
    } catch (error) {
      console.error("Error creating slot:", error);
      throw error;
    }
  }

  /**
   * Mark a slot as being auctioned
   */
  async markSlotAsAuctioned(
    slotId: string,
    auctionId: string,
    blockchainSlotId?: string
  ): Promise<void> {
    try {
      await this.prisma.user_slots.update({
        where: { id: slotId },
        data: {
          status: "auctioned",
          auctionId,
          blockchainSlotId,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error marking slot as auctioned:", error);
      throw error;
    }
  }

  /**
   * Create a slot on blockchain and link it to database slot
   */
  async linkSlotToBlockchain(
    slotId: string,
    blockchainSlotId: string
  ): Promise<void> {
    try {
      await this.prisma.user_slots.update({
        where: { id: slotId },
        data: {
          blockchainSlotId,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error linking slot to blockchain:", error);
      throw error;
    }
  }

  /**
   * Get slots won by a specific user with option to include expired slots
   * @param userId The user ID to get won slots for
   * @param includeExpired Whether to include slots with dates in the past
   * @returns Array of won slots with metadata
   */
  async getWonSlotsByUser(
    userId: string,
    includeExpired: boolean = false
  ): Promise<Array<SoldSlotWithMetadata>> {
    try {
      // Get the current date at the start of the day for comparison
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayIsoDate = today.toISOString().split("T")[0];

      // Build the query conditions
      const whereConditions: any = {
        buyerId: userId,
      };

      // Only add the date filter if we don't want expired slots
      if (!includeExpired) {
        whereConditions.slotDate = {
          gte: todayIsoDate,
        };
      }

      // console.dir(whereConditions, { depth: null });

      // Find won bids for this user with slot information
      const wonSlots = await this.prisma.won_bids.findMany({
        where: whereConditions,
        include: {
          slot: true,
          auction: {
            select: {
              title: true,
              description: true,
            },
          },
          creator: {
            select: {
              name: true,
              username: true,
              profileImageUrl: true,
            },
          },
          sharedDraft: true,
        },
        orderBy: {
          slotDate: "asc",
        },
      });

      // Transform to the expected format
      return wonSlots.map((wonSlot) => ({
        id: wonSlot.id,
        slotDate: wonSlot.slotDate,
        slotTime: wonSlot.slotTime,
        expectedEngagement: wonSlot.slot.expectedEngagement ?? 4.5,
        maxRevisions: wonSlot.maxRevisions,
        revisionsLeft: wonSlot.maxRevisions - wonSlot.revisionsUsed,
        description: wonSlot.auction.description || "No description provided",
        blockchainSlotId: wonSlot.slot.blockchainSlotId || undefined,
        buyerId: wonSlot.buyerId,
        creatorId: wonSlot.creatorId,
        creatorName:
          wonSlot.creator.name || wonSlot.creator.username || "Unknown Creator",
        creatorImgUrl:
          wonSlot.creator.profileImageUrl ||
          "https://avatar.iran.liara.run/public",
        sharedDraftId: wonSlot.sharedDraftId || undefined,
      }));
    } catch (error) {
      console.error("Error fetching won slots for user:", error);
      throw error;
    }
  }

  /**
   * Link a shared draft to a won bid slot for collaboration
   * @param wonBidId The id of the won bid
   * @param sharedDraftId The id of the shared draft to link
   */
  async linkSharedDraftToWonBid(
    wonBidId: string,
    sharedDraftId: string
  ): Promise<void> {
    try {
      await this.prisma.won_bids.update({
        where: { id: wonBidId },
        data: {
          sharedDraftId,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error linking shared draft to won bid:", error);
      throw error;
    }
  }

  /**
   * Increment the revision count for a won bid
   * @param wonBidId The id of the won bid
   * @returns The updated won bid with new revision count
   * @throws Error if maximum revisions have been exceeded
   */
  async incrementRevisionCount(wonBidId: string): Promise<{
    revisionsUsed: number;
    maxRevisions: number;
  }> {
    try {
      // First, get the current won bid to check revisions
      const currentWonBid = await this.prisma.won_bids.findUnique({
        where: { id: wonBidId },
        select: { revisionsUsed: true, maxRevisions: true },
      });

      if (!currentWonBid) {
        throw new Error(`Won bid with ID ${wonBidId} not found`);
      }

      // Check if max revisions would be exceeded
      if (currentWonBid.revisionsUsed >= currentWonBid.maxRevisions) {
        throw new Error(
          `Maximum number of revisions (${currentWonBid.maxRevisions}) has been reached`
        );
      }

      // Increment the revision count
      const updatedWonBid = await this.prisma.won_bids.update({
        where: { id: wonBidId },
        data: {
          revisionsUsed: {
            increment: 1,
          },
          updatedAt: new Date().toISOString(),
        },
        select: {
          revisionsUsed: true,
          maxRevisions: true,
        },
      });

      return updatedWonBid;
    } catch (error) {
      console.error("Error incrementing revision count:", error);
      throw error;
    }
  }

  /**
   * Get detailed information about a specific won bid
   * @param wonBidId The id of the won bid
   * @returns Detailed won bid information with related entities
   */
  async getWonBidDetails(wonBidId: string): Promise<any> {
    try {
      const wonBid = await this.prisma.won_bids.findUnique({
        where: { id: wonBidId },
        include: {
          slot: true,
          auction: true,
          creator: {
            select: {
              userId: true,
              username: true,
              name: true,
              profileImageUrl: true,
              verified: true,
            },
          },
          buyer: {
            select: {
              userId: true,
              username: true,
              name: true,
              profileImageUrl: true,
            },
          },
          sharedDraft: true,
        },
      });

      if (!wonBid) {
        throw new Error(`Won bid with ID ${wonBidId} not found`);
      }

      return wonBid;
    } catch (error) {
      console.error("Error getting won bid details:", error);
      throw error;
    }
  }

  /**
   * Get won bid details by slot ID
   * @param slotId The ID of the slot to get won bid details for
   * @returns Won bid details with related entities, or null if no won bid exists
   */
  async getWonBidDetailsBySlotId(slotId: string): Promise<any> {
    try {
      const wonBid = await this.prisma.won_bids.findUnique({
        where: {
          slotId: slotId,
        },
        select: {
          maxRevisions: true,
          revisionsUsed: true,
          slotDate: true,
          slotTime: true,
          slot: {
            select: {
              expectedEngagement: true,
            },
          },
          auction: {
            select: {
              title: true,
              description: true,
            },
          },
          buyerId: true,
          creator: {
            select: {
              name: true,
              userId: true,
              profileImageUrl: true,
              verified: true,
            },
          },
          sharedDraft: {
            select: {
              draftId: true,
              accessToken: true,
            },
          },
        },
      });

      if (!wonBid) {
        return null;
      }

      return wonBid;
    } catch (error) {
      console.error("Error getting won bid details by slot ID:", error);
      throw error;
    }
  }

  async createSharedDraftForWonSlotBid(
    wonBidId: string,
    draftId: string
  ): Promise<string | null> {
    try {
      // Get the won bid with related data
      const wonBid = await this.prisma.won_bids.findUnique({
        where: { id: wonBidId },
        include: {
          slot: true,
        },
      });

      if (!wonBid) {
        throw new Error(`Won bid with ID ${wonBidId} not found`);
      }

      // Create the shared draft
      const sharedDraft = await sharedDraftsService.createSharedDraftForWonBid(
        draftId,
        wonBid.creatorId,
        wonBid.buyerId,
        wonBid.slotId
      );

      // Link the shared draft to the won bid
      await this.linkSharedDraftToWonBid(wonBidId, sharedDraft.id);

      return sharedDraft.accessToken;
    } catch (error) {
      console.error("Error creating shared draft for won bid:", error);
      return null;
    }
  }

  /**
   * Submit content for review or send back for revisions
   */

  async updateSubmissionStatus(
    slotId: string,
    isSubmitted: boolean,
    incrementRevision: boolean = false,
    rejectionReason: string
  ): Promise<any> {
    try {
      const updateData: any = {
        isSubmitted,
        updatedAt: new Date().toISOString(),
      };

      let revisionsUsed: number = 0;
      // If sending back for revisions, increment the revision count
      if (incrementRevision) {
        const current = await this.prisma.won_bids.findUnique({
          where: { slotId },
          select: { revisionsUsed: true, maxRevisions: true },
        });

        if (!current) {
          throw new Error(`Won bid with slot ID ${slotId} not found`);
        }

        if (current.revisionsUsed >= current.maxRevisions) {
          throw new Error(
            `Maximum revisions (${current.maxRevisions}) reached`
          );
        }

        revisionsUsed = current.revisionsUsed;

        updateData.revisionsUsed = { increment: 1 };
      }

      const updatedWonBid = await this.prisma.won_bids.update({
        where: { slotId },
        data: updateData,
        include: {
          slot: true,
          auction: true,
          creator: true,
          buyer: true,
          sharedDraft: true,
        },
      });

      // NEW CODE: Update shared draft status if it exists
      if (updatedWonBid.sharedDraft && isSubmitted) {
        await this.prisma.shared_drafts.update({
          where: { id: updatedWonBid.sharedDraft.id },
          data: {
            status: "pending_approval",
          },
        });
      } else if (updatedWonBid.sharedDraft && incrementRevision) {
        // If sending back for revisions, set status back to "draft"
        await this.prisma.shared_drafts.update({
          where: { id: updatedWonBid.sharedDraft.id },
          data: {
            status: "draft",
          },
        });
      }

      // If sending back for revisions, update draft content status from pending_approval to draft
      if (updatedWonBid.sharedDraft && incrementRevision) {
        // Get the draft ID and type from shared draft
        const { draftId, draftType } = updatedWonBid.sharedDraft;

        if (draftType === "tweet") {
          // Update tweet status back to draft
          await this.prisma.draft_tweets.update({
            where: { id: draftId },
            data: {
              status: "draft",
              updatedAt: new Date().toISOString(),
            },
          });
        } else if (draftType === "thread") {
          // Update thread status back to draft
          await this.prisma.draft_threads.update({
            where: { id: draftId },
            data: {
              status: "draft",
              updatedAt: new Date().toISOString(),
            },
          });

          // Also update all tweets in the thread
          const thread = await this.prisma.draft_threads.findUnique({
            where: { id: draftId },
            select: { tweetIds: true },
          });

          if (thread) {
            // Parse the JSON array of tweet IDs
            const tweetIds = JSON.parse(thread.tweetIds);

            // Update all tweets in the thread to draft status
            await this.prisma.draft_tweets.updateMany({
              where: {
                id: { in: tweetIds },
              },
              data: {
                status: "draft",
                updatedAt: new Date().toISOString(),
              },
            });
          }
        }
      }

      // Send notifications based on the action
      if (isSubmitted) {
        const submissionMessage =
          revisionsUsed == 0
            ? `<a href='/shared/${updatedWonBid.sharedDraft?.accessToken}'>New content</a> has been submitted for your auction slot <a href='/slots/${updatedWonBid.auction.id}'>${updatedWonBid.auction.title}</a>. Please review at your earliest convenience.`
            : `<a href='/shared/${updatedWonBid.sharedDraft?.accessToken}'>Updated content</a> has been submitted for your auction slot <a href='/slots/${updatedWonBid.auction.id}'>${updatedWonBid.auction.title}</a>. This is revision #${revisionsUsed} of the content.`;

        // Content was submitted - notify the creator
        await notificationService.createNotification({
          userId: updatedWonBid.creatorId,
          type: "content_submitted",
          title: "Content Submitted for Review",
          content: submissionMessage,
          sourceId: updatedWonBid.auction.id,
          sourceType: "auction",
          isRead: false,
          isPinned: false,
          isImportant: true,
          createdAt: new Date().toISOString(),
          actorId: updatedWonBid.buyerId,
          actorName: updatedWonBid.buyer.name,
          actorUsername: updatedWonBid.buyer.username,
          actorProfileUrl: updatedWonBid.buyer.profileImageUrl!,
        });
      } else if (incrementRevision) {
        // Content was sent back for revisions - notify the buyer
        await notificationService.createNotification({
          userId: updatedWonBid.buyerId,
          type: "revision_requested",
          title: "Revision Requested",
          content: `The creator has requested revisions for your content in auctioned slot <a href='/slots/${updatedWonBid.auction.id}' style="color: #1da1f2; text-decoration: none; font-weight: medium;">${updatedWonBid.auction.title}</a>. <span style="display: inline-block; margin-top: 8px; font-weight: medium; color: #e7e9ea;">Revisions remaining: <span style="color: #1da1f2;">${updatedWonBid.maxRevisions - updatedWonBid.revisionsUsed}</span></span>. <div style="margin-top: 12px; margin-bottom: 12px; padding: 12px; border-radius: 12px; background-color: #16181c; border: 1px solid #2f3336; color: #e7e9ea; font-size: 14px;">${rejectionReason}</div> <a href='/content/compose/twitter/?content=${updatedWonBid.sharedDraftId}' style="display: inline-block; background-color: #1da1f2; color: white; padding: 10px 16px; border-radius: 9999px; text-decoration: none; font-weight: medium; font-size: 14px; text-align: center; transition: background-color 0.2s;">Access the draft here</a>`,
          sourceId: updatedWonBid.auction.id,
          sourceType: "auction",
          isRead: false,
          isPinned: false,
          isImportant: true,
          createdAt: new Date().toISOString(),
          actorId: updatedWonBid.creatorId,
          actorName: updatedWonBid.creator.name,
          actorUsername: updatedWonBid.creator.username,
          actorProfileUrl: updatedWonBid.creator.profileImageUrl!,
        });
      }

      return updatedWonBid;
    } catch (error) {
      console.error("Error updating submission status:", error);
      throw error;
    }
  }

  /**
   * Get won campaign bid details by campaign ID and accepted creator ID
   * @param campaignId The ID of the campaign
   * @param acceptedCreatorId The ID of the accepted creator
   * @returns Won campaign bid details with related entities, or null if no won bid exists
   */
  async getWonCampaignBidDetails(
    campaignId: string,
    acceptedCreatorId: string
  ): Promise<any> {
    try {
      const wonCampaignBid = await this.prisma.won_campaign_bids.findUnique({
        where: {
          campaignId_acceptedCreatorId: {
            campaignId: campaignId,
            acceptedCreatorId: acceptedCreatorId,
          },
        },
        select: {
          maxRevisions: true,
          revisionsUsed: true,
          isSubmitted: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          campaign: {
            select: {
              name: true,
              description: true,
              contentGuidelines: true,
              baseFee: true,
            },
          },
          campaignOwnerId: true,
          campaignOwner: {
            select: {
              name: true,
              userId: true,
              profileImageUrl: true,
              verified: true,
            },
          },
          sharedDraft: {
            select: {
              draftId: true,
              accessToken: true,
            },
          },
        },
      });

      if (!wonCampaignBid) {
        return null;
      }

      return wonCampaignBid;
    } catch (error) {
      console.error("Error getting won campaign bid details:", error);
      throw error;
    }
  }

  /**
   * Get all won campaign bids for a specific campaign
   * @param campaignId The ID of the campaign
   * @returns Array of won campaign bid details with related entities
   */
  async getWonCampaignBidsByCampaignId(campaignId: string): Promise<any[]> {
    try {
      const wonCampaignBids = await this.prisma.won_campaign_bids.findMany({
        where: {
          campaignId: campaignId,
        },
        select: {
          id: true,
          acceptedCreatorId: true,
          maxRevisions: true,
          revisionsUsed: true,
          isSubmitted: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          campaign: {
            select: {
              name: true,
              description: true,
              contentGuidelines: true,
              baseFee: true,
            },
          },
          campaignOwner: {
            select: {
              name: true,
              userId: true,
              profileImageUrl: true,
              verified: true,
            },
          },
          campaignCreator: {
            select: {
              name: true,
              username: true,
              userId: true,
              profileImageUrl: true,
              verified: true,
            },
          },
          sharedDraft: {
            select: {
              draftId: true,
              accessToken: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return wonCampaignBids;
    } catch (error) {
      console.error("Error getting won campaign bids by campaign ID:", error);
      throw error;
    }
  }
  /**
   * Mark a won bid as completed (content has been finalized)
   * @param wonBidId The id of the won bid
   * @returns void
   */
}

/**
 * Convert date and time to blockchain slot date format (seconds since epoch)
 */
export function dateTimeToBlockchainFormat(date: string, time: string): BN {
  const [hours, minutes] = time.split(":").map(Number);
  const dateObj = new Date(date);
  dateObj.setHours(hours, minutes, 0, 0);
  return new BN(Math.floor(dateObj.getTime() / 1000));
}

// Helper function to create the service with a singleton-like approach
export function createSlotService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaSlotService(client);
}
