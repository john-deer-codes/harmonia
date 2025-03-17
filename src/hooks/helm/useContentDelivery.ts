// File: src/hooks/helm/useContentDelivery.ts

import { useCallback } from "react";
import { useHelm } from "./useHelm";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import {
  findContentDeliveryPDA,
  findRevisionRequestPDA,
} from "@/services/helm";

export function useContentDelivery() {
  const { program, instructions, handleTransaction } = useHelm();
  const { publicKey } = useWallet();

  /**
   * Deliver content after auction
   */
  const deliverContent = useCallback(
    async (contentUri: string, auction: PublicKey) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.deliverContent(contentUri, publicKey, auction);

        const result = await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Content delivered successfully"),
          onError: (error) => {
            console.error("Failed to deliver content:", error);
            throw error;
          },
        });

        if (!result) {
          return null;
        }

        // Return the content delivery account
        const [deliveryPda] = findContentDeliveryPDA(auction);
        return await program?.account.contentDelivery.fetch(deliveryPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Request a revision for delivered content
   */
  const requestRevision = useCallback(
    async (description: string, auction: PublicKey, slot: PublicKey) => {
      if (!instructions || !publicKey || !program) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.requestRevision(
          description,
          publicKey,
          auction,
          slot
        );

        const result = await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Revision requested successfully"),
          onError: (error) => {
            console.error("Failed to request revision:", error);
            throw error;
          },
        });

        if (!result) {
          return null;
        }

        // Use findProgramAddressSync instead of findProgramAddress
        const [revisionCounterPda] = PublicKey.findProgramAddressSync(
          [Buffer.from("revision-counter"), auction.toBuffer()],
          program.programId
        );

        // Get revision counter to find the revision request
        const revisionCounter =
          await program.account.revisionCounter.fetch(revisionCounterPda);

        if (!revisionCounter) {
          throw new Error("Failed to fetch revision counter");
        }

        // Revisions are 0-indexed, so we use counter - 1
        const revisionNumber = revisionCounter.count - 1;
        const [revisionRequestPda] = findRevisionRequestPDA(
          auction,
          revisionNumber
        );
        return await program.account.revisionRequest.fetch(revisionRequestPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Complete a revision
   */
  const completeRevision = useCallback(
    async (auction: PublicKey, revisionRequest: PublicKey) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.completeRevision(
          publicKey,
          auction,
          revisionRequest
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Revision completed successfully"),
          onError: (error) => {
            console.error("Failed to complete revision:", error);
            throw error;
          },
        });

        // Return the updated revision request account
        return await program?.account.revisionRequest.fetch(revisionRequest);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Confirm delivery (accept or reject)
   */
  const confirmDelivery = useCallback(
    async (
      action: { accept: {} } | { reject: {} },
      auction: PublicKey,
      slot: PublicKey,
      contentDelivery: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.confirmDelivery(
          action,
          publicKey,
          auction,
          slot,
          contentDelivery
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Delivery confirmed successfully"),
          onError: (error) => {
            console.error("Failed to confirm delivery:", error);
            throw error;
          },
        });

        // Return the updated content delivery account
        return await program?.account.contentDelivery.fetch(contentDelivery);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Fetch content delivery information
   */
  const fetchContentDelivery = useCallback(
    async (auction: PublicKey) => {
      if (!program) {
        throw new Error("Program not initialized");
      }

      try {
        const [contentDeliveryPda] = findContentDeliveryPDA(auction);
        return await program.account.contentDelivery.fetch(contentDeliveryPda);
      } catch (err) {
        console.error("Failed to fetch content delivery:", err);
        throw err;
      }
    },
    [program]
  );

  /**
   * Fetch all revisions for an auction
   */
  const fetchRevisions = useCallback(
    async (auction: PublicKey) => {
      if (!program) {
        throw new Error("Program not initialized");
      }

      try {
        // Fetch all revision requests where the auction matches
        const revisions = await program.account.revisionRequest.all([
          {
            memcmp: {
              offset: 8, // After discriminator
              bytes: auction.toBase58(),
            },
          },
        ]);

        return revisions;
      } catch (err) {
        console.error("Failed to fetch revisions:", err);
        throw err;
      }
    },
    [program]
  );

  /**
   * Get content delivery status as string
   */
  const getDeliveryStatusString = useCallback(
    async (auction: PublicKey) => {
      try {
        const deliveryAccount = await fetchContentDelivery(auction);
        const statusKey = Object.keys(deliveryAccount.status)[0];
        return statusKey;
      } catch (err) {
        console.error("Failed to get delivery status:", err);
        return "notSubmitted";
      }
    },
    [fetchContentDelivery]
  );

  return {
    deliverContent,
    requestRevision,
    completeRevision,
    confirmDelivery,
    fetchContentDelivery,
    fetchRevisions,
    getDeliveryStatusString,
  };
}
