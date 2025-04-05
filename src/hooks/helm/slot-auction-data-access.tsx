// src/hooks/helm/slot-auction-data-access.tsx
"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  Cluster,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
} from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BN } from "@coral-xyz/anchor";
import toast from "react-hot-toast";
import { useCluster } from "@/components/cluster/cluster-data-access";
import { useHelmProgram } from "./helm-program-data-access";
import { useTransactionToast } from "@/components/ui/ui-layout";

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
export function useSlot({ slotPDA }: { slotPDA: PublicKey }) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "slot", { cluster, slotPDA: slotPDA.toString() }],
    queryFn: async () => {
      try {
        const slot = await program.account.contentSlot.fetch(slotPDA);
        return {
          publicKey: slotPDA,
          ...slot,
        };
      } catch (error) {
        console.error(`Failed to fetch slot ${slotPDA.toString()}:`, error);
        throw error;
      }
    },
    enabled: !!slotPDA,
  });
}

// Fetch auction
export function useAuction({ auctionPDA }: { auctionPDA: PublicKey }) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: [
      "helm",
      "auction",
      { cluster, auctionPDA: auctionPDA.toString() },
    ],
    queryFn: async () => {
      try {
        const auction = await program.account.slotAuction.fetch(auctionPDA);
        return {
          publicKey: auctionPDA,
          ...auction,
        };
      } catch (error) {
        console.error(
          `Failed to fetch auction ${auctionPDA.toString()}:`,
          error
        );
        throw error;
      }
    },
    enabled: !!auctionPDA,
  });
}

// Fetch all auctions (could filter by status)
export function useAuctions() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "auctions", { cluster }],
    queryFn: async () => {
      try {
        const auctions = await program.account.slotAuction.all();
        return auctions;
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
  const transactionToast = useTransactionToast();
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
      transactionToast(result.signature);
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

// Create auction for a slot
export function useCreateAuction() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "create-auction", { cluster }],
    mutationFn: async ({
      slotPDA,
      title,
      description,
      category,
      basePrice,
      startsAt,
      endsAt,
      nftRequired,
      nftCollection,
      usdcMint,
    }: {
      slotPDA: PublicKey;
      title: string;
      description: string;
      category: string;
      basePrice: number | BN;
      startsAt: number;
      endsAt: number;
      nftRequired: boolean;
      nftCollection: PublicKey | null;
      usdcMint: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Convert numbers to BNs if needed
        const basePriceBN =
          typeof basePrice === "number" ? new BN(basePrice) : basePrice;
        const startsAtBN = new BN(startsAt);
        const endsAtBN = new BN(endsAt);

        // Derive auction PDA
        const [auctionPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("slot-auction"), slotPDA.toBuffer()],
          programId
        );

        // Derive escrow token account PDA
        const [escrowPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("escrow-token-account"), auctionPDA.toBuffer()],
          programId
        );

        // Derive platform config PDA
        const [platformConfigPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("platform-config")],
          programId
        );

        // Create auction
        const signature = await program.methods
          .createAuction(
            title,
            description,
            category,
            basePriceBN,
            startsAtBN,
            endsAtBN,
            nftRequired,
            nftCollection
          )
          .accountsPartial({
            slot: slotPDA,
            auction: auctionPDA,
            escrow: escrowPDA,
            platformConfig: platformConfigPDA,
            usdcMint: usdcMint,
            owner: wallet,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .rpc();

        return {
          signature,
          slotPDA,
          auctionPDA,
          escrowPDA,
        };
      } catch (error) {
        console.error("Failed to create auction:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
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
  const transactionToast = useTransactionToast();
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
      transactionToast(result.signature);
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
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "place-bid", { cluster }],
    mutationFn: async ({
      auctionPDA,
      bidAmount,
      bidderTokenAccount,
      previousHighestBidPDA,
      nftTokenAccount,
      usdcMint,
      escrowPDA,
      platformConfigPDA,
      feeVaultTokenAccount,
    }: {
      auctionPDA: PublicKey;
      bidAmount: number | BN;
      bidderTokenAccount: PublicKey;
      previousHighestBidPDA: PublicKey | null;
      nftTokenAccount: PublicKey | null;
      usdcMint: PublicKey;
      escrowPDA: PublicKey;
      platformConfigPDA: PublicKey;
      feeVaultTokenAccount: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Convert bid amount to BN if needed
        const bidAmountBN =
          typeof bidAmount === "number" ? new BN(bidAmount) : bidAmount;

        // Derive bid PDA
        const [bidPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("bid"), auctionPDA.toBuffer(), wallet.toBuffer()],
          programId
        );

        // Place bid
        const signature = await program.methods
          .placeBid(bidAmountBN)
          .accountsPartial({
            auction: auctionPDA,
            bid: bidPDA,
            escrow: escrowPDA,
            bidderTokenAccount: bidderTokenAccount,
            platformConfig: platformConfigPDA,
            feeVaultTokenAccount: feeVaultTokenAccount,
            previousHighestBid: previousHighestBidPDA,
            nftTokenAccount: nftTokenAccount,
            usdcMint: usdcMint,
            bidder: wallet,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .rpc();

        return {
          signature,
          auctionPDA,
          bidPDA,
        };
      } catch (error) {
        console.error("Failed to place bid:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      // Invalidate auction query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "auction",
          { auctionPDA: result.auctionPDA.toString() },
        ],
      });
      toast.success("Bid placed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to place bid: ${error.message}`);
    },
  });
}

// End auction
export function useEndAuction() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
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
      transactionToast(result.signature);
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

// Cancel auction
export function useCancelAuction() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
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
      transactionToast(result.signature);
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
  const transactionToast = useTransactionToast();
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
      transactionToast(result.signature);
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
  const transactionToast = useTransactionToast();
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
      transactionToast(result.signature);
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
  const transactionToast = useTransactionToast();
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
      transactionToast(result.signature);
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
  const transactionToast = useTransactionToast();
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
      transactionToast(result.signature);
      toast.success("Revision completed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to complete revision: ${error.message}`);
    },
  });
}

// Initialize platform
export function useInitializePlatform() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "initialize-platform", { cluster }],
    mutationFn: async ({
      feeBasisPoints,
      minAuctionDuration,
      maxAuctionDuration,
      minBidIncrement,
      usdcMint,
    }: {
      feeBasisPoints: number;
      minAuctionDuration: number;
      maxAuctionDuration: number;
      minBidIncrement: number;
      usdcMint: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive platform config PDA
        const [platformConfigPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("platform-config")],
          programId
        );

        // Derive fee vault token account PDA
        const [feeVaultTokenAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("fee-vault")],
          programId
        );

        // Initialize platform
        const signature = await program.methods
          .initializePlatform(
            feeBasisPoints,
            minAuctionDuration,
            maxAuctionDuration,
            minBidIncrement
          )
          .accountsPartial({
            platformConfig: platformConfigPDA,
            feeVaultTokenAccount: feeVaultTokenAccountPDA,
            usdcMint: usdcMint,
            authority: wallet,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .rpc();

        return {
          signature,
          platformConfigPDA,
          feeVaultTokenAccountPDA,
        };
      } catch (error) {
        console.error("Failed to initialize platform:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      // Invalidate platform config query
      queryClient.invalidateQueries({
        queryKey: ["helm", "platform-config"],
      });
      toast.success("Platform initialized successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to initialize platform: ${error.message}`);
    },
  });
}
