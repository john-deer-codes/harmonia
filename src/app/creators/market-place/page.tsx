// app/creators/marketplace/page.tsx
"use client";

import { useState, useEffect } from "react";
import {
  ChevronUp,
  ChevronDown,
  Search,
  Filter,
  TrendingUp,
  DollarSign,
  Users,
  Clock,
  BarChart2,
  Heart,
  MessageCircle,
  Repeat,
} from "lucide-react";

// Types
interface Creator {
  id: string;
  name: string;
  handle: string;
  profileImageUrl: string;
  attentionScore: number;
  engagementRate: number;
  followers: number;
  avgLikes: number;
  avgRetweets: number;
  avgReplies: number;
  postFrequency: number; // posts per week
  growthRate: number; // percentage
  tokenPrice: number; // in USDC
  marketCap: number; // in USDC
  volume24h: number; // in USDC
  categories: string[];
  verified: boolean;
}

// Dummy data for demonstration
const dummyCreators: Creator[] = [
  {
    id: "1",
    name: "Alex Chen",
    handle: "techinfluencer",
    profileImageUrl: "https://randomuser.me/api/portraits/men/1.jpg",
    attentionScore: 87,
    engagementRate: 4.2,
    followers: 124500,
    avgLikes: 1200,
    avgRetweets: 350,
    avgReplies: 75,
    postFrequency: 14,
    growthRate: 2.4,
    tokenPrice: 3.45,
    marketCap: 428625,
    volume24h: 23500,
    categories: ["Tech", "Crypto", "Startups"],
    verified: true,
  },
  {
    id: "2",
    name: "Sarah Johnson",
    handle: "sarahcreates",
    profileImageUrl: "https://randomuser.me/api/portraits/women/2.jpg",
    attentionScore: 92,
    engagementRate: 5.8,
    followers: 78300,
    avgLikes: 3200,
    avgRetweets: 820,
    avgReplies: 210,
    postFrequency: 8,
    growthRate: 4.7,
    tokenPrice: 5.78,
    marketCap: 452594,
    volume24h: 35280,
    categories: ["Design", "Art", "NFTs"],
    verified: true,
  },
  {
    id: "3",
    name: "Marcus Taylor",
    handle: "cryptoanalyst",
    profileImageUrl: "https://randomuser.me/api/portraits/men/3.jpg",
    attentionScore: 76,
    engagementRate: 3.5,
    followers: 215000,
    avgLikes: 980,
    avgRetweets: 420,
    avgReplies: 65,
    postFrequency: 18,
    growthRate: 1.2,
    tokenPrice: 2.34,
    marketCap: 502100,
    volume24h: 41250,
    categories: ["Crypto", "Finance", "Trading"],
    verified: false,
  },
  {
    id: "4",
    name: "Priya Mehta",
    handle: "priyacodes",
    profileImageUrl: "https://randomuser.me/api/portraits/women/4.jpg",
    attentionScore: 88,
    engagementRate: 6.7,
    followers: 42800,
    avgLikes: 1850,
    avgRetweets: 560,
    avgReplies: 230,
    postFrequency: 7,
    growthRate: 8.9,
    tokenPrice: 4.22,
    marketCap: 180616,
    volume24h: 18900,
    categories: ["Programming", "Web3", "Education"],
    verified: true,
  },
  {
    id: "5",
    name: "James Wilson",
    handle: "marketingpro",
    profileImageUrl: "https://randomuser.me/api/portraits/men/5.jpg",
    attentionScore: 79,
    engagementRate: 2.9,
    followers: 98700,
    avgLikes: 540,
    avgRetweets: 190,
    avgReplies: 45,
    postFrequency: 11,
    growthRate: -0.8,
    tokenPrice: 1.98,
    marketCap: 195426,
    volume24h: 8750,
    categories: ["Marketing", "Business", "Startups"],
    verified: false,
  },
  {
    id: "6",
    name: "Elena Rodriguez",
    handle: "elenawrites",
    profileImageUrl: "https://randomuser.me/api/portraits/women/6.jpg",
    attentionScore: 94,
    engagementRate: 7.2,
    followers: 67500,
    avgLikes: 4100,
    avgRetweets: 1200,
    avgReplies: 315,
    postFrequency: 5,
    growthRate: 10.3,
    tokenPrice: 8.45,
    marketCap: 570375,
    volume24h: 62400,
    categories: ["Writing", "Books", "Culture"],
    verified: true,
  },
];

