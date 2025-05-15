// src/hooks/helm/helm-program-data-access.tsx

import { useCluster } from "@/components/cluster/cluster-data-access";
import { useAnchorProvider } from "@/components/solana/solana-provider";
import { useMemo } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { Cluster, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { getHelmProgram, getHelmProgramId } from "anchor/src/helm-exports";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { toast } from "react-hot-toast";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { useTransactionToast } from "@/components/ui/ui-layout";
import { AnchorProvider } from "@coral-xyz/anchor";
import { USDCMINT } from "@/utils/helm";

// Helper function to load verification authority keypair
export function loadVerificationAuthority() {
  try {
    const loadedKeyBytes = Uint8Array.from([
      120, 229, 25, 75, 155, 143, 254, 101, 95, 207, 77, 4, 66, 241, 236, 135,
      125, 165, 155, 142, 254, 154, 253, 5, 177, 212, 137, 25, 63, 184, 45, 197,
      10, 101, 132, 15, 229, 219, 51, 106, 162, 63, 168, 229, 154, 13, 54, 245,
      128, 233, 217, 90, 3, 212, 23, 162, 155, 126, 4, 161, 243, 33, 175, 20,
    ]);
    return Keypair.fromSecretKey(loadedKeyBytes);
  } catch (error) {
    console.warn("Could not load verification authority, generating a new one");
    return Keypair.generate();
  }
}

export function useFakeFundWalletWithUSDC() {
  const { program } = useHelmProgram();

  return useMutation({
    mutationFn: async (wallet: PublicKey) => {
      const verificationAuthority = loadVerificationAuthority();
      const provider = program.provider as AnchorProvider;

      const brandTokenAccount = await getOrCreateAssociatedTokenAccount(
        provider.connection,
        verificationAuthority,
        USDCMINT,
        wallet,
        true
      );

      // Mint some tokens to accounts
      await mintTo(
        provider.connection,
        verificationAuthority,
        USDCMINT,
        brandTokenAccount.address,
        verificationAuthority,
        10_000_000_000 // 10,000 USDC with 6 decimals
      );

      return brandTokenAccount.address;
    },
  });
}

export function useHelmProgram() {
  const { connection } = useConnection();
  const { cluster } = useCluster();
  const provider = useAnchorProvider();
  const programId = useMemo(
    () => getHelmProgramId(cluster.network as Cluster),
    [cluster]
  );
  const program = useMemo(
    () => getHelmProgram(provider, programId),
    [provider, programId]
  );

  return {
    program,
    programId,
    connection,
  };
}

// Modified Initialize platform hook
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
    }: {
      feeBasisPoints: number;
      minAuctionDuration: number;
      maxAuctionDuration: number;
      minBidIncrement: number;
    }) => {
      if (!wallet) throw new Error("Wallet not connected");

      try {
        // Create USDC mint (mock) for development
        const usdcMintingPayer = loadVerificationAuthority();
        const usdcMintKeypair = Keypair.generate();

        console.log(" usdc mint key pair", usdcMintKeypair);

        // Get the current provider
        const provider = program.provider as AnchorProvider;

        console.log(" still got here ");

        const airdropSignature = await provider.connection.requestAirdrop(
          usdcMintingPayer.publicKey,
          10 * LAMPORTS_PER_SOL
        );

        await provider.connection.confirmTransaction(airdropSignature);

        console.log(" got here ");

        // Create the mock USDC mint
        const usdcMint = await createMint(
          provider.connection,
          usdcMintingPayer, // Use the connected wallet as the payer
          wallet, // Use the connected wallet public key as mint authority
          null, // No freeze authority
          6, // 6 decimals for USDC
          usdcMintKeypair
        );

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
            usdcMint: usdcMint, // Use the newly created mint
            authority: wallet,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return {
          signature,
          platformConfigPDA,
          feeVaultTokenAccountPDA,
          usdcMint: usdcMint.toString(), // Return the mint address for display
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
