// src/hooks/helm/slot-auction-data-access.tsx
"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BN } from "@coral-xyz/anchor";
import toast from "react-hot-toast";
import { useCluster } from "@/components/cluster/cluster-data-access";
import { useHelmProgram } from "./helm-program-data-access";
import { USDCMINT } from "@/utils/helm";
import { nanoid } from "nanoid";
import { useUserAccount } from "../../components/editor/context/account";

// Define types for our domain model
export type AuctionStatus = "active" | "ending-soon" | "ended" | "cancelled";
export type AuctionCategory =
  | "tech"
  | "crypto"
  | "food"
  | "fashion"
  | "fitness"
  | "travel"
  | "business"
  | "entertainment"
  | "other";
export type AuctionVisibility = "public" | "nft-gated";
export type RevisionOption = 1 | 2 | 3 | 5 | 7 | "unlimited";

export interface Auction {
  id: string;
  creator: {
    creatorTeamId?: string;
    username?: string;
    profileImageUrl?: string;
    followers?: string;
  };
  creatorImg: string;
  title: string;
  description: string;
  basePrice: number;
  currentBid: number;
  bidCount: number;
  endsIn: string;
  followers: string;
  engagement: string;
  requirements?: string[];
  category: AuctionCategory[];
  status: AuctionStatus;
  slotDateTime: Date;
  expectedEngagement: string;
  maxRevisions: RevisionOption;
  visibility: AuctionVisibility;
  nftCollection?: string;
  nftCollectionAddress?: string;
  nftCollectionSymbol?: string;
  nftCollectionSize?: number;
  slotPDA: string;
  auctionPDA: string;
  escrowPDA: string;
  highestBidder?: PublicKey;
  startsAt: number;
  endsAt: number;
  creatorTeamId?: string; // <-- add this
}

export interface Bid {
  id: string;
  bidder: string;
  amount: number;
  time: string;
  profileImageUrl?: string;
  status: string;
  publicKey?: string;
}

// Helper functions
export const calculateTimeRemaining = (endDate: Date): string => {
  const now = new Date();
  if (endDate <= now) {
    return "Ended";
  }

  const diffMs = endDate.getTime() - now.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  return `${diffHours}h ${diffMinutes}m`;
};

const getAuctionStatus = (endDate: Date, dbStatus: string): AuctionStatus => {
  if (dbStatus === "cancelled") return "cancelled";
  if (dbStatus === "ended") return "ended";

  const now = new Date();
  if (endDate <= now) {
    return "ended";
  }

  const diffHours = (endDate.getTime() - now.getTime()) / (1000 * 60 * 60);
  if (diffHours <= 12) {
    return "ending-soon";
  }

  return "active";
};

const getRelativeTime = (date: Date): string => {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();

  const diffMins = Math.floor(diffMs / (1000 * 60));
  if (diffMins < 60) {
    return diffMins <= 1 ? "Just now" : `${diffMins} minutes ago`;
  }

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) {
    return `${diffHours} hours ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} days ago`;
};

