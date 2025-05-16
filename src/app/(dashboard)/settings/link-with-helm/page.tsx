"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Twitter,
  LinkIcon,
  ShieldCheck,
  AlertTriangle,
  Check,
  Loader,
  Info,
} from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  useRegisterTwitterAccount,
  useTwitterAccount,
} from "@/hooks/helm/helm-data-access";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

const LinkWithHelmPage = () => {
  const router = useRouter();
  const { publicKey, connected } = useWallet();

  // State management
  const [twitterId, setTwitterId] = useState<string>("");
  const [twitterHandle, setTwitterHandle] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);
  const [walletConfirmed, setWalletConfirmed] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hasRegisteredAccount, setHasRegisteredAccount] =
    useState<boolean>(false);
  const [userDetails, setUserDetails] = useState<{
    handle: string;
    profileImageUrl: string;
  }>({
    handle: "",
    profileImageUrl: "https://avatar.iran.liara.run/public", // Default placeholder
  });

  // Import hooks from data access layer
  const {
    data: twitterAccount,
    isLoading: isFetchingAccount,
    isError: isTwitterAccountError,
    refetch: refetchAccount,
  } = useTwitterAccount({
    twitterId: twitterId,
  });

  const {
    mutateAsync: registerAccountMutation,
    isPending: isRegisteringAccount,
  } = useRegisterTwitterAccount();

  // Load user details from localStorage
  useEffect(() => {
    const loadUserData = async () => {
      setIsLoading(true);
      const userId = localStorage.getItem("helm_app_current_user_id");

      if (userId) {
        setTwitterId(userId);

        try {
          // Get user details
          const userDetailsStr = localStorage.getItem(
            `helm_app_${userId}_user_details`
          );

          if (userDetailsStr) {
            const details = JSON.parse(userDetailsStr);
            setUserDetails({
              handle: details.handle || "",
              profileImageUrl:
                details.profileImageUrl ||
                "https://avatar.iran.liara.run/public",
            });
            setTwitterHandle(details.handle || "");
          }

          // Only fetch Twitter account when connected and publicKey is available
          if (connected && publicKey) {
            // Check if the account exists once
            try {
              const result = await refetchAccount();
              if (result.data) {
                setHasRegisteredAccount(true);
                setSuccess(true);
              } else {
                setHasRegisteredAccount(false);
              }
            } catch (e) {
              console.log("Twitter account not registered yet:", e);
              setHasRegisteredAccount(false);
            }
          }
        } catch (e) {
          console.error("Error loading user data:", e);
        }
      }

      setIsLoading(false);
    };

    loadUserData();
  }, [connected, publicKey, refetchAccount]);

  // Make sure walletConfirmed is reset if wallet disconnects
  useEffect(() => {
    if (!connected) {
      setWalletConfirmed(false);
    }
  }, [connected]);

  const handleRegisterAccount = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!connected || !publicKey) {
      setError("Please connect your wallet first");
      return;
    }

    if (!twitterId || !twitterHandle) {
      setError(
        "Twitter information is missing. Please reconnect your Twitter account."
      );
      return;
    }

    if (!walletConfirmed) {
      setError(
        "Please confirm that you understand the wallet linkage implications"
      );
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      // Register the account using the mutation
      const result = await registerAccountMutation({
        twitterId,
        twitterHandle,
        requiredApprovals: 1, // Default value
      });

      if (result && result.signature) {
        setSuccess(true);
        setHasRegisteredAccount(true);

        // Delay redirect slightly to show success state
        setTimeout(() => {
          router.push("/dashboard");
        }, 2000);
      }
    } catch (err) {
      console.error("Error registering account:", err);
      setError(
        `Failed to register your account: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Handle loading state
  if (isLoading) {
    return (
      <div className="bg-black min-h-screen text-neutral-200">
        <div className="max-w-xl mx-auto px-4 py-12">
          <div className="flex flex-col items-center justify-center py-12">
            <Loader className="h-8 w-8 text-blue-500 animate-spin mb-4" />
            <p className="text-neutral-400">Loading your account data...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-black min-h-screen text-neutral-200">
      <div className="max-w-xl mx-auto px-4 py-12">
        {/* Header with back button */}
        <div className="mb-8">
          <Link
            href="/settings"
            className="inline-flex items-center text-neutral-400 hover:text-white transition-colors mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Settings
          </Link>

          <h1 className="text-2xl font-bold text-white">
            Link with Harmonia Helm
          </h1>
          <p className="text-neutral-400 mt-2">
            Connect your Twitter account with Harmonia Helm on Solana to create
            and manage content slots.
          </p>
        </div>

        {/* Error message */}
        {error && (
          <div className="bg-red-900/30 border border-red-800 rounded-xl p-4 mb-6">
            <div className="flex">
              <AlertTriangle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
              <p className="ml-3 text-red-400">{error}</p>
            </div>
          </div>
        )}

        {/* Account status message */}
        {success && hasRegisteredAccount ? (
          <div className="bg-green-900/30 border border-green-800 rounded-xl p-4 mb-6">
            <div className="flex">
              <Check className="h-5 w-5 text-green-400 flex-shrink-0 mt-0.5" />
              <div className="ml-3">
                <p className="text-green-400 font-medium">
                  Account successfully linked!
                </p>
                <p className="text-neutral-300 mt-1">
                  Your Twitter account is now registered with Harmonia Helm.
                </p>
              </div>
            </div>
          </div>
        ) : hasRegisteredAccount ? (
          <div className="bg-green-900/30 border border-green-800 rounded-xl p-4 mb-6">
            <div className="flex">
              <Check className="h-5 w-5 text-green-400 flex-shrink-0 mt-0.5" />
              <div className="ml-3">
                <p className="text-green-400 font-medium">
                  Account already linked
                </p>
                <p className="text-neutral-300 mt-1">
                  Your Twitter account is already registered with Harmonia Helm.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {/* Twitter account info */}
        <div className="rounded-xl overflow-hidden border border-neutral-800 bg-neutral-950 p-6 mb-6">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center">
            <Twitter className="h-5 w-5 text-blue-400 mr-2" />
            Twitter Account
          </h2>

          {twitterId ? (
            <div className="flex items-center">
              <img
                src={userDetails.profileImageUrl}
                alt="Twitter profile"
                className="h-12 w-12 rounded-full border-2 border-blue-500"
              />
              <div className="ml-4">
                <h3 className="font-bold text-white">
                  {userDetails.handle
                    ? `@${userDetails.handle}`
                    : "Your Account"}
                </h3>
                <p className="text-sm text-neutral-400 mt-1">
                  Twitter ID: {twitterId.substring(0, 6)}...
                  {twitterId.substring(twitterId.length - 4)}
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-neutral-900 rounded-lg p-4">
              <p className="text-neutral-400 mb-3">
                No Twitter account connected
              </p>
              <button
                className="px-4 py-2 bg-[#1DA1F2] rounded-full text-white hover:bg-[#1a91da] transition-colors flex items-center text-sm"
                onClick={() => {
                  // Redirect to Twitter auth page
                  window.location.href = "/api/auth/twitter";
                }}
              >
                <Twitter className="h-4 w-4 mr-2" />
                Connect with Twitter
              </button>
            </div>
          )}
        </div>

        {/* Wallet connection panel */}
        <div className="rounded-xl overflow-hidden border border-neutral-800 bg-neutral-950 p-6 mb-6">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center">
            <LinkIcon className="h-5 w-5 text-blue-400 mr-2" />
            Wallet Connection
          </h2>

          {connected && publicKey ? (
            <div className="flex items-center">
              <div className="h-12 w-12 rounded-full bg-blue-500/20 border-2 border-blue-500 flex items-center justify-center">
                <ShieldCheck className="h-6 w-6 text-blue-400" />
              </div>
              <div className="ml-4">
                <h3 className="font-bold text-white">Wallet Connected</h3>
                <p className="text-sm text-neutral-400 mt-1">
                  {publicKey.toString().substring(0, 6)}...
                  {publicKey
                    .toString()
                    .substring(publicKey.toString().length - 4)}
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-neutral-900 rounded-lg p-4">
              <p className="text-neutral-400 mb-3">No wallet connected</p>
              <WalletMultiButton className="px-4 py-2 bg-blue-500 rounded-full text-white hover:bg-blue-600 transition-colors flex items-center text-sm" />
            </div>
          )}
        </div>

        {/* Important information panel - only show if not registered yet */}
        {!hasRegisteredAccount && (
          <div className="rounded-xl overflow-hidden border border-yellow-800/50 bg-yellow-950/20 p-5 mb-6">
            <div className="flex items-start">
              <AlertTriangle className="h-5 w-5 text-yellow-500 flex-shrink-0 mt-0.5" />
              <div className="ml-3">
                <h3 className="text-md font-medium text-yellow-500">
                  Important: Wallet Linkage
                </h3>
                <div className="mt-2 text-sm text-neutral-300 space-y-2">
                  <p>
                    The wallet you use to sign this transaction will be{" "}
                    <strong>permanently linked</strong> to your Twitter account
                    on Harmonia Helm until manually changed.
                  </p>
                  <p>Make sure you:</p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Have access to this wallet's recovery phrase</li>
                    <li>
                      Use a wallet you fully control (not an exchange wallet)
                    </li>
                    <li>
                      Understand that losing access to this wallet will require
                      support to restore account access
                    </li>
                  </ul>
                </div>

                <div className="mt-4">
                  <label
                    className={`inline-flex items-center ${connected ? "cursor-pointer" : "cursor-not-allowed opacity-70"}`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={walletConfirmed}
                      onChange={() => setWalletConfirmed(!walletConfirmed)}
                      disabled={!connected}
                    />
                    <div className="relative w-11 h-6 bg-neutral-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-500 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                    <span className="ms-3 text-sm font-medium text-white">
                      I understand and have secure access to this wallet
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-col">
          {hasRegisteredAccount ? (
            <div className="flex space-x-4">
              <Link
                href="/dashboard"
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 transition-colors"
              >
                Go to Dashboard
              </Link>
              <Link
                href="/slots/create"
                className="w-full flex justify-center py-3 px-4 border border-neutral-600 rounded-full text-sm font-medium text-white hover:bg-neutral-800 transition-colors"
              >
                Create Slot Auction
              </Link>
            </div>
          ) : (
            <form onSubmit={handleRegisterAccount}>
              <button
                type="submit"
                disabled={
                  submitting ||
                  !connected ||
                  !twitterId ||
                  !walletConfirmed ||
                  isRegisteringAccount
                }
                className={`w-full flex justify-center py-3 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white ${
                  submitting ||
                  !connected ||
                  !twitterId ||
                  !walletConfirmed ||
                  isRegisteringAccount
                    ? "bg-blue-700 cursor-not-allowed opacity-70"
                    : "bg-blue-500 hover:bg-blue-600"
                } transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 focus:ring-offset-black`}
              >
                {submitting || isRegisteringAccount ? (
                  <>
                    <Loader className="animate-spin h-4 w-4 mr-2" />
                    Registering account...
                  </>
                ) : !connected ? (
                  "Connect wallet to continue"
                ) : !twitterId ? (
                  "Connect Twitter to continue"
                ) : !walletConfirmed ? (
                  "Confirm wallet understanding to continue"
                ) : (
                  "Register and Link Account"
                )}
              </button>
            </form>
          )}
        </div>

        {/* Help section */}
        <div className="mt-6 p-4 rounded-xl border border-neutral-800 bg-neutral-900">
          <div className="flex items-start">
            <Info className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="ml-3">
              <h3 className="text-sm font-medium text-white">Need Help?</h3>
              <p className="mt-1 text-sm text-neutral-400">
                Having trouble linking your account? Check our{" "}
                <a href="#" className="text-blue-400 hover:underline">
                  help documentation
                </a>{" "}
                or{" "}
                <a href="#" className="text-blue-400 hover:underline">
                  contact support
                </a>
                .
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LinkWithHelmPage;
