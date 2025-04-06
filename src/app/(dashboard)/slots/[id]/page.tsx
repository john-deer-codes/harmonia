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
  Loader,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuction } from "@/hooks/helm/useAuction";
import { useSlot } from "@/hooks/helm/useSlot";
import { useContentDelivery } from "@/hooks/helm/useContentDelivery";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";

// Interface for a bid in our UI
interface BidInfo {
  id: number;
  bidder: string;
  amount: number;
  time: string;
  publicKey?: PublicKey;
}

const AuctionDetails = () => {
  const params = useParams();
  const auctionId = params.id as string;
  const { publicKey, connected } = useWallet();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showBidForm, setShowBidForm] = useState(false);
  const [bidAmount, setBidAmount] = useState("");
  const [auction, setAuction] = useState<any>(null);
  const [slotData, setSlotData] = useState<any>(null);
  const [auctionDetails, setAuctionDetails] = useState<any>(null);
  const [bids, setBids] = useState<BidInfo[]>([]);

  // Check if the current user has the required NFT (mock implementation)
  const [hasRequiredNFT, setHasRequiredNFT] = useState(true);

  // Blockchain hooks
  const { fetchAuction, placeBid } = useAuction();
  const { fetchSlot } = useSlot();
  const { fetchContentDelivery, getDeliveryStatusString } =
    useContentDelivery();

  // Load auction data
  useEffect(() => {
    const loadAuctionData = async () => {
      if (!auctionId) return;

      try {
        setLoading(true);
        setError(null);

        // Convert the auction ID string to a PublicKey
        const auctionPublicKey = new PublicKey(auctionId);

        // Fetch auction data from blockchain
        const auctionData = await fetchAuction(auctionPublicKey);

        if (!auctionData) {
          throw new Error("Auction not found");
        }

        // Set the blockchain auction data
        setAuction(auctionData);

        // Fetch the slot data
        const slotPublicKey = auctionData.slot;
        const slotData = await fetchSlot(slotPublicKey);

        if (slotData) {
          setSlotData(slotData);
        }

        // IMPORTANT: In a real app, we would fetch additional auction details from a database
        // something like: const auctionDetails = await fetchAuctionDetailsFromDB(auctionId);
        const mockAuctionDetails = await simulateFetchAuctionDetails(
          auctionData,
          slotData
        );
        setAuctionDetails(mockAuctionDetails);

        // IMPORTANT: In a real app, we would fetch bid history from a database
        // something like: const bids = await fetchBidsForAuction(auctionId);
        const mockBids = await simulateFetchBids(auctionData);
        setBids(mockBids);

        // Check if user owns required NFT (if auction is NFT-gated)
        if (
          mockAuctionDetails.visibility === "nft-gated" &&
          connected &&
          publicKey
        ) {
          // IMPORTANT: In a real app, we would check if the user owns the required NFT
          // something like: const hasNFT = await checkUserOwnsNFT(publicKey, mockAuctionDetails.nftCollectionAddress);
          const hasNFT = mockAuctionDetails.nftCollectionAddress
            ? await simulateNFTOwnershipCheck(
                publicKey,
                mockAuctionDetails.nftCollectionAddress
              )
            : false;

          setHasRequiredNFT(hasNFT);
        }
      } catch (err) {
        console.error("Error loading auction:", err);
        setError("Failed to load auction details");
      } finally {
        setLoading(false);
      }
    };

    loadAuctionData();
  }, [auctionId, fetchAuction, fetchSlot, connected, publicKey]);

  // Simulate fetching extended auction details from a database
  const simulateFetchAuctionDetails = async (
    auctionData: any,
    slotData: any
  ) => {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 300));

    // Generate auction details based on the blockchain data
    const auctionId: string = auctionData.publicKey.toString();
    const hashNum =
      auctionId.split("").reduce((a, b) => a + b.charCodeAt(0), 0) % 100;

    // Calculate auction end time
    const now = Math.floor(Date.now() / 1000);
    const endsAt = auctionData.account.endsAt.toNumber();
    const timeRemaining = Math.max(0, endsAt - now);

    let hours = Math.floor(timeRemaining / 3600);
    let minutes = Math.floor((timeRemaining % 3600) / 60);

    const endsIn =
      hours <= 0 && minutes <= 0 ? "Ended" : `${hours}h ${minutes}m`;

    // Mock auction details
    const isNftGated = hashNum % 4 === 0;
    const startDate = new Date(auctionData.account.startsAt.toNumber() * 1000);
    const endDate = new Date(endsAt * 1000);
    const contentDate = slotData
      ? new Date(slotData.account.slotDate.toNumber() * 1000)
      : new Date();

    const followers = ((hashNum + 30) * 1000).toLocaleString();
    const engagement = (3 + (hashNum % 7)).toFixed(1) + "%";

    return {
      id: auctionId,
      creator: `Creator${hashNum}`,
      creatorImg: "/api/placeholder/80/80",
      title: auctionData.account.title,
      description: auctionData.account.description,
      basePrice: auctionData.account.basePrice.toNumber() / LAMPORTS_PER_SOL,
      currentBid: auctionData.account.highestBid.toNumber() / LAMPORTS_PER_SOL,
      bidCount: auctionData.account.bidCount,
      endsIn,
      followers,
      engagement,
      category: ["tech", "crypto", "food", "fashion"][hashNum % 4],
      status: timeRemaining < 43200 ? "ending-soon" : "active",
      startDate: startDate.toISOString().split("T")[0],
      auctionEnds: endDate.toISOString().split("T")[0],
      contentDate: contentDate.toISOString().split("T")[0],
      contentTime: slotData ? slotData.account.slotTime : "12:00",
      expectedEngagement: (parseFloat(engagement) + 0.5).toFixed(1) + "%",
      maxRevisions: slotData ? slotData.account.maxRevisions.toString() : "3",
      requirements:
        "Please provide your project details, key messaging points, and any graphics you want included at least 24 hours before the scheduled post time.",
      visibility: isNftGated ? "nft-gated" : "public",
      nftCollection: isNftGated ? "Premium Members Collection" : undefined,
      nftCollectionSymbol: isNftGated ? "PMC" : undefined,
      nftCollectionSize: isNftGated ? 2500 : undefined,
      nftCollectionAddress: isNftGated
        ? "So1111111111111111111111111111111111112"
        : undefined,
    };
  };

  // Simulate fetching bid history
  const simulateFetchBids = async (auctionData: any) => {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 200));

    const mockBidders = [
      "CoinLaunch",
      "BlockMatrix",
      "TokenVentures",
      "CryptoFund",
      "ChainInnovate",
      "DecentralFuture",
      "CoinTracker",
      "BlockSphere",
    ];

    const bidCount = auctionData.account.bidCount || 0;

    // If there are no bids, return empty array
    if (bidCount === 0) {
      return [];
    }

    // Get current highest bid from auction data
    const highestBid =
      auctionData.account.highestBid.toNumber() / LAMPORTS_PER_SOL;

    // Generate mock bid history
    let bids: BidInfo[] = [];
    let currentBid = highestBid;

    // Generate some realistic bid amounts that decrease by ~5-15% per bid
    for (let i = 0; i < Math.min(bidCount, mockBidders.length); i++) {
      bids.push({
        id: i + 1,
        bidder: mockBidders[i],
        amount: currentBid,
        time: `${i * 2 + 1} hours ago`,
      });

      // Decrease bid amount for next bid (going backward in time)
      currentBid = currentBid / (1 + (Math.random() * 0.1 + 0.05));
    }

    return bids;
  };

  // Simulate checking if a user owns an NFT from a collection
  const simulateNFTOwnershipCheck = async (
    userPublicKey: PublicKey,
    collectionAddress: string
  ) => {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 150));

    // Generate a deterministic result based on the user's and collection's addresses
    const userAddrStr = userPublicKey.toString();
    const hashSum =
      userAddrStr.split("").reduce((a, b) => a + b.charCodeAt(0), 0) +
      collectionAddress.split("").reduce((a, b) => a + b.charCodeAt(0), 0);

    // 75% chance of owning the NFT (for testing purposes)
    return hashSum % 4 !== 0;
  };

  // Format date for display
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  // Handle placing a bid
  const handlePlaceBid = async () => {
    if (!auction || !connected || !publicKey) {
      setError("Please connect your wallet first");
      return;
    }

    // Check if the auction is NFT-gated and the user doesn't have the required NFT
    if (auctionDetails?.visibility === "nft-gated" && !hasRequiredNFT) {
      setError("You need to own the required NFT to place a bid");
      return;
    }

    const bidAmountNum = parseFloat(bidAmount);
    const minBid = Math.ceil(auctionDetails.currentBid * 1.05);

    if (isNaN(bidAmountNum) || bidAmountNum < minBid) {
      setError(`Minimum bid amount is $${minBid}`);
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      // Convert bid to lamports and create BN
      const bidAmountLamports = new BN(
        Math.floor(bidAmountNum * LAMPORTS_PER_SOL)
      );

      // Get auction public key
      const auctionPubkey = new PublicKey(auctionId);

      // Get previous highest bid if any
      let previousHighestBid = null;
      if (auction.account.highestBidder) {
        // Find the previous highest bid PDA
        const [prevBidPda] = await PublicKey.findProgramAddressSync(
          [
            Buffer.from("bid"),
            auctionPubkey.toBuffer(),
            auction.account.highestBidder.toBuffer(),
          ],
          new PublicKey("Your_Program_ID_Here")
        );
        previousHighestBid = prevBidPda;
      }

      // In a real app, we would:
      // 1. Get the user's USDC token account
      // 2. Get the NFT collection address if required
      // 3. Get the NFT token account if required

      // Placeholder values for demo
      const escrow = new PublicKey(auction.account.escrow);
      const bidderUsdcAccount = publicKey; // This should be the actual USDC account
      const usdcMint = new PublicKey(
        "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
      ); // USDC on Solana

      // Place bid call
      const result = await placeBid(
        bidAmountLamports,
        auctionPubkey,
        escrow,
        bidderUsdcAccount,
        previousHighestBid,
        null, // NFT metadata (if required)
        null, // NFT token account (if required)
        usdcMint
      );

      if (result) {
        // Success!
        setShowBidForm(false);

        // Update the auction data with the new bid
        setAuction({
          ...auction,
          account: {
            ...auction.account,
            highestBid: bidAmountLamports,
            highestBidder: publicKey,
            bidCount: auction.account.bidCount + 1,
          },
        });

        // Update auction details
        setAuctionDetails({
          ...auctionDetails,
          currentBid: bidAmountNum,
          bidCount: auctionDetails.bidCount + 1,
        });

        // Add the new bid to the top of the bids list
        const newBid: BidInfo = {
          id: bids.length + 1,
          bidder: "You", // Show as "You" for the current user
          amount: bidAmountNum,
          time: "Just now",
          publicKey: publicKey,
        };

        setBids([newBid, ...bids]);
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

  // Loading state
  if (loading) {
    return (
      <div className="bg-black min-h-screen text-neutral-300 flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-10 w-10 text-blue-500 animate-spin mb-4 mx-auto" />
          <p className="text-neutral-400">Loading auction details...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error && !auction) {
    return (
      <div className="bg-black min-h-screen text-neutral-300">
        <header className="bg-black border-b border-neutral-800">
          <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
            <div className="flex items-center">
              <Link href="/slots">
                <button className="mr-4 text-neutral-400 hover:text-blue-400 transition-colors">
                  <ArrowLeft className="h-6 w-6" />
                </button>
              </Link>
              <h1 className="text-2xl font-bold text-white">Auction Details</h1>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-red-900/30 border border-red-800 rounded-xl p-6 text-center">
            <h2 className="text-xl font-bold text-white mb-2">
              Error Loading Auction
            </h2>
            <p className="text-red-400">{error}</p>
            <Link href="/slots">
              <button className="mt-4 bg-neutral-800 hover:bg-neutral-700 text-white px-4 py-2 rounded-full font-medium transition-colors">
                Return to Marketplace
              </button>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!auction || !auctionDetails) {
    return (
      <div className="bg-black min-h-screen text-neutral-300 flex items-center justify-center">
        <div className="text-center">
          <p className="text-neutral-400">No auction found</p>
          <Link href="/slots">
            <button className="mt-4 bg-neutral-800 hover:bg-neutral-700 text-white px-4 py-2 rounded-full font-medium transition-colors">
              Return to Marketplace
            </button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-black min-h-screen text-neutral-300">
      {/* Header */}
      <header className="bg-black border-b border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center">
            <Link href="/slots">
              <button className="mr-4 text-neutral-400 hover:text-blue-400 transition-colors">
                <ArrowLeft className="h-6 w-6" />
              </button>
            </Link>
            <h1 className="text-2xl font-bold text-white">Auction Details</h1>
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
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden mb-6 shadow-lg">
              {/* Status Badge */}
              <div className="flex">
                {auctionDetails.status === "ending-soon" && (
                  <div className="bg-gradient-to-r from-red-500 to-red-600 text-white px-4 py-2 text-sm font-medium flex items-center justify-center">
                    <Flame className="h-4 w-4 mr-2" />
                    Ending Soon - {auctionDetails.endsIn} left
                  </div>
                )}
                {auctionDetails.visibility === "nft-gated" && (
                  <div className="bg-gradient-to-r from-purple-600 to-purple-700 text-white px-4 py-2 text-sm font-medium flex items-center justify-center ml-auto">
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
                    alt={auctionDetails.creator}
                    className="h-16 w-16 rounded-full border-2 border-blue-500"
                  />
                  <div className="ml-4">
                    <h3 className="text-lg font-bold text-white">
                      {auctionDetails.creator}
                    </h3>
                    <div className="flex items-center text-sm text-neutral-400 mt-1">
                      <Users className="h-4 w-4 mr-1 text-blue-400" />
                      <span>{auctionDetails.followers} followers</span>
                      <span className="mx-2">•</span>
                      <span>{auctionDetails.engagement} engagement</span>
                    </div>
                  </div>
                </div>

                {/* Auction Details */}
                <h2 className="text-2xl font-bold text-white mb-3">
                  {auctionDetails.title}
                </h2>
                <p className="text-neutral-300 mb-6">
                  {auctionDetails.description}
                </p>

                {/* Slot Details */}
                <div className="bg-neutral-950 p-5 rounded-xl mb-6 border border-neutral-800">
                  <div className="flex items-center mb-4">
                    <Calendar className="h-5 w-5 text-blue-400 mr-2" />
                    <h3 className="text-lg font-semibold text-white">
                      Content Slot Details
                    </h3>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="bg-neutral-900 p-3 rounded-lg">
                      <div className="text-sm text-neutral-400">Slot Date</div>
                      <div className="text-base font-semibold text-white">
                        {formatDate(auctionDetails.contentDate)}
                      </div>
                    </div>
                    <div className="bg-neutral-900 p-3 rounded-lg">
                      <div className="text-sm text-neutral-400">Slot Time</div>
                      <div className="text-base font-semibold text-white">
                        {auctionDetails.contentTime} UTC
                      </div>
                    </div>
                    <div className="bg-neutral-900 p-3 rounded-lg">
                      <div className="text-sm text-neutral-400">
                        Expected Engagement
                      </div>
                      <div className="text-base font-semibold text-white">
                        {auctionDetails.expectedEngagement}
                      </div>
                    </div>
                    <div className="bg-neutral-900 p-3 rounded-lg">
                      <div className="text-sm text-neutral-400">
                        Revisions Included
                      </div>
                      <div className="text-base font-semibold text-white">
                        {auctionDetails.maxRevisions === "unlimited"
                          ? "Unlimited"
                          : `${auctionDetails.maxRevisions} revisions`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* NFT Collection Details */}
                {auctionDetails.visibility === "nft-gated" && (
                  <div className="bg-neutral-950 p-5 rounded-xl mb-6 border border-purple-900">
                    <div className="flex items-center mb-4">
                      <ShieldCheck className="h-5 w-5 text-purple-400 mr-2" />
                      <h3 className="text-lg font-semibold text-white">
                        NFT Requirement
                      </h3>
                    </div>
                    <div className="bg-neutral-900 p-4 rounded-lg">
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                        <div className="mb-3 md:mb-0">
                          <div className="text-base font-semibold text-white mb-1">
                            {auctionDetails.nftCollection}
                          </div>
                          <div className="text-sm text-neutral-400">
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
                    <div className="mt-3 text-sm text-neutral-400 flex items-start">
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
                <div className="border-t border-neutral-800 pt-6 pb-2">
                  <h3 className="text-lg font-semibold mb-4 text-white">
                    Auction Details
                  </h3>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="bg-neutral-800 p-4 rounded-xl">
                      <div className="text-sm text-neutral-400">Base Price</div>
                      <div className="text-lg font-bold text-white">
                        ${auctionDetails.basePrice}
                      </div>
                    </div>
                    <div className="bg-neutral-800 p-4 rounded-xl">
                      <div className="text-sm text-neutral-400">
                        Current Bid
                      </div>
                      <div className="text-lg font-bold text-blue-400">
                        ${auctionDetails.currentBid}
                      </div>
                    </div>
                    <div className="bg-neutral-800 p-4 rounded-xl">
                      <div className="text-sm text-neutral-400">
                        Auction Started
                      </div>
                      <div className="text-lg font-bold text-white">
                        {formatDate(auctionDetails.startDate)}
                      </div>
                    </div>
                    <div className="bg-neutral-800 p-4 rounded-xl">
                      <div className="text-sm text-neutral-400">
                        Auction Ends
                      </div>
                      <div className="text-lg font-bold text-white">
                        {formatDate(auctionDetails.auctionEnds)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Requirements */}
                <div className="border-t border-neutral-800 pt-6 pb-2">
                  <h3 className="text-lg font-semibold mb-3 text-white">
                    Content Requirements
                  </h3>
                  <div className="bg-neutral-800 p-4 rounded-xl">
                    <p className="text-neutral-300">
                      {auctionDetails.requirements}
                    </p>
                  </div>
                </div>

                {/* Terms and Conditions */}
                <div className="border-t border-neutral-800 pt-6">
                  <h3 className="text-lg font-semibold mb-3 text-white">
                    Terms and Conditions
                  </h3>
                  <div className="bg-neutral-800 p-4 rounded-xl">
                    <ul className="space-y-2 text-neutral-300">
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
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden mb-6 shadow-lg">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold text-white">Place a Bid</h3>
                  <div className="flex items-center text-sm text-red-400">
                    <Clock className="h-4 w-4 mr-1" />
                    <span>{auctionDetails.endsIn} left</span>
                  </div>
                </div>

                <div className="bg-neutral-800 rounded-xl p-4 mb-4 border border-neutral-700">
                  <div className="flex justify-between">
                    <div>
                      <div className="text-sm text-neutral-400">
                        Current Bid
                      </div>
                      <div className="text-xl font-bold text-white">
                        ${auctionDetails.currentBid}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-neutral-400">
                        Next Min. Bid
                      </div>
                      <div className="text-xl font-bold text-blue-400">
                        ${Math.ceil(auctionDetails.currentBid * 1.05)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* NFT Eligibility Notice */}
                {auctionDetails.visibility === "nft-gated" &&
                !hasRequiredNFT ? (
                  <div className="mb-4">
                    <div className="bg-neutral-800 p-4 rounded-xl border border-purple-900">
                      <div className="flex items-start">
                        <ShieldCheck className="h-5 w-5 text-purple-400 mr-2 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm text-neutral-300 mb-2">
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
                      disabled={!connected}
                      className={`w-full ${
                        !connected
                          ? "bg-blue-700 opacity-70 cursor-not-allowed"
                          : "bg-blue-500 hover:bg-blue-600"
                      } text-white py-3 px-4 rounded-full font-medium flex items-center justify-center mb-4 transition-colors`}
                    >
                      <DollarSign className="mr-1 h-5 w-5" />
                      {!connected ? "Connect Wallet to Bid" : "Place Bid"}
                    </button>

                    {showBidForm && (
                      <div className="border-t border-neutral-800 pt-4">
                        <div className="mb-4">
                          <label
                            htmlFor="bid-amount"
                            className="block text-sm font-medium text-neutral-300 mb-1"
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
                              className="bg-neutral-800 border-neutral-700 focus:ring-blue-500 focus:border-blue-500 block w-full pl-7 pr-12 sm:text-sm rounded-md text-white"
                              placeholder="0.00"
                              value={bidAmount}
                              onChange={(e) => setBidAmount(e.target.value)}
                              min={Math.ceil(auctionDetails.currentBid * 1.05)}
                              step="0.01"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            onClick={handlePlaceBid}
                            disabled={submitting}
                            className={`${
                              submitting
                                ? "bg-blue-700 cursor-not-allowed"
                                : "bg-blue-500 hover:bg-blue-600"
                            } py-2 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white transition-colors flex items-center`}
                          >
                            {submitting ? (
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
                    )}
                  </>
                )}

                <div className="flex items-center text-sm text-neutral-400 mt-2">
                  <Bell className="h-4 w-4 mr-1 text-blue-400" />
                  <span>You'll be notified when you're outbid</span>
                </div>
              </div>
            </div>

            {/* Content Slot Details Card */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden mb-6 shadow-lg">
              <div className="px-6 py-4 border-b border-neutral-800">
                <h3 className="text-lg font-bold text-white">Slot Summary</h3>
              </div>
              <div className="p-4">
                <ul className="space-y-3">
                  <li className="flex items-start">
                    <Calendar className="h-4 w-4 text-blue-400 mr-2 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-neutral-300">
                        Content Date
                      </div>
                      <div className="text-xs text-neutral-400">
                        {formatDate(auctionDetails.contentDate)} at{" "}
                        {auctionDetails.contentTime}
                      </div>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <Users className="h-4 w-4 text-blue-400 mr-2 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-neutral-300">
                        Audience Reach
                      </div>
                      <div className="text-xs text-neutral-400">
                        {auctionDetails.followers} followers with{" "}
                        {auctionDetails.expectedEngagement} expected engagement
                      </div>
                    </div>
                  </li>
                  <li className="flex items-start">
                    <ListChecks className="h-4 w-4 text-blue-400 mr-2 mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-neutral-300">
                        Revisions
                      </div>
                      <div className="text-xs text-neutral-400">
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
                        <div className="text-sm font-medium text-neutral-300">
                          Access Requirement
                        </div>
                        <div className="text-xs text-neutral-400">
                          NFT-gated ({auctionDetails.nftCollection})
                        </div>
                      </div>
                    </li>
                  )}
                </ul>
              </div>
            </div>

            {/* Bid History */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-lg">
              <div className="px-6 py-4 border-b border-neutral-800">
                <h3 className="text-lg font-bold text-white">Bid History</h3>
              </div>
              <div className="px-6 py-2">
                <div className="text-sm text-neutral-400 mb-2">
                  {auctionDetails.bidCount} bids so far
                </div>
                {bids.length === 0 ? (
                  <div className="py-6 text-center">
                    <p className="text-neutral-500 text-sm">
                      No bids yet. Be the first to bid!
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-neutral-800">
                    {bids.map((bid) => (
                      <li
                        key={bid.id}
                        className="py-3 flex justify-between items-center"
                      >
                        <div>
                          <div className="font-medium text-white">
                            {bid.bidder}
                            {bid.publicKey &&
                              publicKey &&
                              bid.publicKey.equals(publicKey) &&
                              " (You)"}
                          </div>
                          <div className="text-sm text-neutral-500">
                            {bid.time}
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

// // /app/slots/[id]/page.tsx

// "use client";
// import React, { useState } from "react";
// import {
//   ArrowLeft,
//   Users,
//   Clock,
//   DollarSign,
//   Bell,
//   Info,
//   Flame,
//   Calendar,
//   ListChecks,
//   ShieldCheck,
//   Eye,
//   Link as LinkIcon,
// } from "lucide-react";
// import Link from "next/link";

// const AuctionDetails = () => {
//   const [showBidForm, setShowBidForm] = useState(false);

//   // Mock auction data
//   const auction = {
//     id: 2,
//     creator: "CryptoMax",
//     creatorImg: "/api/placeholder/80/80",
//     title: "Crypto News Exclusive",
//     description:
//       "Feature your crypto project in my daily market update to 75k followers. This premium slot includes a dedicated post about your project with my personal analysis and thoughts. Your content will be featured at the top of my feed and will remain pinned for 24 hours. I typically see 10-15% engagement on these types of posts, which is significantly higher than industry average.",
//     basePrice: 500,
//     currentBid: 780,
//     bidCount: 12,
//     endsIn: "11h 32m",
//     followers: "75K",
//     engagement: "5.7%",
//     category: "crypto",
//     status: "ending-soon",
//     startDate: "2025-03-08",
//     auctionEnds: "2025-03-11",
//     contentDate: "2025-03-15",
//     contentTime: "12:00",
//     expectedEngagement: "6.2%",
//     maxRevisions: "3",
//     requirements:
//       "Please provide your project details, key messaging points, and any graphics you want included at least 24 hours before the scheduled post time.",
//     visibility: "nft-gated",
//     nftCollection: "Premium Members Collection",
//     nftCollectionSymbol: "PMC",
//     nftCollectionSize: 2500,
//     bids: [
//       { id: 1, bidder: "CoinLaunch", amount: 780, time: "2 hours ago" },
//       { id: 2, bidder: "BlockMatrix", amount: 760, time: "3 hours ago" },
//       { id: 3, bidder: "TokenVentures", amount: 720, time: "5 hours ago" },
//       { id: 4, bidder: "CryptoFund", amount: 700, time: "7 hours ago" },
//       { id: 5, bidder: "ChainInnovate", amount: 650, time: "10 hours ago" },
//       { id: 6, bidder: "DecentralFuture", amount: 600, time: "14 hours ago" },
//       { id: 7, bidder: "CoinTracker", amount: 550, time: "18 hours ago" },
//       { id: 8, bidder: "BlockSphere", amount: 525, time: "23 hours ago" },
//     ],
//   };

//   // Format date for display
//   const formatDate = (dateString: string) => {
//     return new Date(dateString).toLocaleDateString("en-US", {
//       weekday: "short",
//       month: "short",
//       day: "numeric",
//       year: "numeric",
//     });
//   };

//   // Check if user has required NFT (mock implementation)
//   const [hasRequiredNFT, setHasRequiredNFT] = useState(true);

//   return (
//     <div className="bg-black min-h-screen text-neutral-300">
//       {/* Header */}
//       <header className="bg-black border-b border-neutral-800">
//         <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
//           <div className="flex items-center">
//             <Link href="/slots">
//               <button className="mr-4 text-neutral-400 hover:text-blue-400 transition-colors">
//                 <ArrowLeft className="h-6 w-6" />
//               </button>
//             </Link>
//             <h1 className="text-2xl font-bold text-white">Auction Details</h1>
//           </div>
//         </div>
//       </header>

//       {/* Main Content */}
//       <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
//         <div className="lg:grid lg:grid-cols-3 lg:gap-8">
//           {/* Left Column - Auction Details */}
//           <div className="lg:col-span-2">
//             <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden mb-6 shadow-lg">
//               {/* Status Badge */}
//               <div className="flex">
//                 {auction.status === "ending-soon" && (
//                   <div className="bg-gradient-to-r from-red-500 to-red-600 text-white px-4 py-2 text-sm font-medium flex items-center justify-center">
//                     <Flame className="h-4 w-4 mr-2" />
//                     Ending Soon - {auction.endsIn} left
//                   </div>
//                 )}
//                 {auction.visibility === "nft-gated" && (
//                   <div className="bg-gradient-to-r from-purple-600 to-purple-700 text-white px-4 py-2 text-sm font-medium flex items-center justify-center ml-auto">
//                     <ShieldCheck className="h-4 w-4 mr-2" />
//                     NFT-Gated Auction
//                   </div>
//                 )}
//               </div>

//               {/* Auction Content */}
//               <div className="p-6">
//                 {/* Creator Info */}
//                 <div className="flex items-center mb-6">
//                   <img
//                     src={auction.creatorImg}
//                     alt={auction.creator}
//                     className="h-16 w-16 rounded-full border-2 border-blue-500"
//                   />
//                   <div className="ml-4">
//                     <h3 className="text-lg font-bold text-white">
//                       {auction.creator}
//                     </h3>
//                     <div className="flex items-center text-sm text-neutral-400 mt-1">
//                       <Users className="h-4 w-4 mr-1 text-blue-400" />
//                       <span>{auction.followers} followers</span>
//                       <span className="mx-2">•</span>
//                       <span>{auction.engagement} engagement</span>
//                     </div>
//                   </div>
//                 </div>

//                 {/* Auction Details */}
//                 <h2 className="text-2xl font-bold text-white mb-3">
//                   {auction.title}
//                 </h2>
//                 <p className="text-neutral-300 mb-6">{auction.description}</p>

//                 {/* Slot Details */}
//                 <div className="bg-neutral-950 p-5 rounded-xl mb-6 border border-neutral-800">
//                   <div className="flex items-center mb-4">
//                     <Calendar className="h-5 w-5 text-blue-400 mr-2" />
//                     <h3 className="text-lg font-semibold text-white">
//                       Content Slot Details
//                     </h3>
//                   </div>
//                   <div className="grid md:grid-cols-2 gap-4">
//                     <div className="bg-neutral-900 p-3 rounded-lg">
//                       <div className="text-sm text-neutral-400">Slot Date</div>
//                       <div className="text-base font-semibold text-white">
//                         {formatDate(auction.contentDate)}
//                       </div>
//                     </div>
//                     <div className="bg-neutral-900 p-3 rounded-lg">
//                       <div className="text-sm text-neutral-400">Slot Time</div>
//                       <div className="text-base font-semibold text-white">
//                         {auction.contentTime} UTC
//                       </div>
//                     </div>
//                     <div className="bg-neutral-900 p-3 rounded-lg">
//                       <div className="text-sm text-neutral-400">
//                         Expected Engagement
//                       </div>
//                       <div className="text-base font-semibold text-white">
//                         {auction.expectedEngagement}
//                       </div>
//                     </div>
//                     <div className="bg-neutral-900 p-3 rounded-lg">
//                       <div className="text-sm text-neutral-400">
//                         Revisions Included
//                       </div>
//                       <div className="text-base font-semibold text-white">
//                         {auction.maxRevisions === "unlimited"
//                           ? "Unlimited"
//                           : `${auction.maxRevisions} revisions`}
//                       </div>
//                     </div>
//                   </div>
//                 </div>

//                 {/* NFT Collection Details */}
//                 {auction.visibility === "nft-gated" && (
//                   <div className="bg-neutral-950 p-5 rounded-xl mb-6 border border-purple-900">
//                     <div className="flex items-center mb-4">
//                       <ShieldCheck className="h-5 w-5 text-purple-400 mr-2" />
//                       <h3 className="text-lg font-semibold text-white">
//                         NFT Requirement
//                       </h3>
//                     </div>
//                     <div className="bg-neutral-900 p-4 rounded-lg">
//                       <div className="flex flex-col md:flex-row md:items-center md:justify-between">
//                         <div className="mb-3 md:mb-0">
//                           <div className="text-base font-semibold text-white mb-1">
//                             {auction.nftCollection}
//                           </div>
//                           <div className="text-sm text-neutral-400">
//                             Symbol: {auction.nftCollectionSymbol} • Size:{" "}
//                             {auction.nftCollectionSize.toLocaleString()} items
//                           </div>
//                         </div>
//                         <div className="flex items-center">
//                           {hasRequiredNFT ? (
//                             <div className="bg-green-900/30 text-green-400 px-3 py-1 rounded-full text-xs font-medium flex items-center">
//                               <Eye className="h-3 w-3 mr-1" />
//                               You are eligible to bid
//                             </div>
//                           ) : (
//                             <div className="bg-red-900/30 text-red-400 px-3 py-1 rounded-full text-xs font-medium flex items-center">
//                               <Eye className="h-3 w-3 mr-1" />
//                               NFT required to bid
//                             </div>
//                           )}
//                         </div>
//                       </div>
//                     </div>
//                     <div className="mt-3 text-sm text-neutral-400 flex items-start">
//                       <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-purple-400" />
//                       <p>
//                         This auction is only available to users who own an NFT
//                         from the required collection.
//                         {!hasRequiredNFT && (
//                           <span className="ml-1">
//                             <a
//                               href="#"
//                               className="text-purple-400 hover:underline flex items-center mt-1"
//                             >
//                               <LinkIcon className="h-3 w-3 mr-1" />
//                               View NFT collection marketplace
//                             </a>
//                           </span>
//                         )}
//                       </p>
//                     </div>
//                   </div>
//                 )}

//                 {/* Key Details */}
//                 <div className="border-t border-neutral-800 pt-6 pb-2">
//                   <h3 className="text-lg font-semibold mb-4 text-white">
//                     Auction Details
//                   </h3>
//                   <div className="grid grid-cols-2 gap-4 mb-4">
//                     <div className="bg-neutral-800 p-4 rounded-xl">
//                       <div className="text-sm text-neutral-400">Base Price</div>
//                       <div className="text-lg font-bold text-white">
//                         ${auction.basePrice}
//                       </div>
//                     </div>
//                     <div className="bg-neutral-800 p-4 rounded-xl">
//                       <div className="text-sm text-neutral-400">
//                         Current Bid
//                       </div>
//                       <div className="text-lg font-bold text-blue-400">
//                         ${auction.currentBid}
//                       </div>
//                     </div>
//                     <div className="bg-neutral-800 p-4 rounded-xl">
//                       <div className="text-sm text-neutral-400">
//                         Auction Started
//                       </div>
//                       <div className="text-lg font-bold text-white">
//                         {formatDate(auction.startDate)}
//                       </div>
//                     </div>
//                     <div className="bg-neutral-800 p-4 rounded-xl">
//                       <div className="text-sm text-neutral-400">
//                         Auction Ends
//                       </div>
//                       <div className="text-lg font-bold text-white">
//                         {formatDate(auction.auctionEnds)}
//                       </div>
//                     </div>
//                   </div>
//                 </div>

//                 {/* Requirements */}
//                 <div className="border-t border-neutral-800 pt-6 pb-2">
//                   <h3 className="text-lg font-semibold mb-3 text-white">
//                     Content Requirements
//                   </h3>
//                   <div className="bg-neutral-800 p-4 rounded-xl">
//                     <p className="text-neutral-300">{auction.requirements}</p>
//                   </div>
//                 </div>

//                 {/* Terms and Conditions */}
//                 <div className="border-t border-neutral-800 pt-6">
//                   <h3 className="text-lg font-semibold mb-3 text-white">
//                     Terms and Conditions
//                   </h3>
//                   <div className="bg-neutral-800 p-4 rounded-xl">
//                     <ul className="space-y-2 text-neutral-300">
//                       <li className="flex items-start">
//                         <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
//                         Winning bidder will be notified immediately when the
//                         auction ends
//                       </li>
//                       <li className="flex items-start">
//                         <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
//                         Payment must be completed within 24 hours of auction end
//                       </li>
//                       <li className="flex items-start">
//                         <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
//                         Content must comply with platform guidelines and
//                         creator's standards
//                       </li>
//                       <li className="flex items-start">
//                         <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
//                         Creator will provide up to{" "}
//                         {auction.maxRevisions === "unlimited"
//                           ? "unlimited"
//                           : auction.maxRevisions}{" "}
//                         content revisions
//                       </li>
//                       <li className="flex items-start">
//                         <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
//                         All times are in UTC
//                       </li>
//                       {auction.visibility === "nft-gated" && (
//                         <li className="flex items-start">
//                           <span className="inline-block h-2 w-2 rounded-full bg-purple-500 mt-2 mr-2"></span>
//                           Only holders of the required NFT collection can
//                           participate in this auction
//                         </li>
//                       )}
//                     </ul>
//                   </div>
//                 </div>
//               </div>
//             </div>
//           </div>

//           {/* Right Column - Bidding and History */}
//           <div>
//             {/* Bid Now Card */}
//             <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden mb-6 shadow-lg">
//               <div className="p-6">
//                 <div className="flex justify-between items-center mb-4">
//                   <h3 className="text-lg font-bold text-white">Place a Bid</h3>
//                   <div className="flex items-center text-sm text-red-400">
//                     <Clock className="h-4 w-4 mr-1" />
//                     <span>{auction.endsIn} left</span>
//                   </div>
//                 </div>

//                 <div className="bg-neutral-800 rounded-xl p-4 mb-4 border border-neutral-700">
//                   <div className="flex justify-between">
//                     <div>
//                       <div className="text-sm text-neutral-400">
//                         Current Bid
//                       </div>
//                       <div className="text-xl font-bold text-white">
//                         ${auction.currentBid}
//                       </div>
//                     </div>
//                     <div>
//                       <div className="text-sm text-neutral-400">
//                         Next Min. Bid
//                       </div>
//                       <div className="text-xl font-bold text-blue-400">
//                         ${Math.ceil(auction.currentBid * 1.05)}
//                       </div>
//                     </div>
//                   </div>
//                 </div>

//                 {/* NFT Eligibility Notice */}
//                 {auction.visibility === "nft-gated" && !hasRequiredNFT ? (
//                   <div className="mb-4">
//                     <div className="bg-neutral-800 p-4 rounded-xl border border-purple-900">
//                       <div className="flex items-start">
//                         <ShieldCheck className="h-5 w-5 text-purple-400 mr-2 mt-0.5 flex-shrink-0" />
//                         <div>
//                           <p className="text-sm text-neutral-300 mb-2">
//                             You need to own an NFT from the{" "}
//                             <span className="text-purple-400 font-medium">
//                               {auction.nftCollection}
//                             </span>{" "}
//                             to participate in this auction.
//                           </p>
//                           <a
//                             href="#"
//                             className="text-purple-400 text-sm hover:underline flex items-center"
//                           >
//                             <LinkIcon className="h-3 w-3 mr-1" />
//                             Get access to this collection
//                           </a>
//                         </div>
//                       </div>
//                     </div>
//                   </div>
//                 ) : (
//                   <>
//                     <button
//                       onClick={() => setShowBidForm(!showBidForm)}
//                       className="w-full bg-blue-500 hover:bg-blue-600 text-white py-3 px-4 rounded-full font-medium flex items-center justify-center mb-4 transition-colors"
//                     >
//                       <DollarSign className="mr-1 h-5 w-5" />
//                       Place Bid
//                     </button>

//                     {showBidForm && (
//                       <div className="border-t border-neutral-800 pt-4">
//                         <div className="mb-4">
//                           <label
//                             htmlFor="bid-amount"
//                             className="block text-sm font-medium text-neutral-300 mb-1"
//                           >
//                             Your Bid Amount ($)
//                           </label>
//                           <div className="relative rounded-md">
//                             <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                               <span className="text-neutral-500 sm:text-sm">
//                                 $
//                               </span>
//                             </div>
//                             <input
//                               type="number"
//                               name="bid-amount"
//                               id="bid-amount"
//                               className="bg-neutral-800 border-neutral-700 focus:ring-blue-500 focus:border-blue-500 block w-full pl-7 pr-12 sm:text-sm rounded-md text-white"
//                               placeholder="0.00"
//                               defaultValue={Math.ceil(
//                                 auction.currentBid * 1.05
//                               )}
//                               min={Math.ceil(auction.currentBid * 1.05)}
//                             />
//                           </div>
//                         </div>

//                         <div className="flex justify-end">
//                           <button
//                             onClick={() => {
//                               alert("Bid placed successfully!");
//                               setShowBidForm(false);
//                             }}
//                             className="bg-blue-500 hover:bg-blue-600 py-2 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white transition-colors"
//                           >
//                             Confirm Bid
//                           </button>
//                         </div>
//                       </div>
//                     )}
//                   </>
//                 )}

//                 <div className="flex items-center text-sm text-neutral-400 mt-2">
//                   <Bell className="h-4 w-4 mr-1 text-blue-400" />
//                   <span>You'll be notified when you're outbid</span>
//                 </div>
//               </div>
//             </div>

//             {/* Content Slot Details Card */}
//             <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden mb-6 shadow-lg">
//               <div className="px-6 py-4 border-b border-neutral-800">
//                 <h3 className="text-lg font-bold text-white">Slot Summary</h3>
//               </div>
//               <div className="p-4">
//                 <ul className="space-y-3">
//                   <li className="flex items-start">
//                     <Calendar className="h-4 w-4 text-blue-400 mr-2 mt-0.5 flex-shrink-0" />
//                     <div>
//                       <div className="text-sm font-medium text-neutral-300">
//                         Content Date
//                       </div>
//                       <div className="text-xs text-neutral-400">
//                         {formatDate(auction.contentDate)} at{" "}
//                         {auction.contentTime}
//                       </div>
//                     </div>
//                   </li>
//                   <li className="flex items-start">
//                     <Users className="h-4 w-4 text-blue-400 mr-2 mt-0.5 flex-shrink-0" />
//                     <div>
//                       <div className="text-sm font-medium text-neutral-300">
//                         Audience Reach
//                       </div>
//                       <div className="text-xs text-neutral-400">
//                         {auction.followers} followers with{" "}
//                         {auction.expectedEngagement} expected engagement
//                       </div>
//                     </div>
//                   </li>
//                   <li className="flex items-start">
//                     <ListChecks className="h-4 w-4 text-blue-400 mr-2 mt-0.5 flex-shrink-0" />
//                     <div>
//                       <div className="text-sm font-medium text-neutral-300">
//                         Revisions
//                       </div>
//                       <div className="text-xs text-neutral-400">
//                         {auction.maxRevisions === "unlimited"
//                           ? "Unlimited revisions"
//                           : `${auction.maxRevisions} revisions included`}
//                       </div>
//                     </div>
//                   </li>
//                   {auction.visibility === "nft-gated" && (
//                     <li className="flex items-start">
//                       <ShieldCheck className="h-4 w-4 text-purple-400 mr-2 mt-0.5 flex-shrink-0" />
//                       <div>
//                         <div className="text-sm font-medium text-neutral-300">
//                           Access Requirement
//                         </div>
//                         <div className="text-xs text-neutral-400">
//                           NFT-gated ({auction.nftCollection})
//                         </div>
//                       </div>
//                     </li>
//                   )}
//                 </ul>
//               </div>
//             </div>

//             {/* Bid History */}
//             <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-lg">
//               <div className="px-6 py-4 border-b border-neutral-800">
//                 <h3 className="text-lg font-bold text-white">Bid History</h3>
//               </div>
//               <div className="px-6 py-2">
//                 <div className="text-sm text-neutral-400 mb-2">
//                   {auction.bidCount} bids so far
//                 </div>
//                 <ul className="divide-y divide-neutral-800">
//                   {auction.bids.map((bid) => (
//                     <li
//                       key={bid.id}
//                       className="py-3 flex justify-between items-center"
//                     >
//                       <div>
//                         <div className="font-medium text-white">
//                           {bid.bidder}
//                         </div>
//                         <div className="text-sm text-neutral-500">
//                           {bid.time}
//                         </div>
//                       </div>
//                       <div className="font-bold text-blue-400">
//                         ${bid.amount}
//                       </div>
//                     </li>
//                   ))}
//                 </ul>
//               </div>
//             </div>
//           </div>
//         </div>
//       </main>
//     </div>
//   );
// };

// export default AuctionDetails;
