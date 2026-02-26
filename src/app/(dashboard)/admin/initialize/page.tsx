"use client";
import { useEffect, useMemo, useState } from "react";
import { Settings, Loader2, Info, CheckCircle } from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { cn } from "@/lib/utils";
import {
  useHelmProgram,
  useInitializePlatform,
} from "@/hooks/helm/helm-program-data-access";

export default function InitializePlatformPage() {
  const { publicKey } = useWallet();
  const { mutate, isPending, isError, error, isSuccess, data } =
    useInitializePlatform();

  const { program, programId } = useHelmProgram();

  useEffect(() => {
    //
    async function fetch() {
      try {
        const result = await program.account.platformConfig.all();
        console.log(
          " config accounts gotten ",
          result[0].account.usdcMint.toString()
        );
      } catch (error) {
        console.log(" error", error);
      }
    }

    fetch();
  });

  // Form state
  const [feeBasisPoints, setFeeBasisPoints] = useState(250);
  const [minAuctionDuration, setMinAuctionDuration] = useState(300);
  const [maxAuctionDuration, setMaxAuctionDuration] = useState(1209600);
  const [minBidIncrement, setMinBidIncrement] = useState(5);

  // Form validation
  const [formErrors, setFormErrors] = useState({
    feeBasisPoints: "",
    minAuctionDuration: "",
    maxAuctionDuration: "",
    minBidIncrement: "",
  });

  const validateForm = () => {
    const errors = {
      feeBasisPoints: "",
      minAuctionDuration: "",
      maxAuctionDuration: "",
      minBidIncrement: "",
    };

    if (feeBasisPoints < 0 || feeBasisPoints > 10000) {
      errors.feeBasisPoints = "Fee must be between 0% and 100%";
    }

    if (minAuctionDuration <= 0) {
      errors.minAuctionDuration = "Minimum duration must be greater than 0";
    }

    if (maxAuctionDuration <= minAuctionDuration) {
      errors.maxAuctionDuration =
        "Maximum duration must be greater than minimum duration";
    }

    if (minBidIncrement <= 0 || minBidIncrement > 100) {
      errors.minBidIncrement = "Bid increment must be between 1% and 100%";
    }

    setFormErrors(errors);
    return !Object.values(errors).some((error) => error !== "");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      mutate({
        feeBasisPoints,
        minAuctionDuration,
        maxAuctionDuration,
        minBidIncrement,
      });
    } catch (error) {
      console.error("Failed to initialize platform:", error);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto max-w-2xl px-4 py-12">
        <div className="mb-8 flex items-center">
          <Settings className="mr-3 h-8 w-8 text-blue-400" />
          <h1 className="text-2xl font-bold">Initialize Platform</h1>
        </div>
        {isSuccess ? (
          <div className="rounded-xl border border-border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center text-green-400">
              <CheckCircle className="mr-2 h-6 w-6" />
              <h2 className="text-xl font-semibold">
                Platform Initialized Successfully
              </h2>
            </div>
            <p className="mb-4 text-muted-foreground">
              The platform has been successfully initialized with the following
              parameters:
            </p>
            <div className="space-y-2 rounded-lg bg-background p-4 text-sm text-muted-foreground">
              <div>
                <span className="text-neutral-500">Fee:</span>{" "}
                {feeBasisPoints / 100}%
              </div>
              <div>
                <span className="text-neutral-500">Min Auction Duration:</span>{" "}
                {minAuctionDuration} seconds
              </div>
              <div>
                <span className="text-neutral-500">Max Auction Duration:</span>{" "}
                {maxAuctionDuration} seconds
              </div>
              <div>
                <span className="text-neutral-500">Min Bid Increment:</span>{" "}
                {minBidIncrement}%
              </div>
              <div>
                <span className="text-neutral-500">USDC Mint (mock):</span>{" "}
                {data?.usdcMint}
              </div>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-border bg-card p-6 shadow-lg"
          >
            {!publicKey && (
              <div className="mb-6 rounded-lg border border-border bg-background p-4">
                <p className="mb-4 text-muted-foreground">
                  Connect your wallet to initialize the platform
                </p>
                <div className="flex justify-center">
                  <WalletMultiButton className="rounded-full bg-blue-500 px-4 py-2 text-white transition-colors hover:bg-blue-600" />
                </div>
              </div>
            )}
            <div className="space-y-6">
              <div className="relative">
                <label className="mb-2 block text-sm font-medium text-muted-foreground">
                  Fee Basis Points (100 = 1%)
                </label>
                <input
                  type="number"
                  value={feeBasisPoints}
                  onChange={(e) => setFeeBasisPoints(parseInt(e.target.value))}
                  className={cn(
                    "w-full rounded-lg border bg-background px-4 py-2.5 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500",
                    formErrors.feeBasisPoints
                      ? "border-red-500"
                      : "border-border focus:border-blue-500"
                  )}
                  disabled={isPending}
                />
                {formErrors.feeBasisPoints && (
                  <p className="mt-1 text-xs text-red-500">
                    {formErrors.feeBasisPoints}
                  </p>
                )}
                <p className="mt-1 text-xs text-neutral-500">
                  Current value: {feeBasisPoints / 100}%
                </p>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-muted-foreground">
                  Minimum Auction Duration (seconds)
                </label>
                <input
                  type="number"
                  value={minAuctionDuration}
                  onChange={(e) =>
                    setMinAuctionDuration(parseInt(e.target.value))
                  }
                  className={cn(
                    "w-full rounded-lg border bg-background px-4 py-2.5 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500",
                    formErrors.minAuctionDuration
                      ? "border-red-500"
                      : "border-border focus:border-blue-500"
                  )}
                  disabled={isPending}
                />
                {formErrors.minAuctionDuration && (
                  <p className="mt-1 text-xs text-red-500">
                    {formErrors.minAuctionDuration}
                  </p>
                )}
                <p className="mt-1 text-xs text-neutral-500">
                  Example: 300 (5 minutes)
                </p>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-muted-foreground">
                  Maximum Auction Duration (seconds)
                </label>
                <input
                  type="number"
                  value={maxAuctionDuration}
                  onChange={(e) =>
                    setMaxAuctionDuration(parseInt(e.target.value))
                  }
                  className={cn(
                    "w-full rounded-lg border bg-background px-4 py-2.5 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500",
                    formErrors.maxAuctionDuration
                      ? "border-red-500"
                      : "border-border focus:border-blue-500"
                  )}
                  disabled={isPending}
                />
                {formErrors.maxAuctionDuration && (
                  <p className="mt-1 text-xs text-red-500">
                    {formErrors.maxAuctionDuration}
                  </p>
                )}
                <p className="mt-1 text-xs text-neutral-500">
                  Example: 1209600 (14 days)
                </p>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-muted-foreground">
                  Minimum Bid Increment (%)
                </label>
                <input
                  type="number"
                  value={minBidIncrement}
                  onChange={(e) => setMinBidIncrement(parseInt(e.target.value))}
                  className={cn(
                    "w-full rounded-lg border bg-background px-4 py-2.5 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500",
                    formErrors.minBidIncrement
                      ? "border-red-500"
                      : "border-border focus:border-blue-500"
                  )}
                  disabled={isPending}
                />
                {formErrors.minBidIncrement && (
                  <p className="mt-1 text-xs text-red-500">
                    {formErrors.minBidIncrement}
                  </p>
                )}
                <p className="mt-1 text-xs text-neutral-500">Example: 5 (5%)</p>
              </div>

              {/* Info box */}
              <div className="relative overflow-hidden rounded-lg border border-border bg-background p-4">
                <div className="flex items-start">
                  <Info className="mr-2 h-5 w-5 flex-shrink-0 text-blue-400" />
                  <div className="text-sm text-muted-foreground">
                    <p>
                      This action will initialize the platform with these
                      parameters:
                    </p>
                    <ul className="mt-2 ml-5 list-disc space-y-1 text-xs text-muted-foreground">
                      <li>Platform fees applied to transactions</li>
                      <li>Auction duration constraints</li>
                      <li>Minimum bid increment percentages</li>
                      <li>Creates a mock USDC token mint for development</li>
                    </ul>
                    <p className="mt-2 text-xs text-neutral-500">
                      These settings can be updated later by a platform admin.
                    </p>
                  </div>
                </div>
              </div>
              {isError && (
                <div className="rounded-lg border border-red-800 bg-red-900/20 p-4 text-sm text-red-300">
                  <p className="font-medium">Error initializing platform</p>
                  <p className="mt-1">
                    {error instanceof Error
                      ? error.message
                      : "Unknown error occurred"}
                  </p>
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center justify-center rounded-full bg-blue-500 px-6 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background disabled:opacity-70"
                  disabled={isPending || !publicKey}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Initializing...
                    </>
                  ) : (
                    "Initialize Platform"
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
