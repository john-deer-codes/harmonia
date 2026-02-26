// /app/slots/[id]/page.tsx

"use client";
import React, { useState, useEffect } from "react";
import {
  ArrowLeft,
  Users,
  Clock,
  DollarSign,
  Bell,
  Info,
  Flame,
  Calendar,
  ListChecks,
  ShieldCheck,
  Eye,
  Link as LinkIcon,
  Loader2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import { useUserAccount } from "@/components/editor/context/account";

// Import hooks from your data access layer
import {
  Auction,
  Bid,
  useAuction,
  useAuctionBids,
  usePlaceBid,
} from "@/hooks/helm/slot-auction-data-access";
import { useTransactionToast } from "@/components/ui/ui-layout";
import { usePlatformConfig } from "@/hooks/helm/slot-auction-data-access";
import { formatDate } from "@/utils/dataTransformers";
import { USDCMINT } from "@/utils/helm";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { nanoid } from "nanoid";

const AuctionDetails = () => {
  const params = useParams();
  const auctionId = params.id as string;
  const {
    /*publicKey, connected*/
  } = useWallet();
  const { getCurrentSocialAccount } = useUserAccount();
  const currentSocialAccount = getCurrentSocialAccount?.();
  const transactionToast = useTransactionToast();
  const { currentTeamId } = useUserAccount();

  // Fetch auction data
  const {
    data: auctionData,
    isLoading: auctionLoading,
    error: auctionError,
  } = useAuction({
    auctionId,
  });

  // Fetch auction data
  const {
    data: bidData,
    isLoading: bidLoading,
    error: bidError,
  } = useAuctionBids({ auctionId });

  // Get platform config for fee calculation
  const { data: platformConfig } = usePlatformConfig();

  // Bid placement mutation
  const { mutateAsync: placeBid, isPending: isBidding } = usePlaceBid();

  // UI States
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showBidForm, setShowBidForm] = useState(false);
  const [bidAmount, setBidAmount] = useState("");
  const [auctionDetails, setAuctionDetails] = useState<any>(null);
  const [bids, setBids] = useState<Bid[]>([]);

  // NFT Gating
  const [hasRequiredNFT, setHasRequiredNFT] = useState(true);

  // Add a helper to check if the current team is the auction creator
  const isOwnAuction = !!(
    auctionData &&
    currentTeamId &&
    auctionData.creator &&
    auctionData.creator.creatorTeamId === currentTeamId
  );

  // Check NFT ownership when auction details change
  useEffect(() => {
    if (auctionDetails?.visibility === "nft-gated") {
      checkNFTOwnership(/*publicKey,*/ auctionDetails?.nftCollectionAddress);
    }
  }, [auctionDetails]);

  // Update bids when bidData changes
  useEffect(() => {
    if (bidData && !bidLoading) {
      setBids(bidData);
    }
  }, [bidData, bidLoading]);

  // Update auction details when auction data changes (including current bid info)
  useEffect(() => {
    if (auctionData && !auctionLoading) {
      const details = processAuctionData(auctionData);
      setAuctionDetails(details);
    }
  }, [auctionData, auctionLoading]);

  // Process auction data into UI-friendly format
  const processAuctionData = (auctionData: Auction) => {
    if (!auctionData) return null;

    // Calculate auction end time
    const now = Math.floor(Date.now() / 1000);
    const endsAt = auctionData.endsAt;
    // Calculate time remaining
    const timeRemaining = endsAt - now;

    let hours = Math.floor(timeRemaining / 3600);
    let minutes = Math.floor((timeRemaining % 3600) / 60);

    const endsIn =
      hours <= 0 && minutes <= 0 ? "Ended" : `${hours}h ${minutes}m`;

    // Mock auction details
    const isNftGated = auctionData.nftCollection || false;

    // USDC has 6 decimals
    const basePrice = auctionData.basePrice;
    const currentBid = auctionData.currentBid || basePrice;

    return {
      id: auctionId,
      creator: auctionData.creator,
      creatorImg: auctionData.creatorImg,
      title: auctionData.title,
      description: auctionData.description,
      basePrice,
      currentBid,
      bidCount: auctionData.bidCount || 0,
      endsIn,
      category: auctionData.category,
      status:
        timeRemaining <= 0
          ? "ended"
          : timeRemaining < 43200
            ? "ending-soon"
            : "active",
      startsAt: auctionData.startsAt * 1000,
      endsAt: endsAt * 1000,
      followers: auctionData.followers,
      slotDateTime: auctionData.slotDateTime,
      expectedEngagement: auctionData.expectedEngagement,
      highestBidder: auctionData.highestBidder,
      maxRevisions: auctionData.maxRevisions,
      visibility: isNftGated ? "nft-gated" : "public",
      nftCollection: isNftGated ? "Premium Members Collection" : undefined,
      nftCollectionAddress: isNftGated ? auctionData.nftCollection : undefined,
      auctionPDA: auctionData.auctionPDA,
      escrowPDA: auctionData.escrowPDA,
      slotPDA: auctionData.slotPDA,
      requirements: [
        "Please provide your project details, key messaging points, and any graphics you want included at least 24 hours before the scheduled post time.",
      ],
    } as Auction;
  };

  // Check if user owns an NFT from the collection (mock implementation)
  const checkNFTOwnership = async (
    /*userPublicKey: PublicKey,*/
    collectionAddress?: string
  ) => {
    if (!collectionAddress) {
      setHasRequiredNFT(false);
      return;
    }

    // Simulate a check - in a real app this would query the chain or an indexer
    await new Promise((resolve) => setTimeout(resolve, 300));

    // For demo purposes, set a deterministic result
    // const userAddrStr = userPublicKey.toString();
    // const hashSum =
    //   userAddrStr.split("").reduce((a, b) => a + b.charCodeAt(0), 0) +
    //   collectionAddress.split("").reduce((a, b) => a + b.charCodeAt(0), 0);

    // 75% chance of having the NFT
    setHasRequiredNFT(true); // Mocking ownership for now
  };

  // Handle placing a bid
  const handlePlaceBid = async () => {
    if (!auctionData) {
      setError("Auction data not available");
      return;
    }

    // Prevent placing bids if auction has ended
    if (
      auctionDetails?.status === "ended" ||
      auctionDetails?.endsIn === "Ended"
    ) {
      setError("This auction has ended. You cannot place a bid.");
      return;
    }

    // Check if the auction is NFT-gated and the user doesn't have the required NFT
    if (auctionDetails?.visibility === "nft-gated" && !hasRequiredNFT) {
      setError("You need to own the required NFT to place a bid");
      return;
    }

    const bidAmountNum = parseFloat(bidAmount);
    const minBid = Math.ceil(auctionDetails.currentBid * 1.001);

    if (isNaN(bidAmountNum) || bidAmountNum < minBid) {
      setError(`Minimum bid amount is $${minBid}`);
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      // Convert bid to USDC format (6 decimals)
      const bidAmountLamports = new BN(Math.floor(bidAmountNum * 1_000_000));

      // Get auction public key
      const auctionPDA = new PublicKey(auctionData.auctionPDA);

      // TODO: fix this logic later

      // Get previous highest bid if any
      let previousHighestBid = auctionData.highestBidder ?? null;

      // Get the USDC mint address (mainnet USDC address)

      // In a real app, we would get the user's USDC token account
      // For this example, we'll use the public key as a placeholder

      const bidderTokenAccount = getAssociatedTokenAddressSync(
        USDCMINT,
        /*publicKey,*/ new PublicKey("11111111111111111111111111111111"), // Valid base58 mock
        true
      );

      // Get escrow account from auction data
      const escrowPDA = new PublicKey(auctionData.escrowPDA);

      // Get platform config and fee vault token account
      const platformConfigPDA = platformConfig?.publicKey!;

      // Get NFT token account if required
      const nftTokenAccount =
        auctionDetails.visibility === "nft-gated"
          ? new PublicKey("11111111111111111111111111111111") // Valid base58 mock
          : null;

      // Place the bid using your hook
      const result = await placeBid({
        auctionId,
        auctionPDA,
        bidAmount: bidAmountLamports,
        bidderTokenAccount,
        previousHighestBid,
        nftTokenAccount,
        escrowPDA,
        platformConfigPDA,
      });

      if (result) {
        // Show success toast
        transactionToast(result.signature);

        // Success! Close the bid form
        setShowBidForm(false);
        setBidAmount("");

        // Clear any previous errors
        setError(null);

        // The usePlaceBid hook will automatically invalidate queries and refresh the data
        // No need to manually update local state as the server data will be refetched
      }
    } catch (err) {
      console.error("Error placing bid:", err);
      setError(
        `Failed to place bid: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Combined loading state
  const isLoading = auctionLoading;

  // Loading state
  if (isLoading) {
    return (
      <div className="bg-background min-h-screen text-muted-foreground flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-10 w-10 text-blue-500 animate-spin mb-4 mx-auto" />
          <p className="text-muted-foreground">Loading auction details...</p>
        </div>
      </div>
    );
  }

  // Error state
  if ((auctionError || error) && !auctionData) {
    return (
      <div className="bg-background min-h-screen text-muted-foreground">
        <header className="bg-background border-b border-border">
          <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
            <div className="flex items-center">
              <Link href="/auctions">
                <button className="mr-4 text-muted-foreground hover:text-blue-400 transition-colors">
                  <ArrowLeft className="h-6 w-6" />
                </button>
              </Link>
              <h1 className="text-2xl font-bold text-foreground">Auction Details</h1>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-red-900/30 border border-red-800 rounded-xl p-6 text-center">
            <h2 className="text-xl font-bold text-foreground mb-2">
              Error Loading Auction
            </h2>
            <p className="text-red-400">{auctionError?.message || error}</p>
            <Link href="/auctions">
              <button className="mt-4 bg-muted hover:bg-neutral-700 text-foreground px-4 py-2 rounded-full font-medium transition-colors">
                Return to Marketplace
              </button>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!auctionData || !auctionDetails) {
    return (
      <div className="bg-background min-h-screen text-muted-foreground flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">No auction found</p>
          <Link href="/auctions">
            <button className="mt-4 bg-muted hover:bg-neutral-700 text-foreground px-4 py-2 rounded-full font-medium transition-colors">
              Return to Marketplace
            </button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background min-h-screen text-muted-foreground">
      {/* Header */}
      <header className="bg-background border-b border-border">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center">
            <Link href="/auctions">
              <button className="mr-4 text-muted-foreground hover:text-blue-400 transition-colors">
                <ArrowLeft className="h-6 w-6" />
              </button>
            </Link>
            <h1 className="text-2xl font-bold text-foreground">Auction Details</h1>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Error Message */}
        {error && (
          <div className="bg-red-900/30 border border-red-800 rounded-xl p-4 mb-6">
            <p className="text-red-400">{error}</p>
          </div>
        )}

        <div className="lg:grid lg:grid-cols-3 lg:gap-8">
          {/* Left Column - Auction Details */}
          <div className="lg:col-span-2">
            <div className="bg-card border border-border rounded-xl overflow-hidden mb-6 shadow-lg">
              {/* Status Badge */}
              <div className="flex">
                {auctionDetails.status === "ending-soon" && (
                  <div className="bg-gradient-to-r from-red-500 to-red-600 text-foreground px-4 py-2 text-sm font-medium flex items-center justify-center">
                    <Flame className="h-4 w-4 mr-2" />
                    Ending Soon - {auctionDetails.endsIn} left
                  </div>
                )}
                {auctionDetails.visibility === "nft-gated" && (
                  <div className="bg-gradient-to-r from-purple-600 to-purple-700 text-foreground px-4 py-2 text-sm font-medium flex items-center justify-center ml-auto">
                    <ShieldCheck className="h-4 w-4 mr-2" />
                    NFT-Gated Auction
                  </div>
                )}
              </div>

              {/* Auction Content */}
              <div className="p-6">
                {/* Creator Info */}
                <div className="flex items-center mb-6">
                  <img
                    src={auctionDetails.creatorImg}
                    alt={auctionDetails.creator?.username}
                    className="h-16 w-16 rounded-full border-2 border-blue-500"
                  />
                  <div className="ml-4">
                    <h3 className="text-lg font-bold text-foreground">
                      {auctionDetails.creator?.username}
                    </h3>
                    <div className="flex items-center text-sm text-muted-foreground mt-1">
                      <Users className="h-4 w-4 mr-1 text-blue-400" />
                      <span>{auctionDetails.followers} followers</span>
                      <span className="mx-2">•</span>
                      <span>{auctionDetails.engagement} engagement</span>
                    </div>
                  </div>
                </div>

                {/* Auction Details */}
                <h2 className="text-2xl font-bold text-foreground mb-3">
                  {auctionDetails.title}
                </h2>
                <p className="text-muted-foreground mb-6">
                  {auctionDetails.description}
                </p>

                {/* Slot Details */}
                <div className="bg-background p-5 rounded-xl mb-6 border border-border">
                  <div className="flex items-center mb-4">
                    <Calendar className="h-5 w-5 text-blue-400 mr-2" />
                    <h3 className="text-lg font-semibold text-foreground">
                      Content Slot Details
                    </h3>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="bg-card p-3 rounded-lg">
                      <div className="text-sm text-muted-foreground">Slot Date</div>
                      <div className="text-base font-semibold text-foreground">
                        {formatDate(auctionDetails.slotDateTime)}
                      </div>
                    </div>
                    <div className="bg-card p-3 rounded-lg">
                      <div className="text-sm text-muted-foreground">Slot Time</div>
                      <div className="text-base font-semibold text-foreground">
                        {auctionDetails.slotDateTime.toLocaleTimeString()}
                      </div>
                    </div>
                    <div className="bg-card p-3 rounded-lg">
                      <div className="text-sm text-muted-foreground">
                        Expected Engagement
                      </div>
                      <div className="text-base font-semibold text-foreground">
                        {auctionDetails.expectedEngagement}
                      </div>
                    </div>
                    <div className="bg-card p-3 rounded-lg">
                      <div className="text-sm text-muted-foreground">
                        Revisions Included
                      </div>
                      <div className="text-base font-semibold text-foreground">
                        {auctionDetails.maxRevisions === "unlimited"
                          ? "Unlimited"
                          : `${auctionDetails.maxRevisions} revisions`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* NFT Collection Details */}
                {auctionDetails.visibility === "nft-gated" && (
                  <div className="bg-background p-5 rounded-xl mb-6 border border-purple-900">
                    <div className="flex items-center mb-4">
                      <ShieldCheck className="h-5 w-5 text-purple-400 mr-2" />
                      <h3 className="text-lg font-semibold text-foreground">
                        NFT Requirement
                      </h3>
                    </div>
                    <div className="bg-card p-4 rounded-lg">
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                        <div className="mb-3 md:mb-0">
                          <div className="text-base font-semibold text-foreground mb-1">
                            {auctionDetails.nftCollection}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            Symbol: {auctionDetails.nftCollectionSymbol} • Size:{" "}
                            {auctionDetails.nftCollectionSize?.toLocaleString()}{" "}
                            items
                          </div>
                        </div>
                        <div className="flex items-center">
                          {hasRequiredNFT ? (
                            <div className="bg-green-900/30 text-green-400 px-3 py-1 rounded-full text-xs font-medium flex items-center">
                              <Eye className="h-3 w-3 mr-1" />
                              You are eligible to bid
                            </div>
                          ) : (
                            <div className="bg-red-900/30 text-red-400 px-3 py-1 rounded-full text-xs font-medium flex items-center">
                              <Eye className="h-3 w-3 mr-1" />
                              NFT required to bid
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 text-sm text-muted-foreground flex items-start">
                      <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-purple-400" />
                      <p>
                        This auction is only available to users who own an NFT
                        from the required collection.
                        {!hasRequiredNFT && (
                          <span className="ml-1">
                            <a
                              href="#"
                              className="text-purple-400 hover:underline flex items-center mt-1"
                            >
                              <LinkIcon className="h-3 w-3 mr-1" />
                              View NFT collection marketplace
                            </a>
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                )}

                {/* Key Details */}
                <div className="border-t border-border pt-6 pb-2">
                  <h3 className="text-lg font-semibold mb-4 text-foreground">
                    Auction Details
                  </h3>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="bg-muted p-4 rounded-xl">
                      <div className="text-sm text-muted-foreground">Base Price</div>
                      <div className="text-lg font-bold text-foreground">
                        ${auctionDetails.basePrice}
                      </div>
                    </div>
                    <div className="bg-muted p-4 rounded-xl">
                      <div className="text-sm text-muted-foreground">
                        Current Bid
                      </div>
                      <div className="text-lg font-bold text-blue-400">
                        ${auctionDetails.currentBid}
                      </div>
                    </div>
                    <div className="bg-muted p-4 rounded-xl">
                      <div className="text-sm text-muted-foreground">
                        Auction Started
                      </div>
                      <div className="text-lg font-bold text-foreground">
                        {formatDate(auctionDetails.startsAt)}
                      </div>
                    </div>
                    <div className="bg-muted p-4 rounded-xl">
                      <div className="text-sm text-muted-foreground">
                        Auction Ends
                      </div>
                      <div className="text-lg font-bold text-foreground">
                        {formatDate(auctionDetails.endsAt)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Requirements */}
                <div className="border-t border-border pt-6 pb-2">
                  <h3 className="text-lg font-semibold mb-3 text-foreground">
                    Content Requirements
                  </h3>
                  <div className="bg-muted p-4 rounded-xl">
                    <p className="text-muted-foreground">
                      {auctionDetails.requirements}
                    </p>
                  </div>
                </div>

                {/* Terms and Conditions */}
                <div className="border-t border-border pt-6">
                  <h3 className="text-lg font-semibold mb-3 text-foreground">
                    Terms and Conditions
                  </h3>
                  <div className="bg-muted p-4 rounded-xl">
                    <ul className="space-y-2 text-muted-foreground">
                      <li className="flex items-start">
                        <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
                        Winning bidder will be notified immediately when the
                        auction ends
                      </li>
                      <li className="flex items-start">
                        <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
                        Payment must be completed within 24 hours of auction end
                      </li>
                      <li className="flex items-start">
                        <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
                        Content must comply with platform guidelines and
                        creator's standards
                      </li>
                      <li className="flex items-start">
                        <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
                        Creator will provide up to{" "}
                        {auctionDetails.maxRevisions === "unlimited"
                          ? "unlimited"
                          : auctionDetails.maxRevisions}{" "}
                        content revisions
                      </li>
                      <li className="flex items-start">
                        <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
                        All times are in UTC
                      </li>
                      {auctionDetails.visibility === "nft-gated" && (
                        <li className="flex items-start">
                          <span className="inline-block h-2 w-2 rounded-full bg-purple-500 mt-2 mr-2"></span>
                          Only holders of the required NFT collection can
                          participate in this auction
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Bidding and History */}
          <div>
            {/* Bid Now Card */}
            <div className="bg-card border border-border rounded-xl overflow-hidden mb-6 shadow-lg">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold text-foreground">Place a Bid</h3>
                  <div className="flex items-center text-sm text-red-400">
                    <Clock className="h-4 w-4 mr-1" />
                    <span>
                      {auctionDetails.endsIn == "Ended"
                        ? "Ended"
                        : `${auctionDetails.endsIn} left`}
                    </span>
                  </div>
                </div>

                <div className="bg-muted rounded-xl p-4 mb-4 border border-border">
                  <div className="flex justify-between">
                    <div>
                      <div className="text-sm text-muted-foreground">
                        Current Bid
                      </div>
                      <div className="text-xl font-bold text-foreground">
                        ${auctionDetails.currentBid}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">
                        Next Min. Bid
                      </div>
                      <div className="text-xl font-bold text-blue-400">
                        {/* TODO: */}$
                        {Math.ceil(auctionDetails.currentBid * 1.001)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* NFT Eligibility Notice */}
                {auctionDetails?.visibility === "nft-gated" &&
                !hasRequiredNFT ? (
                  <div className="mb-4">
                    <div className="bg-muted p-4 rounded-xl border border-purple-900">
                      <div className="flex items-start">
                        <ShieldCheck className="h-5 w-5 text-purple-400 mr-2 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm text-muted-foreground mb-2">
                            You need to own an NFT from the{" "}
                            <span className="text-purple-400 font-medium">
                              {auctionDetails.nftCollection}
                            </span>{" "}
                            to participate in this auction.
                          </p>
                          <a
                            href="#"
                            className="text-purple-400 text-sm hover:underline flex items-center"
                          >
                            <LinkIcon className="h-3 w-3 mr-1" />
                            Get access to this collection
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      onClick={() => setShowBidForm(!showBidForm)}
                      disabled={
                        !!(
                          auctionDetails.status === "ended" ||
                          auctionDetails.endsIn === "Ended" ||
                          isOwnAuction
                        )
                      }
                      className={`w-full ${
                        auctionDetails.status === "ended" ||
                        auctionDetails.endsIn === "Ended" ||
                        isOwnAuction
                          ? "bg-blue-700 opacity-70 cursor-not-allowed"
                          : "bg-blue-500 hover:bg-blue-600"
                      } text-foreground py-3 px-4 rounded-full font-medium flex items-center justify-center mb-4 transition-colors`}
                    >
                      <DollarSign className="mr-1 h-5 w-5" />
                      {submitting || isBidding ? (
                        <>
                          <Loader2 className="animate-spin h-4 w-4 mr-2" />
                          Processing...
                        </>
                      ) : auctionDetails.status === "ended" ||
                        auctionDetails.endsIn === "Ended" ||
                        isOwnAuction ? (
                        "Auction Ended"
                      ) : (
                        "Place Bid"
                      )}
                    </button>

                    {showBidForm && (
                      <div className="border-t border-border pt-4">
                        <div className="mb-4">
                          <label
                            htmlFor="bid-amount"
                            className="block text-sm font-medium text-muted-foreground mb-1"
                          >
                            Your Bid Amount ($)
                          </label>
                          <div className="relative rounded-md">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                              <span className="text-neutral-500 sm:text-sm">
                                $
                              </span>
                            </div>
                            <input
                              type="number"
                              name="bid-amount"
                              id="bid-amount"
                              className="bg-muted border-border focus:ring-blue-500 focus:border-blue-500 block w-full pl-7 pr-12 sm:text-sm rounded-md text-foreground"
                              placeholder="0.00"
                              value={bidAmount}
                              onChange={(e) => setBidAmount(e.target.value)}
                              min={Math.ceil(auctionDetails.currentBid * 1.001)}
                              step="0.01"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            onClick={handlePlaceBid}
                            disabled={
                              !!(
                                submitting ||
                                isBidding ||
                                auctionDetails.status === "ended" ||
                                auctionDetails.endsIn === "Ended" ||
                                isOwnAuction
                              )
                            }
                            className={`${
                              submitting ||
                              isBidding ||
                              auctionDetails.status === "ended" ||
                              auctionDetails.endsIn === "Ended" ||
                              isOwnAuction
                                ? "bg-blue-700 cursor-not-allowed"
                                : "bg-blue-500 hover:bg-blue-600"
                            } py-2 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-foreground transition-colors flex items-center`}
                          >
                            {submitting || isBidding ? (
                              <>
                                <Loader2 className="animate-spin h-4 w-4 mr-2" />
                                Processing...
                              </>
                            ) : auctionDetails.status === "ended" ||
                              auctionDetails.endsIn === "Ended" ||
                              isOwnAuction ? (
                              "Auction Ended"
                            ) : (
                              "Confirm Bid"
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="flex items-center text-sm text-muted-foreground mt-2">
                  <Bell className="h-4 w-4 mr-1 text-blue-400" />
                  <span>You'll be notified when you're outbid</span>
                </div>
              </div>
            </div>

            {/* Content Slot Details Card */}
            <div className="bg-card border border-border rounded-xl overflow-hidden mb-6 shadow-lg">
              <div className="px-6 py-4 border-b border-border">
                <h3 className="text-lg font-bold text-foreground">Slot Summary</h3>
              </div>
              <div className="p-4">
                <ul className="space-y-3">
                  <li className="flex items-start">
                    <Calendar className="h-4 w-4 text-blue-400 mr-2 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-muted-foreground">
                        Content Date
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(auctionDetails.slotDateTime)}
                      </div>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <Users className="h-4 w-4 text-blue-400 mr-2 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-muted-foreground">
                        Audience Reach
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {auctionDetails.followers} followers with{" "}
                        {auctionDetails.expectedEngagement} expected engagement
                      </div>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <ListChecks className="h-4 w-4 text-blue-400 mr-2 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-muted-foreground">
                        Revisions
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {auctionDetails.maxRevisions === "unlimited"
                          ? "Unlimited revisions"
                          : `${auctionDetails.maxRevisions} revisions included`}
                      </div>
                    </div>
                  </li>
                  {auctionDetails.visibility === "nft-gated" && (
                    <li className="flex items-start">
                      <ShieldCheck className="h-4 w-4 text-purple-400 mr-2 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="text-sm font-medium text-muted-foreground">
                          Access Requirement
                        </div>
                        <div className="text-xs text-muted-foreground">
                          NFT-gated ({auctionDetails.nftCollection})
                        </div>
                      </div>
                    </li>
                  )}
                </ul>
              </div>
            </div>

            {/* Bid History */}
            <div className="bg-card border border-border rounded-xl overflow-hidden shadow-lg">
              <div className="px-6 py-4 border-b border-border">
                <h3 className="text-lg font-bold text-foreground">Bid History</h3>
              </div>
              <div className="px-6 py-2">
                <div className="text-sm text-muted-foreground mb-2">
                  {auctionDetails.bidCount} bids so far
                </div>
                {bids.length === 0 ? (
                  <div className="py-6 text-center">
                    <p className="text-neutral-500 text-sm">
                      No bids yet. Be the first to bid!
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {bids.map((bid) => (
                      <li
                        key={bid.id}
                        className="py-3 flex justify-between items-center"
                      >
                        <div className="flex items-center">
                          <img
                            src={
                              bid.profileImageUrl || "/img/default-avatar.png"
                            }
                            alt={bid.bidder}
                            className="h-10 w-10 rounded-full mr-3"
                          />
                          <div>
                            <div className="font-medium text-foreground">
                              {currentSocialAccount?.username &&
                              bid.bidder === currentSocialAccount.username
                                ? "You"
                                : bid.bidder}
                            </div>
                            <div className="text-sm text-neutral-500">
                              {bid.time}
                            </div>
                          </div>
                        </div>
                        <div className="font-bold text-blue-400">
                          ${bid.amount.toFixed(2)}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AuctionDetails;
