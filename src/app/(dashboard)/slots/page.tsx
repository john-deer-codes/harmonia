// File: app/slots/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import {
  Bell,
  Clock,
  Zap,
  Award,
  ChevronUp,
  DollarSign,
  Users,
  X,
  Calendar,
  ListChecks,
  ShieldCheck,
  Loader,
} from "lucide-react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import {
  useSlots,
  useSlot,
  useAuction,
  useAuctions,
  usePlaceBid,
} from "@/hooks/helm/slot-auction-data-access";
import { useTransactionToast } from "@/components/ui/ui-layout";
import { useTwitterAccount } from "@/hooks/helm/helm-data-access";
import { usePlatformConfig } from "@/hooks/helm/slot-auction-data-access";
import { HELM_PROGRAM_ID } from "@project/anchor";

// Define types for our domain model
type AuctionStatus = "active" | "ending-soon" | "ended";
type AuctionCategory =
  | "tech"
  | "crypto"
  | "food"
  | "fashion"
  | "fitness"
  | "travel"
  | "business"
  | "entertainment"
  | "other";
type AuctionVisibility = "public" | "nft-gated";
type RevisionOption = "1" | "2" | "3" | "5" | "7" | "unlimited";

interface Auction {
  id: string;
  creator: string;
  creatorImg: string;
  title: string;
  description: string;
  basePrice: number;
  currentBid: number;
  bidCount: number;
  endsIn: string;
  followers: string;
  engagement: string;
  category: AuctionCategory;
  status: AuctionStatus;
  slotDate: string;
  slotTime: string;
  expectedEngagement: string;
  maxRevisions: RevisionOption;
  visibility: AuctionVisibility;
  nftCollection?: string;
  nftCollectionAddress?: string;
  slotPDA: PublicKey;
  auctionPDA: PublicKey;
  escrowPDA: PublicKey;
  highestBidder?: PublicKey;
  endsAt: number;
}

type TabType = "all" | "ending-soon" | AuctionCategory | "nft-gated";