// API Data Mappers
const mapApiAuctionToUiAuction = (apiAuction: any): Auction => {
  const slotDateTime = new Date(
    apiAuction.slotDate || apiAuction.slot?.scheduledDate
  );
  if (apiAuction.slotTime || apiAuction.slot?.scheduledTime) {
    const timeStr = apiAuction.slotTime || apiAuction.slot?.scheduledTime;
    const [hours, minutes] = timeStr.split(":").map(Number);
    slotDateTime.setHours(hours, minutes);
  }

  const endDate = new Date(apiAuction.endsAt);
  const startDate = new Date(apiAuction.startsAt);

  console.log(" api auction data");

  console.dir(apiAuction, { depth: null });

  // Handle creator data from the new multi-platform structure
  const creator = apiAuction.creator || apiAuction.socialAccount?.user;

  return {
    id: apiAuction.id,
    creator: {
      creatorTeamId: creator?.creatorTeamId,
      username: creator?.username,
      profileImageUrl: creator?.profileImageUrl,
      followers: creator?.followers,
    },
    creatorImg: creator?.profileImageUrl,
    title: apiAuction.title,
    description: apiAuction.description,
    basePrice: apiAuction.basePrice / 1_000_000, // Convert from lamports to USDC
    currentBid: (apiAuction.currentPrice || apiAuction.basePrice) / 1_000_000,
    endsIn: calculateTimeRemaining(endDate),
    bidCount: apiAuction.bidCount,
    followers: creator?.followers || "0K",
    engagement: apiAuction.expectedEngagement?.toString() + "9%" || "4.5%",
    category: (apiAuction.category as AuctionCategory[]) || "other",
    status: getAuctionStatus(endDate, apiAuction.status),
    slotDateTime: slotDateTime,
    expectedEngagement:
      apiAuction.expectedEngagement?.toString() + "%" || "4.5%",
    maxRevisions:
      (apiAuction.maxRevisions?.toString() as RevisionOption) || "3",
    visibility:
      apiAuction.isNftGated || apiAuction.nftRequired ? "nft-gated" : "public",
    nftCollection:
      apiAuction.isNftGated || apiAuction.nftRequired
        ? apiAuction.nftCollection?.name || "Required NFT Collection"
        : undefined,
    nftCollectionAddress: apiAuction.nftCollectionId,
    nftCollectionSymbol: apiAuction.nftCollection?.symbol,
    nftCollectionSize: apiAuction.nftCollection?.size,
    slotPDA: apiAuction.blockchainSlotId || "11111111111111111111111111111111",
    auctionPDA:
      apiAuction.blockchainAuctionId || "11111111111111111111111111111111",
    escrowPDA: apiAuction.escrowAccount || "11111111111111111111111111111111",
    highestBidder: apiAuction.highestBidderId
      ? new PublicKey(apiAuction.highestBidderId)
      : undefined,
    startsAt: Math.floor(startDate.getTime() / 1000),
    endsAt: Math.floor(endDate.getTime() / 1000),
    // REMOVE creatorTeamId from root
  };
};

const mapApiBidToUiBid = (apiBid: any): Bid => {
  // Handle bidder data from the new user structure

  console.log("haha", apiBid);
  return {
    id: apiBid.id,
    bidder: apiBid?.username,
    amount: apiBid.amount / 1_000_000, // Convert from lamports to USDC
    time: getRelativeTime(new Date(apiBid.createdAt)),
    profileImageUrl: apiBid.profileImageUrl,
    status: apiBid.status || "active",
    publicKey: apiBid.walletAddress,
  };
};

// Hooks

