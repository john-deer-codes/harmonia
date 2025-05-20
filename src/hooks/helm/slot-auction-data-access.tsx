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
  creator: string;
  creatorImg: string;
  title: string;
  description: string;
  basePrice: number;
  currentBid: number;
  bidCount: number;
  endsIn: string;
  followers: string;
  creatorEngagement: string;
  requirements?: string[];
  category: AuctionCategory;
  status: AuctionStatus;
  slotDateTime: Date;
  expectedEngagement: string;
  maxRevisions: RevisionOption;
  visibility: AuctionVisibility;
  nftCollection?: string;
  nftCollectionAddress?: string;
  slotPDA: PublicKey;
  auctionPDA: PublicKey;
  escrowPDA: PublicKey;
  highestBidder?: PublicKey;
  startsAt: number;
  endsAt: number;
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

// Helper to convert DB auctions to our UI format
const mapApiAuctionToUiAuction = (apiAuction: any): Auction => {
  const slotDateTime = new Date(apiAuction.slotDate);
  if (apiAuction.slotTime) {
    const [hours, minutes] = apiAuction.slotTime.split(":").map(Number);
    slotDateTime.setHours(hours, minutes);
  }

  return {
    id: apiAuction.id,
    creator: apiAuction.creatorUsername
      ? `@${apiAuction.creatorUsername}`
      : "Unknown",
    creatorImg:
      apiAuction.creatorProfileImageUrl ||
      "https://avatar.iran.liara.run/public",
    title: apiAuction.title,
    description: apiAuction.description,
    basePrice: apiAuction.basePrice,
    currentBid: apiAuction.currentPrice,
    bidCount: apiAuction.bidsCount,
    endsIn: calculateTimeRemaining(new Date(apiAuction.endsAt)),
    followers: apiAuction.creatorFollowers?.toString() || "10K",
    creatorEngagement:
      apiAuction.expectedEngagement?.toString() + "%" || "4.5%",
    category: apiAuction.category as AuctionCategory,
    status: getAuctionStatus(new Date(apiAuction.endsAt), apiAuction.status),
    slotDateTime: slotDateTime,
    expectedEngagement:
      apiAuction.expectedEngagement?.toString() + "%" || "4.5%",
    maxRevisions:
      (apiAuction.maxRevisions?.toString() as RevisionOption) || "3",
    visibility: apiAuction.isNftGated ? "nft-gated" : "public",
    nftCollection: apiAuction.isNftGated
      ? "Required NFT Collection"
      : undefined,
    nftCollectionAddress: apiAuction.nftCollectionId,
    slotPDA: new PublicKey(
      apiAuction.blockchainSlotId || "11111111111111111111111111111111"
    ),
    auctionPDA: new PublicKey(
      apiAuction.blockchainAuctionId || "11111111111111111111111111111111"
    ),
    escrowPDA: new PublicKey(
      apiAuction.escrowAccount || "11111111111111111111111111111111"
    ),
    highestBidder: apiAuction.highestBidderId
      ? new PublicKey(apiAuction.highestBidderId)
      : undefined,
    startsAt: new Date(apiAuction.startsAt).getTime() / 1000,
    endsAt: new Date(apiAuction.endsAt).getTime() / 1000,
  };
};

// Helper to convert API bids to UI format
const mapApiBidToUiBid = (apiBid: any): Bid => {
  return {
    id: apiBid.id,
    bidder: apiBid.username,
    amount: apiBid.amount / 1_000_000,
    time: getRelativeTime(new Date(apiBid.createdAt)),
    profileImageUrl: apiBid.profileImageUrl,
    status: apiBid.status,
  };
};

// Helper to calculate time remaining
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

// Helper to get auction status based on end time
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

// Helper to get relative time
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

// Fetch a single auction
export function useAuction({ auctionId }: { auctionId: string }) {
  return useQuery({
    queryKey: ["helm", "auction", auctionId],
    queryFn: async () => {
      try {
        console.log(" i'm inside use auction");

        const response = await fetch(`/api/auctions/${auctionId}`);

        if (!response.ok) {
          throw new Error("Failed to fetch auction");
        }

        const data = await response.json();
        console.log(" data from auctions", data);

        return mapApiAuctionToUiAuction(data) as Auction;
      } catch (error) {
        console.error(`Failed to fetch auction ${auctionId}:`, error);
        throw error;
      }
    },
    enabled: !!auctionId,
  });
}

