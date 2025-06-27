import { sharedDraftsService, userTokensService } from "@/lib/db/services";
import { createNotificationService } from "./notification_service";
import { createDraftsService } from "./drafts_service";
import { AuctionStatus, PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";

export interface AuctionWithDetails {
  id: string;
  title: string;
  description: string;
  basePrice: number;
  currentPrice: number;
  startsAt: string;
  endsAt: string;
  bidCount: number;
  status: string;
  category: string[];
  slotDate: string;
  slotTime: string;
  expectedEngagement: number;
  creator: {
    id: string;
    username?: string;
    profileImageUrl?: string;
    followers?: number;
  };
  isNftGated: boolean;
  nftCollectionId?: string;
  maxRevisions: number;
  blockchainAuctionId?: string;
  blockchainSlotId?: string;
  escrowAccount?: string;
}

export interface Bid {
  id: string;
  auctionId: string;
  userId: string;
  amount: number;
  blockchainTxId?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  username?: string;
  profileImageUrl?: string;
  walletAddress?: string;
}

export interface CreateAuctionInput {
  creatorTeamId: string;
  slotId: string;
  title: string;
  description: string;
  category: string[];
  basePrice: number;
  startsAt: string;
  endsAt: string;
  duration: number;
  visibility: string;
  nftRequired: boolean;
  nftCollectionId?: string;
  maxRevisions: number;
  configHash: string;
  blockchainAuctionId?: string;
  blockchainSlotId?: string;
  escrowAccount?: string;
}

export interface UpdateAuctionInput {
  title?: string;
  description?: string;
  category?: string[];
  basePrice?: number;
  status?: AuctionStatus;
  highestBid?: number;
  highestBidderId?: string;
  blockchainTxId?: string;
}

function combineToISOString(startTime: string, specificDate: string): string {
  // Split the time string to get hours and minutes
  const [hours, minutes] = startTime.split(":").map(Number);

  // Create a new Date object from the specificDate
  const date = new Date(specificDate);

  // Set the hours and minutes
  date.setUTCHours(hours, minutes, 0, 0);

  // Return as ISO string
  return date.toISOString();
}

const draftsService = createDraftsService();

export class PrismaAuctionService {
  private prisma: PrismaClient;
  private notificationService: ReturnType<typeof createNotificationService>;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
    this.notificationService = createNotificationService(prismaClient);
  }

  /**
   * Get active auctions with filters
   */
  async getActiveAuctions(filters: {
    category?: string;
    creatorTeamId?: string;
    minPrice?: number;
    maxPrice?: number;
    isNftGated?: boolean;
    nftCollectionId?: string;
    limit?: number;
    offset?: number;
  }): Promise<AuctionWithDetails[]> {
    try {
      // Build where clause for filters
      const whereClause: any = {
        status: "active",
      };

      if (filters.category) {
        whereClause.category = { has: filters.category };
      }

      if (filters.creatorTeamId) {
        whereClause.creatorTeamId = filters.creatorTeamId;
      }

      if (filters.minPrice !== undefined) {
        whereClause.basePrice = { gte: filters.minPrice };
      }

      if (filters.maxPrice !== undefined) {
        if (whereClause.basePrice) {
          whereClause.basePrice.lte = filters.maxPrice;
        } else {
          whereClause.basePrice = { lte: filters.maxPrice };
        }
      }

      if (filters.isNftGated !== undefined) {
        whereClause.nftRequired = filters.isNftGated;
      }

      if (filters.nftCollectionId) {
        whereClause.nftCollectionId = filters.nftCollectionId;
      }

      // Fetch auctions with related data
      const auctions = await this.prisma.auctions.findMany({
        where: whereClause,
        orderBy: { createdAt: "desc" },
        take: filters.limit || 10,
        skip: filters.offset || 0,
        include: {
          slot: true,
          creator: {
            include: {
              owner: true,
            },
          },

          _count: {
            select: { bids: true },
          },
        },
      });

      // Transform to the expected format
      return auctions.map((auction) => {
        // Calculate end time based on start time and duration
        const startDate = new Date(auction.startsAt);
        const endDate = new Date(startDate);
        endDate.setSeconds(endDate.getSeconds() + auction.duration);

        return {
          id: auction.id,
          title: auction.title,
          description: auction.description,
          basePrice: auction.basePrice,
          currentPrice: auction.currentHighestBid || auction.basePrice,
          startsAt: auction.startsAt.toISOString(),
          bidCount: auction._count.bids,

          endsAt: endDate.toISOString(),
          status: auction.status,
          category: auction.category,
          slotDate: auction.slot.specificDate?.toISOString() || "",
          slotTime: auction.slot.startTime,
          expectedEngagement: auction.slot.expectedEngagement || 4.5,
          creator: {
            id: auction.creator.ownerSocialAccountId,
            username: auction.creator.owner.username,
            profileImageUrl: auction.creator.owner.profileImageUrl ?? undefined,
            followers: (auction.creator.owner.metadata as any)?.followerCount,
          },
          isNftGated: auction.nftRequired,
          nftCollectionId: auction.nftCollectionId || undefined,
          maxRevisions: auction.maxRevisions,
          blockchainAuctionId: auction.blockchainTxId ?? undefined,
          blockchainSlotId: auction.slot.blockchainSlotId ?? undefined,
          escrowAccount: auction.escrowAccount,
        } as AuctionWithDetails;
      });
    } catch (error) {
      console.error("Error fetching active auctions:", error);
      throw error;
    }
  }

  /**
   * Get a specific auction by ID with all details
   */
  async getAuctionById(auctionId: string): Promise<AuctionWithDetails | null> {
    try {
      // console.log(" auction id in get auction by id", auctionId);
      const auction = await this.prisma.auctions.findUnique({
        where: { id: auctionId },
        include: {
          slot: true,
          creator: {
            include: {
              owner: true,
            },
          },
          bids: {
            orderBy: { amount: "desc" },
            select: {
              bidder: {
                select: {
                  owner: {
                    select: {
                      displayName: true,
                      profileImageUrl: true,
                      username: true,
                    },
                  },
                },
              },
            },
          },
          _count: {
            select: { bids: true },
          },
        },
      });

      // console.log(" auction found by id in get auction by id", auctionId);

      if (!auction) {
        return null;
      }

      // console.log(" acution id in get auction by id", auction);

      // Calculate end time based on start time and duration
      const startDate = new Date(auction.startsAt);
      const endDate = new Date(startDate);
      endDate.setSeconds(endDate.getSeconds() + auction.duration);

      return {
        id: auction.id,
        title: auction.title,
        description: auction.description,
        basePrice: auction.basePrice,
        currentPrice: auction.currentHighestBid || auction.basePrice,
        startsAt: auction.startsAt.toISOString(),
        endsAt: endDate.toISOString(),
        bidCount: auction._count.bids,
        status: auction.status,
        category: auction.category,
        slotDate: auction.slot.specificDate?.toISOString() || "",
        slotTime: auction.slot.startTime,
        expectedEngagement: auction.slot.expectedEngagement || 4.5,
        creator: {
          id: auction.creator.ownerSocialAccountId,
          username: auction.creator.owner.username ?? undefined,
          profileImageUrl: auction.creator.owner.profileImageUrl ?? undefined,
          followers: (auction.creator.owner.metadata as any)?.followerCount,
        },
        isNftGated: auction.nftRequired,
        nftCollectionId: auction.nftCollectionId || undefined,
        maxRevisions: auction.maxRevisions,
        blockchainAuctionId: auction.blockchainTxId ?? undefined,
        blockchainSlotId: auction.slot.blockchainSlotId ?? undefined,
        escrowAccount: auction.escrowAccount ?? undefined,
      };
    } catch (error) {
      console.error(`Error fetching auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Get bids for an auction
   */
  async getAuctionBids(
    auctionId: string,
    pagination: { limit?: number; offset?: number } = {}
  ): Promise<Bid[]> {
    try {
      const bids = await this.prisma.auction_bids.findMany({
        where: { auctionId },
        orderBy: { amount: "desc" },
        take: pagination.limit || 10,
        skip: pagination.offset || 0,
        include: {
          bidder: {
            include: {
              owner: {
                include: {
                  user: true,
                },
              },
            },
          },
        },
      });

      return bids.map(
        (bid) =>
          ({
            id: bid.id,
            auctionId: bid.auctionId,
            userId: bid.bidder.ownerSocialAccountId,
            amount: bid.amount,
            blockchainTxId: bid.blockchainTxId || undefined,
            status: bid.status,
            createdAt: bid.createdAt.toISOString(),
            updatedAt: bid.updatedAt.toISOString(),
            username:
              bid.bidder.owner.username === null
                ? undefined
                : bid.bidder.owner.username,
            profileImageUrl: bid.bidder.owner.profileImageUrl,
            walletAddress: bid.bidder.owner.user.walletAddress,
          }) as Bid
      );
    } catch (error) {
      console.error(`Error fetching bids for auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Create a new auction
   */
  async createAuction(input: CreateAuctionInput): Promise<string> {
    try {
      // Start a transaction to ensure data consistency
      const result = await this.prisma.$transaction(async (tx) => {
        const slot = await tx.slots.findFirst({
          where: { id: input.slotId },
        });

        if (!slot) {
          throw new Error("Slot not found");
        }

        if (slot.status !== "available") {
          throw new Error("Slot is not available for auction");
        }

        if (slot.teamId !== input.creatorTeamId) {
          throw new Error("You do not own this slot");
        }

        // 2. Create the auction
        const auction = await tx.auctions.create({
          data: {
            id: uuidv4(),
            creatorTeamId: input.creatorTeamId,
            slotId: input.slotId,
            title: input.title,
            description: input.description,
            category: input.category,
            basePrice: input.basePrice,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            duration: input.duration,
            visibility: input.visibility,
            nftRequired: input.nftRequired,
            nftCollectionId: input.nftCollectionId,
            maxRevisions: input.maxRevisions,
            status: "active",
            escrowAccount: input.escrowAccount,
            blockchainTxId: input.blockchainAuctionId,
          },
        });

        // console.log(" done creating auction ");

        // 3. Update the slot status
        await tx.slots.update({
          where: { id: slot.id },
          data: {
            status: "auctioned",
            auctionId: auction.id,
            blockchainSlotId: input.blockchainSlotId || slot.blockchainSlotId,
          },
        });

        // Once the auction is created, send a notification
        const auctionDetails = await this.getAuctionById(auction.id);
        if (auctionDetails) {
          await this.notificationService.createAuctionCreatedNotification(
            auctionDetails
          );
        }

        return auction.id;
      });

      return result;
    } catch (error) {
      console.error("Error creating auction:", error);
      throw error;
    }
  }

  /**
   * Update the blockchain ID for an auction
   */
  async updateBlockchainId(
    auctionId: string,
    blockchainAuctionId: string
  ): Promise<void> {
    try {
      await this.prisma.auctions.update({
        where: { id: auctionId },
        data: {
          blockchainTxId: blockchainAuctionId,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(
        `Error updating blockchain ID for auction ${auctionId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Update the escrow account for an auction
   */
  async updateEscrowAccount(
    auctionId: string,
    escrowAccount: string
  ): Promise<void> {
    try {
      await this.prisma.auctions.update({
        where: { id: auctionId },
        data: {
          escrowAccount: escrowAccount,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(
        `Error updating escrow account for auction ${auctionId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Update an auction's status
   */
  async updateAuctionStatus(
    auctionId: string,
    status: AuctionStatus
  ): Promise<void> {
    try {
      await this.prisma.auctions.update({
        where: { id: auctionId },
        data: {
          status,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(`Error updating status for auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Update an auction's details
   */
  async updateAuction(
    auctionId: string,
    data: UpdateAuctionInput
  ): Promise<void> {
    try {
      await this.prisma.auctions.update({
        where: { id: auctionId },
        data: {
          ...data,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error(`Error updating auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Place a bid on an auction
   */
  async placeBid(
    auctionId: string,
    bidderTeamId: string,
    amount: number,
    blockchainBidId: string,
    blockchainTxId: string
  ): Promise<boolean> {
    try {
      // Start a transaction to ensure data consistency
      await this.prisma.$transaction(async (tx) => {
        // 1. Get the auction to check if bid is valid
        const auction = await tx.auctions.findUnique({
          where: { id: auctionId },
          select: {
            id: true,
            status: true,
            basePrice: true,
            currentHighestBid: true,
            highestBidderId: true,
            nftRequired: true,
            nftCollectionId: true,
            creatorTeamId: true, // Add this to check for conflicts
          },
        });

        if (!auction) {
          throw new Error("Auction not found");
        }

        if (auction.status !== "active") {
          throw new Error("Auction is not active");
        }

        // Prevent conflict of interest: teams cannot bid on their own auctions
        if (auction.creatorTeamId === bidderTeamId) {
          throw new Error("Teams cannot bid on their own auctions");
        }

        // 2. Validate bid amount
        const minimumBid = auction.currentHighestBid
          ? auction.currentHighestBid * 1.05 // 5% higher than current highest bid
          : auction.basePrice;

        if (amount < minimumBid) {
          throw new Error(`Bid must be at least ${minimumBid}`);
        }

        // 3. Mark ALL existing active bids for this auction as outbid
        // This ensures there will be only one active bid at a time
        const previousHighestBidderId = auction.highestBidderId;
        await tx.auction_bids.updateMany({
          where: {
            auctionId,
            status: "active",
          },
          data: {
            status: "outbid",
          },
        });

        const bidderTeam = await tx.teams.findUnique({
          where: { id: bidderTeamId },
          include: { owner: true },
        });

        if (!bidderTeam) {
          throw new Error("Bidder team not found");
        }

        // 4. If there was a previous highest bidder that's not the current bidder,
        // create an outbid notification for them
        if (
          previousHighestBidderId &&
          previousHighestBidderId !== bidderTeamId
        ) {
          // Create outbid notification
          const auctionDetails = await this.getAuctionById(auctionId);
          const previousBidderTeam = await tx.teams.findUnique({
            where: { id: previousHighestBidderId },
            select: { ownerSocialAccountId: true },
          });

          if (auctionDetails && previousBidderTeam) {
            // TODO:
            // await this.notificationService.createOutbidNotification(
            //   auctionDetails,
            //   previousBidderTeam.ownerSocialAccountId, // Notify the team owner
            //   amount,
            //   bidderTeam.owner.username ?? bidderTeam.name
            // );
          }
        }

        // 5. Now create the new bid with active status
        await tx.auction_bids.create({
          data: {
            id: blockchainBidId,
            auctionId,
            bidderTeamId: bidderTeamId,
            amount,
            blockchainTxId,
            status: "active",
          },
        });

        // 6. Update the auction with the new highest bid
        await tx.auctions.update({
          where: { id: auctionId },
          data: {
            currentHighestBid: amount,
            highestBidderId: bidderTeamId,
          },
        });

        // 7. Create a notification for the auction creator
        const auctionData = await tx.auctions.findUnique({
          where: { id: auctionId },
          select: {
            creatorTeamId: true,
            title: true,
            creator: { select: { ownerSocialAccountId: true } },
          },
        });

        if (auctionData && auctionData.creator.ownerSocialAccountId) {
          // TODO: notification
          // await this.notificationService.createNewBidNotification(
          //   auctionData.creator.ownerSocialAccountId,
          //   auctionId,
          //   amount,
          //   auctionData.title,
          //   bidderTeam.owner.username ?? bidderTeam.name
          // );
        }
      });

      return true;
    } catch (error) {
      console.error(`Error placing bid on auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * End an auction (called by a scheduled job or manually)
   */
  async endAuction(
    auctionId: string,
    blockchainTxId?: string
  ): Promise<boolean> {
    try {
      // Start a transaction to ensure data consistency
      await this.prisma.$transaction(async (tx) => {
        // 1. Get the auction
        const auction = await tx.auctions.findUnique({
          where: { id: auctionId },
          include: {
            slot: true,
            creator: { include: { owner: true } },
            bids: {
              where: { status: "active" },
              orderBy: { amount: "desc" },
              take: 1,
            },
          },
        });

        if (!auction) {
          throw new Error("Auction not found");
        }

        if (auction.status !== "active") {
          throw new Error("Auction is not in active state");
        }

        // 2. Update auction status
        await tx.auctions.update({
          where: { id: auctionId },
          data: {
            status: "ended",
            blockchainTxId,
          },
        });

        // 3. Update slot status
        const slot = await tx.slots.update({
          where: { id: auction.slotId },
          data: {
            status: auction.highestBidderId ? "filled" : "available",
          },
          include: {
            team: { include: { owner: true } },
          },
        });

        // 4. If there was a winner, create a won_bid entry and notifications
        if (auction.highestBidderId && auction.bids.length > 0) {
          const winningBid = auction.bids[0];
          const winnerTeam = await tx.teams.findUnique({
            where: { id: auction.highestBidderId },
            include: { owner: true },
          });
          if (!winnerTeam) throw new Error("Winner team not found");

          // Create won_bid entry
          const wonBid = await tx.won_auction_bids.create({
            data: {
              id: uuidv4(),
              bidId: winningBid.id,
              auctionId: auction.id,
              slotId: auction.slotId,
              creatorTeamId: auction.creatorTeamId,
              winnerTeamId: auction.highestBidderId,
              winningAmount: winningBid.amount,
            },
          });

          // Example usage:
          const scheduledFor = combineToISOString(
            slot.startTime,
            slot.specificDate!.toISOString()
          );
          console.log("won slot is scheduled for ", scheduledFor); // Output will be something like: "2025-05-17T10:00:00.000Z"

          // We'll need to create a default draft
          const draft = await draftsService.createDraft({
            socialAccountId: winnerTeam.ownerSocialAccountId,
            provider: winnerTeam.owner.provider,
            content: {
              // Initial content for the draft
              blocks: [
                {
                  key: "1",
                  text: `This tweet is how you start writing for ${auction.creator.name}'s Auction Slot titled: ${auction.title} that you won`,
                  type: "unstyled",
                  depth: 0,
                  inlineStyleRanges: [],
                  entityRanges: [],
                  data: {},
                },
              ],
              entityMap: {},
            },
            status: "draft",
            scheduledFor: scheduledFor,
            teamId: auction.highestBidderId, // Winner team
            slotId: slot.id,
          });

          // Now create the shared draft for this won bid and link it
          // Assuming sharedDraftsService exists and is adapted for teamIds
          // For now, we'll skip this until we know more about sharedDraftsService
          /*
          const sharedDraft =
            await sharedDraftsService.createSharedDraftForWonBid(
              draftId,
              auction.creatorTeamId, // creator team
              auction.highestBidderId, // buyer team
              auction.slot.blockchainSlotId!,
              undefined,
              slot.id
            );
          */

          //     // Link the shared draft to the won bid
          // await tx.won_bids.update({
          //   where: { id: wonBid.id },
          //   data: {
          //     sharedDraftId: sharedDraft.id,
          //     updatedAt: new Date().toISOString(),
          //   },
          // });

          // Send notifications
          const auctionDetails = await this.getAuctionById(auctionId);
          if (auctionDetails) {
            await this.notificationService.createAuctionWonNotification(
              auctionDetails,
              winnerTeam.ownerSocialAccountId,
              draft.id
            );

            await this.notificationService.createAuctionEndedNotification(
              auctionDetails,
              true // has winner
            );
          }

          // Update winning bid status
          await tx.auction_bids.update({
            where: { id: winningBid.id },
            data: {
              status: "won",
            },
          });
        } else {
          // Notification for creator about no bids
          const auctionDetails = await this.getAuctionById(auctionId);
          if (auctionDetails) {
            await notificationService.createAuctionEndedNotification(
              auctionDetails,
              false // no winner
            );
          }
        }
      });

      return true;
    } catch (error) {
      console.error(`Error ending auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Cancel an auction before it ends
   */
  async cancelAuction(
    auctionId: string,
    teamId: string,
    blockchainTxId?: string
  ): Promise<boolean> {
    try {
      // Start a transaction to ensure data consistency
      await this.prisma.$transaction(async (tx) => {
        // 1. Get the auction and verify ownership
        const auction = await tx.auctions.findUnique({
          where: { id: auctionId },
          include: {
            slot: true,
          },
        });

        if (!auction) {
          throw new Error("Auction not found");
        }

        if (auction.creatorTeamId !== teamId) {
          throw new Error("Not authorized to cancel this auction");
        }

        if (auction.status !== "active") {
          throw new Error("Auction is not in active state");
        }

        // 2. Update auction status
        await tx.auctions.update({
          where: { id: auctionId },
          data: {
            status: "cancelled",
            blockchainTxId,
          },
        });

        // 3. Update slot status back to available
        await tx.slots.update({
          where: { id: auction.slotId },
          data: {
            status: "available",
            auctionId: null,
          },
        });

        // 4. Mark all bids as refunded
        await tx.auction_bids.updateMany({
          where: {
            auctionId,
            status: "active",
          },
          data: {
            status: "refunded",
          },
        });

        // 5. Create notifications for all bidders
        const activeBidders = await tx.auction_bids.findMany({
          where: {
            auctionId,
            status: "refunded", // Just changed from active to refunded
          },
          select: {
            bidder: { select: { ownerSocialAccountId: true } },
          },
          distinct: ["bidderTeamId"],
        });

        for (const bidder of activeBidders) {
          const auctionDetails = await this.getAuctionById(auctionId);
          if (auctionDetails && bidder.bidder.ownerSocialAccountId) {
            await notificationService.createAuctionCancelledNotification(
              auctionDetails,
              bidder.bidder.ownerSocialAccountId
            );
          }
        }
      });

      return true;
    } catch (error) {
      console.error(`Error cancelling auction ${auctionId}:`, error);
      throw error;
    }
  }

  /**
   * Generate a hash for auction configuration
   */
  async generateConfigHash(auctionData: {
    title: string;
    description: string;
    basePrice: number;
    slotId: string;
    startsAt: string;
    duration: number;
    nftRequired: boolean;
    nftCollectionId?: string;
    maxRevisions: number;
  }): Promise<string> {
    try {
      // Create a string representation of the auction configuration
      const auctionConfig = JSON.stringify({
        title: auctionData.title,
        description: auctionData.description,
        basePrice: auctionData.basePrice,
        slotId: auctionData.slotId,
        startsAt: auctionData.startsAt,
        duration: auctionData.duration,
        nftRequired: auctionData.nftRequired,
        nftCollectionId: auctionData.nftCollectionId,
        maxRevisions: auctionData.maxRevisions,
      });

      // Create a hash using the crypto API
      const encoder = new TextEncoder();
      const data = encoder.encode(auctionConfig);
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);

      // Convert hash to hex string
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      return hashHex;
    } catch (error) {
      console.error("Error generating config hash:", error);
      // Fallback to a random string (only for development)
      return (
        Math.random().toString(36).substring(2, 15) +
        Math.random().toString(36).substring(2, 15)
      );
    }
  }

  /**
   * Find all auctions that are still marked as active but have ended based on their endsAt timestamp
   * @param beforeTime Optional ISO string timestamp to check auctions that ended before a specific time
   * @returns Array of auction IDs that need to be ended
   */
  async findExpiredActiveAuctions(beforeTime?: string): Promise<string[]> {
    try {
      // Use the provided time or default to current time
      const endTimeThreshold = beforeTime ? new Date(beforeTime) : new Date();

      // Find auctions that are still active but have passed their end time
      const expiredAuctions = await this.prisma.auctions.findMany({
        where: {
          status: "active",
          endsAt: {
            lt: endTimeThreshold, // less than the threshold time
          },
        },
        select: {
          id: true,
        },
      });

      // Return just the IDs for processing
      return expiredAuctions.map((auction) => auction.id);
    } catch (error) {
      console.error("Error finding expired active auctions:", error);
      throw error;
    }
  }

  async activateAuction(auctionId: string): Promise<void> {
    try {
      // Update auction status to active
      await this.prisma.auctions.update({
        where: { id: auctionId },
        data: {
          status: "active",
        },
      });

      // Send activation notification
      const auctionDetails = await this.getAuctionById(auctionId);
      if (auctionDetails) {
        await notificationService.createAuctionActivatedNotification(
          auctionDetails
        );
      }
    } catch (error) {
      console.error(`Error activating auction ${auctionId}:`, error);
      throw error;
    }
  }

  async findInactiveAuctionsToActivate(): Promise<string[]> {
    const now = new Date().toISOString();
    const auctions = await this.prisma.auctions.findMany({
      where: {
        status: "inactive",
        startsAt: {
          lte: now,
        },
      },
      select: {
        id: true,
      },
    });

    return auctions.map((auction) => auction.id);
  }
}

// Helper function to create the service with a singleton-like approach
export function createAuctionService(prismaClient?: PrismaClient) {
  const client = prismaClient || new PrismaClient();
  return new PrismaAuctionService(client);
}
