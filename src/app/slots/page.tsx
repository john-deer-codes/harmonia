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
} from "lucide-react";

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
    <div className="bg-gray-50 min-h-screen">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-900">
            Premium Slot Marketplace
          </h1>
          <button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md font-medium flex items-center">
            <Zap className="mr-2 h-5 w-5" />
            Create Auction
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="border-b border-gray-200 mb-6">
          <nav className="flex space-x-8">
            <button
              onClick={() => setSelectedTab("all")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "all"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              All Slots
            </button>
            <button
              onClick={() => setSelectedTab("ending-soon")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "ending-soon"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              Ending Soon
            </button>
            <button
              onClick={() => setSelectedTab("tech")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "tech"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              Tech
            </button>
            <button
              onClick={() => setSelectedTab("crypto")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "crypto"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              Crypto
            </button>
            <button
              onClick={() => setSelectedTab("food")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "food"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              Food
            </button>
            <button
              onClick={() => setSelectedTab("fashion")}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                selectedTab === "fashion"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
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
              className="bg-white rounded-lg shadow overflow-hidden"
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
                    className="h-10 w-10 rounded-full"
                  />
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-gray-900">
                      {auction.creator}
                    </h3>
                    <div className="flex items-center text-xs text-gray-500">
                      <Users className="h-3 w-3 mr-1" />
                      <span>{auction.followers} followers</span>
                      <span className="mx-1">•</span>
                      <span>{auction.engagement} engagement</span>
                    </div>
                  </div>
                </div>

                {/* Auction Details */}
                <h2 className="text-xl font-bold text-gray-900 mb-2">
                  {auction.title}
                </h2>
                <p className="text-gray-600 text-sm mb-4">
                  {auction.description}
                </p>

                {/* Stats */}
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <div className="text-xs text-gray-500">Base Price</div>
                    <div className="text-lg font-bold">
                      ${auction.basePrice}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500">Current Bid</div>
                    <div className="text-lg font-bold text-green-600">
                      ${auction.currentBid}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500">Bids</div>
                    <div className="text-lg font-bold">{auction.bidCount}</div>
                  </div>
                </div>

                {/* Timer */}
                <div className="flex items-center text-sm text-gray-500 mb-5">
                  <Clock className="h-4 w-4 mr-1" />
                  <span>Ends in {auction.endsIn}</span>
                </div>

                {/* Action Button */}
                <button
                  onClick={() => openBidModal(auction)}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-md font-medium flex items-center justify-center"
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
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="flex justify-between items-center border-b p-4">
              <h3 className="text-lg font-bold">Place Bid</h3>
              <button
                onClick={() => setShowBidModal(false)}
                className="text-gray-400 hover:text-gray-500"
              >
                <svg
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            <div className="p-6">
              <div className="flex items-center mb-6">
                <img
                  src={selectedAuction.creatorImg}
                  alt={selectedAuction.creator}
                  className="h-12 w-12 rounded-full"
                />
                <div className="ml-4">
                  <h3 className="font-bold">{selectedAuction.title}</h3>
                  <p className="text-sm text-gray-500">
                    by {selectedAuction.creator}
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-500">Current Highest Bid</span>
                  <span className="font-bold">
                    ${selectedAuction.currentBid}
                  </span>
                </div>
                <div className="flex justify-between text-sm mb-4">
                  <span className="text-gray-500">Minimum Bid</span>
                  <span className="font-bold">
                    ${Math.floor(selectedAuction.currentBid * 1.05)}
                  </span>
                </div>
              </div>

              <div className="mb-6">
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
                    defaultValue={Math.floor(selectedAuction.currentBid * 1.05)}
                  />
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-md mb-6">
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    <Bell className="h-5 w-5 text-blue-500" />
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-gray-900">
                      Bid Notifications
                    </h3>
                    <p className="text-xs text-gray-500">
                      You'll be notified when you're outbid or when the auction
                      ends.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => setShowBidModal(false)}
                  className="mr-3 bg-white py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    alert(`Bid placed on ${selectedAuction.title}!`);
                    setShowBidModal(false);
                  }}
                  className="bg-blue-600 hover:bg-blue-700 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white"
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
