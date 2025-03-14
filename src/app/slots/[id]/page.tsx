// /app/slots/[id]/page.tsx

"use client";
import React, { useState } from "react";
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
} from "lucide-react";
import Link from "next/link";

const AuctionDetails = () => {
  const [showBidForm, setShowBidForm] = useState(false);

  // Mock auction data
  const auction = {
    id: 2,
    creator: "CryptoMax",
    creatorImg: "/api/placeholder/80/80",
    title: "Crypto News Exclusive",
    description:
      "Feature your crypto project in my daily market update to 75k followers. This premium slot includes a dedicated post about your project with my personal analysis and thoughts. Your content will be featured at the top of my feed and will remain pinned for 24 hours. I typically see 10-15% engagement on these types of posts, which is significantly higher than industry average.",
    basePrice: 500,
    currentBid: 780,
    bidCount: 12,
    endsIn: "11h 32m",
    followers: "75K",
    engagement: "5.7%",
    category: "crypto",
    status: "ending-soon",
    startDate: "2025-03-08",
    auctionEnds: "2025-03-11",
    contentDate: "2025-03-15",
    contentTime: "12:00",
    expectedEngagement: "6.2%",
    maxRevisions: "3",
    requirements:
      "Please provide your project details, key messaging points, and any graphics you want included at least 24 hours before the scheduled post time.",
    visibility: "nft-gated",
    nftCollection: "Premium Members Collection",
    nftCollectionSymbol: "PMC",
    nftCollectionSize: 2500,
    bids: [
      { id: 1, bidder: "CoinLaunch", amount: 780, time: "2 hours ago" },
      { id: 2, bidder: "BlockMatrix", amount: 760, time: "3 hours ago" },
      { id: 3, bidder: "TokenVentures", amount: 720, time: "5 hours ago" },
      { id: 4, bidder: "CryptoFund", amount: 700, time: "7 hours ago" },
      { id: 5, bidder: "ChainInnovate", amount: 650, time: "10 hours ago" },
      { id: 6, bidder: "DecentralFuture", amount: 600, time: "14 hours ago" },
      { id: 7, bidder: "CoinTracker", amount: 550, time: "18 hours ago" },
      { id: 8, bidder: "BlockSphere", amount: 525, time: "23 hours ago" },
    ],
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

  // Check if user has required NFT (mock implementation)
  const [hasRequiredNFT, setHasRequiredNFT] = useState(true);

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
        <div className="lg:grid lg:grid-cols-3 lg:gap-8">
          {/* Left Column - Auction Details */}
          <div className="lg:col-span-2">
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden mb-6 shadow-lg">
              {/* Status Badge */}
              <div className="flex">
                {auction.status === "ending-soon" && (
                  <div className="bg-gradient-to-r from-red-500 to-red-600 text-white px-4 py-2 text-sm font-medium flex items-center justify-center">
                    <Flame className="h-4 w-4 mr-2" />
                    Ending Soon - {auction.endsIn} left
                  </div>
                )}
                {auction.visibility === "nft-gated" && (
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
                    src={auction.creatorImg}
                    alt={auction.creator}
                    className="h-16 w-16 rounded-full border-2 border-blue-500"
                  />
                  <div className="ml-4">
                    <h3 className="text-lg font-bold text-white">
                      {auction.creator}
                    </h3>
                    <div className="flex items-center text-sm text-neutral-400 mt-1">
                      <Users className="h-4 w-4 mr-1 text-blue-400" />
                      <span>{auction.followers} followers</span>
                      <span className="mx-2">•</span>
                      <span>{auction.engagement} engagement</span>
                    </div>
                  </div>
                </div>

                {/* Auction Details */}
                <h2 className="text-2xl font-bold text-white mb-3">
                  {auction.title}
                </h2>
                <p className="text-neutral-300 mb-6">{auction.description}</p>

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
                        {formatDate(auction.contentDate)}
                      </div>
                    </div>
                    <div className="bg-neutral-900 p-3 rounded-lg">
                      <div className="text-sm text-neutral-400">Slot Time</div>
                      <div className="text-base font-semibold text-white">
                        {auction.contentTime} UTC
                      </div>
                    </div>
                    <div className="bg-neutral-900 p-3 rounded-lg">
                      <div className="text-sm text-neutral-400">
                        Expected Engagement
                      </div>
                      <div className="text-base font-semibold text-white">
                        {auction.expectedEngagement}
                      </div>
                    </div>
                    <div className="bg-neutral-900 p-3 rounded-lg">
                      <div className="text-sm text-neutral-400">
                        Revisions Included
                      </div>
                      <div className="text-base font-semibold text-white">
                        {auction.maxRevisions === "unlimited"
                          ? "Unlimited"
                          : `${auction.maxRevisions} revisions`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* NFT Collection Details */}
                {auction.visibility === "nft-gated" && (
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
                            {auction.nftCollection}
                          </div>
                          <div className="text-sm text-neutral-400">
                            Symbol: {auction.nftCollectionSymbol} • Size:{" "}
                            {auction.nftCollectionSize.toLocaleString()} items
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
                        ${auction.basePrice}
                      </div>
                    </div>
                    <div className="bg-neutral-800 p-4 rounded-xl">
                      <div className="text-sm text-neutral-400">
                        Current Bid
                      </div>
                      <div className="text-lg font-bold text-blue-400">
                        ${auction.currentBid}
                      </div>
                    </div>
                    <div className="bg-neutral-800 p-4 rounded-xl">
                      <div className="text-sm text-neutral-400">
                        Auction Started
                      </div>
                      <div className="text-lg font-bold text-white">
                        {formatDate(auction.startDate)}
                      </div>
                    </div>
                    <div className="bg-neutral-800 p-4 rounded-xl">
                      <div className="text-sm text-neutral-400">
                        Auction Ends
                      </div>
                      <div className="text-lg font-bold text-white">
                        {formatDate(auction.auctionEnds)}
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
                    <p className="text-neutral-300">{auction.requirements}</p>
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
                        {auction.maxRevisions === "unlimited"
                          ? "unlimited"
                          : auction.maxRevisions}{" "}
                        content revisions
                      </li>
                      <li className="flex items-start">
                        <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
                        All times are in UTC
                      </li>
                      {auction.visibility === "nft-gated" && (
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
                    <span>{auction.endsIn} left</span>
                  </div>
                </div>

                <div className="bg-neutral-800 rounded-xl p-4 mb-4 border border-neutral-700">
                  <div className="flex justify-between">
                    <div>
                      <div className="text-sm text-neutral-400">
                        Current Bid
                      </div>
                      <div className="text-xl font-bold text-white">
                        ${auction.currentBid}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-neutral-400">
                        Next Min. Bid
                      </div>
                      <div className="text-xl font-bold text-blue-400">
                        ${Math.ceil(auction.currentBid * 1.05)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* NFT Eligibility Notice */}
                {auction.visibility === "nft-gated" && !hasRequiredNFT ? (
                  <div className="mb-4">
                    <div className="bg-neutral-800 p-4 rounded-xl border border-purple-900">
                      <div className="flex items-start">
                        <ShieldCheck className="h-5 w-5 text-purple-400 mr-2 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm text-neutral-300 mb-2">
                            You need to own an NFT from the{" "}
                            <span className="text-purple-400 font-medium">
                              {auction.nftCollection}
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
                      className="w-full bg-blue-500 hover:bg-blue-600 text-white py-3 px-4 rounded-full font-medium flex items-center justify-center mb-4 transition-colors"
                    >
                      <DollarSign className="mr-1 h-5 w-5" />
                      Place Bid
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
                              defaultValue={Math.ceil(
                                auction.currentBid * 1.05
                              )}
                              min={Math.ceil(auction.currentBid * 1.05)}
                            />
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            onClick={() => {
                              alert("Bid placed successfully!");
                              setShowBidForm(false);
                            }}
                            className="bg-blue-500 hover:bg-blue-600 py-2 px-4 border border-transparent rounded-full shadow-sm text-sm font-medium text-white transition-colors"
                          >
                            Confirm Bid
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
                        {formatDate(auction.contentDate)} at{" "}
                        {auction.contentTime}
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
                        {auction.followers} followers with{" "}
                        {auction.expectedEngagement} expected engagement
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
                        {auction.maxRevisions === "unlimited"
                          ? "Unlimited revisions"
                          : `${auction.maxRevisions} revisions included`}
                      </div>
                    </div>
                  </li>
                  {auction.visibility === "nft-gated" && (
                    <li className="flex items-start">
                      <ShieldCheck className="h-4 w-4 text-purple-400 mr-2 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="text-sm font-medium text-neutral-300">
                          Access Requirement
                        </div>
                        <div className="text-xs text-neutral-400">
                          NFT-gated ({auction.nftCollection})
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
                  {auction.bidCount} bids so far
                </div>
                <ul className="divide-y divide-neutral-800">
                  {auction.bids.map((bid) => (
                    <li
                      key={bid.id}
                      className="py-3 flex justify-between items-center"
                    >
                      <div>
                        <div className="font-medium text-white">
                          {bid.bidder}
                        </div>
                        <div className="text-sm text-neutral-500">
                          {bid.time}
                        </div>
                      </div>
                      <div className="font-bold text-blue-400">
                        ${bid.amount}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AuctionDetails;
