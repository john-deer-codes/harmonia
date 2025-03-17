// File: src/hooks/helm/useSlot.ts

import { useCallback } from "react";
import { useHelm } from "./useHelm";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { findContentSlotPDA } from "@/services/helm";
import { BN } from "@coral-xyz/anchor";

export function useSlot() {
  const { program, instructions, handleTransaction } = useHelm();
  const { publicKey } = useWallet();

  /**
   * Create a content slot for future auction
   */
  const createSlot = useCallback(
    async (
      slotDate: BN,
      slotTime: string,
      expectedEngagement: number,
      maxRevisions: number
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.createSlot(
          slotDate,
          slotTime,
          expectedEngagement,
          maxRevisions,
          publicKey
        );

        const result = await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Content slot created successfully"),
          onError: (error) => {
            console.error("Failed to create content slot:", error);
            throw error;
          },
        });

        if (!result) {
          return null;
        }

        // Return the new slot account
        const [slotPda] = findContentSlotPDA(publicKey, slotDate);
        return await program?.account.contentSlot.fetch(slotPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Fetch a content slot by its PDA
   */
  const fetchSlot = useCallback(
    async (slot: PublicKey) => {
      if (!program) {
        throw new Error("Program not initialized");
      }

      try {
        return await program.account.contentSlot.fetch(slot);
      } catch (err) {
        console.error("Failed to fetch content slot:", err);
        throw err;
      }
    },
    [program]
  );

  /**
   * Fetch all slots for a creator
   */
  const fetchCreatorSlots = useCallback(
    async (creator: PublicKey) => {
      if (!program) {
        throw new Error("Program not initialized");
      }

      try {
        // Fetch all slots where the creator matches
        const slots = await program.account.contentSlot.all([
          {
            memcmp: {
              offset: 8, // After discriminator
              bytes: creator.toBase58(),
            },
          },
        ]);

        return slots;
      } catch (err) {
        console.error("Failed to fetch creator slots:", err);
        throw err;
      }
    },
    [program]
  );

  /**
   * Check if a slot is available
   */
  const isSlotAvailable = useCallback(
    async (slot: PublicKey) => {
      try {
        const slotAccount = await fetchSlot(slot);
        return "available" in slotAccount.status;
      } catch (err) {
        console.error("Failed to check slot availability:", err);
        return false;
      }
    },
    [fetchSlot]
  );

  /**
   * Get slot status as string
   */
  const getSlotStatusString = useCallback(
    async (slot: PublicKey) => {
      try {
        const slotAccount = await fetchSlot(slot);
        const statusKey = Object.keys(slotAccount.status)[0];
        return statusKey;
      } catch (err) {
        console.error("Failed to get slot status:", err);
        return "unknown";
      }
    },
    [fetchSlot]
  );

  return {
    createSlot,
    fetchSlot,
    fetchCreatorSlots,
    isSlotAvailable,
    getSlotStatusString,
  };
}