// Fetch a single auction by ID
export function useAuction({ auctionId }: { auctionId: string }) {
  return useQuery({
    queryKey: ["helm", "auction", auctionId],
    queryFn: async (): Promise<Auction> => {
      if (!auctionId) {
        throw new Error("Auction ID is required");
      }

      try {
        const response = await fetch(`/api/auctions/${auctionId}`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error("Auction not found");
          }
          const errorData = await response.json().catch(() => ({}));
          throw new Error(
            errorData.error ||
              `HTTP ${response.status}: Failed to fetch auction`
          );
        }

        const data = await response.json();
        return mapApiAuctionToUiAuction(data);
      } catch (error) {
        console.error(`Failed to fetch auction ${auctionId}:`, error);
        throw error;
      }
    },
    enabled: !!auctionId,
    retry: (failureCount, error: any) => {
      // Don't retry on 404 errors
      if (error?.message?.includes("not found")) {
        return false;
      }
      return failureCount < 3;
    },
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Fetch all auctions with filters
export function useAuctions(filters?: {
  category?: string;
  status?: string;
  creatorId?: string;
  isNftGated?: boolean;
  platform?: string;
}) {
  return useQuery({
    queryKey: ["helm", "auctions", filters],
    queryFn: async (): Promise<Auction[]> => {
      try {
        const params = new URLSearchParams();

        if (filters?.category) {
          params.append("category", filters.category);
        }
        if (filters?.status) {
          params.append("status", filters.status);
        }
        if (filters?.creatorId) {
          params.append("creatorId", filters.creatorId);
        }
        if (filters?.isNftGated !== undefined) {
          params.append("isNftGated", filters.isNftGated.toString());
        }
        if (filters?.platform) {
          params.append("platform", filters.platform);
        }

        const response = await fetch(`/api/auctions?${params.toString()}`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || "Failed to fetch auctions");
        }

        const data = await response.json();
        return data.map(mapApiAuctionToUiAuction);
      } catch (error) {
        console.error("Failed to fetch auctions:", error);
        throw error;
      }
    },
    staleTime: 60 * 1000, // 1 minute
    gcTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Fetch bids for an auction
export function useAuctionBids({ auctionId }: { auctionId: string }) {
  return useQuery({
    queryKey: ["helm", "auction-bids", auctionId],
    queryFn: async (): Promise<Bid[]> => {
      if (!auctionId) {
        throw new Error("Auction ID is required");
      }

      try {
        const response = await fetch(`/api/auctions/${auctionId}/bids`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          if (response.status === 404) {
            return []; // Return empty array if no bids found
          }
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || "Failed to fetch bids");
        }

        const data = await response.json();

        return Array.isArray(data) ? data.map(mapApiBidToUiBid) : [];
      } catch (error) {
        console.error(`Failed to fetch bids for auction ${auctionId}:`, error);
        throw error;
      }
    },
    enabled: !!auctionId,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Fetch platform config
export function usePlatformConfig() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "platform-config", { cluster }],
    queryFn: async () => {
      try {
        // Derive platform config PDA
        const [platformConfigPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("platform-config")],
          programId
        );

        // const config =
        //   await program.account.platformConfig.fetch(platformConfigPDA);
        return {
          publicKey: platformConfigPDA,
          // ...config,
        };
      } catch (error) {
        console.error("Failed to fetch platform config:", error);
        throw error;
      }
    },
    enabled: !!program && !!programId,
  });
}

// Place bid mutation
export function usePlaceBid() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();
  const { selectedTeamId } = useUserAccount();

  return useMutation({
    mutationKey: ["helm", "place-bid", { cluster }],
    mutationFn: async ({
      auctionId,
      auctionPDA,
      bidAmount,
      bidderTokenAccount,
      previousHighestBid,
      nftTokenAccount,
      escrowPDA,
      platformConfigPDA,
    }: {
      auctionId: string;
      auctionPDA: PublicKey;
      bidAmount: BN;
      bidderTokenAccount: PublicKey;
      previousHighestBid: PublicKey | null;
      nftTokenAccount: PublicKey | null;
      escrowPDA: PublicKey;
      platformConfigPDA: PublicKey;
    }) => {
      // REMOVE: if (!wallet) throw new Error("Wallet not connected");
      if (!selectedTeamId) throw new Error("No team selected to place bid.");

      // Use a mock wallet public key if wallet is null
      const effectiveWallet =
        wallet || new PublicKey("11111111111111111111111111111111");

      try {
        // 1. Derive fee vault token account PDA
        const [feeVaultTokenAccount] = PublicKey.findProgramAddressSync(
          [Buffer.from("fee-vault")],
          programId
        );

        // 2. Derive previous highest bid PDA if needed
        let previousHighestBidPDA = null;
        if (previousHighestBid) {
          [previousHighestBidPDA] = PublicKey.findProgramAddressSync(
            [
              Buffer.from("bid"),
              auctionPDA.toBuffer(),
              previousHighestBid.toBuffer(),
            ],
            programId
          );
        }

        const currentTimestamp = Math.floor(Date.now() / 1000);

        // 3. Derive bid PDA
        const [bidPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("bid"),
            auctionPDA.toBuffer(),
            effectiveWallet.toBuffer(),
            new BN(currentTimestamp).toArrayLike(Buffer, "le", 8),
          ],
          programId
        );

        // 4. Place bid on blockchain (commented out for now during migration)
        const signature = nanoid(); // Temporary until blockchain is ready

        /*
        const signature = await program.methods
          .placeBid(bidAmount, new BN(currentTimestamp))
          .accountsPartial({
            auction: auctionPDA,
            bid: bidPDA,
            escrow: escrowPDA,
            bidderTokenAccount: bidderTokenAccount,
            platformConfig: platformConfigPDA,
            feeVaultTokenAccount: feeVaultTokenAccount,
            previousHighestBid: previousHighestBidPDA,
            nftTokenAccount: nftTokenAccount,
            usdcMint: USDCMINT,
            bidder: wallet,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .rpc({ skipPreflight: true });
        */

        // 5. Save bid to database
        const response = await fetch(`/api/auctions/${auctionId}/bids`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: bidAmount.toNumber(),
            blockchainBidId: bidPDA.toString(),
            blockchainTxId: signature,
            bidderTeamId: selectedTeamId,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || "Failed to save bid to database");
        }

        const data = await response.json();

        return {
          signature,
          bidPDA,
          auction: data.auction,
        };
      } catch (error) {
        console.error("Failed to place bid:", error);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      // Invalidate relevant queries to refresh data
      queryClient.invalidateQueries({
        queryKey: ["helm", "auction", variables.auctionId],
      });
      queryClient.invalidateQueries({
        queryKey: ["helm", "auction-bids", variables.auctionId],
      });
      queryClient.invalidateQueries({
        queryKey: ["helm", "auctions"],
      });

      toast.success("Bid placed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to place bid: ${error.message}`);
    },
  });
}