// Fetch all auctions with filters
export function useAuctions(filters?: {
  category?: string;
  status?: string;
  creatorId?: string;
  isNftGated?: boolean;
}) {
  return useQuery({
    queryKey: ["helm", "auctions", filters],
    queryFn: async () => {
      try {
        // Build query params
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

        const response = await fetch(`/api/auctions?${params.toString()}`);
        if (!response.ok) {
          throw new Error("Failed to fetch auctions");
        }

        const data = await response.json();

        console.log(" data from auctions", data);
        // Map API auctions to UI format
        return data.map(mapApiAuctionToUiAuction) as Auction[];
      } catch (error) {
        console.error("Failed to fetch auctions:", error);
        throw error;
      }
    },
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

        const config =
          await program.account.platformConfig.fetch(platformConfigPDA);
        return {
          publicKey: platformConfigPDA,
          ...config,
        };
      } catch (error) {
        console.error("Failed to fetch platform config:", error);
        throw error;
      }
    },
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

// Create slot and auction
export function useCreateAuction() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();

  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "create-auction", { cluster }],
    mutationFn: async ({
      slotId,
      slotPDA,
      title,
      description,
      category,
      basePrice,
      startsAt,
      duration,
      nftRequired,
      nftCollection,
      maxRevisions,
      visibility,
    }: {
      slotId: string;
      slotPDA: PublicKey;
      title: string;
      description: string;
      category: string;
      basePrice: number;
      startsAt: number;
      duration: number;
      nftRequired: boolean;
      nftCollection?: PublicKey;
      maxRevisions: number;
      visibility: string;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // 1. Generate config hash
        const configHash = await generateConfigHash({
          title,
          description,
          basePrice,
          slotId,
          startsAt: new Date(startsAt * 1000).toISOString(),
          duration,
          nftRequired,
          nftCollectionId: nftCollection?.toString(),
          maxRevisions,
        });

        // Convert data for blockchain
        const basePriceBN = new BN(Math.floor(basePrice * 1_000_000)); // USDC has 6 decimals
        const startsAtBN = new BN(startsAt);
        const endsAtBN = new BN(startsAt + duration * 3600); // duration in hours -> seconds

        // 2. Derive auction PDA
        const [auctionPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("slot-auction"), slotPDA.toBuffer()],
          programId
        );

        // 3. Derive escrow token account PDA
        const [escrowPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("escrow-token-account"), auctionPDA.toBuffer()],
          programId
        );

        // 4. Derive platform config PDA
        const [platformConfigPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("platform-config")],
          programId
        );

        // const signature = "lmao ";
        // 5. Create auction on blockchain
        const signature = await program.methods
          .createAuction(
            title,
            description,
            category,
            basePriceBN,
            startsAtBN,
            endsAtBN,
            nftRequired,
            nftCollection || null
          )
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            escrow: escrowPDA,
            platformConfig: platformConfigPDA,
            usdcMint: USDCMINT,
            owner: wallet,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .rpc({ skipPreflight: false });

        // clean up duration for something else;

        // 6. Save to database
        const response = await fetch("/api/auctions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            auctionData: {
              slotId,
              title,
              description,
              category,
              basePrice: basePrice * 1_000_000,
              startsAt: new Date(startsAt * 1000).toISOString(),
              duration,
              visibility,
              nftRequired,
              nftCollectionId: nftCollection?.toString(),
              maxRevisions,
              configHash,
              blockchainAuctionId: auctionPDA.toString(),
              blockchainSlotId: slotPDA.toString(),
              escrowAccount: escrowPDA.toString(),
            },
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(
            errorData.error || "Failed to save auction to database"
          );
        }

        const data = await response.json();

        return {
          signature,
          auctionId: data.id,
          auctionPDA,
          escrowPDA,
          slotPDA,
        };
      } catch (error) {
        console.error("Failed to create auction:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // Invalidate slot query
      queryClient.invalidateQueries({
        queryKey: ["helm", "slot", { slotPDA: result.slotPDA.toString() }],
      });
      // Invalidate auctions query
      queryClient.invalidateQueries({
        queryKey: ["helm", "auctions"],
      });
      toast.success("Auction created successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to create auction: ${error.message}`);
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

// Place bid
export function usePlaceBid() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();
  const { connection } = useConnection();

  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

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
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // 1. Derive fee vault token account PDA
        let [feeVaultTokenAccount] = PublicKey.findProgramAddressSync(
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

        const currentTimestamp = Math.floor(Date.now() / 1000); // Current Unix timestamp in seconds

        // 3. Derive bid PDA
        const [bidPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("bid"),
            auctionPDA.toBuffer(),
            wallet.toBuffer(),
            new BN(currentTimestamp).toArrayLike(Buffer, "le", 8), // Convert timestamp to little-endian bytes
          ],
          programId
        );

        console.log(
          auctionPDA.toString(),
          bidPDA.toString(),
          escrowPDA.toString(),
          bidderTokenAccount.toString(),
          platformConfigPDA.toString(),
          feeVaultTokenAccount.toString(),
          previousHighestBidPDA ?? "".toString(),
          nftTokenAccount ?? "".toString(),
          USDCMINT.toString(),
          wallet.toString()
        );

        // 4. Place bid on blockchain
        // const signature = " hello";

        const signature = await program.methods
          .placeBid(
            bidAmount,
            new BN(currentTimestamp) // Pass the current timestamp as the bid_timestamp parameter
          )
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
          // .rpc({ skipPreflight: false });
          .rpc({ skipPreflight: true });

        // await connection.confirmTransaction(signature);

        // 5. Save bid to database
        console.log(" auction id ", auctionId);
        const response = await fetch(`/api/auctions/${auctionId}/bids`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: bidAmount.toNumber(),
            blockchainBidId: bidPDA.toString(),
            blockchainTxId: signature,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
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
      // Invalidate auction query
      queryClient.invalidateQueries({
        queryKey: ["helm", "auctions"],
        exact: false, // This will match all queries that start with ["helm", "auctions"]
      });

      // Invalidate specific queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "auction", variables.auctionId],
      });
      queryClient.invalidateQueries({
        queryKey: ["helm", "auction-bids", variables.auctionId],
      });
      toast.success("Bid placed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to place bid: ${error.message}`);
    },
  });
}

