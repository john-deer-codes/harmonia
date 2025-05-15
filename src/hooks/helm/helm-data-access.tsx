// src/hooks/helm/helm-data-access.tsx

"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, SystemProgram, Keypair } from "@solana/web3.js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useTransactionToast } from "@/components/ui/ui-layout";
import { useCluster } from "@/components/cluster/cluster-data-access";
import { useHelmProgram } from "./helm-program-data-access";

export function useTwitterAccounts() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "twitter-accounts", { cluster }],
    queryFn: async () => {
      // This would need to be adjusted based on how your program stores Twitter accounts
      // and whether there's a direct way to fetch all of them
      try {
        const accounts = await program.account.twitterAccount.all();
        return accounts;
      } catch (error) {
        console.error("Failed to fetch Twitter accounts:", error);
        throw error;
      }
    },
  });
}

export function useTwitterAccount({ twitterId }: { twitterId: string }) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "twitter-account", { cluster, twitterId }],
    queryFn: async () => {
      try {
        // Derive the PDA for the Twitter account
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          program.programId
        );

        // Fetch the account data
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
        throw error;
      }
    },
    enabled: !!twitterId,
  });
}

export function useAdminList({ twitterId }: { twitterId: string }) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "admin-list", { cluster, twitterId }],
    queryFn: async () => {
      try {
        // Derive the PDA for the admin list
        const [adminListPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("admin-list"), Buffer.from(twitterId)],
          program.programId
        );

        // Fetch the admin list
        const adminList = await program.account.adminList.fetch(adminListPDA);
        return {
          publicKey: adminListPDA,
          ...adminList,
        };
      } catch (error) {
        console.error(`Failed to fetch admin list for ${twitterId}:`, error);
        throw error;
      }
    },
    enabled: !!twitterId,
  });
}

export function useCreatorList({ twitterId }: { twitterId: string }) {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();

  return useQuery({
    queryKey: ["helm", "creator-list", { cluster, twitterId }],
    queryFn: async () => {
      try {
        // Derive the PDA for the creator list
        const [creatorListPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("creator-list"), Buffer.from(twitterId)],
          program.programId
        );

        // Fetch the creator list
        const creatorList =
          await program.account.creatorList.fetch(creatorListPDA);
        return {
          publicKey: creatorListPDA,
          ...creatorList,
        };
      } catch (error) {
        console.error(`Failed to fetch creator list for ${twitterId}:`, error);
        throw error;
      }
    },
    enabled: !!twitterId,
  });
}

export function useRegisterTwitterAccount() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "register-twitter-account", { cluster }],
    mutationFn: async ({
      twitterId,
      twitterHandle,
      requiredApprovals,
    }: {
      twitterId: string;
      twitterHandle: string;
      requiredApprovals: number;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive the necessary PDAs
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          program.programId
        );

        const [adminListPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("admin-list"), Buffer.from(twitterId)],
          program.programId
        );

        const [creatorListPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("creator-list"), Buffer.from(twitterId)],
          program.programId
        );

        // Register the Twitter account
        const signature = await program.methods
          .registerTwitterAccount(twitterId, twitterHandle, requiredApprovals)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            creatorList: creatorListPDA,
            owner: wallet,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return { signature, twitterAccountPDA, adminListPDA, creatorListPDA };
      } catch (error) {
        console.error("Failed to register Twitter account:", error);
        throw error;
      }
    },
    onSuccess: (result) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "twitter-accounts"],
      });
      toast.success("Twitter account registered successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to register Twitter account: ${error.message}`);
    },
  });
}

export function useVerifyTwitterAccount() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "verify-twitter-account", { cluster }],
    mutationFn: async ({
      twitterId,
      verificationAuthority,
    }: {
      twitterId: string;
      verificationAuthority: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive the Twitter account PDA
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          program.programId
        );

        // Verify the Twitter account
        const signature = await program.methods
          .verifyTwitterAccount()
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            authority: verificationAuthority,
          })
          .rpc();

        return { signature, twitterAccountPDA };
      } catch (error) {
        console.error("Failed to verify Twitter account:", error);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "twitter-account"],
      });
      toast.success("Twitter account verified successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to verify Twitter account: ${error.message}`);
    },
    
  });
}

