// src/hooks/helm/campaign-management-data-access.tsx
"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import {
  Cluster,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
} from "@solana/web3.js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { BN } from "@coral-xyz/anchor";
import toast from "react-hot-toast";
import { useTransactionToast } from "@/components/ui/ui-layout";
import { useCluster } from "@/components/cluster/cluster-data-access";
import { useHelmProgram } from "./helm-program-data-access";

// Helper function to derive campaign PDAs
function deriveCampaignPDAs(
  programId: PublicKey,
  twitterId: string,
  campaignId: string
) {
  const [campaignPDA] = PublicKey.findProgramAddressSync(
    [Buffer.from("campaign"), Buffer.from(twitterId), Buffer.from(campaignId)],
    programId
  );

  const [campaignEscrowPDA] = PublicKey.findProgramAddressSync(
    [
      Buffer.from("campaign-escrow"),
      Buffer.from(twitterId),
      Buffer.from(campaignId),
    ],
    programId
  );

  const [escrowTokenAccount] = PublicKey.findProgramAddressSync(
    [
      Buffer.from("escrow-token-account"),
      Buffer.from(twitterId),
      Buffer.from(campaignId),
    ],
    programId
  );

  return { campaignPDA, campaignEscrowPDA, escrowTokenAccount };
}

// Fetch all campaigns
export function useCampaigns({ twitterId }: { twitterId: string }) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "campaigns", { cluster, twitterId }],
    queryFn: async () => {
      try {
        // This assumes your program has a way to filter campaigns by twitterId
        // If not, you might need to fetch all campaigns and filter client-side
        const campaigns = await program.account.campaign.all([
          {
            memcmp: {
              offset: 8, // Adjust this based on your account structure
              bytes: twitterId,
            },
          },
        ]);
        return campaigns;
      } catch (error) {
        console.error("Failed to fetch campaigns:", error);
        throw error;
      }
    },
    enabled: !!twitterId,
  });
}

// Fetch a single campaign
export function useCampaign({
  twitterId,
  campaignId,
}: {
  twitterId: string;
  campaignId: string;
}) {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "campaign", { cluster, twitterId, campaignId }],
    queryFn: async () => {
      try {
        const { campaignPDA } = deriveCampaignPDAs(
          programId,
          twitterId,
          campaignId
        );

        const campaign = await program.account.campaign.fetch(campaignPDA);
        return {
          publicKey: campaignPDA,
          ...campaign,
        };
      } catch (error) {
        console.error(`Failed to fetch campaign ${campaignId}:`, error);
        throw error;
      }
    },
    enabled: !!twitterId && !!campaignId,
  });
}

// Fetch campaign escrow
export function useCampaignEscrow({
  twitterId,
  campaignId,
}: {
  twitterId: string;
  campaignId: string;
}) {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "campaign-escrow", { cluster, twitterId, campaignId }],
    queryFn: async () => {
      try {
        const { campaignEscrowPDA } = deriveCampaignPDAs(
          programId,
          twitterId,
          campaignId
        );

        const escrow =
          await program.account.campaignEscrow.fetch(campaignEscrowPDA);
        return {
          publicKey: campaignEscrowPDA,
          ...escrow,
        };
      } catch (error) {
        console.error(
          `Failed to fetch campaign escrow for ${campaignId}:`,
          error
        );
        throw error;
      }
    },
    enabled: !!twitterId && !!campaignId,
  });
}

