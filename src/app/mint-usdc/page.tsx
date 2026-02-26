"use client";
// /mint-usdc/page.tsx
import { useState, useEffect } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { Connection, PublicKey, Keypair } from "@solana/web3.js";
import {
  getOrCreateAssociatedTokenAccount,
  mintTo,
  getAccount,
} from "@solana/spl-token";
import { USDCMINT } from "@/utils/helm";
import toast from "react-hot-toast";
import {
  Loader2,
  Wallet,
  CreditCard,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { loadVerificationAuthority } from "@/hooks/helm/helm-program-data-access";

export default function MintUsdc() {
  const { publicKey, connected } = useWallet();
  const [usdcAmount, setUsdcAmount] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [targetWallet, setTargetWallet] = useState<string>("");
  const [useConnectedWallet, setUseConnectedWallet] = useState<boolean>(true);
  const [tokenBalance, setTokenBalance] = useState<string>("0");
  const [isLoadingBalance, setIsLoadingBalance] = useState<boolean>(false);
  const { connection } = useConnection();

  // // Create a Solana connection
  // const connection = new Connection(
  //   process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com"
  // );

  // Update token balance when wallet connects or changes
  useEffect(() => {
    async function fetchTokenBalance() {
      if (!connected || !publicKey) {
        setTokenBalance("0");
        return;
      }

      try {
        setIsLoadingBalance(true);

        // Find the associated token account for the wallet
        const verificationAuthority = loadVerificationAuthority();
        const tokenAccount = await getOrCreateAssociatedTokenAccount(
          connection,
          verificationAuthority,
          USDCMINT,
          publicKey,
          true
        );

        // Get the token account info
        const accountInfo = await getAccount(connection, tokenAccount.address);

        // Convert amount (with 6 decimals) to a readable format
        const balance = Number(accountInfo.amount) / 1_000_000;
        setTokenBalance(
          balance.toLocaleString("en-US", { maximumFractionDigits: 6 })
        );
      } catch (error) {
        console.error("Error fetching token balance:", error);
        setTokenBalance("0");
      } finally {
        setIsLoadingBalance(false);
      }
    }

    fetchTokenBalance();
  }, [connected, publicKey, connection]);

  const handleMint = async () => {
    if (!connected || !publicKey) {
      toast.error("Please connect your wallet first");
      return;
    }

    if (
      !usdcAmount ||
      isNaN(parseFloat(usdcAmount)) ||
      parseFloat(usdcAmount) <= 0
    ) {
      toast.error("Please enter a valid USDC amount");
      return;
    }

    const targetPublicKey = useConnectedWallet
      ? publicKey
      : targetWallet
        ? new PublicKey(targetWallet)
        : null;

    if (!targetPublicKey) {
      toast.error("Please enter a valid target wallet address");
      return;
    }

    try {
      setIsLoading(true);

      // Load the authority keypair
      const verificationAuthority = loadVerificationAuthority();

      // Get or create token account for the target
      const targetTokenAccount = await getOrCreateAssociatedTokenAccount(
        connection,
        verificationAuthority, // payer
        USDCMINT,
        targetPublicKey,
        true // allow owner off curve
      );

      // Convert USDC amount to lamports (USDC has 6 decimals)
      const mintAmount = parseFloat(usdcAmount) * 1_000_000;

      // Mint tokens to the target account
      const signature = await mintTo(
        connection,
        verificationAuthority, // payer
        USDCMINT,
        targetTokenAccount.address,
        verificationAuthority, // mint authority
        BigInt(mintAmount)
      );

      toast.custom((t) => (
        <div
          className={cn(
            "flex items-center gap-2 rounded-lg bg-background border border-border p-4 shadow-lg",
            t.visible ? "animate-enter" : "animate-leave"
          )}
        >
          <CheckCircle className="h-5 w-5 text-green-500" />
          <div className="text-sm text-foreground">
            Successfully minted {usdcAmount} USDC!
          </div>
        </div>
      ));

      // Refresh the token balance if we minted to the connected wallet
      if (useConnectedWallet || targetPublicKey.equals(publicKey)) {
        setTimeout(async () => {
          try {
            const tokenAccount = await getOrCreateAssociatedTokenAccount(
              connection,
              verificationAuthority,
              USDCMINT,
              publicKey,
              true
            );
            const accountInfo = await getAccount(
              connection,
              tokenAccount.address
            );
            const balance = Number(accountInfo.amount) / 1_000_000;
            setTokenBalance(
              balance.toLocaleString("en-US", { maximumFractionDigits: 6 })
            );
          } catch (error) {
            console.error("Error refreshing token balance:", error);
          }
        }, 2000); // Wait 2 seconds for transaction to confirm
      }
    } catch (error) {
      console.error("Error minting USDC:", error);
      toast.custom((t) => (
        <div
          className={cn(
            "flex items-center gap-2 rounded-lg bg-background border border-border p-4 shadow-lg",
            t.visible ? "animate-enter" : "animate-leave"
          )}
        >
          <AlertCircle className="h-5 w-5 text-red-500" />
          <div className="text-sm text-foreground">
            Failed to mint USDC: {(error as Error).message}
          </div>
        </div>
      ));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-background text-foreground">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-bold mb-6 text-foreground flex items-center">
          <CreditCard className="mr-2 h-6 w-6 text-blue-400" />
          Mint USDC
        </h1>

        <div className="rounded-xl border border-border bg-background shadow-lg p-6 mb-6">
          <div className="mb-6">
            <label className="block text-muted-foreground mb-2 text-sm">
              Connect Your Wallet
            </label>
            <div className="custom-wallet-button-container">
              <WalletMultiButton className="custom-wallet-adapter-button" />
            </div>
            <style jsx global>{`
              .custom-wallet-button-container .wallet-adapter-button {
                background-color: #1d9bf0 !important;
                border-radius: 9999px !important;
                padding: 0.625rem 1rem !important;
                font-size: 0.875rem !important;
                font-weight: 500 !important;
                color: white !important;
                width: 100% !important;
                justify-content: center !important;
                transition: background-color 0.2s !important;
              }
              .custom-wallet-button-container .wallet-adapter-button:hover {
                background-color: #1a8cd8 !important;
              }
              .custom-wallet-button-container .wallet-adapter-button:focus {
                outline: none !important;
                ring: 2px !important;
                ring-color: #1d9bf0 !important;
                ring-offset: 2px !important;
                ring-offset-color: black !important;
              }
            `}</style>
          </div>

          {connected && publicKey && (
            <div className="mb-6 rounded-lg bg-card p-4 border border-border">
              <div className="flex justify-between items-center">
                <div className="flex items-center">
                  <Wallet className="mr-2 h-4 w-4 text-blue-400" />
                  <span className="text-sm text-muted-foreground">
                    {publicKey.toString().slice(0, 8)}...
                    {publicKey.toString().slice(-8)}
                  </span>
                </div>
                <div className="flex items-center">
                  {isLoadingBalance ? (
                    <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                  ) : (
                    <span className="text-sm font-medium text-blue-400">
                      {tokenBalance} USDC
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mb-4">
            <div className="flex items-center mb-4">
              <input
                type="checkbox"
                id="useConnectedWallet"
                checked={useConnectedWallet}
                onChange={(e) => setUseConnectedWallet(e.target.checked)}
                className="h-4 w-4 rounded border-border bg-card text-blue-500 focus:ring-blue-500 focus:ring-offset-background"
              />
              <label
                htmlFor="useConnectedWallet"
                className="ml-2 text-sm text-muted-foreground"
              >
                Mint to connected wallet
              </label>
            </div>

            {!useConnectedWallet && (
              <div>
                <label className="block text-muted-foreground mb-2 text-sm">
                  Target Wallet Address
                </label>
                <input
                  type="text"
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder-neutral-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  value={targetWallet}
                  onChange={(e) => setTargetWallet(e.target.value)}
                  placeholder="Enter wallet address to receive USDC"
                />
              </div>
            )}
          </div>

          <div className="mb-6">
            <label className="block text-muted-foreground mb-2 text-sm">
              USDC Amount
            </label>
            <div className="relative">
              <input
                type="number"
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder-neutral-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                value={usdcAmount}
                onChange={(e) => setUsdcAmount(e.target.value)}
                placeholder="Enter USDC amount"
                min="0"
                step="0.1"
              />
              <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                <span className="text-sm text-neutral-500">USDC</span>
              </div>
            </div>
          </div>

          <button
            className={cn(
              "inline-flex w-full items-center justify-center rounded-full px-4 py-2.5 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background",
              connected
                ? "bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-70"
                : "bg-muted text-neutral-500 cursor-not-allowed"
            )}
            onClick={handleMint}
            disabled={!connected || isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Minting...
              </>
            ) : (
              "Mint USDC"
            )}
          </button>
        </div>

        <div className="rounded-lg bg-card p-4 border border-border">
          <p className="text-sm text-muted-foreground">
            This tool mints test USDC tokens to your wallet for development and
            testing purposes. These tokens have no real value and are only valid
            on the Solana devnet.
          </p>
        </div>
      </div>
    </div>
  );
}
