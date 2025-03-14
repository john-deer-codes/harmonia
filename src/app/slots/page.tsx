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
} from "lucide-react";
import Link from "next/link";

// Define types for our domain model
type AuctionStatus = "active" | "ending-soon";
type AuctionCategory = "tech" | "crypto" | "food" | "fashion";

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
}

type TabType = "all" | "ending-soon" | AuctionCategory;

const PremiumSlotMarketplace: React.FC = () => {
  const [selectedTab, setSelectedTab] = useState<TabType>("all");
  const [showBidModal, setShowBidModal] = useState<boolean>(false);
  const [selectedAuction, setSelectedAuction] = useState<Auction | null>(null);

  // Mock auction data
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
    },
  ];

  // Filter auctions based on selected tab
  const filteredAuctions = auctions.filter((auction) => {
    if (selectedTab === "all") return true;
    if (selectedTab === "ending-soon") return auction.status === "ending-soon";
    return auction.category === selectedTab;
  });

  const openBidModal = (auction: Auction): void => {
    setSelectedAuction(auction);
    setShowBidModal(true);
  };

  return (
    <div className="bg-black min-h-screen text-white">
      {/* Header */}
      <header className="bg-black border-b border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 flex justify-between items-center">
          <h1 className="text-3xl font-bold text-white">
            Premium Slot Marketplace
          </h1>
          <button className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-full font-medium flex items-center transition-colors">
            <Zap className="mr-2 h-5 w-5" />
            Create Auction
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="border-b border-neutral-800 mb-6">
          <nav className="flex space-x-8">
            <button
              onClick={() => setSelectedTab("all")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "all"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              All Slots
            </button>
            <button
              onClick={() => setSelectedTab("ending-soon")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "ending-soon"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              Ending Soon
            </button>
            <button
              onClick={() => setSelectedTab("tech")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "tech"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              Tech
            </button>
            <button
              onClick={() => setSelectedTab("crypto")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "crypto"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              Crypto
            </button>
            <button
              onClick={() => setSelectedTab("food")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "food"
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-700"
              }`}
            >
              Food
            </button>
            <button
              onClick={() => setSelectedTab("fashion")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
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
          {filteredAuctions.map((auction, index) => (
            <Link href={`/slots/${index}`}>
              <div
                key={auction.id}
                className="bg-neutral-900 rounded-xl border border-neutral-800 overflow-hidden shadow-md hover:border-neutral-700 transition-all"
              >
                {/* Status Badge */}
                {auction.status === "ending-soon" && (
                  <div className="bg-red-500 text-white px-3 py-1 text-xs font-medium text-center">
                    Ending Soon
                  </div>
                )}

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
                  <button
                    onClick={() => openBidModal(auction)}
                    className="w-full bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-full font-medium flex items-center justify-center transition-colors"
                  >
                    <DollarSign className="mr-1 h-5 w-5" />
                    Place Bid
                  </button>
                </div>
              </div>
            </Link>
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
