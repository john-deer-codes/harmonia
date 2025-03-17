// File: src/hooks/helm/usePayment.ts

import { useCallback } from "react";
import { useHelm } from "./useHelm";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { findCreatorPaymentPDA } from "@/services/helm";
import { BN } from "@coral-xyz/anchor";

export function usePayment() {
  const { program, instructions, handleTransaction } = useHelm();
  const { publicKey } = useWallet();

  /**
   * Pay base payment to creator
   */
  const payBasePayment = useCallback(
    async (
      campaignId: string,
      creatorId: string,
      creatorTokenAccount: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.payBasePayment(
          campaignId,
          creatorId,
          publicKey,
          creatorTokenAccount
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Base payment sent successfully"),
          onError: (error) => {
            console.error("Failed to send base payment:", error);
            throw error;
          },
        });

        // Return the updated creator payment account
        const [paymentPda] = findCreatorPaymentPDA(campaignId, creatorId);
        return await program?.account.creatorPayment.fetch(paymentPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Pay bonus to creator
   */
  const payBonus = useCallback(
    async (
      campaignId: string,
      creatorId: string,
      bonusAmount: BN,
      creatorTokenAccount: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.payBonus(
          campaignId,
          creatorId,
          bonusAmount,
          publicKey,
          creatorTokenAccount
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Bonus payment sent successfully"),
          onError: (error) => {
            console.error("Failed to send bonus payment:", error);
            throw error;
          },
        });

        // Return the updated creator payment account
        const [paymentPda] = findCreatorPaymentPDA(campaignId, creatorId);
        return await program?.account.creatorPayment.fetch(paymentPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Fetch creator payment information
   */
  const fetchCreatorPayment = useCallback(
    async (campaignId: string, creatorId: string) => {
      if (!program) {
        throw new Error("Program not initialized");
      }

      try {
        const [paymentPda] = findCreatorPaymentPDA(campaignId, creatorId);
        return await program.account.creatorPayment.fetch(paymentPda);
      } catch (err) {
        console.error("Failed to fetch creator payment:", err);
        throw err;
      }
    },
    [program]
  );

  /**
   * Check if base payment has been paid
   */
  const isBasePaymentPaid = useCallback(
    async (campaignId: string, creatorId: string) => {
      try {
        const paymentAccount = await fetchCreatorPayment(campaignId, creatorId);
        return paymentAccount.basePaymentPaid;
      } catch (err) {
        console.error("Failed to check base payment status:", err);
        return false;
      }
    },
    [fetchCreatorPayment]
  );

  /**
   * Get bonus amount paid to creator
   */
  const getBonusPaidAmount = useCallback(
    async (campaignId: string, creatorId: string) => {
      try {
        const paymentAccount = await fetchCreatorPayment(campaignId, creatorId);
        return paymentAccount.bonusPaidAmount;
      } catch (err) {
        console.error("Failed to get bonus paid amount:", err);
        return new BN(0);
      }
    },
    [fetchCreatorPayment]
  );

  return {
    payBasePayment,
    payBonus,
    fetchCreatorPayment,
    isBasePaymentPaid,
    getBonusPaidAmount,
  };
}