export function useAddAdmin() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "add-admin", { cluster }],
    mutationFn: async ({
      twitterId,
      adminPublicKey,
    }: {
      twitterId: string;
      adminPublicKey: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive PDAs
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          program.programId
        );

        const [adminListPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("admin-list"), Buffer.from(twitterId)],
          program.programId
        );

        // Add admin
        const signature = await program.methods
          .addAdmin(adminPublicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            owner: wallet,
          })
          .rpc();

        return { signature, adminListPDA, twitterAccountPDA };
      } catch (error) {
        console.error("Failed to add admin:", error);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "admin-list", { twitterId: variables.twitterId }],
      });
      toast.success("Admin added successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to add admin: ${error.message}`);
    },
  });
}

export function useRemoveAdmin() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "remove-admin", { cluster }],
    mutationFn: async ({
      twitterId,
      adminPublicKey,
    }: {
      twitterId: string;
      adminPublicKey: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive PDAs
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          program.programId
        );

        const [adminListPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("admin-list"), Buffer.from(twitterId)],
          program.programId
        );

        // Remove admin
        const signature = await program.methods
          .removeAdmin(adminPublicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            adminList: adminListPDA,
            owner: wallet,
          })
          .rpc();

        return { signature, adminListPDA, twitterAccountPDA };
      } catch (error) {
        console.error("Failed to remove admin:", error);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "admin-list", { twitterId: variables.twitterId }],
      });
      toast.success("Admin removed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to remove admin: ${error.message}`);
    },
  });
}

export function useAddCreator() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "add-creator", { cluster }],
    mutationFn: async ({
      twitterId,
      creatorPublicKey,
    }: {
      twitterId: string;
      creatorPublicKey: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive PDAs
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          program.programId
        );

        const [creatorListPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("creator-list"), Buffer.from(twitterId)],
          program.programId
        );

        // Add creator
        const signature = await program.methods
          .addCreator(creatorPublicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            creatorList: creatorListPDA,
            owner: wallet,
          })
          .rpc();

        return { signature, creatorListPDA, twitterAccountPDA };
      } catch (error) {
        console.error("Failed to add creator:", error);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "creator-list", { twitterId: variables.twitterId }],
      });
      toast.success("Creator added successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to add creator: ${error.message}`);
    },
  });
}

export function useRemoveCreator() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "remove-creator", { cluster }],
    mutationFn: async ({
      twitterId,
      creatorPublicKey,
    }: {
      twitterId: string;
      creatorPublicKey: PublicKey;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive PDAs
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          program.programId
        );

        const [creatorListPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("creator-list"), Buffer.from(twitterId)],
          program.programId
        );

        // Remove creator
        const signature = await program.methods
          .removeCreator(creatorPublicKey)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            creatorList: creatorListPDA,
            owner: wallet,
          })
          .rpc();

        return { signature, creatorListPDA, twitterAccountPDA };
      } catch (error) {
        console.error("Failed to remove creator:", error);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["helm", "creator-list", { twitterId: variables.twitterId }],
      });
      toast.success("Creator removed successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to remove creator: ${error.message}`);
    },
  });
}

export function useUpdateRequiredApprovals() {
  const { cluster } = useCluster();
  const { program } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const queryClient = useQueryClient();
  const { publicKey: wallet } = useWallet();

  return useMutation({
    mutationKey: ["helm", "update-required-approvals", { cluster }],
    mutationFn: async ({
      twitterId,
      requiredApprovals,
    }: {
      twitterId: string;
      requiredApprovals: number;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Derive PDA for Twitter account
        const [twitterAccountPDA] = PublicKey.findProgramAddressSync(
          [Buffer.from("twitter-account"), Buffer.from(twitterId)],
          program.programId
        );

        // Update required approvals
        const signature = await program.methods
          .updateRequiredApprovals(requiredApprovals)
          .accountsPartial({
            twitterAccount: twitterAccountPDA,
            owner: wallet,
          })
          .rpc();

        return { signature, twitterAccountPDA };
      } catch (error) {
        console.error("Failed to update required approvals:", error);
        throw error;
      }
    },
    onSuccess: (result, variables) => {
      transactionToast(result.signature);
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: [
          "helm",
          "twitter-account",
          { twitterId: variables.twitterId },
        ],
      });
      toast.success("Required approvals updated successfully!");
      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to update required approvals: ${error.message}`);
    },
  });
}
