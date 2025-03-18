// File: app/campaigns/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Search,
  Filter,
  Briefcase,
  Clock,
  Coins,
  TrendingUp,
  SlidersHorizontal,
  X,
  BarChart,
  RefreshCw,
  ArrowUpDown,
  Tag,
  Calendar,
  Star,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/utils/ts-merge";
import { useHelm } from "@/hooks/helm/useHelm";
import { useCampaign } from "@/hooks/helm/useCampaign";

// Categories for filtering
const categories = [
  { id: "fashion", name: "Fashion & Style", icon: "👗" },
  { id: "crypto", name: "Crypto & Web3", icon: "🔐" },
  { id: "gaming", name: "Gaming", icon: "🎮" },
  { id: "health", name: "Health & Fitness", icon: "💪" },
  { id: "tech", name: "Technology", icon: "💻" },
  { id: "travel", name: "Travel", icon: "✈️" },
  { id: "food", name: "Food & Cooking", icon: "🍳" },
  { id: "beauty", name: "Beauty", icon: "💄" },
  { id: "business", name: "Business", icon: "💼" },
  { id: "education", name: "Education", icon: "📚" },
  { id: "entertainment", name: "Entertainment", icon: "🎬" },
  { id: "finance", name: "Finance", icon: "💰" },
];

// All possible content types
const contentTypes = [
  { id: "text", name: "Text Post" },
  { id: "image", name: "Image" },
  { id: "video", name: "Video" },
  { id: "thread", name: "Thread" },
  { id: "poll", name: "Poll" },
  { id: "link", name: "Link Share" },
];

// All possible regions
const regions = [
  { id: "global", name: "Global" },
  { id: "us", name: "United States" },
  { id: "europe", name: "Europe" },
  { id: "asia", name: "Asia" },
  { id: "australia", name: "Australia" },
  { id: "africa", name: "Africa" },
  { id: "southamerica", name: "South America" },
];

