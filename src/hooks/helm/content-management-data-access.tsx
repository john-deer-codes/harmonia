// src/hooks/helm/content-management-data-access.tsx
"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BN } from "@coral-xyz/anchor";
import toast from "react-hot-toast";
import { useCluster } from "@/components/cluster/cluster-data-access";
import { useTransactionToast } from "@/components/ui/ui-layout";
import { useHelmProgram } from "./helm-program-data-access";

// Fetch content for a specific Twitter account
export function useContents({
  twitterAccountPDA,
}: {
  twitterAccountPDA: PublicKey;
}) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: [
      "helm",
      "contents",
      { cluster, twitterAccount: twitterAccountPDA.toString() },
    ],
    queryFn: async () => {
      try {
        // This would filter by twitter account
        const contents = await program.account.content.all([
          {
            memcmp: {
              offset: 8, // Adjust based on your account structure
              bytes: twitterAccountPDA.toBase58(),
            },
          },
        ]);
        return contents;
      } catch (error) {
        console.error("Failed to fetch contents:", error);
        throw error;
      }
    },
    enabled: !!twitterAccountPDA,
  });
}

// Fetch a single content item
export function useContent({ contentPDA }: { contentPDA: PublicKey }) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: [
      "helm",
      "content",
      { cluster, contentPDA: contentPDA.toString() },
    ],
    queryFn: async () => {
      try {
        const content = await program.account.content.fetch(contentPDA);
        return {
          publicKey: contentPDA,
          ...content,
        };
      } catch (error) {
        console.error(
          `Failed to fetch content ${contentPDA.toString()}:`,
          error
        );
        throw error;
      }
    },
    enabled: !!contentPDA,
  });
}

// Fetch content metrics
export function useContentMetrics({ contentPDA }: { contentPDA: PublicKey }) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: [
      "helm",
      "content-metrics",
      { cluster, contentPDA: contentPDA.toString() },
    ],
    queryFn: async () => {
      try {
        // Derive the metrics PDA
        const [metricsPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("content-metrics"), contentPDA.toBuffer()],
          program.programId
        );

        const metrics = await program.account.contentMetrics.fetch(metricsPDA);
        return {
          publicKey: metricsPDA,
          ...metrics,
        };
      } catch (error) {
        console.error(
          `Failed to fetch content metrics for ${contentPDA.toString()}:`,
          error
        );
        throw error;
      }
    },
    enabled: !!contentPDA,
  });
}

// Create new content
export function useCreateContent() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "create-content", { cluster }],
    mutationFn: async ({
      twitterAccountPDA,
      adminListPDA,
      creatorListPDA,
      contentHash,
      contentURI,
      contentType,
      scheduledFor,
      slotPDA,
    }: {
      twitterAccountPDA: PublicKey;
      adminListPDA: PublicKey;
      creatorListPDA: PublicKey;
      contentHash: number[];
      contentURI: string;
      contentType: { tweet: {} } | { thread: { tweetCount: number } };
      scheduledFor: number | null;
      slotPDA: PublicKey | null; // Optional slot for content tied to a slot
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive content PDA
        const [contentPDA] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("content"),
            twitterAccountPDA.toBuffer(),
            wallet.toBuffer(),
            Buffer.from(contentHash),
          ],
          program.programId
        );

        // Convert scheduledFor to BN if it exists
        const scheduledForBN = scheduledFor ? new BN(scheduledFor) : null;

        // Create content
        const signature = await program.methods
          .createContent(contentType, contentHash, contentURI, scheduledForBN)
          .accountsPartial({
            content: contentPDA,
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            creatorList: creatorListPDA,
            author: wallet,
            slot: slotPDA,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          contentPDA,
        };
      } catch (error) {
        console.error("Failed to create content:", error);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      // transactionToast(result.signature);
      // Invalidate contents query for this Twitter account
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "contents",
          { twitterAccount: variables.twitterAccountPDA.toString() },
        ],
      });
      toast.success("Content created successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to create content: ${error.message}`);
    },
  });
}

// Submit content for approval
export function useSubmitContentForApproval() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "submit-content-for-approval", { cluster }],
    mutationFn: async ({
      contentPDA,
      twitterAccountPDA,
      adminListPDA,
    }: {
      contentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      adminListPDA: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Submit content for approval
        const signature = await program.methods
          .submitContentForApproval()
          .accountsPartial({
            content: contentPDA,
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            authority: wallet,
          })
          .rpc();

        return {
          signature,
          contentPDA,
        };
      } catch (error) {
        console.error("Failed to submit content for approval:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      // Invalidate content query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "content",
          { contentPDA: result.contentPDA.toString() },
        ],
      });
      toast.success("Content submitted for approval!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to submit content for approval: ${error.message}`);
    },
  });
}

// Approve content
export function useApproveContent() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "approve-content", { cluster }],
    mutationFn: async ({
      contentPDA,
      twitterAccountPDA,
      adminListPDA,
    }: {
      contentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      adminListPDA: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Approve content
        const signature = await program.methods
          .approveContent()
          .accountsPartial({
            content: contentPDA,
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            authority: wallet,
          })
          .rpc();

        return {
          signature,
          contentPDA,
        };
      } catch (error) {
        console.error("Failed to approve content:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      // Invalidate content query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "content",
          { contentPDA: result.contentPDA.toString() },
        ],
      });
      toast.success("Content approved successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to approve content: ${error.message}`);
    },
  });
}

// Reject content
export function useRejectContent() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "reject-content", { cluster }],
    mutationFn: async ({
      contentPDA,
      twitterAccountPDA,
      adminListPDA,
      rejectionReason,
    }: {
      contentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      adminListPDA: PublicKey;
      rejectionReason: string;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Reject content
        const signature = await program.methods
          .rejectContent(rejectionReason)
          .accountsPartial({
            content: contentPDA,
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            authority: wallet,
          })
          .rpc();

        return {
          signature,
          contentPDA,
        };
      } catch (error) {
        console.error("Failed to reject content:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      // Invalidate content query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "content",
          { contentPDA: result.contentPDA.toString() },
        ],
      });
      toast.success("Content rejected.");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to reject content: ${error.message}`);
    },
  });
}

// Publish content
export function usePublishContent() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "publish-content", { cluster }],
    mutationFn: async ({
      contentPDA,
      twitterAccountPDA,
    }: {
      contentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive metrics PDA
        const [metricsPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("content-metrics"), contentPDA.toBuffer()],
          program.programId
        );

        // Publish content
        const signature = await program.methods
          .publishContent()
          .accountsPartial({
            content: contentPDA,
            twitterAccount: twitterAccountPDA,
            metrics: metricsPDA,
            publisher: wallet,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          contentPDA,
          metricsPDA,
        };
      } catch (error) {
        console.error("Failed to publish content:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      // Invalidate content query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "content",
          { contentPDA: result.contentPDA.toString() },
        ],
      });
      // Also invalidate metrics query if it exists
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "content-metrics",
          { contentPDA: result.contentPDA.toString() },
        ],
      });
      toast.success("Content published successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to publish content: ${error.message}`);
    },
  });
}

// Update content metrics
export function useUpdateContentMetrics() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "update-content-metrics", { cluster }],
    mutationFn: async ({
      contentPDA,
      metricsPDA,
      likes,
      retweets,
      replies,
      quotes,
      impressions,
    }: {
      contentPDA: PublicKey;
      metricsPDA: PublicKey;
      likes: number;
      retweets: number;
      replies: number;
      quotes: number;
      impressions: number;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Update content metrics
        const signature = await program.methods
          .updateContentMetrics(likes, retweets, replies, quotes, impressions)
          .accountsPartial({
            content: contentPDA,
            metrics: metricsPDA,
            updater: wallet,
          })
          .rpc();

        return {
          signature,
          contentPDA,
          metricsPDA,
        };
      } catch (error) {
        console.error("Failed to update content metrics:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      // Invalidate metrics query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "content-metrics",
          { contentPDA: result.contentPDA.toString() },
        ],
      });
      toast.success("Content metrics updated successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to update content metrics: ${error.message}`);
    },
  });
}

// Cancel content
export function useCancelContent() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "cancel-content", { cluster }],
    mutationFn: async ({
      contentPDA,
      twitterAccountPDA,
      adminListPDA,
    }: {
      contentPDA: PublicKey;
      twitterAccountPDA: PublicKey;
      adminListPDA: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Cancel content
        const signature = await program.methods
          .cancelContent()
          .accountsPartial({
            content: contentPDA,
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            authority: wallet,
          })
          .rpc();

        return {
          signature,
          contentPDA,
        };
      } catch (error) {
        console.error("Failed to cancel content:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      // transactionToast(result.signature);
      // Invalidate content query
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "content",
          { contentPDA: result.contentPDA.toString() },
        ],
      });
      toast.success("Content canceled successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to cancel content: ${error.message}`);
    },
  });
}
