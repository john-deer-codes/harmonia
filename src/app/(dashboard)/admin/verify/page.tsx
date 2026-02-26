"use client";

import { useState, useEffect } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  Twitter,
  Loader2,
  AlertCircle,
  CheckCircle,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useVerifyTwitterAccount } from "@/hooks/helm/helm-data-access";

const TwitterValidationPage = () => {
  const { publicKey, connected, disconnect } = useWallet();
  const [twitterId, setTwitterId] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [validationStatus, setValidationStatus] = useState("idle");
  const {
    mutateAsync: verifyTwitterAccount,
    isPending: isVerifyingAccount,
    isSuccess: isVerifyingAccountSuccessful,
  } = useVerifyTwitterAccount();
  const [statusMessage, setStatusMessage] = useState("");
  const [isWalletValid, setIsWalletValid] = useState(false);

  // Check if connected wallet starts with "harm"
  useEffect(() => {
    if (connected && publicKey) {
      const walletAddress = publicKey.toString();
      const isHarmWallet = walletAddress.startsWith("harm");
      setIsWalletValid(isHarmWallet);

      if (!isHarmWallet) {
        setValidationStatus("error");
        setStatusMessage("Please connect a wallet that starts with 'harm'");
      } else {
        setValidationStatus("idle");
        setStatusMessage("");
      }
    } else {
      setIsWalletValid(false);
    }
  }, [connected, publicKey]);

  // Handle wallet change
  const handleChangeWallet = async () => {
    // First disconnect the current wallet
    if (connected) {
      await disconnect();
    }

    // Then open the wallet selector modal
  };

  // Validate Twitter ID using the blockchain
  const handleValidateTwitter = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!twitterId.trim()) {
      setValidationStatus("error");
      setStatusMessage("Please enter a Twitter ID");
      return;
    }

    if (!connected) {
      setValidationStatus("error");
      setStatusMessage("Please connect your wallet first");
      return;
    }

    if (!isWalletValid) {
      setValidationStatus("error");
      setStatusMessage("Only authorized wallets can perform verification");
      return;
    }

    try {
      setIsValidating(true);
      setStatusMessage("Verifying on blockchain...");

      const { signature, twitterAccountPDA: _ } = await verifyTwitterAccount({
        twitterId,
        verificationAuthority: publicKey!,
      });

      console.log(
        "Transaction signature:",
        `https://explorer.solana.com/tx/${signature}`
      );

      if (signature) {
        setValidationStatus("success");
        setStatusMessage(
          "Twitter account successfully verified on blockchain!"
        );
      } else {
        setValidationStatus("error");
        setStatusMessage(
          "Verification transaction completed but account not verified"
        );
      }
    } catch (error) {
      console.error("Verification failed:", error);
      setValidationStatus("error");
      setStatusMessage(`Verification failed: ${(error as Error).message}`);
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Header */}
        <div className="text-center">
          <Twitter className="mx-auto h-12 w-12 text-blue-400" />
          <h1 className="mt-4 text-2xl font-bold text-foreground">
            Twitter ID Verification
          </h1>
          <p className="mt-2 text-muted-foreground">
            Verify your Twitter ID on the Solana blockchain
          </p>
        </div>

        {/* Wallet Connection */}
        {!connected ? (
          <div className="flex justify-center">
            <WalletMultiButton className="rounded-full bg-blue-500 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-600 transition-all" />
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-foreground">Connected Wallet</span>
              {isWalletValid ? (
                <span className="inline-flex items-center rounded-full bg-green-900/30 px-2.5 py-0.5 text-xs font-medium text-green-400">
                  <CheckCircle className="mr-1 h-3 w-3" />
                  Authorized
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-red-900/30 px-2.5 py-0.5 text-xs font-medium text-red-400">
                  <AlertCircle className="mr-1 h-3 w-3" />
                  Unauthorized
                </span>
              )}
            </div>
            <div className="mt-2 overflow-hidden text-ellipsis text-xs text-muted-foreground">
              {publicKey?.toString()}
            </div>

            <div className="mt-3 flex justify-end">
              <button
                onClick={handleChangeWallet}
                className="inline-flex items-center rounded-md bg-muted px-3 py-1.5 text-xs font-medium text-foreground hover:bg-neutral-700 transition-all"
              >
                <Wallet className="mr-1.5 h-3 w-3" />
                Change Wallet
              </button>
            </div>
          </div>
        )}

        {/* Twitter ID Input Form */}
        <form onSubmit={handleValidateTwitter} className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="twitterId"
              className="block text-sm font-medium text-muted-foreground"
            >
              Twitter ID
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Twitter className="h-4 w-4 text-blue-400" />
              </div>
              <input
                type="text"
                id="twitterId"
                value={twitterId}
                onChange={(e) => setTwitterId(e.target.value)}
                placeholder="Enter your Twitter ID"
                className="block w-full rounded-xl border border-border bg-background px-10 py-2.5 text-foreground placeholder-neutral-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                disabled={isValidating}
              />
            </div>
          </div>

          {/* Status Messages */}
          {validationStatus === "success" && (
            <div className="rounded-lg bg-green-900/20 p-3 text-sm text-green-400">
              <CheckCircle className="mr-2 inline-block h-4 w-4" />
              {statusMessage}
            </div>
          )}

          {validationStatus === "error" && (
            <div className="rounded-lg bg-red-900/20 p-3 text-sm text-red-400">
              <AlertCircle className="mr-2 inline-block h-4 w-4" />
              {statusMessage}
            </div>
          )}

          {/* Validation Button */}
          <button
            type="submit"
            className={cn(
              "inline-flex w-full items-center justify-center rounded-full px-4 py-2.5 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background",
              isWalletValid
                ? "bg-blue-500 text-white hover:bg-blue-600 focus:ring-blue-500"
                : "bg-muted text-muted-foreground hover:bg-neutral-700 focus:ring-neutral-500"
            )}
            disabled={isValidating || !connected || !isWalletValid}
          >
            {isValidating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Verifying on blockchain...
              </>
            ) : (
              "Verify Twitter ID"
            )}
          </button>
        </form>

        {/* Info Container */}
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-sm text-muted-foreground">
            <p>
              This verification will create an on-chain record linking your
              Twitter ID to your Solana wallet. Only authorized wallets starting
              with "harm" can perform this verification.
            </p>
            {!isWalletValid && connected && (
              <p className="mt-2 text-blue-400">
                Your current wallet is not authorized. Use the "Change Wallet"
                button to select a different wallet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TwitterValidationPage;