export default function CampaignMarketplace() {
  const router = useRouter();
  const { connected, publicKey } = useWallet();
  const { program } = useHelm();

  // Main filters
  const [campaignType, setCampaignType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("created");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [showFeaturedOnly, setShowFeaturedOnly] = useState<boolean>(false);

  // Advanced filters
  const [filterTags, setFilterTags] = useState<string[]>([]);
  const [paymentRange, setPaymentRange] = useState<[number, number]>([0, 1000]);
  const [followerRange, setFollowerRange] = useState<[number, number]>([
    0, 50000,
  ]);
  const [selectedContentTypes, setSelectedContentTypes] = useState<string[]>(
    []
  );
  const [selectedRegions, setSelectedRegions,  ] = useState<string[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>(
    []
  );
  const [activeFiltersCount, setActiveFiltersCount] = useState<number>(0);

  // UI states
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const campaignsPerPage = 6;

  // Fetch campaigns from blockchain and database
  useEffect(() => {
    const fetchCampaigns = async () => {
      try {
        setLoading(true);

        // In a real implementation, this would interact with your Solana hooks to fetch campaigns
        // from the blockchain and then retrieve extended metadata from your database

        // Simulated API call to fetch campaign data
        const campaignData = await fetchCampaignsData();
        setCampaigns(campaignData);
      } catch (err) {
        console.error("Error fetching campaigns:", err);
        setError("Failed to load campaigns. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    fetchCampaigns();
  }, []);

  // This function would be replaced with actual blockchain and API calls
  const fetchCampaignsData = async () => {
    // MOCK IMPLEMENTATION - Replace with actual blockchain and API calls
    return new Promise<any[]>((resolve) => {
      setTimeout(() => {
        // This is mock data that would normally come from your blockchain and database
        const mockCampaigns = [
          {
            id: "1",
            name: "Summer Product Launch",
            description:
              "Promote our new summer collection with lifestyle content.",
            brandName: "Fashion Brand",
            brandLogo: "/brands/fashion-brand.png",
            brandVerified: true,
            type: "open", // open or approval
            category: "fashion",
            tags: ["summer", "lifestyle", "clothing"],
            baseFee: 200,
            bonusFee: 100,
            bonusMetric: "engagement",
            bonusThreshold: 500,
            deadline: "2025-07-15",
            applicants: 12,
            slots: 20,
            createdAt: "2025-06-01",
            minFollowers: 5000,
            featured: true,
            difficulty: "easy",
            estimatedTime: 30, // minutes
            contentTypes: ["image", "video"],
            region: "global",
          },
          {
            id: "2",
            name: "Crypto Education Series",
            description:
              "Create educational content about our new DeFi platform.",
            brandName: "BlockChain Inc",
            brandLogo: "/brands/blockchain-inc.png",
            brandVerified: true,
            type: "approval", // open or approval
            category: "crypto",
            tags: ["defi", "education", "crypto", "blockchain"],
            baseFee: 500,
            bonusFee: 250,
            bonusMetric: "clicks",
            bonusThreshold: 100,
            deadline: "2025-07-30",
            applicants: 23,
            slots: 5,
            createdAt: "2025-06-05",
            minFollowers: 10000,
            featured: false,
            difficulty: "medium",
            estimatedTime: 60, // minutes
            contentTypes: ["text", "thread"],
            region: "global",
          },
          {
            id: "3",
            name: "Gaming Accessories Review",
            description: "Review our new line of premium gaming accessories.",
            brandName: "GameTech",
            brandLogo: "/brands/gametech.png",
            brandVerified: true,
            type: "approval",
            category: "gaming",
            tags: ["gaming", "tech", "review", "accessories"],
            baseFee: 300,
            bonusFee: 200,
            bonusMetric: "engagement",
            bonusThreshold: 600,
            deadline: "2025-08-15",
            applicants: 18,
            slots: 8,
            createdAt: "2025-06-08",
            minFollowers: 8000,
            featured: true,
            difficulty: "hard",
            estimatedTime: 90, // minutes
            contentTypes: ["video", "image", "text"],
            region: "us",
          },
          {
            id: "4",
            name: "Fitness Challenge",
            description:
              "Promote our 30-day fitness challenge and workout app.",
            brandName: "FitLife",
            brandLogo: "/brands/fitlife.png",
            brandVerified: false,
            type: "open",
            category: "health",
            tags: ["fitness", "health", "challenge", "workout"],
            baseFee: 150,
            bonusFee: 100,
            bonusMetric: "engagement",
            bonusThreshold: 400,
            deadline: "2025-07-25",
            applicants: 9,
            slots: 15,
            createdAt: "2025-06-10",
            minFollowers: 3000,
            featured: false,
            difficulty: "medium",
            estimatedTime: 45, // minutes
            contentTypes: ["image", "video"],
            region: "global",
          },
          {
            id: "5",
            name: "Travel Destination Showcase",
            description:
              "Share your experiences at our luxury resort destinations.",
            brandName: "Wanderlust Resorts",
            brandLogo: "/brands/wanderlust.png",
            brandVerified: true,
            type: "approval",
            category: "travel",
            tags: ["travel", "luxury", "resort", "vacation"],
            baseFee: 600,
            bonusFee: 400,
            bonusMetric: "clicks",
            bonusThreshold: 200,
            deadline: "2025-09-01",
            applicants: 32,
            slots: 3,
            createdAt: "2025-06-03",
            minFollowers: 20000,
            featured: true,
            difficulty: "hard",
            estimatedTime: 120, // minutes
            contentTypes: ["image", "video", "thread"],
            region: "global",
          },
          {
            id: "6",
            name: "Food Recipe Collaboration",
            description:
              "Create and share unique recipes using our organic ingredients.",
            brandName: "Nature's Pantry",
            brandLogo: "/brands/naturespantry.png",
            brandVerified: true,
            type: "open",
            category: "food",
            tags: ["food", "recipe", "organic", "cooking"],
            baseFee: 250,
            bonusFee: 150,
            bonusMetric: "engagement",
            bonusThreshold: 450,
            deadline: "2025-08-10",
            applicants: 14,
            slots: 12,
            createdAt: "2025-06-12",
            minFollowers: 5000,
            featured: false,
            difficulty: "medium",
            estimatedTime: 60, // minutes
            contentTypes: ["image", "text"],
            region: "europe",
          },
        ];

        resolve(mockCampaigns);
      }, 1000); // Simulate network delay
    });
  };

  // Calculate active filters count
  useEffect(() => {
    let count = 0;
    if (campaignType !== "all") count++;
    if (selectedCategory !== "all") count++;
    if (showFeaturedOnly) count++;
    if (filterTags.length > 0) count++;
    if (paymentRange[0] > 0 || paymentRange[1] < 1000) count++;
    if (followerRange[0] > 0 || followerRange[1] < 50000) count++;
    if (selectedContentTypes.length > 0) count++;
    if (selectedRegions.length > 0) count++;
    if (selectedDifficulties.length > 0) count++;

    setActiveFiltersCount(count);
  }, [
    campaignType,
    selectedCategory,
    showFeaturedOnly,
    filterTags,
    paymentRange,
    followerRange,
    selectedContentTypes,
    selectedRegions,
    selectedDifficulties,
  ]);

  // Reset all filters
  const resetFilters = () => {
    setCampaignType("all");
    setSelectedCategory("all");
    setShowFeaturedOnly(false);
    setFilterTags([]);
    setPaymentRange([0, 1000]);
    setFollowerRange([0, 50000]);
    setSelectedContentTypes([]);
    setSelectedRegions([]);
    setSelectedDifficulties([]);
    setSortBy("created");
    setSortOrder("desc");
  };

  // Toggle tag filter
  const toggleTagFilter = (tag: string) => {
    if (filterTags.includes(tag)) {
      setFilterTags(filterTags.filter((t) => t !== tag));
    } else {
      setFilterTags([...filterTags, tag]);
    }
  };

  // Toggle content type filter
  const toggleContentType = (typeId: string) => {
    if (selectedContentTypes.includes(typeId)) {
      setSelectedContentTypes(selectedContentTypes.filter((t) => t !== typeId));
    } else {
      setSelectedContentTypes([...selectedContentTypes, typeId]);
    }
  };

  // Toggle region filter
  const toggleRegion = (regionId: string) => {
    if (selectedRegions.includes(regionId)) {
      setSelectedRegions(selectedRegions.filter((r) => r !== regionId));
    } else {
      setSelectedRegions([...selectedRegions, regionId]);
    }
  };

  // Toggle difficulty filter
  const toggleDifficulty = (difficulty: string) => {
    if (selectedDifficulties.includes(difficulty)) {
      setSelectedDifficulties(
        selectedDifficulties.filter((d) => d !== difficulty)
      );
    } else {
      setSelectedDifficulties([...selectedDifficulties, difficulty]);
    }
  };

  // Apply all filters and sorting to campaigns
  const filteredCampaigns = campaigns
    .filter((campaign) => {
      // Basic filters
      const matchesType =
        campaignType === "all" || campaign.type === campaignType;
      const matchesSearch =
        campaign.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        campaign.brandName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        campaign.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory =
        selectedCategory === "all" || campaign.category === selectedCategory;
      const matchesFeatured = !showFeaturedOnly || campaign.featured;

      // Advanced filters
      const matchesTags =
        filterTags.length === 0 ||
        filterTags.some((tag) => campaign.tags.includes(tag));
      const totalPayment = campaign.baseFee + campaign.bonusFee;
      const matchesPayment =
        totalPayment >= paymentRange[0] && totalPayment <= paymentRange[1];
      const matchesFollowers =
        campaign.minFollowers >= followerRange[0] &&
        campaign.minFollowers <= followerRange[1];
      const matchesContentTypes =
        selectedContentTypes.length === 0 ||
        selectedContentTypes.some((type) =>
          campaign.contentTypes.includes(type)
        );
      const matchesRegion =
        selectedRegions.length === 0 ||
        selectedRegions.includes(campaign.region);
      const matchesDifficulty =
        selectedDifficulties.length === 0 ||
        selectedDifficulties.includes(campaign.difficulty);

      return (
        matchesType &&
        matchesSearch &&
        matchesCategory &&
        matchesFeatured &&
        matchesTags &&
        matchesPayment &&
        matchesFollowers &&
        matchesContentTypes &&
        matchesRegion &&
        matchesDifficulty
      );
    })
    .sort((a, b) => {
      let comparison = 0;

      if (sortBy === "created") {
        comparison =
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === "payment") {
        comparison = a.baseFee + a.bonusFee - (b.baseFee + b.bonusFee);
      } else if (sortBy === "deadline") {
        comparison =
          new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      } else if (sortBy === "slots") {
        comparison = a.slots - a.applicants - (b.slots - b.applicants);
      }

      return sortOrder === "desc" ? -comparison : comparison;
    });

  // Pagination
  const indexOfLastCampaign = currentPage * campaignsPerPage;
  const indexOfFirstCampaign = indexOfLastCampaign - campaignsPerPage;
  const currentCampaigns = filteredCampaigns.slice(
    indexOfFirstCampaign,
    indexOfLastCampaign
  );
  const totalPages = Math.ceil(filteredCampaigns.length / campaignsPerPage);

  // Get all unique tags from campaigns for filters
  const allTags = [...new Set(campaigns.flatMap((campaign) => campaign.tags))];

  const handleApply = (campaignId: string, campaignType: string) => {
    if (!connected) {
      alert("Please connect your wallet to apply for campaigns");
      return;
    }

    if (campaignType === "open") {
      // For open campaigns, go directly to content creation
      router.push(`/campaigns/${campaignId}/create`);
    } else {
      // For approval-based campaigns, go to application form
      router.push(`/campaigns/${campaignId}/apply`);
    }
  };

  const toggleSortOrder = () => {
    setSortOrder(sortOrder === "desc" ? "asc" : "desc");
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="flex flex-col items-center">
          <Loader2 className="h-12 w-12 text-blue-500 animate-spin mb-4" />
          <h3 className="text-xl font-medium text-white">
            Loading campaigns...
          </h3>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="container mx-auto py-8 px-4">
          <div className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
            <h3 className="text-xl font-medium text-white mb-2">Error</h3>
            <p className="text-neutral-400 mb-6">{error}</p>
            <Button
              onClick={() => window.location.reload()}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Try Again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white pb-16">
      {/* Header section with gradient */}
      <div className="bg-gradient-to-b from-blue-950 to-black pt-8 pb-6 px-4 md:px-8">
        <div className="container mx-auto max-w-6xl">
          <h1 className="text-3xl font-bold mb-2">Campaign Marketplace</h1>
          <p className="text-neutral-400">
            Find and collaborate on branded campaigns that match your audience
          </p>
        </div>
      </div>

      <div className="container mx-auto max-w-6xl px-4 -mt-6">
        {/* Main search and filters */}
        <div className="bg-neutral-900 rounded-xl border border-neutral-800 p-4 mb-6 shadow-lg">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
              <Input
                placeholder="Search campaigns, brands, or keywords"
                className="pl-10 bg-neutral-950 border-neutral-800 text-white focus:border-blue-500 focus:ring-blue-500"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex gap-2">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[140px] bg-neutral-950 border-neutral-800 text-white">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent className="bg-neutral-900 border-neutral-800 text-white">
                  <SelectItem value="created">Newest</SelectItem>
                  <SelectItem value="payment">Highest Paying</SelectItem>
                  <SelectItem value="deadline">Deadline</SelectItem>
                  <SelectItem value="slots">Available Slots</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                size="icon"
                onClick={toggleSortOrder}
                className="border-neutral-800 text-white hover:bg-neutral-800"
              >
                <ArrowUpDown className="h-4 w-4" />
              </Button>

              <Sheet
                open={isFilterDrawerOpen}
                onOpenChange={setIsFilterDrawerOpen}
              >
                <SheetTrigger asChild>
                  <Button
                    variant={activeFiltersCount > 0 ? "default" : "outline"}
                    className={
                      activeFiltersCount > 0
                        ? "flex items-center gap-1 bg-blue-600 hover:bg-blue-700 text-white"
                        : "flex items-center gap-1 border-neutral-800 text-white hover:bg-neutral-800"
                    }
                  >
                    <SlidersHorizontal className="h-4 w-4 mr-1" />
                    Filters
                    {activeFiltersCount > 0 && (
                      <Badge
                        variant="secondary"
                        className="ml-1 h-5 w-5 p-0 flex items-center justify-center bg-blue-900 text-white"
                      >
                        {activeFiltersCount}
                      </Badge>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent
                  className="bg-neutral-900 border-l border-neutral-800 text-white w-full sm:max-w-md"
                  side="right"
                >
                  <SheetHeader className="mb-4">
                    <SheetTitle className="text-white flex items-center">
                      <Filter className="h-5 w-5 mr-2 text-blue-400" />
                      Advanced Filters
                    </SheetTitle>
                    <SheetDescription className="text-neutral-400">
                      Refine your search with these campaign filters
                    </SheetDescription>
                  </SheetHeader>

                  <div className="space-y-6">
                    {/* Campaign Type */}
                    <div>
                      <h3 className="font-medium mb-2 text-white">
                        Campaign Type
                      </h3>
                      <div className="flex gap-2">
                        <Button
                          variant={
                            campaignType === "all" ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => setCampaignType("all")}
                          className={
                            campaignType === "all"
                              ? "bg-blue-600 hover:bg-blue-700"
                              : "border-neutral-700 text-white hover:bg-neutral-800"
                          }
                        >
                          All
                        </Button>
                        <Button
                          variant={
                            campaignType === "open" ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => setCampaignType("open")}
                          className={
                            campaignType === "open"
                              ? "bg-blue-600 hover:bg-blue-700"
                              : "border-neutral-700 text-white hover:bg-neutral-800"
                          }
                        >
                          Open
                        </Button>
                        <Button
                          variant={
                            campaignType === "approval" ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => setCampaignType("approval")}
                          className={
                            campaignType === "approval"
                              ? "bg-blue-600 hover:bg-blue-700"
                              : "border-neutral-700 text-white hover:bg-neutral-800"
                          }
                        >
                          Approval
                        </Button>
                      </div>
                    </div>

                    {/* Payment Range */}
                    <div>
                      <div className="flex justify-between mb-2">
                        <h3 className="font-medium text-white">
                          Payment Range
                        </h3>
                        <span className="text-sm text-blue-400">
                          ${paymentRange[0]} - ${paymentRange[1]}
                        </span>
                      </div>
                      <Slider
                        value={paymentRange}
                        min={0}
                        max={1000}
                        step={10}
                        onValueChange={(value) =>
                          setPaymentRange(value as [number, number])
                        }
                        className="mb-2"
                      />
                    </div>

                    {/* Follower Requirement */}
                    <div>
                      <div className="flex justify-between mb-2">
                        <h3 className="font-medium text-white">
                          Follower Requirement
                        </h3>
                        <span className="text-sm text-blue-400">
                          {followerRange[0].toLocaleString()} -{" "}
                          {followerRange[1].toLocaleString()}
                        </span>
                      </div>
                      <Slider
                        value={followerRange}
                        min={0}
                        max={50000}
                        step={1000}
                        onValueChange={(value) =>
                          setFollowerRange(value as [number, number])
                        }
                        className="mb-2"
                      />
                    </div>

                    {/* Difficulty */}
                    <div>
                      <h3 className="font-medium mb-2 text-white">
                        Difficulty
                      </h3>
                      <div className="flex gap-2">
                        <Button
                          variant={
                            selectedDifficulties.includes("easy")
                              ? "default"
                              : "outline"
                          }
                          size="sm"
                          onClick={() => toggleDifficulty("easy")}
                          className={
                            selectedDifficulties.includes("easy")
                              ? "bg-blue-600 hover:bg-blue-700"
                              : "border-neutral-700 text-white hover:bg-neutral-800"
                          }
                        >
                          Easy
                        </Button>
                        <Button
                          variant={
                            selectedDifficulties.includes("medium")
                              ? "default"
                              : "outline"
                          }
                          size="sm"
                          onClick={() => toggleDifficulty("medium")}
                          className={
                            selectedDifficulties.includes("medium")
                              ? "bg-blue-600 hover:bg-blue-700"
                              : "border-neutral-700 text-white hover:bg-neutral-800"
                          }
                        >
                          Medium
                        </Button>
                        <Button
                          variant={
                            selectedDifficulties.includes("hard")
                              ? "default"
                              : "outline"
                          }
                          size="sm"
                          onClick={() => toggleDifficulty("hard")}
                          className={
                            selectedDifficulties.includes("hard")
                              ? "bg-blue-600 hover:bg-blue-700"
                              : "border-neutral-700 text-white hover:bg-neutral-800"
                          }
                        >
                          Hard
                        </Button>
                      </div>
                    </div>

                    {/* Content Types */}
                    <div>
                      <h3 className="font-medium mb-2 text-white">
                        Content Types
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {contentTypes.map((type) => (
                          <Button
                            key={type.id}
                            variant={
                              selectedContentTypes.includes(type.id)
                                ? "default"
                                : "outline"
                            }
                            size="sm"
                            onClick={() => toggleContentType(type.id)}
                            className={
                              selectedContentTypes.includes(type.id)
                                ? "bg-blue-600 hover:bg-blue-700"
                                : "border-neutral-700 text-white hover:bg-neutral-800"
                            }
                          >
                            {type.name}
                          </Button>
                        ))}
                      </div>
                    </div>

                    {/* Regions */}
                    <div>
                      <h3 className="font-medium mb-2 text-white">Regions</h3>
                      <div className="flex flex-wrap gap-2">
                        {regions.map((region) => (
                          <Button
                            key={region.id}
                            variant={
                              selectedRegions.includes(region.id)
                                ? "default"
                                : "outline"
                            }
                            size="sm"
                            onClick={() => toggleRegion(region.id)}
                            className={
                              selectedRegions.includes(region.id)
                                ? "bg-blue-600 hover:bg-blue-700"
                                : "border-neutral-700 text-white hover:bg-neutral-800"
                            }
                          >
                            {region.name}
                          </Button>
                        ))}
                      </div>
                    </div>

                    {/* Tags */}
                    <div>
                      <h3 className="font-medium mb-2 text-white">
                        Popular Tags
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {allTags.map((tag) => (
                          <Button
                            key={tag}
                            variant={
                              filterTags.includes(tag) ? "default" : "outline"
                            }
                            size="sm"
                            onClick={() => toggleTagFilter(tag)}
                            className={
                              filterTags.includes(tag)
                                ? "bg-blue-600 hover:bg-blue-700"
                                : "border-neutral-700 text-white hover:bg-neutral-800"
                            }
                          >
                            #{tag}
                          </Button>
                        ))}
                      </div>
                    </div>

                    {/* Featured campaigns toggle */}
                    <div className="flex items-center space-x-2 pt-2 border-t border-neutral-800">
                      <Checkbox
                        id="featured-only"
                        checked={showFeaturedOnly}
                        onCheckedChange={() =>
                          setShowFeaturedOnly(!showFeaturedOnly)
                        }
                        className="border-neutral-600 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                      />
                      <Label htmlFor="featured-only" className="text-white">
                        Featured campaigns only
                      </Label>
                    </div>
                  </div>

                  <SheetFooter className="flex gap-3 mt-6 pt-4 border-t border-neutral-800">
                    <Button
                      variant="outline"
                      onClick={resetFilters}
                      className="border-neutral-700 text-white hover:bg-neutral-800"
                    >
                      <RefreshCw className="h-4 w-4 mr-1" />
                      Reset All
                    </Button>
                    <SheetClose asChild>
                      <Button className="bg-blue-600 hover:bg-blue-700">
                        Apply Filters
                      </Button>
                    </SheetClose>
                  </SheetFooter>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>

        {/* Categories slider */}
        <div className="bg-neutral-900 rounded-xl border border-neutral-800 p-4 mb-6 overflow-x-auto shadow-lg">
          <div className="flex gap-2">
            <Button
              variant={selectedCategory === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory("all")}
              className={
                selectedCategory === "all"
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "border-neutral-700 text-white hover:bg-neutral-800"
              }
            >
              🔍 All Categories
            </Button>

            {categories.map((category) => (
              <Button
                key={category.id}
                variant={
                  selectedCategory === category.id ? "default" : "outline"
                }
                size="sm"
                onClick={() => setSelectedCategory(category.id)}
                className={
                  selectedCategory === category.id
                    ? "bg-blue-600 hover:bg-blue-700 whitespace-nowrap"
                    : "border-neutral-700 text-white hover:bg-neutral-800 whitespace-nowrap"
                }
              >
                <span className="mr-1">{category.icon}</span> {category.name}
              </Button>
            ))}
          </div>
        </div>

        {/* Campaign type tabs */}
        <Tabs
          value={campaignType}
          onValueChange={setCampaignType}
          className="w-full mb-6"
        >
          <TabsList className="grid grid-cols-3 w-full bg-neutral-900 p-1 rounded-xl border border-neutral-800">
            <TabsTrigger
              value="all"
              className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
            >
              All Campaigns
            </TabsTrigger>
            <TabsTrigger
              value="open"
              className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
            >
              Open Campaigns
            </TabsTrigger>
            <TabsTrigger
              value="approval"
              className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
            >
              Approval Required
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Results summary */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-white">
            {filteredCampaigns.length}{" "}
            {filteredCampaigns.length === 1 ? "campaign" : "campaigns"} found
          </h2>
          {activeFiltersCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="text-neutral-400 hover:text-white hover:bg-neutral-800"
            >
              <RefreshCw className="h-4 w-4 mr-1" />
              Reset all filters
            </Button>
          )}
        </div>

        {/* Campaign cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {currentCampaigns.map((campaign) => (
            <Card
              key={campaign.id}
              className="overflow-hidden border-neutral-800 bg-neutral-900 shadow-md hover:shadow-lg transition-shadow"
            >
              {campaign.featured && (
                <div className="bg-blue-600 text-white text-xs font-semibold py-1 px-3 text-center flex items-center justify-center">
                  <Star className="h-3 w-3 mr-1 fill-white" />
                  Featured Campaign
                </div>
              )}
              <div className="p-4 border-b border-neutral-800">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    {campaign.brandLogo ? (
                      <div className="h-10 w-10 rounded-full bg-neutral-800 flex items-center justify-center overflow-hidden border border-neutral-700">
                        <img
                          src={campaign.brandLogo}
                          alt={campaign.brandName}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-blue-900 flex items-center justify-center">
                        <Briefcase className="h-5 w-5 text-blue-400" />
                      </div>
                    )}
                    <div>
                      <h3 className="font-semibold text-white">
                        {campaign.name}
                      </h3>
                      <div className="flex items-center text-sm text-neutral-400">
                        <span>{campaign.brandName}</span>
                        {campaign.brandVerified && (
                          <Badge
                            variant="secondary"
                            className="ml-1 h-4 px-1 bg-blue-800 text-white"
                          >
                            <Check className="h-3 w-3 mr-0.5" /> Verified
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <Badge
                    variant={campaign.type === "open" ? "secondary" : "outline"}
                    className={
                      campaign.type === "open"
                        ? "bg-green-700 hover:bg-green-800 text-white"
                        : "border-blue-800 text-blue-400"
                    }
                  >
                    {campaign.type === "open" ? "Open Now" : "Apply"}
                  </Badge>
                </div>
              </div>
              <Link href={`/campaigns/${campaign.id}`}>
                <CardContent className="p-4">
                  <p className="text-sm mb-4 text-neutral-300 line-clamp-2">
                    {campaign.description}
                  </p>

                  <div className="flex flex-wrap gap-1 mb-3">
                    {campaign.tags.map((tag: string) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className="text-xs border-neutral-700 text-neutral-300 hover:text-blue-400"
                      >
                        #{tag}
                      </Badge>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                    <div className="flex items-center gap-1 text-neutral-300">
                      <Coins className="h-4 w-4 text-blue-400" />
                      <span>${campaign.baseFee} base</span>
                    </div>
                    <div className="flex items-center gap-1 text-neutral-300">
                      <TrendingUp className="h-4 w-4 text-green-500" />
                      <span>+${campaign.bonusFee} bonus</span>
                    </div>
                    <div className="flex items-center gap-1 text-neutral-300">
                      <Clock className="h-4 w-4 text-neutral-400" />
                      <span>
                        Due {new Date(campaign.deadline).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-neutral-300">
                      <Briefcase className="h-4 w-4 text-neutral-400" />
                      <span>
                        {campaign.slots - campaign.applicants}/{campaign.slots}{" "}
                        open
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <div className="inline-flex items-center text-xs bg-neutral-800 px-2 py-1 rounded-full">
                      <Calendar className="h-3 w-3 mr-1 text-blue-400" />
                      {campaign.estimatedTime} min
                    </div>
                    <div className="inline-flex items-center text-xs bg-neutral-800 px-2 py-1 rounded-full">
                      <BarChart className="h-3 w-3 mr-1 text-blue-400" />
                      {campaign.difficulty}
                    </div>
                    <div className="inline-flex items-center text-xs bg-neutral-800 px-2 py-1 rounded-full">
                      <Tag className="h-3 w-3 mr-1 text-blue-400" />
                      {campaign.contentTypes.join(", ")}
                    </div>
                  </div>
                </CardContent>
              </Link>

              <CardFooter className="p-4 border-t border-neutral-800 bg-neutral-950">
                <Button
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                  onClick={() => handleApply(campaign.id, campaign.type)}
                >
                  {campaign.type === "open" ? "Start Creating" : "Apply Now"}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>

        {/* Empty state */}
        {filteredCampaigns.length === 0 && (
          <div className="text-center py-12 border rounded-xl border-neutral-800 bg-neutral-900">
            <h3 className="text-lg font-medium mb-2 text-white">
              No campaigns found
            </h3>
            <p className="text-neutral-400 mb-4">
              Try adjusting your filters or search query
            </p>
            <Button
              variant="outline"
              onClick={resetFilters}
              className="border-neutral-700 text-white hover:bg-neutral-800"
            >
              Reset Filters
            </Button>
          </div>
        )}

        {/* Pagination */}
        {filteredCampaigns.length > campaignsPerPage && (
          <div className="flex justify-center mt-8 gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="border-neutral-700 text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            {Array.from({ length: Math.min(totalPages, 3) }, (_, i) => {
              const pageNum = i + 1;
              // Show first, current, and last if many pages
              if (totalPages > 3) {
                if (currentPage <= 3) {
                  // First three pages
                  if (i < 3) return pageNum;
                } else if (currentPage >= totalPages - 2) {
                  // Last three pages
                  return totalPages - 2 + i;
                } else {
                  // Current page and neighbors
                  return currentPage - 1 + i;
                }
              }
              return pageNum;
            }).map((pageNum) => (
              <Button
                key={pageNum}
                variant={currentPage === pageNum ? "default" : "outline"}
                onClick={() => setCurrentPage(pageNum)}
                className={
                  currentPage === pageNum
                    ? "bg-blue-600 hover:bg-blue-700 text-white"
                    : "border-neutral-700 text-white hover:bg-neutral-800"
                }
              >
                {pageNum}
              </Button>
            ))}

            {totalPages > 3 && currentPage < totalPages - 2 && (
              <>
                <span className="flex items-center text-neutral-500">...</span>
                <Button
                  variant="outline"
                  onClick={() => setCurrentPage(totalPages)}
                  className="border-neutral-700 text-white hover:bg-neutral-800"
                >
                  {totalPages}
                </Button>
              </>
            )}

            <Button
              variant="outline"
              size="icon"
              onClick={() =>
                setCurrentPage((prev) => Math.min(prev + 1, totalPages))
              }
              disabled={currentPage === totalPages}
              className="border-neutral-700 text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Recommendations with Twitter-style cards */}
        <div className="mt-12">
          <h2 className="text-xl font-semibold mb-4 text-white">For You</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="border-neutral-800 bg-neutral-900 overflow-hidden">
              <div className="bg-gradient-to-r from-blue-900 to-blue-800 p-3">
                <h3 className="font-medium text-white">
                  Based on Your Profile
                </h3>
              </div>
              <CardContent className="p-4">
                <p className="text-sm mb-3 text-neutral-300">
                  Your tech and gaming content performs well. Try these
                  campaigns:
                </p>
                <ul className="text-sm space-y-3">
                  <li className="flex items-center space-x-2">
                    <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
                      <BarChart className="h-4 w-4 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-blue-400 hover:underline cursor-pointer">
                        Gaming Accessories Review
                      </p>
                      <p className="text-xs text-neutral-500">
                        8 slots left · $500 potential
                      </p>
                    </div>
                  </li>
                  <li className="flex items-center space-x-2">
                    <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
                      <Coins className="h-4 w-4 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-blue-400 hover:underline cursor-pointer">
                        Crypto Education Series
                      </p>
                      <p className="text-xs text-neutral-500">
                        5 slots left · $750 potential
                      </p>
                    </div>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card className="border-neutral-800 bg-neutral-900 overflow-hidden">
              <div className="bg-gradient-to-r from-green-900 to-green-800 p-3">
                <h3 className="font-medium text-white">
                  High Earning Potential
                </h3>
              </div>
              <CardContent className="p-4">
                <p className="text-sm mb-3 text-neutral-300">
                  These campaigns offer the highest potential earnings:
                </p>
                <ul className="text-sm space-y-3">
                  <li className="flex items-center space-x-2">
                    <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
                      <TrendingUp className="h-4 w-4 text-green-400" />
                    </div>
                    <div>
                      <p className="text-blue-400 hover:underline cursor-pointer">
                        Travel Destination Showcase
                      </p>
                      <p className="text-xs text-neutral-500">
                        3 slots left · $1,000 potential
                      </p>
                    </div>
                  </li>
                  <li className="flex items-center space-x-2">
                    <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
                      <TrendingUp className="h-4 w-4 text-green-400" />
                    </div>
                    <div>
                      <p className="text-blue-400 hover:underline cursor-pointer">
                        Crypto Education Series
                      </p>
                      <p className="text-xs text-neutral-500">
                        5 slots left · $750 potential
                      </p>
                    </div>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card className="border-neutral-800 bg-neutral-900 overflow-hidden">
              <div className="bg-gradient-to-r from-purple-900 to-purple-800 p-3">
                <h3 className="font-medium text-white">Quick Opportunities</h3>
              </div>
              <CardContent className="p-4">
                <p className="text-sm mb-3 text-neutral-300">
                  Easy campaigns with fast approval:
                </p>
                <ul className="text-sm space-y-3">
                  <li className="flex items-center space-x-2">
                    <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
                      <Clock className="h-4 w-4 text-purple-400" />
                    </div>
                    <div>
                      <p className="text-blue-400 hover:underline cursor-pointer">
                        Summer Product Launch
                      </p>
                      <p className="text-xs text-neutral-500">
                        Open campaign · 30 min estimated
                      </p>
                    </div>
                  </li>
                  <li className="flex items-center space-x-2">
                    <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
                      <Clock className="h-4 w-4 text-purple-400" />
                    </div>
                    <div>
                      <p className="text-blue-400 hover:underline cursor-pointer">
                        Food Recipe Collaboration
                      </p>
                      <p className="text-xs text-neutral-500">
                        Open campaign · 60 min estimated
                      </p>
                    </div>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

// "use client";

// import { useState, useEffect } from "react";
// import { useRouter } from "next/navigation";
// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import { Badge } from "@/components/ui/badge";
// import { Card, CardContent, CardFooter } from "@/components/ui/card";
// import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
// import { Checkbox } from "@/components/ui/checkbox";
// import { Label } from "@/components/ui/label";
// import { Slider } from "@/components/ui/slider";
// import {
//   Select,
//   SelectContent,
//   SelectItem,
//   SelectTrigger,
//   SelectValue,
// } from "@/components/ui/select";
// import {
//   Sheet,
//   SheetContent,
//   SheetHeader,
//   SheetTitle,
//   SheetDescription,
//   SheetFooter,
//   SheetClose,
//   SheetTrigger,
// } from "@/components/ui/sheet";
// import {
//   Search,
//   Filter,
//   Briefcase,
//   Clock,
//   Coins,
//   TrendingUp,
//   SlidersHorizontal,
//   X,
//   BarChart,
//   RefreshCw,
//   ArrowUpDown,
//   Tag,
//   Calendar,
//   Star,
//   Check,
//   ChevronLeft,
//   ChevronRight,
// } from "lucide-react";
// import Link from "next/link";

// // Mock data - would come from API
// const campaigns = [
//   {
//     id: "1",
//     name: "Summer Product Launch",
//     description: "Promote our new summer collection with lifestyle content.",
//     brandName: "Fashion Brand",
//     brandLogo: "/brands/fashion-brand.png",
//     brandVerified: true,
//     type: "open", // open or approval
//     category: "fashion",
//     tags: ["summer", "lifestyle", "clothing"],
//     baseFee: 200,
//     bonusFee: 100,
//     bonusMetric: "engagement",
//     bonusThreshold: 500,
//     deadline: "2025-07-15",
//     applicants: 12,
//     slots: 20,
//     createdAt: "2025-06-01",
//     minFollowers: 5000,
//     featured: true,
//     difficulty: "easy",
//     estimatedTime: 30, // minutes
//     contentTypes: ["image", "video"],
//     region: "global",
//   },
//   {
//     id: "2",
//     name: "Crypto Education Series",
//     description: "Create educational content about our new DeFi platform.",
//     brandName: "BlockChain Inc",
//     brandLogo: "/brands/blockchain-inc.png",
//     brandVerified: true,
//     type: "approval", // open or approval
//     category: "crypto",
//     tags: ["defi", "education", "crypto", "blockchain"],
//     baseFee: 500,
//     bonusFee: 250,
//     bonusMetric: "clicks",
//     bonusThreshold: 100,
//     deadline: "2025-07-30",
//     applicants: 23,
//     slots: 5,
//     createdAt: "2025-06-05",
//     minFollowers: 10000,
//     featured: false,
//     difficulty: "medium",
//     estimatedTime: 60, // minutes
//     contentTypes: ["text", "thread"],
//     region: "global",
//   },
//   {
//     id: "3",
//     name: "Gaming Accessories Review",
//     description: "Review our new line of premium gaming accessories.",
//     brandName: "GameTech",
//     brandLogo: "/brands/gametech.png",
//     brandVerified: true,
//     type: "approval",
//     category: "gaming",
//     tags: ["gaming", "tech", "review", "accessories"],
//     baseFee: 300,
//     bonusFee: 200,
//     bonusMetric: "engagement",
//     bonusThreshold: 600,
//     deadline: "2025-08-15",
//     applicants: 18,
//     slots: 8,
//     createdAt: "2025-06-08",
//     minFollowers: 8000,
//     featured: true,
//     difficulty: "hard",
//     estimatedTime: 90, // minutes
//     contentTypes: ["video", "image", "text"],
//     region: "us",
//   },
//   {
//     id: "4",
//     name: "Fitness Challenge",
//     description: "Promote our 30-day fitness challenge and workout app.",
//     brandName: "FitLife",
//     brandLogo: "/brands/fitlife.png",
//     brandVerified: false,
//     type: "open",
//     category: "health",
//     tags: ["fitness", "health", "challenge", "workout"],
//     baseFee: 150,
//     bonusFee: 100,
//     bonusMetric: "engagement",
//     bonusThreshold: 400,
//     deadline: "2025-07-25",
//     applicants: 9,
//     slots: 15,
//     createdAt: "2025-06-10",
//     minFollowers: 3000,
//     featured: false,
//     difficulty: "medium",
//     estimatedTime: 45, // minutes
//     contentTypes: ["image", "video"],
//     region: "global",
//   },
//   {
//     id: "5",
//     name: "Travel Destination Showcase",
//     description: "Share your experiences at our luxury resort destinations.",
//     brandName: "Wanderlust Resorts",
//     brandLogo: "/brands/wanderlust.png",
//     brandVerified: true,
//     type: "approval",
//     category: "travel",
//     tags: ["travel", "luxury", "resort", "vacation"],
//     baseFee: 600,
//     bonusFee: 400,
//     bonusMetric: "clicks",
//     bonusThreshold: 200,
//     deadline: "2025-09-01",
//     applicants: 32,
//     slots: 3,
//     createdAt: "2025-06-03",
//     minFollowers: 20000,
//     featured: true,
//     difficulty: "hard",
//     estimatedTime: 120, // minutes
//     contentTypes: ["image", "video", "thread"],
//     region: "global",
//   },
//   {
//     id: "6",
//     name: "Food Recipe Collaboration",
//     description:
//       "Create and share unique recipes using our organic ingredients.",
//     brandName: "Nature's Pantry",
//     brandLogo: "/brands/naturespantry.png",
//     brandVerified: true,
//     type: "open",
//     category: "food",
//     tags: ["food", "recipe", "organic", "cooking"],
//     baseFee: 250,
//     bonusFee: 150,
//     bonusMetric: "engagement",
//     bonusThreshold: 450,
//     deadline: "2025-08-10",
//     applicants: 14,
//     slots: 12,
//     createdAt: "2025-06-12",
//     minFollowers: 5000,
//     featured: false,
//     difficulty: "medium",
//     estimatedTime: 60, // minutes
//     contentTypes: ["image", "text"],
//     region: "europe",
//   },
// ];

// // Categories for filtering
// const categories = [
//   { id: "fashion", name: "Fashion & Style", icon: "👗" },
//   { id: "crypto", name: "Crypto & Web3", icon: "🔐" },
//   { id: "gaming", name: "Gaming", icon: "🎮" },
//   { id: "health", name: "Health & Fitness", icon: "💪" },
//   { id: "tech", name: "Technology", icon: "💻" },
//   { id: "travel", name: "Travel", icon: "✈️" },
//   { id: "food", name: "Food & Cooking", icon: "🍳" },
//   { id: "beauty", name: "Beauty", icon: "💄" },
//   { id: "business", name: "Business", icon: "💼" },
//   { id: "education", name: "Education", icon: "📚" },
//   { id: "entertainment", name: "Entertainment", icon: "🎬" },
//   { id: "finance", name: "Finance", icon: "💰" },
// ];

// // All possible content types
// const contentTypes = [
//   { id: "text", name: "Text Post" },
//   { id: "image", name: "Image" },
//   { id: "video", name: "Video" },
//   { id: "thread", name: "Thread" },
//   { id: "poll", name: "Poll" },
//   { id: "link", name: "Link Share" },
// ];

// // All possible regions
// const regions = [
//   { id: "global", name: "Global" },
//   { id: "us", name: "United States" },
//   { id: "europe", name: "Europe" },
//   { id: "asia", name: "Asia" },
//   { id: "australia", name: "Australia" },
//   { id: "africa", name: "Africa" },
//   { id: "southamerica", name: "South America" },
// ];

// export default function CampaignMarketplace() {
//   const router = useRouter();

//   // Main filters
//   const [campaignType, setCampaignType] = useState<string>("all");
//   const [searchQuery, setSearchQuery] = useState("");
//   const [selectedCategory, setSelectedCategory] = useState<string>("all");
//   const [sortBy, setSortBy] = useState<string>("created");
//   const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
//   const [showFeaturedOnly, setShowFeaturedOnly] = useState<boolean>(false);

//   // Advanced filters (now in a side sheet)
//   const [filterTags, setFilterTags] = useState<string[]>([]);
//   const [paymentRange, setPaymentRange] = useState<[number, number]>([0, 1000]);
//   const [followerRange, setFollowerRange] = useState<[number, number]>([
//     0, 50000,
//   ]);
//   const [selectedContentTypes, setSelectedContentTypes] = useState<string[]>(
//     []
//   );
//   const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
//   const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>(
//     []
//   );
//   const [activeFiltersCount, setActiveFiltersCount] = useState<number>(0);

//   // UI states
//   const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
//   const [currentPage, setCurrentPage] = useState(1);
//   const campaignsPerPage = 6;

//   // Calculate active filters count
//   useEffect(() => {
//     let count = 0;
//     if (campaignType !== "all") count++;
//     if (selectedCategory !== "all") count++;
//     if (showFeaturedOnly) count++;
//     if (filterTags.length > 0) count++;
//     if (paymentRange[0] > 0 || paymentRange[1] < 1000) count++;
//     if (followerRange[0] > 0 || followerRange[1] < 50000) count++;
//     if (selectedContentTypes.length > 0) count++;
//     if (selectedRegions.length > 0) count++;
//     if (selectedDifficulties.length > 0) count++;

//     setActiveFiltersCount(count);
//   }, [
//     campaignType,
//     selectedCategory,
//     showFeaturedOnly,
//     filterTags,
//     paymentRange,
//     followerRange,
//     selectedContentTypes,
//     selectedRegions,
//     selectedDifficulties,
//   ]);

//   // Reset all filters
//   const resetFilters = () => {
//     setCampaignType("all");
//     setSelectedCategory("all");
//     setShowFeaturedOnly(false);
//     setFilterTags([]);
//     setPaymentRange([0, 1000]);
//     setFollowerRange([0, 50000]);
//     setSelectedContentTypes([]);
//     setSelectedRegions([]);
//     setSelectedDifficulties([]);
//     setSortBy("created");
//     setSortOrder("desc");
//   };

//   // Toggle tag filter
//   const toggleTagFilter = (tag: string) => {
//     if (filterTags.includes(tag)) {
//       setFilterTags(filterTags.filter((t) => t !== tag));
//     } else {
//       setFilterTags([...filterTags, tag]);
//     }
//   };

//   // Toggle content type filter
//   const toggleContentType = (typeId: string) => {
//     if (selectedContentTypes.includes(typeId)) {
//       setSelectedContentTypes(selectedContentTypes.filter((t) => t !== typeId));
//     } else {
//       setSelectedContentTypes([...selectedContentTypes, typeId]);
//     }
//   };

//   // Toggle region filter
//   const toggleRegion = (regionId: string) => {
//     if (selectedRegions.includes(regionId)) {
//       setSelectedRegions(selectedRegions.filter((r) => r !== regionId));
//     } else {
//       setSelectedRegions([...selectedRegions, regionId]);
//     }
//   };

//   // Toggle difficulty filter
//   const toggleDifficulty = (difficulty: string) => {
//     if (selectedDifficulties.includes(difficulty)) {
//       setSelectedDifficulties(
//         selectedDifficulties.filter((d) => d !== difficulty)
//       );
//     } else {
//       setSelectedDifficulties([...selectedDifficulties, difficulty]);
//     }
//   };

//   // Apply all filters and sorting to campaigns
//   const filteredCampaigns = campaigns
//     .filter((campaign) => {
//       // Basic filters
//       const matchesType =
//         campaignType === "all" || campaign.type === campaignType;
//       const matchesSearch =
//         campaign.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
//         campaign.brandName.toLowerCase().includes(searchQuery.toLowerCase()) ||
//         campaign.description.toLowerCase().includes(searchQuery.toLowerCase());
//       const matchesCategory =
//         selectedCategory === "all" || campaign.category === selectedCategory;
//       const matchesFeatured = !showFeaturedOnly || campaign.featured;

//       // Advanced filters
//       const matchesTags =
//         filterTags.length === 0 ||
//         filterTags.some((tag) => campaign.tags.includes(tag));
//       const totalPayment = campaign.baseFee + campaign.bonusFee;
//       const matchesPayment =
//         totalPayment >= paymentRange[0] && totalPayment <= paymentRange[1];
//       const matchesFollowers =
//         campaign.minFollowers >= followerRange[0] &&
//         campaign.minFollowers <= followerRange[1];
//       const matchesContentTypes =
//         selectedContentTypes.length === 0 ||
//         selectedContentTypes.some((type) =>
//           campaign.contentTypes.includes(type)
//         );
//       const matchesRegion =
//         selectedRegions.length === 0 ||
//         selectedRegions.includes(campaign.region);
//       const matchesDifficulty =
//         selectedDifficulties.length === 0 ||
//         selectedDifficulties.includes(campaign.difficulty);

//       return (
//         matchesType &&
//         matchesSearch &&
//         matchesCategory &&
//         matchesFeatured &&
//         matchesTags &&
//         matchesPayment &&
//         matchesFollowers &&
//         matchesContentTypes &&
//         matchesRegion &&
//         matchesDifficulty
//       );
//     })
//     .sort((a, b) => {
//       let comparison = 0;

//       if (sortBy === "created") {
//         comparison =
//           new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
//       } else if (sortBy === "payment") {
//         comparison = a.baseFee + a.bonusFee - (b.baseFee + b.bonusFee);
//       } else if (sortBy === "deadline") {
//         comparison =
//           new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
//       } else if (sortBy === "slots") {
//         comparison = a.slots - a.applicants - (b.slots - b.applicants);
//       }

//       return sortOrder === "desc" ? -comparison : comparison;
//     });

//   // Pagination
//   const indexOfLastCampaign = currentPage * campaignsPerPage;
//   const indexOfFirstCampaign = indexOfLastCampaign - campaignsPerPage;
//   const currentCampaigns = filteredCampaigns.slice(
//     indexOfFirstCampaign,
//     indexOfLastCampaign
//   );
//   const totalPages = Math.ceil(filteredCampaigns.length / campaignsPerPage);

//   // Get all unique tags from campaigns for filters
//   const allTags = [...new Set(campaigns.flatMap((campaign) => campaign.tags))];

//   const handleApply = (campaignId: string, campaignType: string) => {
//     if (campaignType === "open") {
//       // For open campaigns, go directly to content creation
//       router.push(`/campaigns/${campaignId}/create`);
//     } else {
//       // For approval-based campaigns, go to application form
//       router.push(`/campaigns/${campaignId}/apply`);
//     }
//   };

//   const toggleSortOrder = () => {
//     setSortOrder(sortOrder === "desc" ? "asc" : "desc");
//   };

//   return (
//     <div className="min-h-screen bg-black text-white pb-16">
//       {/* Header section with gradient */}
//       <div className="bg-gradient-to-b from-blue-950 to-black pt-8 pb-6 px-4 md:px-8">
//         <div className="container mx-auto max-w-6xl">
//           <h1 className="text-3xl font-bold mb-2">Campaign Marketplace</h1>
//           <p className="text-neutral-400">
//             Find and collaborate on branded campaigns that match your audience
//           </p>
//         </div>
//       </div>

//       <div className="container mx-auto max-w-6xl px-4 -mt-6">
//         {/* Main search and filters */}
//         <div className="bg-neutral-900 rounded-xl border border-neutral-800 p-4 mb-6 shadow-lg">
//           <div className="flex flex-col md:flex-row gap-4">
//             <div className="relative flex-1">
//               <Search className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
//               <Input
//                 placeholder="Search campaigns, brands, or keywords"
//                 className="pl-10 bg-neutral-950 border-neutral-800 text-white focus:border-blue-500 focus:ring-blue-500"
//                 value={searchQuery}
//                 onChange={(e) => setSearchQuery(e.target.value)}
//               />
//             </div>

//             <div className="flex gap-2">
//               <Select value={sortBy} onValueChange={setSortBy}>
//                 <SelectTrigger className="w-[140px] bg-neutral-950 border-neutral-800 text-white">
//                   <SelectValue placeholder="Sort by" />
//                 </SelectTrigger>
//                 <SelectContent className="bg-neutral-900 border-neutral-800 text-white">
//                   <SelectItem value="created">Newest</SelectItem>
//                   <SelectItem value="payment">Highest Paying</SelectItem>
//                   <SelectItem value="deadline">Deadline</SelectItem>
//                   <SelectItem value="slots">Available Slots</SelectItem>
//                 </SelectContent>
//               </Select>

//               <Button
//                 variant="outline"
//                 size="icon"
//                 onClick={toggleSortOrder}
//                 className="border-neutral-800 text-white hover:bg-neutral-800"
//               >
//                 <ArrowUpDown className="h-4 w-4" />
//               </Button>

//               <Sheet
//                 open={isFilterDrawerOpen}
//                 onOpenChange={setIsFilterDrawerOpen}
//               >
//                 <SheetTrigger asChild>
//                   <Button
//                     variant={activeFiltersCount > 0 ? "default" : "outline"}
//                     className={
//                       activeFiltersCount > 0
//                         ? "flex items-center gap-1 bg-blue-600 hover:bg-blue-700 text-white"
//                         : "flex items-center gap-1 border-neutral-800 text-white hover:bg-neutral-800"
//                     }
//                   >
//                     <SlidersHorizontal className="h-4 w-4 mr-1" />
//                     Filters
//                     {activeFiltersCount > 0 && (
//                       <Badge
//                         variant="secondary"
//                         className="ml-1 h-5 w-5 p-0 flex items-center justify-center bg-blue-900 text-white"
//                       >
//                         {activeFiltersCount}
//                       </Badge>
//                     )}
//                   </Button>
//                 </SheetTrigger>
//                 <SheetContent
//                   className="bg-neutral-900 border-l border-neutral-800 text-white w-full sm:max-w-md"
//                   side="right"
//                 >
//                   <SheetHeader className="mb-4">
//                     <SheetTitle className="text-white flex items-center">
//                       <Filter className="h-5 w-5 mr-2 text-blue-400" />
//                       Advanced Filters
//                     </SheetTitle>
//                     <SheetDescription className="text-neutral-400">
//                       Refine your search with these campaign filters
//                     </SheetDescription>
//                   </SheetHeader>

//                   <div className="space-y-6">
//                     {/* Campaign Type */}
//                     <div>
//                       <h3 className="font-medium mb-2 text-white">
//                         Campaign Type
//                       </h3>
//                       <div className="flex gap-2">
//                         <Button
//                           variant={
//                             campaignType === "all" ? "default" : "outline"
//                           }
//                           size="sm"
//                           onClick={() => setCampaignType("all")}
//                           className={
//                             campaignType === "all"
//                               ? "bg-blue-600 hover:bg-blue-700"
//                               : "border-neutral-700 text-white hover:bg-neutral-800"
//                           }
//                         >
//                           All
//                         </Button>
//                         <Button
//                           variant={
//                             campaignType === "open" ? "default" : "outline"
//                           }
//                           size="sm"
//                           onClick={() => setCampaignType("open")}
//                           className={
//                             campaignType === "open"
//                               ? "bg-blue-600 hover:bg-blue-700"
//                               : "border-neutral-700 text-white hover:bg-neutral-800"
//                           }
//                         >
//                           Open
//                         </Button>
//                         <Button
//                           variant={
//                             campaignType === "approval" ? "default" : "outline"
//                           }
//                           size="sm"
//                           onClick={() => setCampaignType("approval")}
//                           className={
//                             campaignType === "approval"
//                               ? "bg-blue-600 hover:bg-blue-700"
//                               : "border-neutral-700 text-white hover:bg-neutral-800"
//                           }
//                         >
//                           Approval
//                         </Button>
//                       </div>
//                     </div>

//                     {/* Payment Range */}
//                     <div>
//                       <div className="flex justify-between mb-2">
//                         <h3 className="font-medium text-white">
//                           Payment Range
//                         </h3>
//                         <span className="text-sm text-blue-400">
//                           ${paymentRange[0]} - ${paymentRange[1]}
//                         </span>
//                       </div>
//                       <Slider
//                         value={paymentRange}
//                         min={0}
//                         max={1000}
//                         step={10}
//                         onValueChange={(value) =>
//                           setPaymentRange(value as [number, number])
//                         }
//                         className="mb-2"
//                       />
//                     </div>

//                     {/* Follower Requirement */}
//                     <div>
//                       <div className="flex justify-between mb-2">
//                         <h3 className="font-medium text-white">
//                           Follower Requirement
//                         </h3>
//                         <span className="text-sm text-blue-400">
//                           {followerRange[0].toLocaleString()} -{" "}
//                           {followerRange[1].toLocaleString()}
//                         </span>
//                       </div>
//                       <Slider
//                         value={followerRange}
//                         min={0}
//                         max={50000}
//                         step={1000}
//                         onValueChange={(value) =>
//                           setFollowerRange(value as [number, number])
//                         }
//                         className="mb-2"
//                       />
//                     </div>

//                     {/* Difficulty */}
//                     <div>
//                       <h3 className="font-medium mb-2 text-white">
//                         Difficulty
//                       </h3>
//                       <div className="flex gap-2">
//                         <Button
//                           variant={
//                             selectedDifficulties.includes("easy")
//                               ? "default"
//                               : "outline"
//                           }
//                           size="sm"
//                           onClick={() => toggleDifficulty("easy")}
//                           className={
//                             selectedDifficulties.includes("easy")
//                               ? "bg-blue-600 hover:bg-blue-700"
//                               : "border-neutral-700 text-white hover:bg-neutral-800"
//                           }
//                         >
//                           Easy
//                         </Button>
//                         <Button
//                           variant={
//                             selectedDifficulties.includes("medium")
//                               ? "default"
//                               : "outline"
//                           }
//                           size="sm"
//                           onClick={() => toggleDifficulty("medium")}
//                           className={
//                             selectedDifficulties.includes("medium")
//                               ? "bg-blue-600 hover:bg-blue-700"
//                               : "border-neutral-700 text-white hover:bg-neutral-800"
//                           }
//                         >
//                           Medium
//                         </Button>
//                         <Button
//                           variant={
//                             selectedDifficulties.includes("hard")
//                               ? "default"
//                               : "outline"
//                           }
//                           size="sm"
//                           onClick={() => toggleDifficulty("hard")}
//                           className={
//                             selectedDifficulties.includes("hard")
//                               ? "bg-blue-600 hover:bg-blue-700"
//                               : "border-neutral-700 text-white hover:bg-neutral-800"
//                           }
//                         >
//                           Hard
//                         </Button>
//                       </div>
//                     </div>

//                     {/* Content Types */}
//                     <div>
//                       <h3 className="font-medium mb-2 text-white">
//                         Content Types
//                       </h3>
//                       <div className="flex flex-wrap gap-2">
//                         {contentTypes.map((type) => (
//                           <Button
//                             key={type.id}
//                             variant={
//                               selectedContentTypes.includes(type.id)
//                                 ? "default"
//                                 : "outline"
//                             }
//                             size="sm"
//                             onClick={() => toggleContentType(type.id)}
//                             className={
//                               selectedContentTypes.includes(type.id)
//                                 ? "bg-blue-600 hover:bg-blue-700"
//                                 : "border-neutral-700 text-white hover:bg-neutral-800"
//                             }
//                           >
//                             {type.name}
//                           </Button>
//                         ))}
//                       </div>
//                     </div>

//                     {/* Regions */}
//                     <div>
//                       <h3 className="font-medium mb-2 text-white">Regions</h3>
//                       <div className="flex flex-wrap gap-2">
//                         {regions.map((region) => (
//                           <Button
//                             key={region.id}
//                             variant={
//                               selectedRegions.includes(region.id)
//                                 ? "default"
//                                 : "outline"
//                             }
//                             size="sm"
//                             onClick={() => toggleRegion(region.id)}
//                             className={
//                               selectedRegions.includes(region.id)
//                                 ? "bg-blue-600 hover:bg-blue-700"
//                                 : "border-neutral-700 text-white hover:bg-neutral-800"
//                             }
//                           >
//                             {region.name}
//                           </Button>
//                         ))}
//                       </div>
//                     </div>

//                     {/* Tags */}
//                     <div>
//                       <h3 className="font-medium mb-2 text-white">
//                         Popular Tags
//                       </h3>
//                       <div className="flex flex-wrap gap-2">
//                         {allTags.map((tag) => (
//                           <Button
//                             key={tag}
//                             variant={
//                               filterTags.includes(tag) ? "default" : "outline"
//                             }
//                             size="sm"
//                             onClick={() => toggleTagFilter(tag)}
//                             className={
//                               filterTags.includes(tag)
//                                 ? "bg-blue-600 hover:bg-blue-700"
//                                 : "border-neutral-700 text-white hover:bg-neutral-800"
//                             }
//                           >
//                             #{tag}
//                           </Button>
//                         ))}
//                       </div>
//                     </div>

//                     {/* Featured campaigns toggle */}
//                     <div className="flex items-center space-x-2 pt-2 border-t border-neutral-800">
//                       <Checkbox
//                         id="featured-only"
//                         checked={showFeaturedOnly}
//                         onCheckedChange={() =>
//                           setShowFeaturedOnly(!showFeaturedOnly)
//                         }
//                         className="border-neutral-600 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
//                       />
//                       <Label htmlFor="featured-only" className="text-white">
//                         Featured campaigns only
//                       </Label>
//                     </div>
//                   </div>

//                   <SheetFooter className="flex gap-3 mt-6 pt-4 border-t border-neutral-800">
//                     <Button
//                       variant="outline"
//                       onClick={resetFilters}
//                       className="border-neutral-700 text-white hover:bg-neutral-800"
//                     >
//                       <RefreshCw className="h-4 w-4 mr-1" />
//                       Reset All
//                     </Button>
//                     <SheetClose asChild>
//                       <Button className="bg-blue-600 hover:bg-blue-700">
//                         Apply Filters
//                       </Button>
//                     </SheetClose>
//                   </SheetFooter>
//                 </SheetContent>
//               </Sheet>
//             </div>
//           </div>
//         </div>

//         {/* Categories slider */}
//         <div className="bg-neutral-900 rounded-xl border border-neutral-800 p-4 mb-6 overflow-x-auto shadow-lg">
//           <div className="flex gap-2">
//             <Button
//               variant={selectedCategory === "all" ? "default" : "outline"}
//               size="sm"
//               onClick={() => setSelectedCategory("all")}
//               className={
//                 selectedCategory === "all"
//                   ? "bg-blue-600 hover:bg-blue-700"
//                   : "border-neutral-700 text-white hover:bg-neutral-800"
//               }
//             >
//               🔍 All Categories
//             </Button>

//             {categories.map((category) => (
//               <Button
//                 key={category.id}
//                 variant={
//                   selectedCategory === category.id ? "default" : "outline"
//                 }
//                 size="sm"
//                 onClick={() => setSelectedCategory(category.id)}
//                 className={
//                   selectedCategory === category.id
//                     ? "bg-blue-600 hover:bg-blue-700 whitespace-nowrap"
//                     : "border-neutral-700 text-white hover:bg-neutral-800 whitespace-nowrap"
//                 }
//               >
//                 <span className="mr-1">{category.icon}</span> {category.name}
//               </Button>
//             ))}
//           </div>
//         </div>

//         {/* Campaign type tabs */}
//         <Tabs
//           value={campaignType}
//           onValueChange={setCampaignType}
//           className="w-full mb-6"
//         >
//           <TabsList className="grid grid-cols-3 w-full bg-neutral-900 p-1 rounded-xl border border-neutral-800">
//             <TabsTrigger
//               value="all"
//               className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
//             >
//               All Campaigns
//             </TabsTrigger>
//             <TabsTrigger
//               value="open"
//               className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
//             >
//               Open Campaigns
//             </TabsTrigger>
//             <TabsTrigger
//               value="approval"
//               className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
//             >
//               Approval Required
//             </TabsTrigger>
//           </TabsList>
//         </Tabs>

//         {/* Results summary */}
//         <div className="flex justify-between items-center mb-4">
//           <h2 className="text-lg font-semibold text-white">
//             {filteredCampaigns.length}{" "}
//             {filteredCampaigns.length === 1 ? "campaign" : "campaigns"} found
//           </h2>
//           {activeFiltersCount > 0 && (
//             <Button
//               variant="ghost"
//               size="sm"
//               onClick={resetFilters}
//               className="text-neutral-400 hover:text-white hover:bg-neutral-800"
//             >
//               <RefreshCw className="h-4 w-4 mr-1" />
//               Reset all filters
//             </Button>
//           )}
//         </div>

//         {/* Campaign cards */}
//         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
//           {currentCampaigns.map((campaign, index) => (
//             <Card
//               key={campaign.id}
//               className="overflow-hidden border-neutral-800 bg-neutral-900 shadow-md hover:shadow-lg transition-shadow"
//             >
//               {campaign.featured && (
//                 <div className="bg-blue-600 text-white text-xs font-semibold py-1 px-3 text-center flex items-center justify-center">
//                   <Star className="h-3 w-3 mr-1 fill-white" />
//                   Featured Campaign
//                 </div>
//               )}
//               <div className="p-4 border-b border-neutral-800">
//                 <div className="flex items-start justify-between">
//                   <div className="flex items-center gap-2">
//                     {campaign.brandLogo ? (
//                       <div className="h-10 w-10 rounded-full bg-neutral-800 flex items-center justify-center overflow-hidden border border-neutral-700">
//                         <img
//                           src={campaign.brandLogo}
//                           alt={campaign.brandName}
//                           className="h-full w-full object-cover"
//                         />
//                       </div>
//                     ) : (
//                       <div className="h-10 w-10 rounded-full bg-blue-900 flex items-center justify-center">
//                         <Briefcase className="h-5 w-5 text-blue-400" />
//                       </div>
//                     )}
//                     <div>
//                       <h3 className="font-semibold text-white">
//                         {campaign.name}
//                       </h3>
//                       <div className="flex items-center text-sm text-neutral-400">
//                         <span>{campaign.brandName}</span>
//                         {campaign.brandVerified && (
//                           <Badge
//                             variant="secondary"
//                             className="ml-1 h-4 px-1 bg-blue-800 text-white"
//                           >
//                             <Check className="h-3 w-3 mr-0.5" /> Verified
//                           </Badge>
//                         )}
//                       </div>
//                     </div>
//                   </div>
//                   <Badge
//                     variant={campaign.type === "open" ? "secondary" : "outline"}
//                     className={
//                       campaign.type === "open"
//                         ? "bg-green-700 hover:bg-green-800 text-white"
//                         : "border-blue-800 text-blue-400"
//                     }
//                   >
//                     {campaign.type === "open" ? "Open Now" : "Apply"}
//                   </Badge>
//                 </div>
//               </div>
//               <Link href={`/campaigns/${index}`}>
//                 <CardContent className="p-4">
//                   <p className="text-sm mb-4 text-neutral-300 line-clamp-2">
//                     {campaign.description}
//                   </p>

//                   <div className="flex flex-wrap gap-1 mb-3">
//                     {campaign.tags.map((tag) => (
//                       <Badge
//                         key={tag}
//                         variant="outline"
//                         className="text-xs border-neutral-700 text-neutral-300 hover:text-blue-400"
//                       >
//                         #{tag}
//                       </Badge>
//                     ))}
//                   </div>

//                   <div className="grid grid-cols-2 gap-2 text-sm mb-4">
//                     <div className="flex items-center gap-1 text-neutral-300">
//                       <Coins className="h-4 w-4 text-blue-400" />
//                       <span>${campaign.baseFee} base</span>
//                     </div>
//                     <div className="flex items-center gap-1 text-neutral-300">
//                       <TrendingUp className="h-4 w-4 text-green-500" />
//                       <span>+${campaign.bonusFee} bonus</span>
//                     </div>
//                     <div className="flex items-center gap-1 text-neutral-300">
//                       <Clock className="h-4 w-4 text-neutral-400" />
//                       <span>
//                         Due {new Date(campaign.deadline).toLocaleDateString()}
//                       </span>
//                     </div>
//                     <div className="flex items-center gap-1 text-neutral-300">
//                       <Briefcase className="h-4 w-4 text-neutral-400" />
//                       <span>
//                         {campaign.slots - campaign.applicants}/{campaign.slots}{" "}
//                         open
//                       </span>
//                     </div>
//                   </div>

//                   <div className="flex flex-wrap gap-2">
//                     <div className="inline-flex items-center text-xs bg-neutral-800 px-2 py-1 rounded-full">
//                       <Calendar className="h-3 w-3 mr-1 text-blue-400" />
//                       {campaign.estimatedTime} min
//                     </div>
//                     <div className="inline-flex items-center text-xs bg-neutral-800 px-2 py-1 rounded-full">
//                       <BarChart className="h-3 w-3 mr-1 text-blue-400" />
//                       {campaign.difficulty}
//                     </div>
//                     <div className="inline-flex items-center text-xs bg-neutral-800 px-2 py-1 rounded-full">
//                       <Tag className="h-3 w-3 mr-1 text-blue-400" />
//                       {campaign.contentTypes.join(", ")}
//                     </div>
//                   </div>
//                 </CardContent>
//               </Link>

//               <CardFooter className="p-4 border-t border-neutral-800 bg-neutral-950">
//                 <Button
//                   className="w-full bg-blue-600 hover:bg-blue-700 text-white"
//                   onClick={() => handleApply(campaign.id, campaign.type)}
//                 >
//                   {campaign.type === "open" ? "Start Creating" : "Apply Now"}
//                 </Button>
//               </CardFooter>
//             </Card>
//           ))}
//         </div>

//         {/* Empty state */}
//         {filteredCampaigns.length === 0 && (
//           <div className="text-center py-12 border rounded-xl border-neutral-800 bg-neutral-900">
//             <h3 className="text-lg font-medium mb-2 text-white">
//               No campaigns found
//             </h3>
//             <p className="text-neutral-400 mb-4">
//               Try adjusting your filters or search query
//             </p>
//             <Button
//               variant="outline"
//               onClick={resetFilters}
//               className="border-neutral-700 text-white hover:bg-neutral-800"
//             >
//               Reset Filters
//             </Button>
//           </div>
//         )}

//         {/* Pagination */}
//         {filteredCampaigns.length > campaignsPerPage && (
//           <div className="flex justify-center mt-8 gap-2">
//             <Button
//               variant="outline"
//               size="icon"
//               onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
//               disabled={currentPage === 1}
//               className="border-neutral-700 text-white hover:bg-neutral-800 disabled:opacity-50"
//             >
//               <ChevronLeft className="h-4 w-4" />
//             </Button>

//             {Array.from({ length: Math.min(totalPages, 3) }, (_, i) => {
//               const pageNum = i + 1;
//               // Show first, current, and last if many pages
//               if (totalPages > 3) {
//                 if (currentPage <= 3) {
//                   // First three pages
//                   if (i < 3) return pageNum;
//                 } else if (currentPage >= totalPages - 2) {
//                   // Last three pages
//                   return totalPages - 2 + i;
//                 } else {
//                   // Current page and neighbors
//                   return currentPage - 1 + i;
//                 }
//               }
//               return pageNum;
//             }).map((pageNum) => (
//               <Button
//                 key={pageNum}
//                 variant={currentPage === pageNum ? "default" : "outline"}
//                 onClick={() => setCurrentPage(pageNum)}
//                 className={
//                   currentPage === pageNum
//                     ? "bg-blue-600 hover:bg-blue-700 text-white"
//                     : "border-neutral-700 text-white hover:bg-neutral-800"
//                 }
//               >
//                 {pageNum}
//               </Button>
//             ))}

//             {totalPages > 3 && currentPage < totalPages - 2 && (
//               <>
//                 <span className="flex items-center text-neutral-500">...</span>
//                 <Button
//                   variant="outline"
//                   onClick={() => setCurrentPage(totalPages)}
//                   className="border-neutral-700 text-white hover:bg-neutral-800"
//                 >
//                   {totalPages}
//                 </Button>
//               </>
//             )}

//             <Button
//               variant="outline"
//               size="icon"
//               onClick={() =>
//                 setCurrentPage((prev) => Math.min(prev + 1, totalPages))
//               }
//               disabled={currentPage === totalPages}
//               className="border-neutral-700 text-white hover:bg-neutral-800 disabled:opacity-50"
//             >
//               <ChevronRight className="h-4 w-4" />
//             </Button>
//           </div>
//         )}

//         {/* Recommendations with Twitter-style cards */}
//         <div className="mt-12">
//           <h2 className="text-xl font-semibold mb-4 text-white">For You</h2>
//           <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
//             <Card className="border-neutral-800 bg-neutral-900 overflow-hidden">
//               <div className="bg-gradient-to-r from-blue-900 to-blue-800 p-3">
//                 <h3 className="font-medium text-white">
//                   Based on Your Profile
//                 </h3>
//               </div>
//               <CardContent className="p-4">
//                 <p className="text-sm mb-3 text-neutral-300">
//                   Your tech and gaming content performs well. Try these
//                   campaigns:
//                 </p>
//                 <ul className="text-sm space-y-3">
//                   <li className="flex items-center space-x-2">
//                     <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
//                       <BarChart className="h-4 w-4 text-blue-400" />
//                     </div>
//                     <div>
//                       <p className="text-blue-400 hover:underline cursor-pointer">
//                         Gaming Accessories Review
//                       </p>
//                       <p className="text-xs text-neutral-500">
//                         8 slots left · $500 potential
//                       </p>
//                     </div>
//                   </li>
//                   <li className="flex items-center space-x-2">
//                     <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
//                       <Coins className="h-4 w-4 text-blue-400" />
//                     </div>
//                     <div>
//                       <p className="text-blue-400 hover:underline cursor-pointer">
//                         Crypto Education Series
//                       </p>
//                       <p className="text-xs text-neutral-500">
//                         5 slots left · $750 potential
//                       </p>
//                     </div>
//                   </li>
//                 </ul>
//               </CardContent>
//             </Card>

//             <Card className="border-neutral-800 bg-neutral-900 overflow-hidden">
//               <div className="bg-gradient-to-r from-green-900 to-green-800 p-3">
//                 <h3 className="font-medium text-white">
//                   High Earning Potential
//                 </h3>
//               </div>
//               <CardContent className="p-4">
//                 <p className="text-sm mb-3 text-neutral-300">
//                   These campaigns offer the highest potential earnings:
//                 </p>
//                 <ul className="text-sm space-y-3">
//                   <li className="flex items-center space-x-2">
//                     <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
//                       <TrendingUp className="h-4 w-4 text-green-400" />
//                     </div>
//                     <div>
//                       <p className="text-blue-400 hover:underline cursor-pointer">
//                         Travel Destination Showcase
//                       </p>
//                       <p className="text-xs text-neutral-500">
//                         3 slots left · $1,000 potential
//                       </p>
//                     </div>
//                   </li>
//                   <li className="flex items-center space-x-2">
//                     <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
//                       <TrendingUp className="h-4 w-4 text-green-400" />
//                     </div>
//                     <div>
//                       <p className="text-blue-400 hover:underline cursor-pointer">
//                         Crypto Education Series
//                       </p>
//                       <p className="text-xs text-neutral-500">
//                         5 slots left · $750 potential
//                       </p>
//                     </div>
//                   </li>
//                 </ul>
//               </CardContent>
//             </Card>

//             <Card className="border-neutral-800 bg-neutral-900 overflow-hidden">
//               <div className="bg-gradient-to-r from-purple-900 to-purple-800 p-3">
//                 <h3 className="font-medium text-white">Quick Opportunities</h3>
//               </div>
//               <CardContent className="p-4">
//                 <p className="text-sm mb-3 text-neutral-300">
//                   Easy campaigns with fast approval:
//                 </p>
//                 <ul className="text-sm space-y-3">
//                   <li className="flex items-center space-x-2">
//                     <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
//                       <Clock className="h-4 w-4 text-purple-400" />
//                     </div>
//                     <div>
//                       <p className="text-blue-400 hover:underline cursor-pointer">
//                         Summer Product Launch
//                       </p>
//                       <p className="text-xs text-neutral-500">
//                         Open campaign · 30 min estimated
//                       </p>
//                     </div>
//                   </li>
//                   <li className="flex items-center space-x-2">
//                     <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
//                       <Clock className="h-4 w-4 text-purple-400" />
//                     </div>
//                     <div>
//                       <p className="text-blue-400 hover:underline cursor-pointer">
//                         Food Recipe Collaboration
//                       </p>
//                       <p className="text-xs text-neutral-500">
//                         Open campaign · 60 min estimated
//                       </p>
//                     </div>
//                   </li>
//                 </ul>
//               </CardContent>
//             </Card>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }
