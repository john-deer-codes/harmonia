import { AuctionStatus, PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";
import DraftAccessService from "@/services/sharing/draft-access-service";
import { createNotificationService } from "./notification_service";
import type { PrismaNotificationService } from "./notification_service";
import type {
  NotificationType,
  NotificationActor,
} from "@/types/notifications";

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
    creatorTeamId?: string;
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
  socialAccountId?: string; // Optional for DB, required at API layer
  title: string;
  description: string;
  category: string[];
  basePrice: number;
  startsAt: string;
  endsAt: string;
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

export class PrismaAuctionService {
  private prisma: PrismaClient;
  private contentService: any;
  private notificationService: PrismaNotificationService;

  constructor(
    prismaClient: PrismaClient,
    contentService: any,
    notificationService?: PrismaNotificationService
  ) {
    this.prisma = prismaClient;
    this.contentService = contentService;
    this.notificationService =
      notificationService || createNotificationService(prismaClient);
  }

  /**
   * Helper to create a draft for a won auction, similar to campaign_service
   */
  private async createAuctionTemplateDraft({
    socialAccountId,
    provider,
    teamId,
    slotId,
    scheduledFor,
    auctionTitle,
    creatorName,
  }: {
    socialAccountId: string;
    provider: string;
    teamId: string;
    slotId: string;
    scheduledFor: string;
    auctionTitle: string;
    creatorName: string;
  }) {
    // Check for existing draft for this slot/team
    const existingDraft = await this.prisma.drafts.findFirst({
      where: {
        slotId,
        teamId,
      },
    });
    if (existingDraft) {
      return existingDraft;
    }
    // Generate a simple checklist
    const now = Date.now();
    const checklist = [
      {
        id: `check-${uuidv4()}`,
        text: "Read auction slot instructions",
        completed: false,
        createdAt: now,
      },
      {
        id: `check-${uuidv4()}`,
        text: "Draft your content for the slot",
        completed: false,
        createdAt: now,
      },
      {
        id: `check-${uuidv4()}`,
        text: "Review and finalize at least 24 hours before scheduled time",
        completed: false,
        createdAt: now,
      },
    ];

    // Content template (can be extended per provider)
    const posts = [
      {
        id: `post-${uuidv4()}`,
        content: `Congratulations! You won the auction slot for ${creatorName}'s "${auctionTitle}".\n\nPlease prepare your content and ensure it is ready 24 hours before the scheduled slot time of ${new Date(
          scheduledFor
        ).toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          timeZoneName: "short",
        })}.\n\nThere's a submit button at the bottom right of the edit to submit your content.`,
        media: { mediaIds: [] },
        position: 0,
      },
      {
        id: `post-${uuidv4()}`,
        content: `Please don't delete this draft post as it's used to ensure post go out at the right time. \n\nBut you can edit it as you please and within guidelines`,
        media: { mediaIds: [] },
        position: 1,
      },
    ];

    // Use contentService.saveContent and await the result
    const draft = await this.contentService.saveContent({
      id: uuidv4(),
      socialAccountId,
      posts: { twitter: posts },
      status: "draft",
      teamId,
      slotId,
      requiresApproval: true,
      scheduledFor: new Date(scheduledFor),
      tags: ["auction", provider, "won", creatorName],
      checklist,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return draft;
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
        // Use endsAt directly (duration is deprecated)
        return {
          id: auction.id,
          title: auction.title,
          description: auction.description,
          basePrice: auction.basePrice,
          currentPrice: auction.currentHighestBid || auction.basePrice,
          startsAt: auction.startsAt.toISOString(),
          bidCount: auction._count.bids,
          endsAt: auction.endsAt ? auction.endsAt.toISOString() : "",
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
            creatorTeamId: auction.creatorTeamId, // <-- move here
          },
          isNftGated: auction.nftRequired,
          nftCollectionId: auction.nftCollectionId || undefined,
          maxRevisions: auction.maxRevisions,
          blockchainAuctionId: auction.blockchainTxId ?? undefined,
          blockchainSlotId: auction.slot.blockchainSlotId ?? undefined,
          escrowAccount: auction.escrowAccount,
          // REMOVE creatorTeamId from root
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

      // Use endsAt directly (duration is deprecated)
      return {
        id: auction.id,
        title: auction.title,
        description: auction.description,
        basePrice: auction.basePrice,
        currentPrice: auction.currentHighestBid || auction.basePrice,
        startsAt: auction.startsAt.toISOString(),
        endsAt: auction.endsAt ? auction.endsAt.toISOString() : "",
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
          creatorTeamId: auction.creatorTeamId, // <-- move here
        },
        isNftGated: auction.nftRequired,
        nftCollectionId: auction.nftCollectionId || undefined,
        maxRevisions: auction.maxRevisions,
        blockchainAuctionId: auction.blockchainTxId ?? undefined,
        blockchainSlotId: auction.slot.blockchainSlotId ?? undefined,
        escrowAccount: auction.escrowAccount ?? undefined,
        // REMOVE creatorTeamId from root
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
            visibility: input.visibility,
            nftRequired: input.nftRequired,
            nftCollectionId: input.nftCollectionId,
            maxRevisions: input.maxRevisions,
            status: "active",
            escrowAccount: input.escrowAccount,
            blockchainTxId: input.blockchainAuctionId,
          },
        });

        // 3. Update the slot status
        await tx.slots.update({
          where: { id: slot.id },
          data: {
            status: "auctioned",
            auctionId: auction.id,
            blockchainSlotId: input.blockchainSlotId || slot.blockchainSlotId,
          },
        });

        // Notify the auction creator (team owner)
        const creatorTeam = await tx.teams.findUnique({
          where: { id: input.creatorTeamId },
          select: {
            ownerSocialAccountId: true,
            name: true,
            owner: {
              select: {
                userId: true,
                displayName: true,
                username: true,
                provider: true,
                profileImageUrl: true,
              },
            },
          },
        });
        if (creatorTeam && creatorTeam.owner) {
          await this.notificationService.createNotification({
            userIds: [creatorTeam.owner.userId],
            type: "auction_created",
            title: `Auction Created`,
            content: `Your auction <a href="/auctions/${auction.id}">${auction.title}</a> has been created.`,
            sourceId: auction.id,
            sourceType: "auction",
            auctionId: auction.id,
            slotId: auction.slotId,
            actor: {
              socialAccountId: creatorTeam.ownerSocialAccountId,
              name: creatorTeam.owner.displayName || creatorTeam.name,
              username: creatorTeam.owner.username || "",
              provider:
                (creatorTeam.owner
                  .provider as import("@/types/notifications").NotificationProvider) ||
                ("system" as import("@/types/notifications").NotificationProvider),
              profileImageUrl: creatorTeam.owner.profileImageUrl || undefined,
            },
          });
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
            creatorTeamId: true,
            title: true,
          },
        });

        if (!auction) {
          throw new Error("Auction not found");
        }

        if (auction.status !== "active") {
          throw new Error("Auction is not active");
        }

        if (auction.creatorTeamId === bidderTeamId) {
          throw new Error("Teams cannot bid on their own auctions");
        }

        // 2. Validate bid amount
        const minimumBid = auction.currentHighestBid
          ? auction.currentHighestBid * 1.05
          : auction.basePrice;

        if (amount < minimumBid) {
          throw new Error(`Bid must be at least ${minimumBid}`);
        }

        // 3. Mark ALL existing active bids for this auction as outbid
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
          select: {
            ownerSocialAccountId: true,
            name: true,
            owner: {
              select: {
                userId: true,
                displayName: true,
                username: true,
                provider: true,
                profileImageUrl: true,
              },
            },
          },
        });
        if (!bidderTeam) {
          throw new Error("Bidder team not found");
        }

        // 4. If there was a previous highest bidder that's not the current bidder, notify them
        if (
          previousHighestBidderId &&
          previousHighestBidderId !== bidderTeamId
        ) {
          const previousBidderTeam = await tx.teams.findUnique({
            where: { id: previousHighestBidderId },
            select: {
              ownerSocialAccountId: true,
              name: true,
              owner: {
                select: {
                  userId: true,
                  displayName: true,
                  username: true,
                  provider: true,
                  profileImageUrl: true,
                },
              },
            },
          });
          if (previousBidderTeam && previousBidderTeam.owner) {
            // Format amount as USDC for notification
            const usdcAmount = (amount / 1_000_000).toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            });
            await this.notificationService.createNotification({
              userIds: [previousBidderTeam.owner.userId],
              type: "outbid",
              title: `Outbid on Auction`,
              content: `You have been outbid on <a href="/auctions/${auction.id}">${auction.title}</a> by ${bidderTeam.owner.username || bidderTeam.name} for $${usdcAmount}.`,
              sourceId: auction.id,
              sourceType: "auction",
              auctionId: auction.id,
              actor: {
                socialAccountId: bidderTeam.ownerSocialAccountId,
                name: bidderTeam.owner.displayName || bidderTeam.name,
                username: bidderTeam.owner.username || "",
                provider:
                  (bidderTeam.owner
                    .provider as import("@/types/notifications").NotificationProvider) ||
                  ("system" as import("@/types/notifications").NotificationProvider),
                profileImageUrl: bidderTeam.owner.profileImageUrl || undefined,
              },
            });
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

        // 7. Notify the auction creator (team owner)
        const auctionData = await tx.auctions.findUnique({
          where: { id: auctionId },
          select: {
            creatorTeamId: true,
            title: true,
            creator: {
              select: {
                ownerSocialAccountId: true,
                name: true,
                owner: {
                  select: {
                    userId: true,
                    displayName: true,
                    username: true,
                    provider: true,
                    profileImageUrl: true,
                  },
                },
              },
            },
          },
        });
        if (auctionData && auctionData.creator && auctionData.creator.owner) {
          // Format amount as USDC for notification
          const usdcAmount = (amount / 1_000_000).toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
          await this.notificationService.createNotification({
            userIds: [auctionData.creator.owner.userId],
            type: "bid_placed",
            title: `Bid Placed`,
            content: `A new bid was placed on your auction <a href="/auctions/${auctionId}">${auctionData.title}</a> by ${bidderTeam.owner.username || bidderTeam.name} for $${usdcAmount}.`,
            sourceId: auctionId,
            sourceType: "auction",
            auctionId: auctionId,
            actor: {
              socialAccountId: bidderTeam.ownerSocialAccountId,
              name: bidderTeam.owner.displayName || bidderTeam.name,
              username: bidderTeam.owner.username || "",
              provider:
                (bidderTeam.owner
                  .provider as import("@/types/notifications").NotificationProvider) ||
                ("system" as import("@/types/notifications").NotificationProvider),
              profileImageUrl: bidderTeam.owner.profileImageUrl || undefined,
            },
          });
        }
      });

      return true;
    } catch (error) {
      console.error(`Error placing bid on auction ${auctionId}:`, error);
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
            creator: {
              select: {
                ownerSocialAccountId: true,
                name: true,
                owner: {
                  select: {
                    userId: true,
                    displayName: true,
                    username: true,
                    provider: true,
                    profileImageUrl: true,
                  },
                },
              },
            },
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

        // 5. Notify all refunded bidders
        const activeBidders = await tx.auction_bids.findMany({
          where: {
            auctionId,
            status: "refunded",
          },
          select: {
            bidder: {
              select: {
                ownerSocialAccountId: true,
                name: true,
                owner: {
                  select: {
                    userId: true,
                    displayName: true,
                    username: true,
                    provider: true,
                    profileImageUrl: true,
                  },
                },
              },
            },
          },
          distinct: ["bidderTeamId"],
        });
        for (const bidder of activeBidders) {
          if (bidder.bidder && bidder.bidder.owner) {
            await this.notificationService.createNotification({
              userIds: [bidder.bidder.owner.userId],
              type: "auction_canceled",
              title: `Auction Canceled`,
              content: `The auction <a href="/auctions/${auction.id}">${auction.title}</a> has been canceled. Your bid has been refunded.`,
              sourceId: auction.id,
              sourceType: "auction",
              auctionId: auction.id,
              slotId: auction.slotId,
              actor: {
                socialAccountId: auction.creator.ownerSocialAccountId,
                name: auction.creator.owner.displayName || auction.creator.name,
                username: auction.creator.owner.username || "",
                provider:
                  (auction.creator.owner
                    .provider as import("@/types/notifications").NotificationProvider) ||
                  ("system" as import("@/types/notifications").NotificationProvider),
                profileImageUrl:
                  auction.creator.owner.profileImageUrl || undefined,
              },
            });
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
   * End all expired auctions in a single transaction
   */
  async endAllExpiredAuctions(beforeTime?: string): Promise<{
    endedAuctionIds: string[];
    wonBidIds: string[];
    filledSlotIds: string[];
  }> {
    try {
      const endTimeThreshold = beforeTime ? new Date(beforeTime) : new Date();
      const draftAccessService = new DraftAccessService();
      return await this.prisma.$transaction(async (tx) => {
        // 1. Find and update all expired auctions to ended status
        const endedAuctions = await tx.auctions.updateManyAndReturn({
          where: {
            status: "active",
            endsAt: {
              lt: endTimeThreshold,
            },
          },
          data: {
            status: "ended",
          },
          include: {
            slot: true,
            creator: {
              select: {
                ownerSocialAccountId: true,
                name: true,
                owner: {
                  select: {
                    userId: true,
                    displayName: true,
                    username: true,
                    provider: true,
                    profileImageUrl: true,
                  },
                },
              },
            },
          },
        });

        const endedAuctionIds = endedAuctions.map((auction) => auction.id);

        if (endedAuctionIds.length === 0) {
          return {
            endedAuctionIds: [],
            wonBidIds: [],
            filledSlotIds: [],
          };
        }

        // 2. Fetch and update all active bids for ended auctions in a single batch, marking them as won
        const allActiveBids = await tx.auction_bids.updateManyAndReturn({
          where: {
            auctionId: { in: endedAuctionIds },
            status: "active",
          },
          data: {
            status: "won",
          },
          include: {
            bidder: {
              select: {
                ownerSocialAccountId: true,
                name: true,
                owner: {
                  select: {
                    userId: true,
                    displayName: true,
                    username: true,
                    provider: true,
                    profileImageUrl: true,
                  },
                },
              },
            },
          },
        });

        // Group bids by auctionId for winner selection (only one active bid per auction)
        const bidsByAuctionId: Record<string, typeof allActiveBids> = {};
        for (const bid of allActiveBids) {
          if (!bidsByAuctionId[bid.auctionId])
            bidsByAuctionId[bid.auctionId] = [];
          bidsByAuctionId[bid.auctionId].push(bid);
        }

        // 3. Separate auctions with and without winners
        const auctionsWithWinners = endedAuctions.filter(
          (auction) =>
            auction.highestBidderId &&
            bidsByAuctionId[auction.id] &&
            bidsByAuctionId[auction.id].length > 0
        );
        const auctionsWithoutWinners = endedAuctions.filter(
          (auction) =>
            !auction.highestBidderId ||
            !bidsByAuctionId[auction.id] ||
            bidsByAuctionId[auction.id].length === 0
        );

        // 4. Update slots - mark as filled for auctions with winners, available for those without
        const filledSlotIds: string[] = [];
        if (auctionsWithWinners.length > 0) {
          await tx.slots.updateMany({
            where: {
              id: { in: auctionsWithWinners.map((a) => a.slotId) },
            },
            data: {
              status: "filled",
            },
          });
          filledSlotIds.push(...auctionsWithWinners.map((a) => a.slotId));
        }

        if (auctionsWithoutWinners.length > 0) {
          await tx.slots.updateMany({
            where: {
              id: { in: auctionsWithoutWinners.map((a) => a.slotId) },
            },
            data: {
              status: "available",
              auctionId: null,
            },
          });
        }

        // 5. Create won_auction_bids entries for auctions with winners
        const wonBidIds: string[] = [];
        const createdDraftsByAuctionId: Record<string, any> = {};
        if (auctionsWithWinners.length > 0) {
          const wonBidsData = [];
          for (const auction of auctionsWithWinners) {
            // Only one active bid per auction, so just use the first
            const winningBid = bidsByAuctionId[auction.id][0];
            // Create the draft (only once)
            const draft = await this.createAuctionTemplateDraft({
              socialAccountId: winningBid.bidder.ownerSocialAccountId, // FIXED: use owner social account ID
              provider: winningBid.bidder.owner.provider,
              teamId: auction.highestBidderId!,
              slotId: auction.slot.id,
              scheduledFor: combineToISOString(
                auction.slot.startTime,
                auction.slot.specificDate!.toISOString()
              ),
              auctionTitle: auction.title,
              creatorName: auction.creator.name,
            });
            createdDraftsByAuctionId[auction.id] = draft;
            // Generate a unique shared draft token
            const shareConfig = {
              shareType: "auction" as const,
              accessLevel: "approve" as const,
              requiresAuth: true,
              allowAnonymousComments: false,
              trackViews: true,
              logAccess: false,
              preventScreenshots: false,
              creatorTeamId: auction.creatorTeamId,
              winnerTeamId: auction.highestBidderId!,
              // No teamRestrictions: both teams should be able to access
            };
            const shareResult = await draftAccessService.createSecureShare(
              draft.id,
              winningBid.bidder.ownerSocialAccountId, // FIXED: use owner social account ID
              shareConfig
            );

            // 1. Create content approval record
            const contentApproval = await tx.content_approvals.create({
              data: {
                socialAccountId: winningBid.bidder.ownerSocialAccountId,
                draftId: draft.id,
                teamId: auction.highestBidderId!,
                requiredApprovals: 1,
                currentApprovals: 0,
                status: "draft",
                submittedAt: new Date(),
                approvers: [],
                sharedDraftId: shareResult.id,
                isSubmitted: false,
                deliveredAt: null,
                revisionsUsed: 0,
                agreedBaseFee: auction.basePrice,
                paymentStatus: "pending",
                paymentType: "auction",
                contractAddress: null,
                escrowReleased: false,
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            });

            // 2. Update draft_team_posts to link to approval
            await tx.draft_team_posts.update({
              where: {
                draftId_teamId: {
                  draftId: draft.id,
                  teamId: auction.highestBidderId!,
                },
              },
              data: {
                approvalId: contentApproval.id,
              },
            });

            // 3. Link won_auction_bids to content approval
            wonBidsData.push({
              id: uuidv4(),
              bidId: winningBid.id,
              auctionId: auction.id,
              slotId: auction.slotId,
              creatorTeamId: auction.creatorTeamId,
              winnerTeamId: auction.highestBidderId!,
              winningAmount: winningBid.amount,
              sharedDraftId: shareResult.id,
              contentApprovalId: contentApproval.id,
            });
          }
          await tx.won_auction_bids.createMany({
            data: wonBidsData,
          });
          wonBidIds.push(...wonBidsData.map((w) => w.id));

          // 6. Create stub notifications for winners (no duplicate draft creation)
          for (const auction of auctionsWithWinners) {
            const winningBid = bidsByAuctionId[auction.id][0];
            const draft = createdDraftsByAuctionId[auction.id];
            // Stub: Create notifications (placeholder)
            console.log(
              `Stub: Create won notification for auction ${auction.id}, winner ${winningBid.bidder.owner.username}, draft ${draft.id}`
            );
            console.log(
              `Stub: Create ended notification for auction ${auction.id} with winner`
            );
          }

          // 6. Create notification for the winner
          for (const auction of auctionsWithWinners) {
            const winningBid = bidsByAuctionId[auction.id][0];
            const draft = createdDraftsByAuctionId[auction.id];
            await this.notificationService.createNotification({
              userIds: [winningBid.bidder.owner.userId],
              type: "auction_won",
              title: `Auction Won`,
              content: `You won the auction for <a href="/auctions/${auction.id}">${auction.title}</a>! <a href="/content/editor?content=${draft.id}">View Content</a>`,
              sourceId: auction.id,
              sourceType: "auction",
              auctionId: auction.id,
              slotId: auction.slot.id,
              actor: {
                socialAccountId: winningBid.bidder.ownerSocialAccountId,
                name: winningBid.bidder.owner.displayName || "",
                username: winningBid.bidder.owner.username || "",
                provider:
                  (winningBid.bidder.owner
                    .provider as import("@/types/notifications").NotificationProvider) ||
                  ("system" as import("@/types/notifications").NotificationProvider),
                profileImageUrl:
                  winningBid.bidder.owner.profileImageUrl || undefined,
              },
            });
          }
        }

        // 7. Notify auction creator if no winner
        for (const auction of auctionsWithoutWinners) {
          if (auction.creatorTeamId) {
            const creatorTeam = await tx.teams.findUnique({
              where: { id: auction.creatorTeamId },
              select: {
                ownerSocialAccountId: true,
                name: true,
                owner: {
                  select: {
                    userId: true,
                    displayName: true,
                    username: true,
                    provider: true,
                    profileImageUrl: true,
                  },
                },
              },
            });
            if (creatorTeam && creatorTeam.owner) {
              await this.notificationService.createNotification({
                userIds: [creatorTeam.owner.userId],
                type: "auction_ended",
                title: `Auction Ended`,
                content: `Your auction <a href="/auctions/${auction.id}">${auction.title}</a> ended with no winner.`,
                sourceId: auction.id,
                sourceType: "auction",
                auctionId: auction.id,
                slotId: auction.slotId,
                actor: {
                  socialAccountId: creatorTeam.ownerSocialAccountId,
                  name: creatorTeam.owner.displayName || creatorTeam.name,
                  username: creatorTeam.owner.username || "",
                  provider:
                    (creatorTeam.owner
                      .provider as import("@/types/notifications").NotificationProvider) ||
                    ("system" as import("@/types/notifications").NotificationProvider),
                  profileImageUrl:
                    creatorTeam.owner.profileImageUrl || undefined,
                },
              });
            }
          }
        }

        return {
          endedAuctionIds,
          wonBidIds,
          filledSlotIds,
        };
      });
    } catch (error) {
      console.error("Error ending all expired auctions:", error);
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

      // Notify the auction creator (team owner)
      const auctionDetails = await this.getAuctionById(auctionId);
      if (auctionDetails) {
        const creatorTeam = await this.prisma.teams.findUnique({
          where: { id: auctionDetails.creator.id },
          select: {
            ownerSocialAccountId: true,
            name: true,
            owner: {
              select: {
                userId: true,
                displayName: true,
                username: true,
                provider: true,
                profileImageUrl: true,
              },
            },
          },
        });
        if (creatorTeam && creatorTeam.owner) {
          await this.notificationService.createNotification({
            userIds: [creatorTeam.owner.userId],
            type: "auction_activated",
            title: `Auction Activated`,
            content: `Your auction <a href="/auctions/${auctionDetails.id}">${auctionDetails.title}</a> is now active.`,
            sourceId: auctionDetails.id,
            sourceType: "auction",
            auctionId: auctionDetails.id,
            slotId: auctionDetails.slotDate,
            actor: {
              socialAccountId: creatorTeam.ownerSocialAccountId,
              name: creatorTeam.owner.displayName || creatorTeam.name,
              username: creatorTeam.owner.username || "",
              provider:
                (creatorTeam.owner
                  .provider as import("@/types/notifications").NotificationProvider) ||
                ("system" as import("@/types/notifications").NotificationProvider),
              profileImageUrl: creatorTeam.owner.profileImageUrl || undefined,
            },
          });
        }
      }
    } catch (error) {
      console.error("Error activating auction:", error);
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
export function createAuctionService(
  prismaClient?: PrismaClient,
  contentService?: any
) {
  const client = prismaClient || new PrismaClient();
  if (!contentService) throw new Error("contentService is required");
  return new PrismaAuctionService(client, contentService);
}