// Create auction mutation
export function useCreateAuction() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "create-auction", { cluster }],
    mutationFn: async (auctionData: {
      slotId: string;
      title: string;
      description: string;
      category: string[];
      basePrice: number;
      startsAt: number;
      duration: number;
      endsAt: number;
      nftRequired: boolean;
      nftCollection?: PublicKey;
      maxRevisions: number;
      visibility: string;
      creatorTeamId: string;
      socialAccountId: string; // Add this
    }) => {
      try {
        // For now, just create in database during migration
        const response = await fetch("/api/auctions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...auctionData,
            basePrice: auctionData.basePrice * 1_000_000, // Convert to lamports
            startsAt: new Date(auctionData.startsAt * 1000).toISOString(),
            endsAt: new Date(auctionData.endsAt * 1000).toISOString(),
            nftCollectionId: auctionData.nftCollection?.toString(),
            socialAccountId: auctionData.socialAccountId, // Ensure this is sent
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || "Failed to create auction");
        }

        const data = await response.json();
        return {
          signature: nanoid(),
          auctionId: data.id,
          auctionPDA: new PublicKey("11111111111111111111111111111111"),
          escrowPDA: new PublicKey("11111111111111111111111111111111"),
          slotPDA: new PublicKey("11111111111111111111111111111111"),
        };
      } catch (error) {
        console.error("Failed to create auction:", error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["helm", "auctions"] });
      toast.success("Auction created successfully!");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create auction: ${error.message}`);
    },
  });
}

// Generate auction config hash
const generateConfigHash = async (auctionData: any): Promise<string> => {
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
};

// Fetch slots for a Twitter account
export function useSlots({
  twitterAccountPDA,
}: {
  twitterAccountPDA: PublicKey;
}) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: [
      "helm",
      "slots",
      { cluster, twitterAccount: twitterAccountPDA.toString() },
    ],
    queryFn: async () => {
      try {
        // Filter slots by Twitter account
        const slots = await program.account.contentSlot.all([
          {
            memcmp: {
              offset: 8, // Adjust based on your account structure
              bytes: twitterAccountPDA.toBase58(),
            },
          },
        ]);
        return slots;
      } catch (error) {
        console.error("Failed to fetch slots:", error);
        throw error;
      }
    },
    enabled: !!twitterAccountPDA,
  });
}

// Fetch a single slot
export function useSlot({ slotPDA }: { slotPDA?: PublicKey }) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  return useQuery({
    queryKey: ["helm", "slot", { cluster, slotPDA: slotPDA?.toString() }],
    queryFn: async () => {
      try {
        if (!slotPDA) throw new Error("No slot PDA provided");
        const slot = await program.account.contentSlot.fetch(slotPDA);
        return {
          publicKey: slotPDA,
          ...slot,
        };
      } catch (error) {
        console.error(`Failed to fetch slot ${slotPDA?.toString()}:`, error);
        throw error;
      }
    },
    enabled: !!slotPDA,
  });
}

// Create slot
export function useCreateSlot() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "create-slot", { cluster }],
    mutationFn: async ({
      twitterAccountPDA,
      slotTime,
      expectedEngagement,
      maxRevisions,
      historicalEngagement,
    }: {
      twitterAccountPDA: PublicKey;
      slotTime: number;
      expectedEngagement: number;
      maxRevisions: number;
      historicalEngagement: number | null;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive slot PDA
        const [slotPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("content-slot"),
            twitterAccountPDA.toBuffer(),
            new BN(slotTime).toArrayLike(Buffer, "le", 8),
          ],
          program.programId
        );

        // Create slot
        const signature = await program.methods
          .createSlot(
            new BN(slotTime),
            expectedEngagement,
            maxRevisions,
            historicalEngagement
          )
          .accountsPartial({
            slot: slotPDA,
            twitterAccount: twitterAccountPDA,
            owner: wallet,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          slotPDA,
          twitterAccountPDA,
        };
      } catch (error) {
        console.error("Failed to create slot:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      // Invalidate slots query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "slots",
          { twitterAccount: result.twitterAccountPDA.toString() },
        ],
      });
      toast.success("Slot created successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to create slot: ${error.message}`);
    },
  });
}