const PremiumSlotMarketplace: React.FC = () => {
  const [selectedTab, setSelectedTab] = useState<TabType>("all");
  const [showBidModal, setShowBidModal] = useState<boolean>(false);
  const [selectedAuction, setSelectedAuction] = useState<Auction | null>(null);
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [bidAmount, setBidAmount] = useState<string>("");
  const [bidError, setBidError] = useState<string | null>(null);
  const [twitterId, setTwitterId] = useState<string>(""); // This would come from user context in a real app

  // Blockchain hooks
  const wallet = useWallet();
  const transactionToast = useTransactionToast();

  // Use the hooks from slot-auction-data-access.tsx
  const { data: allAuctions, isLoading: isLoadingAuctions } = useAuctions();
  const { data: platformConfig } = usePlatformConfig();
  const { mutateAsync: placeBidMutation, isPending: isPlacingBid } =
    usePlaceBid();

  // For demonstration, we're setting a default Twitter ID
  // In a real app, this would come from authentication or user selection
  useEffect(() => {
    if (wallet.publicKey) {
      const walletSlice = wallet.publicKey.toString().slice(0, 8);
      setTwitterId(`twitter-${walletSlice}`);
    } else {
      setTwitterId("demo-twitter-id");
    }
  }, [wallet.publicKey]);

  // Load auctions
  useEffect(() => {
    const processAuctions = async () => {
      try {
        setLoading(true);
        setError(null);

        if (!allAuctions) {
          setAuctions([]);
          return;
        }

        // Process the auctions from the blockchain data
        const processed = await Promise.all(
          allAuctions.map(async (auction) => {
            try {
              // Get the auction and slot account data
              const auctionData = auction.account;
              const auctionPDA = auction.publicKey;

              // We need to get slot data - in a real implementation
              // you would fetch this from your slot query, using the slot from the auction
              const slotPDA = auctionData.slot;

              // Calculate time remaining
              const now = Math.floor(Date.now() / 1000);
              const endsAt = auctionData.endsAt.toNumber();
              const timeRemaining = endsAt - now;

              let hours = Math.floor(timeRemaining / 3600);
              let minutes = Math.floor((timeRemaining % 3600) / 60);

              const endsIn =
                timeRemaining <= 0 ? "Ended" : `${hours}h ${minutes}m`;

              const status: AuctionStatus =
                timeRemaining <= 0
                  ? "ended"
                  : timeRemaining < 43200
                    ? "ending-soon"
                    : "active";

              // Add dummy/placeholder data for the UI where needed
              // In a real app, you would get this from your database/indexer
              const category = getDummyCategory(auctionPDA.toString());
              const engagement = getDummyEngagement(auctionPDA.toString());
              const followers = getDummyFollowers(auctionPDA.toString());
              const slotDate = new Date(auctionData.startsAt.toNumber() * 1000)
                .toISOString()
                .split("T")[0];
              const slotTime = "9:00 AM"; // Would come from slot data in real implementation

              // Is the auction NFT gated?
              const isNftGated = auctionData.nftRequired;

              return {
                id: auctionPDA.toString(),
                creator: `@${twitterId}`,
                creatorImg: "/api/placeholder/50/50",
                // TODO: lol
                // title: auctionData.title,
                title: "auctionData.title",
                // TODO: lol
                // description: auctionData.description,
                description: "auctionData.description",
                basePrice: auctionData.basePrice.toNumber() / 1_000_000, // USDC has 6 decimals
                currentBid: auctionData.highestBid.toNumber() / 1_000_000,
                bidCount: auctionData.bidCount,
                endsIn,
                followers,
                engagement,
                category,
                status,
                slotDate,
                slotTime,
                expectedEngagement: engagement,
                maxRevisions: "2", // This would come from the slot data in a real app
                visibility: isNftGated ? "nft-gated" : "public",
                nftCollection: isNftGated
                  ? "Premium Members Collection"
                  : undefined,
                nftCollectionAddress: isNftGated
                  ? auctionData.nftCollection?.toString()
                  : undefined,
                slotPDA: slotPDA,
                auctionPDA: auctionPDA,
                escrowPDA: auctionData.escrow,
                highestBidder: auctionData.highestBidder,
                endsAt: endsAt,
              } as Auction;
            } catch (err) {
              console.error("Error processing auction:", err);
              return null;
            }
          })
        );

        setAuctions(processed.filter(Boolean) as Auction[]);
      } catch (err) {
        console.error("Error loading auctions:", err);
        setError("Failed to load auctions. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    if (!isLoadingAuctions) {
      processAuctions();
    }
  }, [allAuctions, isLoadingAuctions, twitterId]);

  // Utility functions for placeholder data
  const getDummyCategory = (id: string): AuctionCategory => {
    const categories: AuctionCategory[] = [
      "tech",
      "crypto",
      "food",
      "fashion",
      "fitness",
      "travel",
      "business",
      "entertainment",
      "other",
    ];
    const hash =
      id.split("").reduce((a, b) => a + b.charCodeAt(0), 0) % categories.length;
    return categories[hash];
  };

  const getDummyEngagement = (id: string): string => {
    const hash = id.split("").reduce((a, b) => a + b.charCodeAt(0), 0) % 100;
    return (3 + (hash % 7)).toFixed(1) + "%";
  };

  const getDummyFollowers = (id: string): string => {
    const hash = id.split("").reduce((a, b) => a + b.charCodeAt(0), 0) % 100;
    return ((hash + 30) * 1000).toString() + "K";
  };

  // Filter auctions based on selected tab
  const filteredAuctions = auctions.filter((auction) => {
    if (selectedTab === "all") return auction.status !== "ended";
    if (selectedTab === "ending-soon") return auction.status === "ending-soon";
    if (selectedTab === "nft-gated")
      return auction.visibility === "nft-gated" && auction.status !== "ended";
    return (
      auction.category === (selectedTab as AuctionCategory) &&
      auction.status !== "ended"
    );
  });

  const openBidModal = (auction: Auction): void => {
    setSelectedAuction(auction);
    setShowBidModal(true);

    // Set initial bid amount to minimum required (5% higher than current)
    const minBid = auction.currentBid * 1.05;
    setBidAmount(minBid.toFixed(2));
    setBidError(null);
  };

  const handlePlaceBid = async () => {
    if (!selectedAuction || !wallet.publicKey) {
      setBidError("Please connect your wallet first");
      return;
    }

    const bidAmountNum = parseFloat(bidAmount);
    const minBid = selectedAuction.currentBid * 1.05;

    if (isNaN(bidAmountNum) || bidAmountNum < minBid) {
      setBidError(`Minimum bid amount is $${minBid.toFixed(2)}`);
      return;
    }

    try {
      setBidError(null);

      // Convert bid to USDC units (6 decimals)
      const bidAmountUSDC = new BN(Math.floor(bidAmountNum * 1_000_000));

      // Get previous highest bid PDA if it exists
      let previousHighestBidPDA = null;
      if (selectedAuction.highestBidder) {
        // In a real implementation, we would fetch this from the blockchain
        // For now, this is a placeholder
        const [prevBidPda] = PublicKey.findProgramAddressSync(
          [
            Buffer.from("bid"),
            selectedAuction.auctionPDA.toBuffer(),
            selectedAuction.highestBidder.toBuffer(),
          ],
          new PublicKey("Your_Program_ID_Here") // Replace with your actual program ID
        );
        previousHighestBidPDA = prevBidPda;
      }

      // USDC mint address
      const usdcMint = new PublicKey(
        "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
      );

      // In a real app, you'd get the user's USDC token account
      // For now, we'll just use the wallet's public key as a placeholder
      const bidderTokenAccount = wallet.publicKey;

      // Get fee vault from platform config
      // Derive fee vault token account PDA
      // TODO: to be abstracted out; don't be stupid
      let [feeVaultTokenAccount] = PublicKey.findProgramAddressSync(
        [Buffer.from("fee-vault")],
        HELM_PROGRAM_ID
      );

      // NFT token account if required
      const nftTokenAccount =
        selectedAuction.visibility === "nft-gated" ? wallet.publicKey : null;

      // Place bid using the hook
      const result = await placeBidMutation({
        auctionPDA: selectedAuction.auctionPDA,
        bidAmount: bidAmountUSDC,
        bidderTokenAccount,
        previousHighestBidPDA,
        nftTokenAccount,
        usdcMint,
        escrowPDA: selectedAuction.escrowPDA,
        platformConfigPDA: platformConfig?.publicKey!,
        feeVaultTokenAccount,
      });

      if (result.signature) {
        // Show success toast
        transactionToast(result.signature);

        // Close modal
        setShowBidModal(false);

        // Update the auction in our local state
        // setAuctions((prevAuctions) =>
        //   prevAuctions.map((a) =>
        //     a.id === selectedAuction.id
        //       ? {
        //           ...a,
        //           currentBid: bidAmountNum,
        //           bidCount: a.bidCount + 1,
        //           highestBidder: wallet.publicKey,
        //         }
        //       : a
        //   )
        // );
      }
    } catch (err) {
      console.error("Error placing bid:", err);
      setBidError("Failed to place bid. Please try again.");
    }
  };

  // Format date for display
  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="bg-black min-h-screen text-white">
      {/* Header */}
      <header className="bg-black border-b border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 flex justify-between items-center">
          <h1 className="text-3xl font-bold text-white">
            Premium Slot Marketplace
          </h1>
          <Link href="/slots/create">
            <button className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-full font-medium flex items-center transition-colors">
              <Zap className="mr-2 h-5 w-5" />
              Create Auction
            </button>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="border-b border-neutral-800 mb-6 overflow-x-auto">
          <nav className="flex space-x-8 pb-1">
            <button
              onClick={() => setSelectedTab("all")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "all"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              All Slots
            </button>
            <button
              onClick={() => setSelectedTab("ending-soon")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "ending-soon"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              Ending Soon
            </button>
            <button
              onClick={() => setSelectedTab("nft-gated")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "nft-gated"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              NFT Gated
            </button>
            <button
              onClick={() => setSelectedTab("tech")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "tech"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              Tech
            </button>
            <button
              onClick={() => setSelectedTab("crypto")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "crypto"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              Crypto
            </button>
            <button
              onClick={() => setSelectedTab("food")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "food"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              Food
            </button>
            <button
              onClick={() => setSelectedTab("fashion")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "fashion"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              Fashion
            </button>
          </nav>
        </div>

        {/* Loading State */}
        {(loading || isLoadingAuctions) && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader className="h-8 w-8 text-blue-500 animate-spin mb-4" />
            <p className="text-neutral-400">Loading auctions...</p>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-900/30 border border-red-800 rounded-xl p-4 mb-6">
            <p className="text-red-400">{error}</p>
          </div>
        )}

        {/* No Auctions State */}
        {!loading &&
          !isLoadingAuctions &&
          !error &&
          filteredAuctions.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 bg-neutral-900 rounded-xl border border-neutral-800">
              <Calendar className="h-12 w-12 text-neutral-700 mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">
                No Auctions Found
              </h3>
              <p className="text-neutral-400">
                {selectedTab === "all"
                  ? "There are no active auctions at the moment."
                  : `No "${selectedTab}" auctions are currently available.`}
              </p>
            </div>
          )}

        {/* Auction Grid */}
        {!loading &&
          !isLoadingAuctions &&
          !error &&
          filteredAuctions.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredAuctions.map((auction) => (
                <div
                  key={auction.id}
                  className="bg-neutral-900 rounded-xl border border-neutral-800 overflow-hidden shadow-md hover:border-neutral-700 transition-all"
                >
                  {/* Status Badges */}
                  <div className="flex">
                    {auction.status === "ending-soon" && (
                      <div className="bg-red-500 text-white px-3 py-1 text-xs font-medium text-center">
                        Ending Soon
                      </div>
                    )}
                    {auction.visibility === "nft-gated" && (
                      <div className="bg-purple-600 text-white px-3 py-1 text-xs font-medium text-center">
                        NFT Gated
                      </div>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="p-6">
                    {/* Creator Info */}
                    <div className="flex items-center mb-4">
                      <img
                        src={auction.creatorImg}
                        alt={auction.creator}
                        className="h-10 w-10 rounded-full border border-neutral-700"
                      />
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-white">
                          {auction.creator}
                        </h3>
                        <div className="flex items-center text-xs text-neutral-400">
                          <Users className="h-3 w-3 mr-1" />
                          <span>{auction.followers} followers</span>
                          <span className="mx-1">•</span>
                          <span>{auction.engagement} engagement</span>
                        </div>
                      </div>
                    </div>

                    {/* Auction Details */}
                    <h2 className="text-xl font-bold text-white mb-2">
                      {auction.title}
                    </h2>
                    <p className="text-neutral-400 text-sm mb-4">
                      {auction.description}
                    </p>

                    {/* Slot Details */}
                    <div className="bg-neutral-950 rounded-lg p-3 mb-4 border border-neutral-800">
                      <div className="flex items-center mb-2">
                        <Calendar className="h-4 w-4 text-blue-400 mr-2" />
                        <span className="text-sm text-neutral-300">
                          Slot Details
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-neutral-500">Date: </span>
                          <span className="text-neutral-300">
                            {formatDate(auction.slotDate)}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500">Time: </span>
                          <span className="text-neutral-300">
                            {auction.slotTime}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500">
                            Expected Engagement:{" "}
                          </span>
                          <span className="text-neutral-300">
                            {auction.expectedEngagement}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500">Revisions: </span>
                          <span className="text-neutral-300">
                            {auction.maxRevisions === "unlimited"
                              ? "Unlimited"
                              : `${auction.maxRevisions}`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* NFT Collection Info (if applicable) */}
                    {auction.visibility === "nft-gated" &&
                      auction.nftCollection && (
                        <div className="bg-neutral-950 rounded-lg p-3 mb-4 border border-neutral-800 flex items-start">
                          <ShieldCheck className="h-4 w-4 text-purple-400 mr-2 mt-0.5 flex-shrink-0" />
                          <div>
                            <span className="text-sm text-neutral-300">
                              NFT Required
                            </span>
                            <p className="text-xs text-neutral-500 mt-1">
                              {auction.nftCollection}
                            </p>
                          </div>
                        </div>
                      )}

                    {/* Stats */}
                    <div className="bg-neutral-800 rounded-lg p-4 mb-4">
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <div className="text-xs text-neutral-400">
                            Base Price
                          </div>
                          <div className="text-lg font-bold text-white">
                            ${auction.basePrice}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-neutral-400">
                            Current Bid
                          </div>
                          <div className="text-lg font-bold text-blue-400">
                            ${auction.currentBid}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-neutral-400">Bids</div>
                          <div className="text-lg font-bold text-white">
                            {auction.bidCount}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Timer */}
                    <div className="flex items-center text-sm text-neutral-400 mb-5">
                      <Clock className="h-4 w-4 mr-1" />
                      <span>Ends in {auction.endsIn}</span>
                    </div>

                    {/* Action Button */}
                    <Link href={`/slots/${auction.id}`}>
                      <button className="w-full bg-neutral-800 hover:bg-neutral-700 text-white py-2 px-4 rounded-full font-medium flex items-center justify-center transition-colors mb-2">
                        View Details
                      </button>
                    </Link>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        openBidModal(auction);
                      }}
                      className="w-full bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-full font-medium flex items-center justify-center transition-colors"
                    >
                      <DollarSign className="mr-1 h-5 w-5" />
                      Place Bid
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
      </main>

      {/* Bid Modal */}
      {showBidModal && selectedAuction && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-black rounded-xl border border-neutral-800 shadow-xl max-w-md w-full">
            <div className="flex justify-between items-center border-b border-neutral-800 p-4">
              <h3 className="text-lg font-bold text-white">Place Bid</h3>
              <button
                onClick={() => setShowBidModal(false)}
                className="text-neutral-400 hover:text-neutral-300 transition-colors"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="p-6">
              <div className="flex items-center mb-6">
                <img
                  src={selectedAuction.creatorImg}
                  alt={selectedAuction.creator}
                  className="h-12 w-12 rounded-full border border-neutral-700"
                />
                <div className="ml-4">
                  <h3 className="font-bold text-white">
                    {selectedAuction.title}
                  </h3>
                  <p className="text-sm text-neutral-400">
                    by {selectedAuction.creator}
                  </p>
                </div>
              </div>

              {/* Slot Details in Modal */}
              <div className="mb-4 p-3 rounded-lg bg-neutral-900 border border-neutral-800">
                <div className="flex items-center mb-2">
                  <Calendar className="h-4 w-4 text-blue-400 mr-2" />
                  <span className="text-sm font-medium text-white">
                    Content Slot Details
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs mt-2">
                  <div>
                    <span className="text-neutral-500">Date: </span>
                    <span className="text-neutral-300">
                      {formatDate(selectedAuction.slotDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500">Time: </span>
                    <span className="text-neutral-300">
                      {selectedAuction.slotTime}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500">
                      Expected Engagement:{" "}
                    </span>
                    <span className="text-neutral-300">
                      {selectedAuction.expectedEngagement}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500">Revisions: </span>
                    <span className="text-neutral-300">
                      {selectedAuction.maxRevisions === "unlimited"
                        ? "Unlimited"
                        : `${selectedAuction.maxRevisions}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* NFT Requirement (if applicable) */}
              {selectedAuction.visibility === "nft-gated" &&
                selectedAuction.nftCollection && (
                  <div className="mb-4 p-3 rounded-lg bg-neutral-900 border border-neutral-800">
                    <div className="flex items-center">
                      <ShieldCheck className="h-4 w-4 text-purple-400 mr-2" />
                      <span className="text-sm font-medium text-white">
                        NFT Requirement
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-neutral-400">
                      This auction requires you to own an NFT from the{" "}
                      <span className="text-purple-400">
                        {selectedAuction.nftCollection}
                      </span>
                    </p>
                  </div>
                )}

              <div className="mb-6">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-neutral-400">Current Highest Bid</span>
                  <span className="font-bold text-white">
                    ${selectedAuction.currentBid.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm mb-4">
                  <span className="text-neutral-400">Minimum Bid</span>
                  <span className="font-bold text-white">
                    ${(selectedAuction.currentBid * 1.05).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="mb-6">
                <label
                  htmlFor="bid-amount"
                  className="block text-sm font-medium text-neutral-300 mb-1"
                >
                  Your Bid Amount ($)
                </label>
                <div className="relative rounded-md">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <span className="text-neutral-400 sm:text-sm">$</span>
                  </div>
                  <input
                    type="number"
                    name="bid-amount"
                    id="bid-amount"
                    className="bg-neutral-900 border-neutral-700 focus:ring-blue-500 focus:border-blue-500 block w-full pl-7 pr-12 sm:text-sm rounded-md text-white"
                    placeholder="0.00"
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    min={(selectedAuction.currentBid * 1.05).toFixed(2)}
                    step="0.01"
                  />
                </div>
                {bidError && (
                  <p className="mt-2 text-sm text-red-500">{bidError}</p>
                )}
              </div>

              {/* Wallet Status */}
              {!wallet.connected && (
                <div className="bg-neutral-900 p-4 rounded-lg mb-6 border border-neutral-800">
                  <p className="text-sm text-neutral-400 flex items-center">
                    <Bell className="h-4 w-4 text-yellow-500 mr-2 flex-shrink-0" />
                    You need to connect your wallet to place a bid.
                  </p>
                </div>
              )}

              <div className="bg-neutral-900 p-4 rounded-xl mb-6 border border-neutral-800">
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    <Bell className="h-5 w-5 text-blue-400" />
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-white">
                      Bid Notifications
                    </h3>
                    <p className="text-xs text-neutral-400">
                      You'll be notified when you're outbid or when the auction
                      ends.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowBidModal(false)}
                  className="inline-flex items-center justify-center rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black"
                >
                  Cancel
                </button>
                <button
                  disabled={isPlacingBid || !wallet.connected}
                  onClick={handlePlaceBid}
                  className={`inline-flex items-center justify-center rounded-full ${
                    isPlacingBid || !wallet.connected
                      ? "bg-blue-700 cursor-not-allowed opacity-70"
                      : "bg-blue-500 hover:bg-blue-600"
                  } px-4 py-2.5 text-sm font-medium text-white transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black`}
                >
                  {isPlacingBid ? (
                    <>
                      <Loader className="animate-spin h-4 w-4 mr-2" />
                      Processing...
                    </>
                  ) : (
                    "Confirm Bid"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PremiumSlotMarketplace;
