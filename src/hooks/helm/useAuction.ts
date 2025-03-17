// File: src/hooks/helm/useAuction.ts

import { useCallback } from "react";
import { useHelm } from "./useHelm";
import { useWallet } from "@solana/wallet-adapter-react";
import { Keypair, PublicKey } from "@solana/web3.js";
import { findSlotAuctionPDA } from "@/services/helm";
import { BN } from "@coral-xyz/anchor";

export function useAuction() {
  const { program, instructions, handleTransaction } = useHelm();
  const { publicKey } = useWallet();

  /**
   * Create an auction for a content slot
   */
  const createAuction = useCallback(
    async (
      title: string,
      description: string,
      category: string,
      basePrice: BN,
      startsAt: BN,
      durationSeconds: BN,
      nftRequired: boolean,
      nftCollection: PublicKey | null,
      slot: PublicKey,
      escrow: PublicKey,
      usdcMint: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.createAuction(
          title,
          description,
          category,
          basePrice,
          startsAt,
          durationSeconds,
          nftRequired,
          nftCollection,
          publicKey,
          slot,
          escrow,
          usdcMint
        );

        const result = await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Auction created successfully"),
          onError: (error) => {
            console.error("Failed to create auction:", error);
            throw error;
          },
        });

        if (!result) {
          return null;
        }

        // Return the new auction account
        const [auctionPda] = findSlotAuctionPDA(slot);
        return await program?.account.slotAuction.fetch(auctionPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Activate an auction
   */
  const activateAuction = useCallback(
    async (auction: PublicKey) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.activateAuction(publicKey, auction);

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Auction activated successfully"),
          onError: (error) => {
            console.error("Failed to activate auction:", error);
            throw error;
          },
        });

        // Return the updated auction account
        return await program?.account.slotAuction.fetch(auction);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Cancel an auction
   */
  const cancelAuction = useCallback(
    async (auction: PublicKey, slot: PublicKey) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.cancelAuction(publicKey, auction, slot);

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Auction cancelled successfully"),
          onError: (error) => {
            console.error("Failed to cancel auction:", error);
            throw error;
          },
        });

        // Return the updated auction account
        return await program?.account.slotAuction.fetch(auction);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Place a bid on an auction
   */
  const placeBid = useCallback(
    async (
      bidAmount: BN,
      auction: PublicKey,
      escrow: PublicKey,
      bidderUsdcAccount: PublicKey,
      previousHighestBid: PublicKey | null,
      nftMetadata: PublicKey | null,
      nftTokenAccount: PublicKey | null,
      usdcMint: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.placeBid(
          bidAmount,
          publicKey,
          auction,
          escrow,
          bidderUsdcAccount,
          previousHighestBid,
          nftMetadata,
          nftTokenAccount,
          usdcMint
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Bid placed successfully"),
          onError: (error) => {
            console.error("Failed to place bid:", error);
            throw error;
          },
        });

        // Return the updated auction account
        return await program?.account.slotAuction.fetch(auction);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Refund a bid
   */
  const refundBid = useCallback(
    async (
      bid: PublicKey,
      auction: PublicKey,
      escrow: PublicKey,
      bidderUsdcAccount: PublicKey,
      usdcMint: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.refundBid(
          publicKey,
          bid,
          auction,
          escrow,
          bidderUsdcAccount,
          usdcMint
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Bid refunded successfully"),
          onError: (error) => {
            console.error("Failed to refund bid:", error);
            throw error;
          },
        });

        // Return the updated bid account
        return await program?.account.bid.fetch(bid);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * End an auction
   */
  const endAuction = useCallback(
    async (
      auction: PublicKey,
      slot: PublicKey,
      escrow: PublicKey,
      creatorUsdcAccount: PublicKey,
      usdcMint: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.endAuction(
          publicKey,
          auction,
          slot,
          escrow,
          creatorUsdcAccount,
          usdcMint
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Auction ended successfully"),
          onError: (error) => {
            console.error("Failed to end auction:", error);
            throw error;
          },
        });

        // Return the updated auction account
        return await program?.account.slotAuction.fetch(auction);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Fetch an auction by its PDA
   */
  const fetchAuction = useCallback(
    async (auction: PublicKey) => {
      if (!program) {
        throw new Error("Program not initialized");
      }

      try {
        return await program.account.slotAuction.fetch(auction);
      } catch (err) {
        console.error("Failed to fetch auction:", err);
        throw err;
      }
    },
    [program]
  );

  return {
    createAuction,
    activateAuction,
    cancelAuction,
    placeBid,
    refundBid,
    endAuction,
    fetchAuction,
  };
}