// Activate auction
export function useActivateAuction() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "activate-auction", { cluster }],
    mutationFn: async ({ auctionPDA }: { auctionPDA: PublicKey }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Activate auction
        const signature = await program.methods
          .activateAuction()
          .accountsPartial({
            auction: auctionPDA,
            owner: wallet,
          })
          .rpc();

        return {
          signature,
          auctionPDA,
        };
      } catch (error) {
        console.error("Failed to activate auction:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      // Invalidate auction query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "auction",
          { auctionPDA: result.auctionPDA.toString() },
        ],
      });
      toast.success("Auction activated successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to activate auction: ${error.message}`);
    },
  });
}

// Deliver content to slot
export function useDeliverContent() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();

  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "deliver-content", { cluster }],
    mutationFn: async ({
      slotPDA,
      auctionPDA,
      contentPDA,
    }: {
      slotPDA: PublicKey;
      auctionPDA: PublicKey;
      contentPDA: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive content delivery PDA
        const [contentDeliveryPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("content-delivery"), auctionPDA.toBuffer()],
          programId
        );

        // Deliver content
        const signature = await program.methods
          .deliverContent()
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            content: contentPDA,
            contentDelivery: contentDeliveryPDA,
            creator: wallet,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          slotPDA,
          auctionPDA,
          contentDeliveryPDA,
        };
      } catch (error) {
        console.error("Failed to deliver content:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "slot", { slotPDA: result.slotPDA.toString() }],
      });
      toast.success("Content delivered successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to deliver content: ${error.message}`);
    },
  });
}

// Confirm delivery
export function useConfirmDelivery() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "confirm-delivery", { cluster }],
    mutationFn: async ({
      slotPDA,
      auctionPDA,
      contentDeliveryPDA,
      accept,
    }: {
      slotPDA: PublicKey;
      auctionPDA: PublicKey;
      contentDeliveryPDA: PublicKey;
      accept: boolean;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Confirm delivery
        const signature = await program.methods
          .confirmDelivery(accept)
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            contentDelivery: contentDeliveryPDA,
            winner: wallet,
          })
          .rpc();

        return {
          signature,
          slotPDA,
          auctionPDA,
          contentDeliveryPDA,
        };
      } catch (error) {
        console.error("Failed to confirm delivery:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "slot", { slotPDA: result.slotPDA.toString() }],
      });
      toast.success("Delivery confirmed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to confirm delivery: ${error.message}`);
    },
  });
}