// Create a new campaign with escrow
export function useCreateCampaignWithEscrow() {
  const { cluster } = useCluster();
  const { program, programId } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "create-campaign-with-escrow", { cluster }],
    mutationFn: async ({
      twitterId,
      campaignId,
      configHash,
      startDate,
      endDate,
      totalBudget,
      usdcMint,
      brandTokenAccount,
    }: {
      twitterId: string;
      campaignId: string;
      configHash: string;
      startDate: number;
      endDate: number;
      totalBudget: number;
      usdcMint: PublicKey;
      brandTokenAccount: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive PDAs
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          programId
        );

        const { campaignPDA, campaignEscrowPDA, escrowTokenAccount } =
          deriveCampaignPDAs(programId, twitterId, campaignId);

        // Find platform configuration PDA (adjust as needed)
        const [platformConfigPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("platform-config")],
          programId
        );

        // Create campaign with escrow
        const signature = await program.methods
          .createCampaignWithEscrow(
            campaignId,
            configHash,
            new BN(startDate),
            new BN(endDate),
            new BN(totalBudget)
          )
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            twitterAccount: twitterAccountPDA,
            brandWallet: wallet,
            brandTokenAccount: brandTokenAccount,
            escrowTokenAccount: escrowTokenAccount,
            usdcMint: usdcMint,
            systemProgram: SystemProgram.programId,
            tokenProgram: TOKEN_PROGRAM_ID,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .rpc();

        return {
          signature,
          campaignPDA,
          campaignEscrowPDA,
          escrowTokenAccount,
        };
      } catch (error) {
        console.error("Failed to create campaign with escrow:", error);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaigns", { twitterId: variables.twitterId }],
      });
      toast.success("Campaign created successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to create campaign: ${error.message}`);
    },
  });
}

// Update campaign status
export function useUpdateCampaignStatus() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "update-campaign-status", { cluster }],
    mutationFn: async ({
      campaignPDA,
      twitterAccountPDA,
      status,
    }: {
      campaignPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      status:
        | { active: {} }
        | { paused: {} }
        | { completed: {} }
        | { cancelled: {} };
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Update campaign status
        const signature = await program.methods
          .updateCampaignStatus(status)
          .accountsPartial({
            campaign: campaignPDA,
            twitterAccount: twitterAccountPDA,
            brandWallet: wallet,
          })
          .rpc();

        return { signature, campaignPDA };
      } catch (error) {
        console.error("Failed to update campaign status:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      // Invalidate specific campaign query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign",
          { campaignPDA: result.campaignPDA.toString() },
        ],
      });
      // Also invalidate all campaigns queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "campaigns"],
      });
      toast.success("Campaign status updated successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to update campaign status: ${error.message}`);
    },
  });
}

// Verify campaign config hash
export function useVerifyCampaign() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "verify-campaign", { cluster }],
    mutationFn: async ({
      campaignPDA,
      twitterAccountPDA,
      configHash,
    }: {
      campaignPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      configHash: string;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Verify campaign
        const signature = await program.methods
          .verifyCampaign(configHash)
          .accountsPartial({
            campaign: campaignPDA,
            twitterAccount: twitterAccountPDA,
            verifier: wallet,
          })
          .rpc();

        return { signature, campaignPDA };
      } catch (error) {
        console.error("Failed to verify campaign:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      // Invalidate specific campaign query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign",
          { campaignPDA: result.campaignPDA.toString() },
        ],
      });
      toast.success("Campaign verified successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to verify campaign: ${error.message}`);
    },
  });
}

// Add creator to campaign
export function useAddCreatorToCampaign() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "add-creator-to-campaign", { cluster }],
    mutationFn: async ({
      campaignPDA,
      campaignEscrowPDA,
      twitterAccountPDA,
      creatorWallet,
      creatorId,
      basePayment,
      maxBonus,
    }: {
      campaignPDA: PublicKey;
      campaignEscrowPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      creatorWallet: PublicKey;
      creatorId: string;
      basePayment: number;
      maxBonus: number;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive creator payment PDA
        const [creatorPaymentPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("creator-payment"),
            twitterAccountPDA.toBuffer(),
            campaignPDA.toBuffer(),
            Buffer.from(creatorId),
          ],
          program.programId
        );

        // Add creator to campaign
        const signature = await program.methods
          .addCreatorToCampaign(
            creatorId,
            new BN(basePayment),
            new BN(maxBonus)
          )
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            creatorPayment: creatorPaymentPDA,
            twitterAccount: twitterAccountPDA,
            creatorWallet: creatorWallet,
            brandWallet: wallet,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return { signature, campaignPDA, creatorPaymentPDA };
      } catch (error) {
        console.error("Failed to add creator to campaign:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      // Invalidate campaign query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign",
          { campaignPDA: result.campaignPDA.toString() },
        ],
      });
      // Invalidate campaign escrow query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-escrow",
          { campaignPDA: result.campaignPDA.toString() },
        ],
      });
      toast.success("Creator added to campaign successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to add creator to campaign: ${error.message}`);
    },
  });
}

