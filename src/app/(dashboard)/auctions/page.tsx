// File: app/auctions/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import {
  Bell,
  Clock,
  Zap,
  DollarSign,
  Users,
  X,
  Calendar,
  ShieldCheck,
  Loader,
} from "lucide-react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { BN } from "@coral-xyz/anchor";
import {
  Auction,
  AuctionCategory,
  calculateTimeRemaining,
  useAuctions,
  usePlaceBid,
} from "@/hooks/helm/slot-auction-data-access";
import { useTransactionToast } from "@/components/ui/ui-layout";
import { usePlatformConfig } from "@/hooks/helm/slot-auction-data-access";
import { formatDate } from "@/utils/dataTransformers";
import { USDCMINT } from "@/utils/helm";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { draftStorage } from "@/utils/draftStorage";
import { PublicKey } from "@solana/web3.js";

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
  const { connected, publicKey } = useWallet();
  const transactionToast = useTransactionToast();

  // Use the hooks from slot-auction-data-access.tsx
  const { data: allAuctions, isLoading: isLoadingAuctions } = useAuctions();
  const { data: platformConfig } = usePlatformConfig();
  const { mutateAsync: placeBidMutation, isPending: isPlacingBid } =
    usePlaceBid();

  // Load user details from localStorage
  useEffect(() => {
    const loadUserData = async () => {
      setLoading(true);

      const userId = await draftStorage.getCurrentUserId();
      setTwitterId(userId || "");

      setLoading(false);
    };

    loadUserData();
  }, [connected, publicKey]);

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
          allAuctions.map(async (auction: Auction) => {
            try {
              // Is the auction NFT gated?
              const isNftGated = auction.nftCollection;

              return {
                id: auction.id,
                creator: auction.creator,
                creatorImg: auction.creatorImg,
                title: auction.title,
                description: auction.description,
                basePrice: auction.basePrice,
                currentBid: auction.currentBid,
                endsIn: auction.endsIn,
                followers: auction.followers,
                bidCount: auction.bidCount,
                engagement: auction.expectedEngagement,
                category: auction.category,
                status: auction.status,
                slotDateTime: auction.slotDateTime,
                expectedEngagement: auction.expectedEngagement,
                maxRevisions: auction.maxRevisions,
                visibility: isNftGated ? "nft-gated" : "public",
                nftCollection: isNftGated
                  ? "Premium Members Collection"
                  : undefined,
                nftCollectionAddress: auction.nftCollection,
                slotPDA: auction.slotPDA,
                auctionPDA: auction.auctionPDA,
                escrowPDA: auction.escrowPDA,
                highestBidder: auction.highestBidder,
                endsAt: auction.endsAt,
                startsAt: auction.startsAt,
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

  // Filter auctions based on selected tab
  // Type guard for AuctionCategory
  const isAuctionCategory = (tab: TabType): tab is AuctionCategory => {
    return [
      "tech",
      "crypto",
      "food",
      "fashion",
      "fitness",
      "travel",
      "business",
      "entertainment",
      "other",
    ].includes(tab as string);
  };

  const filteredAuctions = auctions.filter((auction) => {
    if (selectedTab === "all") return auction.status !== "ended";
    if (selectedTab === "ending-soon") return auction.status === "ending-soon";
    if (selectedTab === "nft-gated")
      return auction.visibility === "nft-gated" && auction.status !== "ended";
    if (isAuctionCategory(selectedTab)) {
      return (
        Array.isArray(auction.category) &&
        auction.category.includes(selectedTab) &&
        auction.status !== "ended"
      );
    }
    return false;
  });

  const openBidModal = (auction: Auction): void => {
    setSelectedAuction(auction);
    setShowBidModal(true);

    // Set initial bid amount to minimum required (5% higher than current)
    const minBid = Math.ceil(auction.currentBid * 1.05);
    setBidAmount(minBid.toFixed(2));
    setBidError(null);
  };

  const handlePlaceBid = async () => {
    if (!selectedAuction || !publicKey) {
      setBidError("Please connect your wallet first");
      return;
    }

    const bidAmountNum = parseFloat(bidAmount);
    const minBid = Math.floor(selectedAuction.currentBid * 1.05);

    if (isNaN(bidAmountNum) || bidAmountNum < minBid) {
      setBidError(`Minimum bid amount is $${minBid.toFixed(2)}`);
      return;
    }

    try {
      setBidError(null);

      // Convert bid to USDC units (6 decimals)
      const bidAmountUSDC = new BN(Math.floor(bidAmountNum * 1_000_000));

      // Get previous highest bid PDA if it exists
      let previousHighestBid = null;
      if (selectedAuction.highestBidder) {
        // TODO:
        // In a real implementation, we would fetch this from the blockchain
        // For now, this is a placeholder
      }

      // TODO: remove later
      // USDC mint address
      // In a real app, you'd get the user's USDC token account
      // For now, we'll just use the wallet's public key as a placeholder

      const bidderTokenAccount = getAssociatedTokenAddressSync(
        USDCMINT,
        publicKey,
        true
      );

      // NFT token account if required
      const nftTokenAccount =
        selectedAuction.visibility === "nft-gated" ? publicKey : null;

      // Place bid using the hook
      const result = await placeBidMutation({
        auctionId: selectedAuction.id,
        auctionPDA: new PublicKey(selectedAuction.auctionPDA),
        bidAmount: bidAmountUSDC,
        bidderTokenAccount,
        previousHighestBid,
        nftTokenAccount,
        escrowPDA: new PublicKey(selectedAuction.escrowPDA),
        platformConfigPDA: platformConfig?.publicKey!,
      });

      if (result.signature) {
        // Show success toast
        transactionToast(result.signature);

        // Close modal
        setShowBidModal(false);

        // // Update the auction in our local state
        // setAuctions((prevAuctions) =>
        //   prevAuctions.map((a) =>
        //     a.id === selectedAuction.id
        //       ? {
        //           ...a,
        //           currentBid: bidAmountNum,
        //           bidCount: a.bidCount + 1,
        //           highestBidder: publicKey,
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

  return (
    <div className="bg-background min-h-screen text-foreground">
      {/* Header */}
      <header className="bg-background border-b border-border">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 flex justify-between items-center">
          <h1 className="text-3xl font-bold text-foreground">
            Premium Slot Marketplace
          </h1>
          <Link href="/auctions/create">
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
        <div className="border-b border-border mb-6 overflow-x-auto">
          <nav className="flex space-x-8 pb-1">
            <button
              onClick={() => setSelectedTab("all")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "all"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-muted-foreground hover:text-muted-foreground hover:border-border"
              }`}
            >
              All Slots
            </button>
            <button
              onClick={() => setSelectedTab("ending-soon")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "ending-soon"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-muted-foreground hover:text-muted-foreground hover:border-border"
              }`}
            >
              Ending Soon
            </button>
            <button
              onClick={() => setSelectedTab("nft-gated")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "nft-gated"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-muted-foreground hover:text-muted-foreground hover:border-border"
              }`}
            >
              NFT Gated
            </button>
            <button
              onClick={() => setSelectedTab("tech")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "tech"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-muted-foreground hover:text-muted-foreground hover:border-border"
              }`}
            >
              Tech
            </button>
            <button
              onClick={() => setSelectedTab("crypto")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "crypto"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-muted-foreground hover:text-muted-foreground hover:border-border"
              }`}
            >
              Crypto
            </button>
            <button
              onClick={() => setSelectedTab("food")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "food"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-muted-foreground hover:text-muted-foreground hover:border-border"
              }`}
            >
              Food
            </button>
            <button
              onClick={() => setSelectedTab("fashion")}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "fashion"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-muted-foreground hover:text-muted-foreground hover:border-border"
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
            <p className="text-muted-foreground">Loading auctions...</p>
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
            <div className="flex flex-col items-center justify-center py-12 bg-card rounded-xl border border-border">
              <Calendar className="h-12 w-12 text-neutral-700 mb-4" />
              <h3 className="text-xl font-bold text-foreground mb-2">
                No Auctions Found
              </h3>
              <p className="text-muted-foreground">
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
                  className="bg-card rounded-xl border border-border overflow-hidden shadow-md hover:border-border transition-all"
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
                    <Link
                      href={`/creator/profile/${auction.creator?.username?.replace("@", "") || ""}`}
                    >
                      <div className="flex items-center mb-4">
                        <img
                          src={auction.creatorImg}
                          alt={auction.creator?.username || ""}
                          className="h-10 w-10 rounded-full border border-border"
                        />
                        <div className="ml-3">
                          <h3 className="text-sm font-medium text-foreground">
                            {auction.creator?.username?.replace("@", "") || ""}
                          </h3>
                          <div className="flex items-center text-xs text-muted-foreground">
                            <Users className="h-3 w-3 mr-1" />
                            <span>{auction.followers} followers</span>
                            <span className="mx-1">•</span>
                            <span>{auction.engagement} engagement</span>
                          </div>
                        </div>
                      </div>
                    </Link>

                    {/* Auction Details */}
                    <h2 className="text-xl font-bold text-foreground mb-2">
                      {auction.title}
                    </h2>
                    <p className="text-muted-foreground text-sm mb-4">
                      {auction.description}
                    </p>

                    {/* Slot Details */}
                    <div className="bg-background rounded-lg p-3 mb-4 border border-border">
                      <div className="flex items-center mb-2">
                        <Calendar className="h-4 w-4 text-blue-400 mr-2" />
                        <span className="text-sm text-muted-foreground">
                          Slot Details
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-neutral-500">Date: </span>
                          <span className="text-muted-foreground">
                            {/* {formatDate(auction.slotDateTime.toDateString())} */}
                            {new Date(
                              auction.slotDateTime
                            ).toLocaleDateString()}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500">Time: </span>
                          <span className="text-muted-foreground">
                            {auction.slotDateTime.toLocaleTimeString("en-US", {
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "numeric",
                              hour12: true,
                            })}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500">
                            Expected Engagement:{" "}
                          </span>
                          <span className="text-muted-foreground">
                            {auction.expectedEngagement}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500">Revisions: </span>
                          <span className="text-muted-foreground">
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
                        <div className="bg-background rounded-lg p-3 mb-4 border border-border flex items-start">
                          <ShieldCheck className="h-4 w-4 text-purple-400 mr-2 mt-0.5 flex-shrink-0" />
                          <div>
                            <span className="text-sm text-muted-foreground">
                              NFT Required
                            </span>
                            <p className="text-xs text-neutral-500 mt-1">
                              {auction.nftCollection}
                            </p>
                          </div>
                        </div>
                      )}

                    {/* Stats */}
                    <div className="bg-muted rounded-lg p-4 mb-4">
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <div className="text-xs text-muted-foreground">
                            Base Price
                          </div>
                          <div className="text-lg font-bold text-foreground">
                            ${auction.basePrice}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground">
                            Current Bid
                          </div>
                          <div className="text-lg font-bold text-blue-400">
                            ${auction.currentBid}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground">Bids</div>
                          <div className="text-lg font-bold text-foreground">
                            {auction.bidCount}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between">
                      {/* Timer */}
                      {calculateTimeRemaining(
                        new Date(auction.startsAt * 1000)
                      ) != "Ended" && (
                        <div className="flex items-center text-sm text-muted-foreground mb-5">
                          <Clock className="h-4 w-4 mr-1" />
                          <span>
                            Starts in{" "}
                            {calculateTimeRemaining(
                              new Date(auction.startsAt * 1000)
                            )}
                          </span>
                        </div>
                      )}

                      {/* Timer */}
                      <div className="flex items-center text-sm text-muted-foreground mb-5">
                        <Clock className="h-4 w-4 mr-1" />
                        <span>Ends in {auction.endsIn}</span>
                      </div>
                    </div>

                    {/* Action Button */}
                    <Link href={`/auctions/${auction.id}`}>
                      <button className="w-full bg-muted hover:bg-neutral-700 text-foreground py-2 px-4 rounded-full font-medium flex items-center justify-center transition-colors mb-2">
                        View Details
                      </button>
                    </Link>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        openBidModal(auction);
                      }}
                      disabled={
                        Date.now() / 1000 < auction.startsAt ||
                        auction.status === "ended"
                      }
                      className={`w-full py-2 px-4 rounded-full font-medium flex items-center justify-center transition-colors
                        ${
                          Date.now() / 1000 < auction.startsAt ||
                          auction.status === "ended"
                            ? "bg-blue-700 opacity-70 cursor-not-allowed"
                            : "bg-blue-500 hover:bg-blue-600 text-white"
                        }
                      `}
                    >
                      <DollarSign className="mr-1 h-5 w-5" />
                      {auction.status === "ended"
                        ? "Auction Ended"
                        : Date.now() / 1000 < auction.startsAt
                          ? "Auction Not Started"
                          : "Place Bid"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
      </main>

      {/* Bid Modal */}
      {showBidModal && selectedAuction && (
        <div className="fixed inset-0 bg-background bg-opacity-70 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-background rounded-xl border border-border shadow-xl max-w-md w-full">
            <div className="flex justify-between items-center border-b border-border p-4">
              <h3 className="text-lg font-bold text-foreground">Place Bid</h3>
              <button
                onClick={() => setShowBidModal(false)}
                className="text-muted-foreground hover:text-muted-foreground transition-colors"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="p-6">
              <div className="flex items-center mb-6">
                <img
                  src={selectedAuction.creatorImg}
                  alt={selectedAuction.creator?.username || ""}
                  className="h-12 w-12 rounded-full border border-border"
                />
                <div className="ml-4">
                  <h3 className="font-bold text-foreground">
                    {selectedAuction.title}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    by {selectedAuction.creator?.username || ""}
                  </p>
                </div>
              </div>

              {/* Slot Details in Modal */}
              <div className="mb-4 p-3 rounded-lg bg-card border border-border">
                <div className="flex items-center mb-2">
                  <Calendar className="h-4 w-4 text-blue-400 mr-2" />
                  <span className="text-sm font-medium text-foreground">
                    Content Slot Details
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs mt-2">
                  <div>
                    <span className="text-neutral-500">Date: </span>
                    <span className="text-muted-foreground">
                      {formatDate(selectedAuction.slotDateTime.toDateString())}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500">Time: </span>
                    <span className="text-muted-foreground">
                      {selectedAuction.slotDateTime.toLocaleTimeString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500">
                      Expected Engagement:{" "}
                    </span>
                    <span className="text-muted-foreground">
                      {selectedAuction.expectedEngagement}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500">Revisions: </span>
                    <span className="text-muted-foreground">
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
                  <div className="mb-4 p-3 rounded-lg bg-card border border-border">
                    <div className="flex items-center">
                      <ShieldCheck className="h-4 w-4 text-purple-400 mr-2" />
                      <span className="text-sm font-medium text-foreground">
                        NFT Requirement
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      This auction requires you to own an NFT from the{" "}
                      <span className="text-purple-400">
                        {selectedAuction.nftCollection}
                      </span>
                    </p>
                  </div>
                )}

              <div className="mb-6">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">Current Highest Bid</span>
                  <span className="font-bold text-foreground">
                    ${selectedAuction.currentBid.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm mb-4">
                  <span className="text-muted-foreground">Minimum Bid</span>
                  <span className="font-bold text-foreground">
                    ${Math.ceil(selectedAuction.currentBid * 1.05).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="mb-6">
                <label
                  htmlFor="bid-amount"
                  className="block text-sm font-medium text-muted-foreground mb-1"
                >
                  Your Bid Amount ($)
                </label>
                <div className="relative rounded-md">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <span className="text-muted-foreground sm:text-sm">$</span>
                  </div>
                  <input
                    type="number"
                    name="bid-amount"
                    id="bid-amount"
                    className="bg-card border-border focus:ring-blue-500 focus:border-blue-500 block w-full pl-7 pr-12 sm:text-sm rounded-md text-foreground"
                    placeholder="0.00"
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    min={Math.ceil(selectedAuction.currentBid * 1.05).toFixed(
                      2
                    )}
                    step="0.01"
                  />
                </div>
                {bidError && (
                  <p className="mt-2 text-sm text-red-500">{bidError}</p>
                )}
              </div>

              {/* Wallet Status */}
              {!connected && (
                <div className="bg-card p-4 rounded-lg mb-6 border border-border">
                  <p className="text-sm text-muted-foreground flex items-center">
                    <Bell className="h-4 w-4 text-yellow-500 mr-2 flex-shrink-0" />
                    You need to connect your wallet to place a bid.
                  </p>
                </div>
              )}

              <div className="bg-card p-4 rounded-xl mb-6 border border-border">
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    <Bell className="h-5 w-5 text-blue-400" />
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-foreground">
                      Bid Notifications
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      You'll be notified when you're outbid or when the auction
                      ends.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowBidModal(false)}
                  className="inline-flex items-center justify-center rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background"
                >
                  Cancel
                </button>
                <button
                  disabled={
                    isPlacingBid ||
                    !connected ||
                    Date.now() / 1000 < selectedAuction.startsAt ||
                    selectedAuction.status === "ended"
                  }
                  onClick={handlePlaceBid}
                  className={`inline-flex items-center justify-center rounded-full ${
                    isPlacingBid ||
                    !connected ||
                    Date.now() / 1000 < selectedAuction.startsAt ||
                    selectedAuction.status === "ended"
                      ? "bg-blue-700 cursor-not-allowed opacity-70"
                      : "bg-blue-500 hover:bg-blue-600"
                  } px-4 py-2.5 text-sm font-medium text-foreground transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background`}
                >
                  {isPlacingBid ? (
                    <>
                      <Loader className="animate-spin h-4 w-4 mr-2" />
                      Processing...
                    </>
                  ) : selectedAuction.status === "ended" ? (
                    "Auction Ended"
                  ) : Date.now() / 1000 < selectedAuction.startsAt ? (
                    "Auction Not Started"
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