// Request revision
export function useRequestRevision() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();

  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "request-revision", { cluster }],
    mutationFn: async ({
      slotPDA,
      auctionPDA,
      contentPDA,
      revisionDescription,
      revisionNumber,
    }: {
      slotPDA: PublicKey;
      auctionPDA: PublicKey;
      contentPDA: PublicKey;
      revisionDescription: string;
      revisionNumber: number;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive revision counter PDA
        const [revisionCounterPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("revision-counter"), slotPDA.toBuffer()],
          programId
        );

        // Derive revision request PDA
        const [revisionRequestPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("revision"),
            auctionPDA.toBuffer(),
            new Uint8Array([revisionNumber]),
          ],
          programId
        );

        // Request revision
        const signature = await program.methods
          .requestRevision(revisionDescription, revisionNumber)
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            revisionRequest: revisionRequestPDA,
            revisionCounter: revisionCounterPDA,
            content: contentPDA,
            requester: wallet,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          slotPDA,
          revisionRequestPDA,
          revisionCounterPDA,
        };
      } catch (error) {
        console.error("Failed to request revision:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      toast.success("Revision requested successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to request revision: ${error.message}`);
    },
  });
}

// Complete revision
export function useCompleteRevision() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "complete-revision", { cluster }],
    mutationFn: async ({
      slotPDA,
      auctionPDA,
      revisionRequestPDA,
    }: {
      slotPDA: PublicKey;
      auctionPDA: PublicKey;
      revisionRequestPDA: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Complete revision
        const signature = await program.methods
          .completeRevision()
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            revisionRequest: revisionRequestPDA,
            creator: wallet,
          })
          .rpc();

        return {
          signature,
          slotPDA,
          revisionRequestPDA,
        };
      } catch (error) {
        console.error("Failed to complete revision:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      toast.success("Revision completed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to complete revision: ${error.message}`);
    },
  });
}

// For handling API slot data separately, useful for selecting slots before creating auctions
export function useAvailableSlots() {
  return useQuery({
    queryKey: ["available-slots"],
    queryFn: async () => {
      try {
        const response = await fetch("/api/slots/auction-eligible");
        if (!response.ok) {
          throw new Error("Failed to fetch available slots");
        }

        const data = await response.json();
        return data.slots || [];
      } catch (error) {
        console.error("Failed to fetch available slots:", error);
        throw error;
      }
    },
  });
}

// Update blockchain ID for an auction
export function useUpdateAuctionBlockchainId() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      auctionId,
      blockchainAuctionId,
    }: {
      auctionId: string;
      blockchainAuctionId: string;
    }) => {
      try {
        const response = await fetch("/api/auctions", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            auctionId,
            blockchainAuctionId,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to update blockchain ID");
        }

        return await response.json();
      } catch (error) {
        console.error("Failed to update blockchain ID:", error);
        throw error;
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate queries
      queryClient.invalidateQueries({
        queryKey: ["auction", variables.auctionId],
      });
      queryClient.invalidateQueries({ queryKey: ["auctions"] });
      toast.success("Auction updated successfully!");
      return data;
    },
    onError: (error: Error) => {
      toast.error(`Failed to update auction: ${error.message}`);
    },
  });
}

// Update escrow account for an auction
export function useUpdateAuctionEscrowAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      auctionId,
      escrowAccount,
    }: {
      auctionId: string;
      escrowAccount: string;
    }) => {
      try {
        const response = await fetch("/api/auctions", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            auctionId,
            escrowAccount,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to update escrow account");
        }

        return await response.json();
      } catch (error) {
        console.error("Failed to update escrow account:", error);
        throw error;
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate queries
      queryClient.invalidateQueries({
        queryKey: ["auction", variables.auctionId],
      });
      queryClient.invalidateQueries({ queryKey: ["auctions"] });
      toast.success("Auction updated successfully!");
      return data;
    },
    onError: (error: Error) => {
      toast.error(`Failed to update auction: ${error.message}`);
    },
  });
}

// Get Twitter account info
export function useTwitterAccount({ twitterId }: { twitterId: string }) {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "twitter-account", { cluster, twitterId }],
    queryFn: async () => {
      try {
        if (!twitterId) return null;

        // Derive Twitter account PDA
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          programId
        );

        const account =
          await program.account.twitterAccount.fetch(twitterAccountPDA);
        return {
          publicKey: twitterAccountPDA,
          ...account,
        };
      } catch (error) {
        console.error(
          `Failed to fetch Twitter account for ${twitterId}:`,
          error
        );
        return null;
      }
    },
    enabled: !!twitterId,
  });
}
