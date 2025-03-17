// File: src/hooks/helm/useCampaign.ts

import { useCallback } from "react";
import { useHelm } from "./useHelm";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { findCampaignPDA } from "@/services/helm";
import { BN } from "@coral-xyz/anchor";

export function useCampaign() {
  const { program, instructions, handleTransaction } = useHelm();
  const { publicKey } = useWallet();

  /**
   * Create a brand campaign
   */
  const createBrandCampaign = useCallback(
    async (campaignId: string, configHash: string) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.createBrandCampaign(
          campaignId,
          configHash,
          publicKey
        );

        const result = await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Campaign created successfully"),
          onError: (error) => {
            console.error("Failed to create campaign:", error);
            throw error;
          },
        });

        if (!result) {
          return null;
        }

        // Return the new campaign account
        const [campaignPda] = findCampaignPDA(campaignId);
        return await program?.account.campaign.fetch(campaignPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Initialize campaign escrow
   */
  const initializeCampaignEscrow = useCallback(
    async (
      campaignId: string,
      totalBudget: BN,
      brandTokenAccount: PublicKey,
      usdcMint: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.initializeCampaignEscrow(
          campaignId,
          totalBudget,
          publicKey,
          brandTokenAccount,
          usdcMint
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () =>
            console.log("Campaign escrow initialized successfully"),
          onError: (error) => {
            console.error("Failed to initialize campaign escrow:", error);
            throw error;
          },
        });

        // Return the campaign account
        const [campaignPda] = findCampaignPDA(campaignId);
        return await program?.account.campaign.fetch(campaignPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Add creator to campaign
   */
  const addCreatorToBrandCampaign = useCallback(
    async (
      campaignId: string,
      creatorId: string,
      basePayment: BN,
      maxBonus: BN,
      creatorWallet: PublicKey
    ) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.addCreatorToBrandCampaign(
          campaignId,
          creatorId,
          basePayment,
          maxBonus,
          publicKey,
          creatorWallet
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () =>
            console.log("Creator added to campaign successfully"),
          onError: (error) => {
            console.error("Failed to add creator to campaign:", error);
            throw error;
          },
        });

        // Return the campaign account
        const [campaignPda] = findCampaignPDA(campaignId);
        return await program?.account.campaign.fetch(campaignPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Update campaign status
   */
  const updateBrandCampaignStatus = useCallback(
    async (campaign: PublicKey, newStatus: number) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.updateBrandCampaignStatus(
          newStatus,
          campaign,
          publicKey
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Campaign status updated successfully"),
          onError: (error) => {
            console.error("Failed to update campaign status:", error);
            throw error;
          },
        });

        // Return the updated campaign account
        return await program?.account.campaign.fetch(campaign);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Reclaim remaining funds
   */
  const reclaimRemainingFunds = useCallback(
    async (campaignId: string, brandTokenAccount: PublicKey) => {
      if (!instructions || !publicKey) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.reclaimRemainingFunds(
          campaignId,
          publicKey,
          brandTokenAccount
        );

        await handleTransaction(tx.rpc(), {
          onSuccess: () =>
            console.log("Remaining funds reclaimed successfully"),
          onError: (error) => {
            console.error("Failed to reclaim remaining funds:", error);
            throw error;
          },
        });

        // Return the campaign account
        const [campaignPda] = findCampaignPDA(campaignId);
        return await program?.account.campaign.fetch(campaignPda);
      } catch (err) {
        throw err;
      }
    },
    [instructions, publicKey, program, handleTransaction]
  );

  /**
   * Verify brand campaign
   */
  const verifyBrandCampaign = useCallback(
    async (campaign: PublicKey, configHash: string) => {
      if (!instructions) {
        throw new Error("Missing required parameters");
      }

      try {
        const tx = instructions.verifyBrandCampaign(configHash, campaign);

        await handleTransaction(tx.rpc(), {
          onSuccess: () => console.log("Campaign verified successfully"),
          onError: (error) => {
            console.error("Failed to verify campaign:", error);
            throw error;
          },
        });

        // Return the campaign account
        return await program?.account.campaign.fetch(campaign);
      } catch (err) {
        throw err;
      }
    },
    [instructions, program, handleTransaction]
  );

  /**
   * Fetch a campaign by ID
   */
  const fetchCampaign = useCallback(
    async (campaignId: string) => {
      if (!program) {
        throw new Error("Program not initialized");
      }

      try {
        const [campaignPda] = findCampaignPDA(campaignId);
        return await program.account.campaign.fetch(campaignPda);
      } catch (err) {
        console.error("Failed to fetch campaign:", err);
        throw err;
      }
    },
    [program]
  );

  return {
    createBrandCampaign,
    initializeCampaignEscrow,
    addCreatorToBrandCampaign,
    updateBrandCampaignStatus,
    reclaimRemainingFunds,
    verifyBrandCampaign,
    fetchCampaign,
  };
}
