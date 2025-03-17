// File: src/hooks/helm/usePlatform.ts

import { useCallback } from "react";
import { useHelm } from "./useHelm";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { findPlatformConfigPDA, findFeeVaultPDA } from "@/services/helm";
import { BN } from "@coral-xyz/anchor";

export function usePlatform() {
  const { program, instructions, handleTransaction } = useHelm();
  const { publicKey } = useWallet();

  /**
   * Initialize the platform configuration for creator slot auctions
   */
  const initializePlatform = useCallback(
    async (
      feeBasisPoints: number,
      authorizedFeeRecipients: PublicKey[],
      feeVaultTokenAccount: PublicKey,
      usdcMint: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.initializeCreatorSlotAuctionPlatform(
          feeBasisPoints,
          authorizedFeeRecipients,
          publicKey,
          feeVaultTokenAccount,
          usdcMint
        );

        const result = await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Platform initialized successfully"),
          onError: (error) => {
            console.error("Failed to initialize platform:", error);
            throw error;
          },
        });

        if (!result) {
          return null;
        }

        // Return the platform config account
        const [platformConfigPda] = findPlatformConfigPDA();
        return await program?.account.platformConfig.fetch(platformConfigPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Manage fee recipients (add or remove)
   */
  const manageFeeRecipients = useCallback(
    async (action: { add: {} } | { remove: {} }, recipient: PublicKey) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.manageFeeRecipients(
          action,
          publicKey,
          recipient
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Fee recipient updated successfully"),
          onError: (error) => {
            console.error("Failed to update fee recipient:", error);
            throw error;
          },
        });

        // Return the updated platform config account
        const [platformConfigPda] = findPlatformConfigPDA();
        return await program?.account.platformConfig.fetch(platformConfigPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Withdraw fees to an authorized recipient
   */
  const withdrawFees = useCallback(
    async (
      amount: BN,
      recipient: PublicKey,
      recipientTokenAccount: PublicKey,
      usdcMint: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.withdrawFees(
          amount,
          publicKey,
          recipient,
          recipientTokenAccount,
          usdcMint
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Fees withdrawn successfully"),
          onError: (error) => {
            console.error("Failed to withdraw fees:", error);
            throw error;
          },
        });

        // Return success status
        return true;
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, handleTransaction]
  );

  /**
   * Fetch platform configuration
   */
  const fetchPlatformConfig = useCallback(async () => {
    if (!program) {
      throw new Error("Program not initialized");
    }

    try {
      const [platformConfigPda] = findPlatformConfigPDA();
      return await program.account.platformConfig.fetch(platformConfigPda);
    } catch (err) {
      console.error("Failed to fetch platform config:", err);
      throw err;
    }
  }, [program]);

  /**
   * Check if an address is an authorized fee recipient
   */
  const isAuthorizedFeeRecipient = useCallback(
    async (address: PublicKey) => {
      try {
        const platformConfig = await fetchPlatformConfig();
        return platformConfig.authorizedFeeRecipients.some(
          (recipient) => recipient.toString() === address.toString()
        );
      } catch (err) {
        console.error("Failed to check fee recipient status:", err);
        return false;
      }
    },
    [fetchPlatformConfig]
  );

  /**
   * Get platform fee in basis points
   */
  const getPlatformFee = useCallback(async () => {
    try {
      const platformConfig = await fetchPlatformConfig();
      return platformConfig.feeBasisPoints;
    } catch (err) {
      console.error("Failed to get platform fee:", err);
      return 0;
    }
  }, [fetchPlatformConfig]);

  return {
    initializePlatform,
    manageFeeRecipients,
    withdrawFees,
    fetchPlatformConfig,
    isAuthorizedFeeRecipient,
    getPlatformFee,
  };
}
