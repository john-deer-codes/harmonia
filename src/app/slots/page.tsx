// /app/slots/page.tsx

"use client";
import React, { useState } from "react";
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
} from "lucide-react";
import Link from "next/link";

// Define types for our domain model
type AuctionStatus = "active" | "ending-soon";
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
  id: number;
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
}

type TabType = "all" | "ending-soon" | AuctionCategory | "nft-gated";

const PremiumSlotMarketplace: React.FC = () => {
  const [selectedTab, setSelectedTab] = useState<TabType>("all");
  const [showBidModal, setShowBidModal] = useState<boolean>(false);
  const [selectedAuction, setSelectedAuction] = useState<Auction | null>(null);

  // Mock auction data with new fields
  const auctions: Auction[] = [
    {
      id: 1,
      creator: "AliceTweets",
      creatorImg: "/api/placeholder/50/50",
      title: "Morning Premium Slot",
      description:
        "Reach my 50k followers with your content in the prime morning spot.",
      basePrice: 250,
      currentBid: 320,
      bidCount: 8,
      endsIn: "23h 14m",
      followers: "50K",
      engagement: "4.2%",
      category: "tech",
      status: "active",
      slotDate: "2025-03-25",
      slotTime: "08:00",
      expectedEngagement: "4.5%",
      maxRevisions: "2",
      visibility: "public",
    },
    {
      id: 2,
      creator: "CryptoMax",
      creatorImg: "/api/placeholder/50/50",
      title: "Crypto News Exclusive",
      description:
        "Feature your crypto project in my daily market update to 75k followers.",
      basePrice: 500,
      currentBid: 780,
      bidCount: 12,
      endsIn: "11h 32m",
      followers: "75K",
      engagement: "5.7%",
      category: "crypto",
      status: "ending-soon",
      slotDate: "2025-03-22",
      slotTime: "12:00",
      expectedEngagement: "5.8%",
      maxRevisions: "3",
      visibility: "nft-gated",
      nftCollection: "Premium Members Collection",
    },
    {
      id: 3,
      creator: "FoodieFinds",
      creatorImg: "/api/placeholder/50/50",
      title: "Weekend Food Feature",
      description: "Showcase your food product in my weekend special post.",
      basePrice: 180,
      currentBid: 270,
      bidCount: 6,
      endsIn: "34h 08m",
      followers: "33K",
      engagement: "6.1%",
      category: "food",
      status: "active",
      slotDate: "2025-03-29",
      slotTime: "10:00",
      expectedEngagement: "6.3%",
      maxRevisions: "1",
      visibility: "public",
    },
    {
      id: 4,
      creator: "TechReviewer",
      creatorImg: "/api/placeholder/50/50",
      title: "Product Review Slot",
      description: "Get your tech product reviewed in my weekly spotlight.",
      basePrice: 400,
      currentBid: 650,
      bidCount: 15,
      endsIn: "8h 44m",
      followers: "92K",
      engagement: "3.8%",
      category: "tech",
      status: "ending-soon",
      slotDate: "2025-03-24",
      slotTime: "15:00",
      expectedEngagement: "4.0%",
      maxRevisions: "5",
      visibility: "public",
    },
    {
      id: 5,
      creator: "FashionForward",
      creatorImg: "/api/placeholder/50/50",
      title: "Fashion Highlight Post",
      description: "Feature your fashion brand in my trending styles post.",
      basePrice: 320,
      currentBid: 450,
      bidCount: 9,
      endsIn: "47h 20m",
      followers: "68K",
      engagement: "5.3%",
      category: "fashion",
      status: "active",
      slotDate: "2025-04-02",
      slotTime: "14:00",
      expectedEngagement: "5.5%",
      maxRevisions: "unlimited",
      visibility: "nft-gated",
      nftCollection: "VIP Pass Collection",
    },
  ];

  // Filter auctions based on selected tab
  const filteredAuctions = auctions.filter((auction) => {
    if (selectedTab === "all") return true;
    if (selectedTab === "ending-soon") return auction.status === "ending-soon";
    if (selectedTab === "nft-gated") return auction.visibility === "nft-gated";
    return auction.category === (selectedTab as AuctionCategory);
  });

  const openBidModal = (auction: Auction): void => {
    setSelectedAuction(auction);
    setShowBidModal(true);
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

        {/* Auction Grid */}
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
                      <div className="text-xs text-neutral-400">Base Price</div>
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
                    ${selectedAuction.currentBid}
                  </span>
                </div>
                <div className="flex justify-between text-sm mb-4">
                  <span className="text-neutral-400">Minimum Bid</span>
                  <span className="font-bold text-white">
                    ${Math.floor(selectedAuction.currentBid * 1.05)}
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
                    defaultValue={Math.floor(selectedAuction.currentBid * 1.05)}
                  />
                </div>
              </div>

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
                  onClick={() => {
                    alert(`Bid placed on ${selectedAuction.title}!`);
                    setShowBidModal(false);
                  }}
                  className="inline-flex items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black"
                >
                  Confirm Bid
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