// Filter categories
const categories = [
  "All",
  "Tech",
  "Crypto",
  "Finance",
  "Marketing",
  "Design",
  "Art",
  "Writing",
  "Education",
  "Business",
  "NFTs",
  "Web3",
];

export default function CreatorMarketplace() {
  // State
  const [creators, setCreators] = useState<Creator[]>(dummyCreators);
  const [filteredCreators, setFilteredCreators] =
    useState<Creator[]>(dummyCreators);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortConfig, setSortConfig] = useState<{
    key: keyof Creator;
    direction: "ascending" | "descending";
  }>({
    key: "attentionScore",
    direction: "descending",
  });
  const [minFollowers, setMinFollowers] = useState(0);
  const [minEngagement, setMinEngagement] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  // Effect for filtering and sorting
  useEffect(() => {
    let result = [...creators];

    // Apply search filter
    if (searchQuery) {
      result = result.filter(
        (creator) =>
          creator.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          creator.handle.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Apply category filter
    if (selectedCategory !== "All") {
      result = result.filter((creator) =>
        creator.categories.includes(selectedCategory)
      );
    }

    // Apply numeric filters
    result = result.filter(
      (creator) =>
        creator.followers >= minFollowers &&
        creator.engagementRate >= minEngagement
    );

    // Apply sorting
    result.sort((a, b) => {
      if (a[sortConfig.key] < b[sortConfig.key]) {
        return sortConfig.direction === "ascending" ? -1 : 1;
      }
      if (a[sortConfig.key] > b[sortConfig.key]) {
        return sortConfig.direction === "ascending" ? 1 : -1;
      }
      return 0;
    });

    setFilteredCreators(result);
  }, [
    creators,
    searchQuery,
    selectedCategory,
    sortConfig,
    minFollowers,
    minEngagement,
  ]);

  // Sort request handler
  const requestSort = (key: keyof Creator) => {
    let direction: "ascending" | "descending" = "ascending";
    if (sortConfig.key === key && sortConfig.direction === "ascending") {
      direction = "descending";
    }
    setSortConfig({ key, direction });
  };

  // Format numbers for display
  const formatNumber = (num: number) => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + "M";
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + "K";
    }
    return num.toString();
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-2">Creator Attention Marketplace</h1>
      <p className="text-gray-600 mb-6">
        Discover and invest in creator attention capital
      </p>

      {/* Search and filters */}
      <div className="mb-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
          <div className="relative w-full md:w-96">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              placeholder="Search by name or handle"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center px-4 py-2 border border-gray-300 rounded-md bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <Filter className="h-5 w-5 mr-2" />
            {showFilters ? "Hide Filters" : "Show Filters"}
          </button>
        </div>

        {/* Advanced filters */}
        {showFilters && (
          <div className="bg-gray-50 p-4 rounded-md mb-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Min Followers
                </label>
                <input
                  type="range"
                  min="0"
                  max="300000"
                  step="1000"
                  value={minFollowers}
                  onChange={(e) => setMinFollowers(Number(e.target.value))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                />
                <div className="text-sm text-gray-500 mt-1">
                  {formatNumber(minFollowers)}+ followers
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Min Engagement Rate
                </label>
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="0.1"
                  value={minEngagement}
                  onChange={(e) => setMinEngagement(Number(e.target.value))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                />
                <div className="text-sm text-gray-500 mt-1">
                  {minEngagement}%+ engagement
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Creators listing */}
      <div className="overflow-x-auto bg-white rounded-lg shadow">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Creator
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => requestSort("attentionScore")}
              >
                <div className="flex items-center">
                  Attention Score
                  {sortConfig.key === "attentionScore" &&
                    (sortConfig.direction === "ascending" ? (
                      <ChevronUp className="ml-1 h-4 w-4" />
                    ) : (
                      <ChevronDown className="ml-1 h-4 w-4" />
                    ))}
                </div>
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => requestSort("engagementRate")}
              >
                <div className="flex items-center">
                  Engagement Rate
                  {sortConfig.key === "engagementRate" &&
                    (sortConfig.direction === "ascending" ? (
                      <ChevronUp className="ml-1 h-4 w-4" />
                    ) : (
                      <ChevronDown className="ml-1 h-4 w-4" />
                    ))}
                </div>
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => requestSort("followers")}
              >
                <div className="flex items-center">
                  Followers
                  {sortConfig.key === "followers" &&
                    (sortConfig.direction === "ascending" ? (
                      <ChevronUp className="ml-1 h-4 w-4" />
                    ) : (
                      <ChevronDown className="ml-1 h-4 w-4" />
                    ))}
                </div>
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => requestSort("growthRate")}
              >
                <div className="flex items-center">
                  Growth Rate
                  {sortConfig.key === "growthRate" &&
                    (sortConfig.direction === "ascending" ? (
                      <ChevronUp className="ml-1 h-4 w-4" />
                    ) : (
                      <ChevronDown className="ml-1 h-4 w-4" />
                    ))}
                </div>
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => requestSort("tokenPrice")}
              >
                <div className="flex items-center">
                  Token Price
                  {sortConfig.key === "tokenPrice" &&
                    (sortConfig.direction === "ascending" ? (
                      <ChevronUp className="ml-1 h-4 w-4" />
                    ) : (
                      <ChevronDown className="ml-1 h-4 w-4" />
                    ))}
                </div>
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => requestSort("volume24h")}
              >
                <div className="flex items-center">
                  24h Volume
                  {sortConfig.key === "volume24h" &&
                    (sortConfig.direction === "ascending" ? (
                      <ChevronUp className="ml-1 h-4 w-4" />
                    ) : (
                      <ChevronDown className="ml-1 h-4 w-4" />
                    ))}
                </div>
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Action
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredCreators.map((creator) => (
              <tr key={creator.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 h-10 w-10">
                      <img
                        className="h-10 w-10 rounded-full"
                        src={creator.profileImageUrl}
                        alt={creator.name}
                      />
                    </div>
                    <div className="ml-4">
                      <div className="flex items-center">
                        <div className="text-sm font-medium text-gray-900">
                          {creator.name}
                        </div>
                        {creator.verified && (
                          <svg
                            className="ml-1 h-5 w-5 text-blue-500"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                              clipRule="evenodd"
                            />
                          </svg>
                        )}
                      </div>
                      <div className="text-sm text-gray-500">
                        @{creator.handle}
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {creator.categories.map((category) => (
                          <span
                            key={category}
                            className="inline-block px-2 py-0.5 text-xs font-medium bg-blue-100 text-blue-800 rounded"
                          >
                            {category}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div className="w-12 bg-gray-200 rounded-full h-2.5">
                      <div
                        className="bg-blue-600 h-2.5 rounded-full"
                        style={{ width: `${creator.attentionScore}%` }}
                      ></div>
                    </div>
                    <span className="ml-2 text-sm text-gray-900">
                      {creator.attentionScore}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-900 flex items-center">
                    <BarChart2 className="h-4 w-4 text-indigo-500 mr-1" />
                    {creator.engagementRate}%
                  </div>
                  <div className="mt-1 flex items-center space-x-2 text-xs text-gray-500">
                    <div className="flex items-center">
                      <Heart className="h-3 w-3 text-red-400 mr-1" />
                      {formatNumber(creator.avgLikes)}
                    </div>
                    <div className="flex items-center">
                      <Repeat className="h-3 w-3 text-green-400 mr-1" />
                      {formatNumber(creator.avgRetweets)}
                    </div>
                    <div className="flex items-center">
                      <MessageCircle className="h-3 w-3 text-blue-400 mr-1" />
                      {formatNumber(creator.avgReplies)}
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-900 flex items-center">
                    <Users className="h-4 w-4 text-blue-500 mr-1" />
                    {formatNumber(creator.followers)}
                  </div>
                  <div className="mt-1 text-xs text-gray-500 flex items-center">
                    <Clock className="h-3 w-3 mr-1" />
                    {creator.postFrequency} posts/week
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div
                    className={`flex items-center text-sm ${creator.growthRate >= 0 ? "text-green-600" : "text-red-600"}`}
                  >
                    {creator.growthRate >= 0 ? (
                      <TrendingUp className="h-4 w-4 mr-1" />
                    ) : (
                      <ChevronDown className="h-4 w-4 mr-1" />
                    )}
                    {Math.abs(creator.growthRate)}%
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900 flex items-center">
                    <DollarSign className="h-4 w-4 text-yellow-500 mr-1" />$
                    {creator.tokenPrice.toFixed(2)}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    MCap: ${formatNumber(creator.marketCap)}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  ${formatNumber(creator.volume24h)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button className="text-white bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-md text-sm font-medium">
                    Invest
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Creator details modal could be implemented here */}

      {/* Market insights section */}
      <div className="mt-12">
        <h2 className="text-2xl font-bold mb-6">Attention Market Insights</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium mb-4">
              Top Categories by Growth
            </h3>
            <ul className="space-y-4">
              <li className="flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-blue-500 rounded-full mr-2"></div>
                  <span>Web3</span>
                </div>
                <span className="text-green-600 flex items-center">
                  <TrendingUp className="h-4 w-4 mr-1" />
                  14.2%
                </span>
              </li>
              <li className="flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-purple-500 rounded-full mr-2"></div>
                  <span>AI & ML</span>
                </div>
                <span className="text-green-600 flex items-center">
                  <TrendingUp className="h-4 w-4 mr-1" />
                  11.8%
                </span>
              </li>
              <li className="flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
                  <span>Sustainability</span>
                </div>
                <span className="text-green-600 flex items-center">
                  <TrendingUp className="h-4 w-4 mr-1" />
                  9.3%
                </span>
              </li>
            </ul>
          </div>

          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium mb-4">Trending Creators</h3>
            <ul className="space-y-4">
              {filteredCreators
                .sort((a, b) => b.growthRate - a.growthRate)
                .slice(0, 3)
                .map((creator) => (
                  <li
                    key={creator.id}
                    className="flex justify-between items-center"
                  >
                    <div className="flex items-center">
                      <img
                        src={creator.profileImageUrl}
                        alt={creator.name}
                        className="w-8 h-8 rounded-full mr-2"
                      />
                      <span>@{creator.handle}</span>
                    </div>
                    <span className="text-green-600 flex items-center">
                      <TrendingUp className="h-4 w-4 mr-1" />
                      {creator.growthRate}%
                    </span>
                  </li>
                ))}
            </ul>
          </div>

          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium mb-4">Market Activity</h3>
            <div className="space-y-4">
              <div className="flex justify-between">
                <span className="text-gray-600">24h Volume</span>
                <span className="font-medium">$1.45M</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Active Creators</span>
                <span className="font-medium">382</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">New Listings (24h)</span>
                <span className="font-medium">24</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Avg. Token Performance</span>
                <span className="text-green-600 flex items-center">
                  <TrendingUp className="h-4 w-4 mr-1" />
                  4.2%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
