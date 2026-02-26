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
  ChevronRight,
  X,
  SlidersHorizontal,
  Info,
  Star,
  ArrowUpRight,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";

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
  const [selectedCreator, setSelectedCreator] = useState<Creator | null>(null);
  const [activeTab, setActiveTab] = useState("all");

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

    // Apply tab filter
    if (activeTab === "trending") {
      result = result.filter((creator) => creator.growthRate > 2);
    } else if (activeTab === "verified") {
      result = result.filter((creator) => creator.verified);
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
    activeTab,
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

  // View creator profile
  const viewCreatorProfile = (creator: Creator) => {
    setSelectedCreator(creator);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-2 text-foreground">
            <span className="text-blue-400">Attention</span> Marketplace
          </h1>
          <p className="text-muted-foreground">
            Discover and invest in creator attention capital
          </p>
        </div>

        {/* Main search and filter bar */}
        <div className="bg-card rounded-xl p-4 mb-6 border border-border">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-neutral-500" />
              </div>
              <input
                type="text"
                className="block w-full pl-10 pr-3 py-2 bg-muted border-none rounded-full text-foreground placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Search by name or handle"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <button
              onClick={() => setShowFilters(!showFilters)}
              className="inline-flex items-center justify-center rounded-full bg-muted px-4 py-2 text-sm font-medium text-foreground hover:bg-neutral-700 transition-colors"
            >
              <SlidersHorizontal className="h-4 w-4 mr-2" />
              {showFilters ? "Hide Filters" : "Filters"}
            </button>
          </div>

          {/* Advanced filters */}
          {showFilters && (
            <div className="mt-4 pt-4 border-t border-border">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-2">
                    Category
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="block w-full bg-muted border-none rounded-md py-2 px-3 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-2">
                    Min Followers: {formatNumber(minFollowers)}+
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="300000"
                    step="1000"
                    value={minFollowers}
                    onChange={(e) => setMinFollowers(Number(e.target.value))}
                    className="w-full h-2 bg-neutral-700 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-2">
                    Min Engagement Rate: {minEngagement}%+
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="0.1"
                    value={minEngagement}
                    onChange={(e) => setMinEngagement(Number(e.target.value))}
                    className="w-full h-2 bg-neutral-700 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Creator tabs and listing */}
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <Tabs
            defaultValue="all"
            value={activeTab}
            onValueChange={setActiveTab}
          >
            <div className="px-4 pt-4">
              <TabsList className="grid grid-cols-3 gap-4 bg-transparent">
                <TabsTrigger
                  value="all"
                  className="data-[state=active]:bg-blue-500 data-[state=active]:text-white bg-muted text-muted-foreground py-2 rounded-md"
                >
                  All Creators
                </TabsTrigger>
                <TabsTrigger
                  value="trending"
                  className="data-[state=active]:bg-blue-500 data-[state=active]:text-white bg-muted text-muted-foreground py-2 rounded-md"
                >
                  <TrendingUp className="h-4 w-4 mr-2" />
                  Trending
                </TabsTrigger>
                <TabsTrigger
                  value="verified"
                  className="data-[state=active]:bg-blue-500 data-[state=active]:text-white bg-muted text-muted-foreground py-2 rounded-md"
                >
                  <Star className="h-4 w-4 mr-2" />
                  Verified
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="all" className="mt-0">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                        Creator
                      </th>
                      <th
                        className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider cursor-pointer"
                        onClick={() => requestSort("attentionScore")}
                      >
                        <div className="flex items-center">
                          Attention
                          {sortConfig.key === "attentionScore" &&
                            (sortConfig.direction === "ascending" ? (
                              <ChevronUp className="ml-1 h-4 w-4" />
                            ) : (
                              <ChevronDown className="ml-1 h-4 w-4" />
                            ))}
                        </div>
                      </th>
                      <th
                        className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider cursor-pointer hidden md:table-cell"
                        onClick={() => requestSort("engagementRate")}
                      >
                        <div className="flex items-center">
                          Engagement
                          {sortConfig.key === "engagementRate" &&
                            (sortConfig.direction === "ascending" ? (
                              <ChevronUp className="ml-1 h-4 w-4" />
                            ) : (
                              <ChevronDown className="ml-1 h-4 w-4" />
                            ))}
                        </div>
                      </th>
                      <th
                        className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider cursor-pointer hidden lg:table-cell"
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
                        className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider cursor-pointer"
                        onClick={() => requestSort("growthRate")}
                      >
                        <div className="flex items-center">
                          Growth
                          {sortConfig.key === "growthRate" &&
                            (sortConfig.direction === "ascending" ? (
                              <ChevronUp className="ml-1 h-4 w-4" />
                            ) : (
                              <ChevronDown className="ml-1 h-4 w-4" />
                            ))}
                        </div>
                      </th>
                      <th
                        className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider cursor-pointer"
                        onClick={() => requestSort("tokenPrice")}
                      >
                        <div className="flex items-center">
                          Token
                          {sortConfig.key === "tokenPrice" &&
                            (sortConfig.direction === "ascending" ? (
                              <ChevronUp className="ml-1 h-4 w-4" />
                            ) : (
                              <ChevronDown className="ml-1 h-4 w-4" />
                            ))}
                        </div>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCreators.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="text-center py-8 text-muted-foreground"
                        >
                          No creators match your filters. Try adjusting your
                          search criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredCreators.map((creator, index) => (
                        <tr
                          key={creator.id}
                          className={`hover:bg-accent transition-colors cursor-pointer ${index !== filteredCreators.length - 1 ? "border-b border-border" : ""}`}
                          onClick={() => viewCreatorProfile(creator)}
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-10 w-10">
                                <img
                                  className="h-10 w-10 rounded-full object-cover border border-border"
                                  src={creator.profileImageUrl}
                                  alt={creator.name}
                                />
                              </div>
                              <div className="ml-4">
                                <div className="flex items-center">
                                  <div className="font-medium text-foreground">
                                    {creator.name}
                                  </div>
                                  {creator.verified && (
                                    <svg
                                      className="ml-1 h-4 w-4 text-blue-400"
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
                                <div className="text-sm text-muted-foreground">
                                  @{creator.handle}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center">
                              <div className="w-16 bg-neutral-700 rounded-full h-1.5">
                                <div
                                  className="bg-blue-500 h-1.5 rounded-full"
                                  style={{
                                    width: `${creator.attentionScore}%`,
                                  }}
                                ></div>
                              </div>
                              <span className="ml-2 text-sm font-medium text-foreground">
                                {creator.attentionScore}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 hidden md:table-cell">
                            <div className="text-sm text-foreground flex items-center">
                              <BarChart2 className="h-4 w-4 text-blue-400 mr-1" />
                              {creator.engagementRate}%
                            </div>
                            <div className="mt-1 flex items-center space-x-2 text-xs text-muted-foreground">
                              <div className="flex items-center">
                                <Heart className="h-3 w-3 text-red-400 mr-1" />
                                {formatNumber(creator.avgLikes)}
                              </div>
                              <div className="flex items-center">
                                <Repeat className="h-3 w-3 text-green-400 mr-1" />
                                {formatNumber(creator.avgRetweets)}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 hidden lg:table-cell">
                            <div className="text-sm text-foreground flex items-center">
                              <Users className="h-4 w-4 text-blue-400 mr-1" />
                              {formatNumber(creator.followers)}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground flex items-center">
                              <Clock className="h-3 w-3 mr-1" />
                              {creator.postFrequency} posts/week
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div
                              className={`flex items-center text-sm ${
                                creator.growthRate >= 0
                                  ? "text-green-500"
                                  : "text-red-500"
                              }`}
                            >
                              {creator.growthRate >= 0 ? (
                                <TrendingUp className="h-4 w-4 mr-1" />
                              ) : (
                                <ChevronDown className="h-4 w-4 mr-1" />
                              )}
                              {Math.abs(creator.growthRate)}%
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm font-medium text-foreground flex items-center">
                              <DollarSign className="h-4 w-4 text-blue-400 mr-1" />
                              {creator.tokenPrice.toFixed(2)}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              MCap: ${formatNumber(creator.marketCap)}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              className="inline-flex items-center justify-center rounded-full bg-blue-500 px-4 py-2 text-sm font-medium text-white hover:bg-blue-600 transition-all"
                              onClick={(e) => {
                                e.stopPropagation();
                                viewCreatorProfile(creator);
                              }}
                            >
                              Invest
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            <TabsContent value="trending" className="mt-0">
              <div className="overflow-x-auto">
                {/* Same table structure as "all" but with filtered data */}
                {/* This is automatically handled by the useEffect */}
              </div>
            </TabsContent>

            <TabsContent value="verified" className="mt-0">
              <div className="overflow-x-auto">
                {/* Same table structure as "all" but with filtered data */}
                {/* This is automatically handled by the useEffect */}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Creator details modal */}
        {selectedCreator && (
          <Dialog
            open={!!selectedCreator}
            onOpenChange={() => setSelectedCreator(null)}
          >
            <DialogContent className="sm:max-w-md rounded-xl border border-border bg-background shadow-lg">
              <DialogHeader className="relative pb-4 border-b border-border">
                <button
                  onClick={() => setSelectedCreator(null)}
                  className="absolute right-0 top-0 p-2 rounded-full hover:bg-accent"
                >
                  <X className="h-5 w-5 text-muted-foreground" />
                </button>
                <div className="flex items-center">
                  <img
                    src={selectedCreator.profileImageUrl}
                    alt={selectedCreator.name}
                    className="h-16 w-16 rounded-full object-cover border border-border"
                  />
                  <div className="ml-4">
                    <div className="flex items-center">
                      <DialogTitle className="text-xl font-bold text-foreground">
                        {selectedCreator.name}
                      </DialogTitle>
                      {selectedCreator.verified && (
                        <svg
                          className="ml-1 h-5 w-5 text-blue-400"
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
                    <div className="text-muted-foreground">
                      @{selectedCreator.handle}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {selectedCreator.categories.map((category) => (
                        <span
                          key={category}
                          className="inline-block px-2 py-1 text-xs font-medium bg-muted text-blue-400 rounded-full"
                        >
                          {category}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </DialogHeader>

              <div className="py-4">
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="bg-card rounded-lg p-4 border border-border">
                    <div className="text-sm text-muted-foreground mb-1">
                      Token Price
                    </div>
                    <div className="text-xl font-bold text-foreground flex items-center">
                      <DollarSign className="h-5 w-5 text-blue-400 mr-1" />
                      {selectedCreator.tokenPrice.toFixed(2)}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Market Cap: ${formatNumber(selectedCreator.marketCap)}
                    </div>
                  </div>

                  <div className="bg-card rounded-lg p-4 border border-border">
                    <div className="text-sm text-muted-foreground mb-1">
                      Growth Rate
                    </div>
                    <div
                      className={`text-xl font-bold flex items-center ${
                        selectedCreator.growthRate >= 0
                          ? "text-green-500"
                          : "text-red-500"
                      }`}
                    >
                      {selectedCreator.growthRate >= 0 ? (
                        <TrendingUp className="h-5 w-5 mr-1" />
                      ) : (
                        <ChevronDown className="h-5 w-5 mr-1" />
                      )}
                      {Math.abs(selectedCreator.growthRate)}%
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Last 30 days
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <div className="bg-card rounded-lg p-3 border border-border">
                    <div className="text-xs text-muted-foreground mb-1">
                      Influence Score
                    </div>
                    <div className="text-lg font-medium text-foreground">
                      {selectedCreator.attentionScore}
                    </div>
                  </div>

                  <div className="bg-card rounded-lg p-3 border border-border">
                    <div className="text-xs text-muted-foreground mb-1">
                      Followers
                    </div>
                    <div className="text-lg font-medium text-foreground flex items-center">
                      <Users className="h-4 w-4 text-blue-400 mr-1" />
                      {formatNumber(selectedCreator.followers)}
                    </div>
                  </div>

                  <div className="bg-card rounded-lg p-3 border border-border">
                    <div className="text-xs text-muted-foreground mb-1">
                      Engagement
                    </div>
                    <div className="text-lg font-medium text-foreground">
                      {selectedCreator.engagementRate}%
                    </div>
                  </div>

                  <div className="bg-card rounded-lg p-3 border border-border">
                    <div className="text-xs text-muted-foreground mb-1">
                      24h Volume
                    </div>
                    <div className="text-lg font-medium text-foreground">
                      ${formatNumber(selectedCreator.volume24h)}
                    </div>
                  </div>
                </div>

                <div className="bg-card rounded-lg p-4 border border-border mb-6">
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">
                    Engagement Metrics
                  </h3>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <div className="flex items-center text-muted-foreground">
                        <Heart className="h-4 w-4 text-red-400 mr-1" />
                        Likes
                      </div>
                      <div className="text-lg font-medium text-foreground mt-1">
                        {formatNumber(selectedCreator.avgLikes)}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center text-muted-foreground">
                        <Repeat className="h-4 w-4 text-green-400 mr-1" />
                        Retweets
                      </div>
                      <div className="text-lg font-medium text-foreground mt-1">
                        {formatNumber(selectedCreator.avgRetweets)}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center text-muted-foreground">
                        <MessageCircle className="h-4 w-4 text-blue-400 mr-1" />
                        Replies
                      </div>
                      <div className="text-lg font-medium text-foreground mt-1">
                        {formatNumber(selectedCreator.avgReplies)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="relative my-2 overflow-hidden rounded-lg bg-muted p-4 border border-border">
                  <div className="text-sm text-muted-foreground">
                    <Info className="h-4 w-4 inline-block mr-1 text-blue-400" />
                    When you invest in @{selectedCreator.handle}, you earn from
                    their growth in attention capital.
                  </div>
                </div>
              </div>

              <div className="flex justify-between">
                <button className="inline-flex items-center justify-center rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent">
                  View Analytics
                </button>
                <button className="inline-flex items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600">
                  Invest Now
                  <ArrowUpRight className="ml-1 h-4 w-4" />
                </button>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Market insights section */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-card p-6 rounded-xl shadow border border-border">
            <h3 className="text-lg font-bold mb-4 text-foreground flex items-center">
              <TrendingUp className="mr-2 h-5 w-5 text-blue-400" />
              Top Growing Categories
            </h3>
            <ul className="space-y-4">
              <li className="flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-blue-500 rounded-full mr-2"></div>
                  <span className="text-foreground">Web3</span>
                </div>
                <span className="text-green-500 flex items-center">
                  <TrendingUp className="h-4 w-4 mr-1" />
                  14.2%
                </span>
              </li>
              <li className="flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-purple-500 rounded-full mr-2"></div>
                  <span className="text-foreground">AI & ML</span>
                </div>
                <span className="text-green-500 flex items-center">
                  <TrendingUp className="h-4 w-4 mr-1" />
                  11.8%
                </span>
              </li>
              <li className="flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
                  <span className="text-foreground">Sustainability</span>
                </div>
                <span className="text-green-500 flex items-center">
                  <TrendingUp className="h-4 w-4 mr-1" />
                  9.3%
                </span>
              </li>
              <li className="flex justify-between items-center">
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-yellow-500 rounded-full mr-2"></div>
                  <span className="text-foreground">DeFi</span>
                </div>
                <span className="text-green-500 flex items-center">
                  <TrendingUp className="h-4 w-4 mr-1" />
                  7.1%
                </span>
              </li>
            </ul>
          </div>

          <div className="bg-card p-6 rounded-xl shadow border border-border">
            <h3 className="text-lg font-bold mb-4 text-foreground flex items-center">
              <Star className="mr-2 h-5 w-5 text-blue-400" />
              Trending Creators
            </h3>
            <ul className="space-y-4">
              {filteredCreators
                .sort((a, b) => b.growthRate - a.growthRate)
                .slice(0, 4)
                .map((creator) => (
                  <li
                    key={creator.id}
                    className="flex justify-between items-center"
                  >
                    <div className="flex items-center">
                      <img
                        src={creator.profileImageUrl}
                        alt={creator.name}
                        className="w-8 h-8 rounded-full mr-2 object-cover border border-border"
                      />
                      <div>
                        <div className="flex items-center">
                          <span className="text-foreground">@{creator.handle}</span>
                          {creator.verified && (
                            <svg
                              className="ml-1 h-3 w-3 text-blue-400"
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
                        <div className="text-xs text-muted-foreground">
                          ${creator.tokenPrice.toFixed(2)}
                        </div>
                      </div>
                    </div>
                    <span className="text-green-500 flex items-center">
                      <TrendingUp className="h-4 w-4 mr-1" />
                      {creator.growthRate}%
                    </span>
                  </li>
                ))}
            </ul>
          </div>

          <div className="bg-card p-6 rounded-xl shadow border border-border">
            <h3 className="text-lg font-bold mb-4 text-foreground flex items-center">
              <BarChart2 className="mr-2 h-5 w-5 text-blue-400" />
              Market Activity
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                <span className="text-muted-foreground">24h Volume</span>
                <span className="font-medium text-foreground">$1.45M</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                <span className="text-muted-foreground">Active Creators</span>
                <span className="font-medium text-foreground">382</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                <span className="text-muted-foreground">New Listings (24h)</span>
                <span className="font-medium text-foreground">24</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                <span className="text-muted-foreground">Avg. Token Performance</span>
                <span className="text-green-500 flex items-center">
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