// Pay base payment to creator
export function usePayBasePayment() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "pay-base-payment", { cluster }],
    mutationFn: async ({
      campaignPDA,
      campaignEscrowPDA,
      creatorPaymentPDA,
      twitterAccountPDA,
      escrowTokenAccount,
      creatorTokenAccount,
      creatorWallet,
      usdcMint,
    }: {
      campaignPDA: PublicKey;
      campaignEscrowPDA: PublicKey;
      creatorPaymentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      escrowTokenAccount: PublicKey;
      creatorTokenAccount: PublicKey;
      creatorWallet: PublicKey;
      usdcMint: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Pay base payment
        const signature = await program.methods
          .payBasePayment()
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            creatorPayment: creatorPaymentPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: escrowTokenAccount,
            creatorTokenAccount: creatorTokenAccount,
            creatorWallet: creatorWallet,
            authority: wallet,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          campaignPDA,
          campaignEscrowPDA,
          creatorPaymentPDA,
        };
      } catch (error) {
        console.error("Failed to pay base payment:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-escrow",
          { campaignEscrowPDA: result.campaignEscrowPDA.toString() },
        ],
      });
      // Could also invalidate creator payment queries if you have those
      toast.success("Base payment processed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to process base payment: ${error.message}`);
    },
  });
}

// Pay bonus to creator
export function usePayBonus() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "pay-bonus", { cluster }],
    mutationFn: async ({
      campaignPDA,
      campaignEscrowPDA,
      creatorPaymentPDA,
      twitterAccountPDA,
      escrowTokenAccount,
      creatorTokenAccount,
      creatorWallet,
      usdcMint,
      bonusAmount,
    }: {
      campaignPDA: PublicKey;
      campaignEscrowPDA: PublicKey;
      creatorPaymentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      escrowTokenAccount: PublicKey;
      creatorTokenAccount: PublicKey;
      creatorWallet: PublicKey;
      usdcMint: PublicKey;
      bonusAmount: number;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Pay bonus
        const signature = await program.methods
          .payBonus(new BN(bonusAmount))
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            creatorPayment: creatorPaymentPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: escrowTokenAccount,
            creatorTokenAccount: creatorTokenAccount,
            creatorWallet: creatorWallet,
            authority: wallet,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          campaignPDA,
          campaignEscrowPDA,
          creatorPaymentPDA,
        };
      } catch (error) {
        console.error("Failed to pay bonus:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-escrow",
          { campaignEscrowPDA: result.campaignEscrowPDA.toString() },
        ],
      });
      toast.success("Bonus payment processed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to process bonus payment: ${error.message}`);
    },
  });
}

// Reclaim remaining funds
export function useReclaimRemainingFunds() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "reclaim-remaining-funds", { cluster }],
    mutationFn: async ({
      campaignPDA,
      campaignEscrowPDA,
      twitterAccountPDA,
      escrowTokenAccount,
      brandTokenAccount,
      usdcMint,
    }: {
      campaignPDA: PublicKey;
      campaignEscrowPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      escrowTokenAccount: PublicKey;
      brandTokenAccount: PublicKey;
      usdcMint: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Reclaim remaining funds
        const signature = await program.methods
          .reclaimRemainingFunds()
          .accountsPartial({
            campaign: campaignPDA,
            campaignEscrow: campaignEscrowPDA,
            twitterAccount: twitterAccountPDA,
            escrowTokenAccount: escrowTokenAccount,
            brandTokenAccount: brandTokenAccount,
            brandWallet: wallet,
            usdcMint: usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          campaignPDA,
          campaignEscrowPDA,
        };
      } catch (error) {
        console.error("Failed to reclaim remaining funds:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-escrow",
          { campaignEscrowPDA: result.campaignEscrowPDA.toString() },
        ],
      });
      toast.success("Remaining funds reclaimed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to reclaim remaining funds: ${error.message}`);
    },
  });
}