// // End auction
// export function useEndAuction() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["end-auction", { cluster }],
//     mutationFn: async ({
//       auctionId,
//       auctionPDA,
//       slotPDA,
//       escrowPDA,
//       ownerTokenAccount,
//       winningBidPDA,
//       usdcMint,
//     }: {
//       auctionId: string;
//       auctionPDA: PublicKey;
//       slotPDA: PublicKey;
//       escrowPDA: PublicKey;
//       ownerTokenAccount: PublicKey;
//       winningBidPDA: PublicKey;
//       usdcMint: PublicKey;
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // 1. End auction on blockchain
//         const signature = await program.methods
//           .endAuction()
//           .accountsPartial({
//             auction: auctionPDA,
//             slot: slotPDA,
//             escrow: escrowPDA,
//             ownerTokenAccount: ownerTokenAccount,
//             winningBid: winningBidPDA,
//             usdcMint: usdcMint,
//             owner: wallet,
//             tokenProgram: TOKEN_PROGRAM_ID,
//           })
//           .rpc();

//         // 2. Update auction status in database
//         const response = await fetch(`/api/auctions/${auctionId}`, {
//           method: "PATCH",
//           headers: {
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({
//             status: "ended",
//             blockchainTxId: signature,
//           }),
//         });

//         if (!response.ok) {
//           const errorData = await response.json();
//           throw new Error(
//             errorData.error || "Failed to update auction status in database"
//           );
//         }

//         return {
//           signature,
//           auctionPDA,
//           slotPDA,
//         };
//       } catch (error) {
//         console.error("Failed to end auction:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result, variables) => {
//       transactionToast(result.signature);
//       // Invalidate queries
//       queryClient.invalidateQueries({
//         queryKey: ["auction", variables.auctionId],
//       });
//       queryClient.invalidateQueries({ queryKey: ["auctions"] });
//       toast.success("Auction ended successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to end auction: ${error.message}`);
//     },
//   });
// }

// End auction

export function useEndAuction() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "end-auction", { cluster }],
    mutationFn: async ({
      auctionPDA,
      slotPDA,
      escrowPDA,
      ownerTokenAccount,
      winningBidPDA,
      usdcMint,
    }: {
      auctionPDA: PublicKey;
      slotPDA: PublicKey;
      escrowPDA: PublicKey;
      ownerTokenAccount: PublicKey;
      winningBidPDA: PublicKey;
      usdcMint: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // End auction
        const signature = await program.methods
          .endAuction()
          .accountsPartial({
            auction: auctionPDA,
            slot: slotPDA,
            escrow: escrowPDA,
            ownerTokenAccount: ownerTokenAccount,
            winningBid: winningBidPDA,
            usdcMint: usdcMint,
            owner: wallet,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc();

        return {
          signature,
          auctionPDA,
          slotPDA,
        };
      } catch (error) {
        console.error("Failed to end auction:", error);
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
      // Invalidate slot query
      queryClient.invalidateQueries({
        queryKey: ["helm", "slot", { slotPDA: result.slotPDA.toString() }],
      });
      toast.success("Auction ended successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to end auction: ${error.message}`);
    },
  });
}

// // Cancel auction
// export function useCancelAuction() {
//   const { cluster } = useCluster();
//   const { program } = useHelmProgram();
//
//   const queryClient = useQueryClient();
//   const { publicKey: wallet } = useWallet();

//   return useMutation({
//     mutationKey: ["cancel-auction", { cluster }],
//     mutationFn: async ({
//       auctionId,
//       auctionPDA,
//       slotPDA,
//     }: {
//       auctionId: string;
//       auctionPDA: PublicKey;
//       slotPDA: PublicKey;
//     }) => {
//       if (!wallet) throw new Error("Wallet not connected");

//       try {
//         // 1. Cancel auction on blockchain
//         const signature = await program.methods
//           .cancelAuction()
//           .accountsPartial({
//             auction: auctionPDA,
//             slot: slotPDA,
//             owner: wallet,
//           })
//           .rpc();

//         // 2. Update auction status in database
//         const response = await fetch(`/api/auctions/${auctionId}`, {
//           method: "DELETE",
//           headers: {
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({
//             blockchainTxId: signature,
//           }),
//         });

//         if (!response.ok) {
//           const errorData = await response.json();
//           throw new Error(
//             errorData.error || "Failed to cancel auction in database"
//           );
//         }

//         return {
//           signature,
//           auctionPDA,
//           slotPDA,
//         };
//       } catch (error) {
//         console.error("Failed to cancel auction:", error);
//         throw error;
//       }
//     },
//     onSuccess: (result, variables) => {
//       transactionToast(result.signature);
//       // Invalidate queries
//       queryClient.invalidateQueries({
//         queryKey: ["auction", variables.auctionId],
//       });
//       queryClient.invalidateQueries({ queryKey: ["auctions"] });
//       toast.success("Auction cancelled successfully!");
//       return result;
//     },
//     onError: (error: Error) => {
//       toast.error(`Failed to cancel auction: ${error.message}`);
//     },
//   });
// }

// Cancel auction

export function useCancelAuction() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "cancel-auction", { cluster }],
    mutationFn: async ({
      auctionPDA,
      slotPDA,
    }: {
      auctionPDA: PublicKey;
      slotPDA: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Cancel auction
        const signature = await program.methods
          .cancelAuction()
          .accountsPartial({
            auction: auctionPDA,
            slot: slotPDA,
            owner: wallet,
          })
          .rpc();

        return {
          signature,
          auctionPDA,
          slotPDA,
        };
      } catch (error) {
        console.error("Failed to cancel auction:", error);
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
      // Invalidate slot query
      queryClient.invalidateQueries({
        queryKey: ["helm", "slot", { slotPDA: result.slotPDA.toString() }],
      });
      toast.success("Auction canceled successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to cancel auction: ${error.message}`);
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

// Fetch bids for an auction
export function useAuctionBids({ auctionId }: { auctionId: string }) {
  return useQuery({
    queryKey: ["auction-bids", auctionId],
    queryFn: async () => {
      try {
        const response = await fetch(`/api/auctions/${auctionId}/bids`);
        if (!response.ok) {
          throw new Error("Failed to fetch bids");
        }

        const data = await response.json();
        // console.log(" bids data", data);
        return data.map(mapApiBidToUiBid);
      } catch (error) {
        console.error(`Failed to fetch bids for auction ${auctionId}:`, error);
        throw error;
      }
    },
    enabled: !!auctionId,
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
