"use client";
import React, { useState } from "react";
import {
  ArrowLeft,
  Users,
  Clock,
  Award,
  ChevronUp,
  DollarSign,
  ChevronDown,
  Bell,
  Info,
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
    <div className="bg-gray-50 min-h-screen">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center">
            <button className="mr-4 text-gray-500 hover:text-gray-700">
              <ArrowLeft className="h-6 w-6" />
            </button>
            <h1 className="text-2xl font-bold text-gray-900">
              Auction Details
            </h1>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="lg:grid lg:grid-cols-3 lg:gap-8">
          {/* Left Column - Auction Details */}
          <div className="lg:col-span-2">
            <div className="bg-white shadow rounded-lg overflow-hidden mb-6">
              {/* Status Badge */}
              {auction.status === "ending-soon" && (
                <div className="bg-red-500 text-white px-3 py-1 text-xs font-medium text-center">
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
                    className="h-16 w-16 rounded-full"
                  />
                  <div className="ml-4">
                    <h3 className="text-lg font-bold text-gray-900">
                      {auction.creator}
                    </h3>
                    <div className="flex items-center text-sm text-gray-500 mt-1">
                      <Users className="h-4 w-4 mr-1" />
                      <span>{auction.followers} followers</span>
                      <span className="mx-2">•</span>
                      <span>{auction.engagement} engagement</span>
                    </div>
                  </div>
                </div>

                {/* Auction Details */}
                <h2 className="text-2xl font-bold text-gray-900 mb-3">
                  {auction.title}
                </h2>
                <p className="text-gray-700 mb-6">{auction.description}</p>

                {/* Key Details */}
                <div className="border-t border-gray-200 pt-6 pb-2">
                  <h3 className="text-lg font-semibold mb-4">Key Details</h3>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <div className="text-sm text-gray-500">Base Price</div>
                      <div className="text-lg font-bold">
                        ${auction.basePrice}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-500">Current Bid</div>
                      <div className="text-lg font-bold text-green-600">
                        ${auction.currentBid}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-500">Bidding Ends</div>
                      <div className="text-lg font-bold">
                        {auction.auctionEnds}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-500">Content Date</div>
                      <div className="text-lg font-bold">
                        {auction.contentDate}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Requirements */}
                <div className="border-t border-gray-200 pt-6 pb-2">
                  <h3 className="text-lg font-semibold mb-3">Requirements</h3>
                  <p className="text-gray-700">{auction.requirements}</p>
                </div>

                {/* Terms and Conditions */}
                <div className="border-t border-gray-200 pt-6">
                  <h3 className="text-lg font-semibold mb-3">
                    Terms and Conditions
                  </h3>
                  <ul className="list-disc pl-5 text-gray-700 space-y-2">
                    <li>
                      Winning bidder will be notified immediately when the
                      auction ends
                    </li>
                    <li>
                      Payment must be completed within 24 hours of auction end
                    </li>
                    <li>
                      Content must comply with platform guidelines and creator's
                      standards
                    </li>
                    <li>
                      Creator reserves the right to request revisions or refuse
                      inappropriate content
                    </li>
                    <li>All times are in UTC</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Bidding and History */}
          <div>
            {/* Bid Now Card */}
            <div className="bg-white shadow rounded-lg overflow-hidden mb-6">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold">Place a Bid</h3>
                  <div className="flex items-center text-sm text-red-600">
                    <Clock className="h-4 w-4 mr-1" />
                    <span>{auction.endsIn} left</span>
                  </div>
                </div>

                <div className="bg-blue-50 rounded-md p-4 mb-4">
                  <div className="flex justify-between">
                    <div>
                      <div className="text-sm text-gray-600">Current Bid</div>
                      <div className="text-xl font-bold">
                        ${auction.currentBid}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Next Min. Bid</div>
                      <div className="text-xl font-bold">
                        ${Math.ceil(auction.currentBid * 1.05)}
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setShowBidForm(!showBidForm)}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-md font-medium flex items-center justify-center mb-4"
                >
                  <DollarSign className="mr-1 h-5 w-5" />
                  Place Bid
                </button>

                {showBidForm && (
                  <div className="border-t border-gray-200 pt-4">
                    <div className="mb-4">
                      <label
                        htmlFor="bid-amount"
                        className="block text-sm font-medium text-gray-700 mb-1"
                      >
                        Your Bid Amount ($)
                      </label>
                      <div className="relative rounded-md">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <span className="text-gray-500 sm:text-sm">$</span>
                        </div>
                        <input
                          type="number"
                          name="bid-amount"
                          id="bid-amount"
                          className="focus:ring-blue-500 focus:border-blue-500 block w-full pl-7 pr-12 sm:text-sm border-gray-300 rounded-md"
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
                        className="bg-blue-600 hover:bg-blue-700 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white"
                      >
                        Confirm Bid
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center text-sm text-gray-500 mt-2">
                  <Bell className="h-4 w-4 mr-1" />
                  <span>You'll be notified when you're outbid</span>
                </div>
              </div>
            </div>

            {/* Bid History */}
            <div className="bg-white shadow rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-bold">Bid History</h3>
              </div>
              <div className="px-6 py-2">
                <div className="text-sm text-gray-500 mb-2">
                  {auction.bidCount} bids so far
                </div>
                <ul className="divide-y divide-gray-200">
                  {auction.bids.map((bid) => (
                    <li
                      key={bid.id}
                      className="py-3 flex justify-between items-center"
                    >
                      <div>
                        <div className="font-medium">{bid.bidder}</div>
                        <div className="text-sm text-gray-500">{bid.time}</div>
                      </div>
                      <div className="font-bold">${bid.amount}</div>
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