// File dispute
export function useFileBrandDispute() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "file-brand-dispute", { cluster }],
    mutationFn: async ({
      disputePDA,
      campaignPDA,
      creatorPaymentPDA,
      twitterAccountPDA,
      disputeId,
      evidenceHash,
    }: {
      disputePDA: PublicKey;
      campaignPDA: PublicKey;
      creatorPaymentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      disputeId: string;
      evidenceHash: number[];
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // File brand dispute
        const signature = await program.methods
          .fileBrandDispute(disputeId, evidenceHash)
          .accountsPartial({
            dispute: disputePDA,
            campaign: campaignPDA,
            creatorPayment: creatorPaymentPDA,
            twitterAccount: twitterAccountPDA,
            brandWallet: wallet,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          disputePDA,
          campaignPDA,
          creatorPaymentPDA,
        };
      } catch (error) {
        console.error("Failed to file brand dispute:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      toast.success("Dispute filed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to file dispute: ${error.message}`);
    },
  });
}

// File creator dispute
export function useFileCreatorDispute() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "file-creator-dispute", { cluster }],
    mutationFn: async ({
      disputePDA,
      campaignPDA,
      creatorPaymentPDA,
      twitterAccountPDA,
      brandWallet,
      disputeId,
      evidenceHash,
    }: {
      disputePDA: PublicKey;
      campaignPDA: PublicKey;
      creatorPaymentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      brandWallet: PublicKey;
      disputeId: string;
      evidenceHash: number[];
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // File creator dispute
        const signature = await program.methods
          .fileCreatorDispute(disputeId, evidenceHash)
          .accountsPartial({
            dispute: disputePDA,
            campaign: campaignPDA,
            creatorPayment: creatorPaymentPDA,
            twitterAccount: twitterAccountPDA,
            creatorWallet: wallet,
            brandWallet: brandWallet,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          disputePDA,
          campaignPDA,
          creatorPaymentPDA,
        };
      } catch (error) {
        console.error("Failed to file creator dispute:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      toast.success("Dispute filed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to file dispute: ${error.message}`);
    },
  });
}

// Respond to dispute
export function useRespondToDispute() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "respond-to-dispute", { cluster }],
    mutationFn: async ({
      disputePDA,
      twitterAccountPDA,
      responseHash,
    }: {
      disputePDA: PublicKey;
      twitterAccountPDA: PublicKey;
      responseHash: number[];
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Respond to dispute
        const signature = await program.methods
          .respondToDispute(responseHash)
          .accountsPartial({
            dispute: disputePDA,
            twitterAccount: twitterAccountPDA,
            responder: wallet,
          })
          .rpc();

        return {
          signature,
          disputePDA,
        };
      } catch (error) {
        console.error("Failed to respond to dispute:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      toast.success("Response to dispute submitted successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to respond to dispute: ${error.message}`);
    },
  });
}

// Resolve dispute
export function useResolveDispute() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "resolve-dispute", { cluster }],
    mutationFn: async ({
      disputePDA,
      campaignPDA,
      creatorPaymentPDA,
      twitterAccountPDA,
      campaignEscrowPDA,
      escrowTokenAccount,
      recipientTokenAccount,
      usdcMint,
      brandWallet,
      resolution,
      refundAmount,
    }: {
      disputePDA: PublicKey;
      campaignPDA: PublicKey;
      creatorPaymentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      campaignEscrowPDA: PublicKey;
      escrowTokenAccount: PublicKey;
      recipientTokenAccount: PublicKey;
      usdcMint: PublicKey;
      brandWallet: PublicKey;
      resolution: { resolvedBrandFavor: {} } | { resolvedCreatorFavor: {} };
      refundAmount: number;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Resolve dispute
        const signature = await program.methods
          .resolveDispute(resolution, new BN(refundAmount))
          .accountsPartial({
            dispute: disputePDA,
            campaign: campaignPDA,
            creatorPayment: creatorPaymentPDA,
            twitterAccount: twitterAccountPDA,
            campaignEscrow: campaignEscrowPDA,
            escrowTokenAccount: escrowTokenAccount,
            recipientTokenAccount: recipientTokenAccount,
            usdcMint: usdcMint,
            authority: wallet,
            brandWallet: brandWallet,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          disputePDA,
          campaignPDA,
          campaignEscrowPDA,
        };
      } catch (error) {
        console.error("Failed to resolve dispute:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      // Invalidate campaign escrow query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "campaign-escrow",
          { campaignEscrowPDA: result.campaignEscrowPDA.toString() },
        ],
      });
      toast.success("Dispute resolved successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to resolve dispute: ${error.message}`);
    },
  });
}
