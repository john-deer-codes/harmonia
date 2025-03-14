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
} from "lucide-react";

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
    startDate: "2024-03-08",
    auctionEnds: "2024-03-11",
    contentDate: "2024-03-15",
    requirements:
      "Please provide your project details, key messaging points, and any graphics you want included at least 24 hours before the scheduled post time.",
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

  return (
    <div className="bg-black min-h-screen text-neutral-300">
      {/* Header */}
      <header className="bg-black border-b border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center">
            <button className="mr-4 text-neutral-400 hover:text-blue-400 transition-colors">
              <ArrowLeft className="h-6 w-6" />
            </button>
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
              {auction.status === "ending-soon" && (
                <div className="bg-gradient-to-r from-red-500 to-red-600 text-white px-4 py-2 text-sm font-medium flex items-center justify-center">
                  <Flame className="h-4 w-4 mr-2" />
                  Ending Soon - {auction.endsIn} left
                </div>
              )}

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

                {/* Key Details */}
                <div className="border-t border-neutral-800 pt-6 pb-2">
                  <h3 className="text-lg font-semibold mb-4 text-white">
                    Key Details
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
                        Bidding Ends
                      </div>
                      <div className="text-lg font-bold text-white">
                        {auction.auctionEnds}
                      </div>
                    </div>
                    <div className="bg-neutral-800 p-4 rounded-xl">
                      <div className="text-sm text-neutral-400">
                        Content Date
                      </div>
                      <div className="text-lg font-bold text-white">
                        {auction.contentDate}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Requirements */}
                <div className="border-t border-neutral-800 pt-6 pb-2">
                  <h3 className="text-lg font-semibold mb-3 text-white">
                    Requirements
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
                        Creator reserves the right to request revisions or
                        refuse inappropriate content
                      </li>
                      <li className="flex items-start">
                        <span className="inline-block h-2 w-2 rounded-full bg-blue-400 mt-2 mr-2"></span>
                        All times are in UTC
                      </li>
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
                          <span className="text-neutral-500 sm:text-sm">$</span>
                        </div>
                        <input
                          type="number"
                          name="bid-amount"
                          id="bid-amount"
                          className="bg-neutral-800 border-neutral-700 focus:ring-blue-500 focus:border-blue-500 block w-full pl-7 pr-12 sm:text-sm rounded-md text-white"
                          placeholder="0.00"
                          defaultValue={Math.ceil(auction.currentBid * 1.05)}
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

                <div className="flex items-center text-sm text-neutral-400 mt-2">
                  <Bell className="h-4 w-4 mr-1 text-blue-400" />
                  <span>You'll be notified when you're outbid</span>
                </div>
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
