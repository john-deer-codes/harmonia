// File: app/campaigns/page.tsx
"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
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
  Zap,
  Users,
  MapPin,
  Target,
  Award,
  UserCheck,
} from "lucide-react";
import Link from "next/link";
import {
  Campaign,
  CampaignType,
  useApplyToCampaign,
  useCampaigns,
} from "@/hooks/helm/campaign-management-data-access";
import { debounce } from "lodash";
import { draftStorage } from "@/utils/draftStorage";
import { differenceInDays } from "date-fns";
import toast from "react-hot-toast";
import { useUserAccount } from "@/components/editor/context/account";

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

const statusLabelMap: Record<string, string> = {
  draft: "Draft",
  upcoming: "Not Started",
  accepting_apps: "Applications Open",
  reviewing: "Reviewing",
  active: "Active",
  paused: "Paused",
  cancelled: "Cancelled",
  ended: "Ended",
};

// Helper to determine if today is within the application period
const isWithinApplicationPeriod = (campaign: Campaign) => {
  const now = Date.now();
  const appStart = campaign.applicationStartDate
    ? new Date(campaign.applicationStartDate).getTime()
    : 0;
  const appEnd = campaign.applicationEndDate
    ? new Date(campaign.applicationEndDate).getTime()
    : 0;
  return now >= appStart && now <= appEnd;
};

// Helper to get days left until application end
const getApplicationDaysLeft = (campaign: Campaign) => {
  if (!campaign.applicationEndDate) return null;
  const now = new Date();
  const appEnd = new Date(campaign.applicationEndDate);
  const days = differenceInDays(appEnd, now);
  return days >= 0 ? days : 0;
};

// Update getCampaignAction to use application period for approval campaigns
const getCampaignAction = (campaign: Campaign) => {
  const status = String(campaign.status);
  const { campaignType } = campaign;
  if (campaignType === "approval") {
    if (!isWithinApplicationPeriod(campaign)) {
      if (
        Date.now() <
        (campaign.applicationStartDate
          ? new Date(campaign.applicationStartDate).getTime()
          : 0)
      ) {
        return { label: "Applications Not Open", enabled: false };
      } else {
        return { label: "Applications Closed", enabled: false };
      }
    }
    if (status === "accepting_apps") {
      return { label: "Apply Now", enabled: true };
    }
  }
  switch (status) {
    case "accepting_apps":
      return {
        label:
          campaignType === "open"
            ? "Start Creating"
            : campaignType === "bounty"
              ? "Start Creating for Bounty"
              : "Apply Now",
        enabled: true,
      };
    case "active":
      return {
        label:
          campaignType === "open"
            ? "Start Creating"
            : campaignType === "bounty"
              ? "Start Creating for Bounty"
              : "Submit Content",
        enabled: true,
      };
    case "paused":
      return { label: "Paused", enabled: false };
    case "reviewing":
      return { label: "Reviewing Applications", enabled: false };
    case "upcoming":
      return { label: "Not Started", enabled: false };
    case "draft":
      return { label: "Draft", enabled: false };
    case "cancelled":
      return { label: "Cancelled", enabled: false };
    case "ended":
      return { label: "Ended", enabled: false };
    default:
      return { label: "Unavailable", enabled: false };
  }
};

export default function CampaignMarketplace() {
  const router = useRouter();
  const { connected, publicKey } = useWallet();
  const { currentTeamId, getCurrentTeam, getCurrentSocialAccount } =
    useUserAccount();
  const {
    isPending: isCampaignApplicationPending,
    data: campaignApplicationData,
    mutateAsync: applyToCampaign,
  } = useApplyToCampaign();

  // Main filters
  const [campaignType, setCampaignType] = useState<CampaignType | "all">("all");
  // Separate state for the input value and the debounced search query
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  // const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("created");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [showFeaturedOnly, setShowFeaturedOnly] = useState<boolean>(false);

  // Advanced filters
  const [filterTags, setFilterTags] = useState<string[]>([]);
  const [paymentRange, setPaymentRange] = useState<[number, number]>([
    0, 1000000,
  ]);
  const [followerRange, setFollowerRange] = useState<[number, number]>([
    0, 50000,
  ]);
  const [selectedContentTypes, setSelectedContentTypes] = useState<string[]>(
    []
  );
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>(
    []
  );
  const [activeFiltersCount, setActiveFiltersCount] = useState<number>(0);

  // UI states
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [currentUserId, setCurrentUserId] = useState<string>("");

  const campaignsPerPage = 6;

  const debouncedSetSearchQuery = useCallback(
    debounce((value: string) => {
      setSearchQuery(value);
    }, 500), // 500ms delay
    []
  );

  // Update the debounced search when input changes
  useEffect(() => {
    debouncedSetSearchQuery(searchInput);

    // Cleanup function to cancel pending debounced calls
    return () => {
      debouncedSetSearchQuery.cancel();
    };
  }, [searchInput, debouncedSetSearchQuery]);

  // Load user details from localStorage
  // useEffect(() => {
  //   const fetchUserId = async () => {
  //     const userId = await draftStorage.getCurrentUserId();
  //     setCurrentUserId(userId || "");
  //   };
  //   fetchUserId();
  // }, []);

  // Build filters for the campaigns hook
  const campaignFilters = useMemo(() => {
    const filters: any = {
      activeOnly: false,
      page: currentPage,
      limit: campaignsPerPage,
    };
    if (searchQuery) filters.searchTerm = searchQuery;
    if (campaignType !== "all") filters.campaignType = campaignType;
    // Use currentTeamId for exclusion/ownership filters
    if (currentTeamId) {
      filters.excludeOwned = currentTeamId;
      filters.excludeApplied = currentTeamId;
    }
    filters.hasAvailableSlots = true;
    // Only show campaigns whose application end date is in the future
    filters.applicationEndDateAfter = new Date().toISOString();
    return filters;
  }, [campaignType, searchQuery, currentPage, currentTeamId]);

  // Use the campaigns hook
  const {
    data: campaignsResponse,
    isLoading,
    error,
    refetch,
  } = useCampaigns(campaignFilters);

  // Extract campaigns and pagination info
  const campaigns = useMemo(() => {
    console.dir(campaignsResponse, { depth: null });

    if (campaignsResponse?.data) {
      return Array.isArray(campaignsResponse.data)
        ? (campaignsResponse.data as Campaign[])
        : ([campaignsResponse.data] as Campaign[]);
    }
    return Array.isArray(campaignsResponse)
      ? (campaignsResponse as Campaign[])
      : ([] as Campaign[]);
  }, [campaignsResponse]);

  const pagination = useMemo(() => {
    return (
      campaignsResponse?.pagination || {
        page: 1,
        totalPages: 1,
        totalCount: campaigns.length,
      }
    );
  }, [campaignsResponse, campaigns.length]);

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
    setCurrentPage(1);
  };

  // Toggle filter functions
  const toggleTagFilter = (tag: string) => {
    setFilterTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleContentType = (typeId: string) => {
    setSelectedContentTypes((prev) =>
      prev.includes(typeId)
        ? prev.filter((t) => t !== typeId)
        : [...prev, typeId]
    );
  };

  const toggleRegion = (regionId: string) => {
    setSelectedRegions((prev) =>
      prev.includes(regionId)
        ? prev.filter((r) => r !== regionId)
        : [...prev, regionId]
    );
  };

  const toggleDifficulty = (difficulty: string) => {
    setSelectedDifficulties((prev) =>
      prev.includes(difficulty)
        ? prev.filter((d) => d !== difficulty)
        : [...prev, difficulty]
    );
  };

  // Apply client-side filters (for advanced filtering)
  const filteredCampaigns = useMemo(() => {
    return campaigns
      .filter((campaign: Campaign) => {
        // Campaign type filter
        const matchesCampaignType =
          campaignType === "all" || campaign.campaignType === campaignType;

        // Category filter
        const matchesCategory =
          selectedCategory === "all" ||
          campaign.creatorCategories?.includes(selectedCategory);

        // Featured filter
        const matchesFeatured = !showFeaturedOnly || campaign.featured;

        // Tags filter
        const matchesTags =
          filterTags.length === 0 ||
          filterTags.some((tag) => campaign.tags.includes(tag));

        // Payment range filter
        // TODO: this is finicky
        const totalPayment =
          campaign.baseFee +
          // Using the first prize for a Bounty own;
          (campaign.prizes?.[0]?.amount ?? 0) / 1_000_000 +
          // Using the whole engagement gallut for a Bounty PPC;
          (campaign.engagementMetrics?.reduce(
            (sum, prize) => sum + prize.value,
            0
          ) || 0) /
            1_000_000;

        // console.log(" total payment", totalPayment);

        const matchesPayment =
          totalPayment >= paymentRange[0] && totalPayment <= paymentRange[1];

        // Follower range filter
        const matchesFollowers =
          campaign.minFollowers >= followerRange[0] &&
          campaign.minFollowers <= followerRange[1];

        // Content types filter
        const matchesContentTypes =
          selectedContentTypes.length === 0 ||
          selectedContentTypes.some((type) =>
            campaign.allowedContentTypes?.includes(type)
          );

        // Region filter
        const matchesRegion =
          selectedRegions.length === 0 ||
          selectedRegions.includes(campaign.region || "global");

        // Difficulty filter
        const matchesDifficulty =
          selectedDifficulties.length === 0 ||
          selectedDifficulties.includes(campaign.difficulty || "medium");

        // console.log(
        //   "say god",
        //   matchesCategory,
        //   matchesFeatured,
        //   matchesTags,
        //   matchesPayment,
        //   matchesFollowers,
        //   matchesContentTypes,
        //   matchesRegion,
        //   matchesDifficulty
        // );

        return (
          matchesCampaignType &&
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
          const aPayment =
            a.baseFee +
            (a.prizes?.reduce((sum, prize) => sum + prize.amount, 0) || 0);
          const bPayment =
            b.baseFee +
            (b.prizes?.reduce((sum, prize) => sum + prize.amount, 0) || 0);
          comparison = aPayment - bPayment;
        } else if (sortBy === "deadline") {
          comparison =
            new Date(a.endDate).getTime() - new Date(b.endDate).getTime();
        } else if (sortBy === "slots") {
          const aSlots = a.availableSlots || 0;
          const bSlots = b.availableSlots || 0;
          comparison = aSlots - bSlots;
        }
        return sortOrder === "desc" ? -comparison : comparison;
      });
  }, [
    campaigns,
    campaignType,
    selectedCategory,
    showFeaturedOnly,
    filterTags,
    paymentRange,
    followerRange,
    selectedContentTypes,
    selectedRegions,
    selectedDifficulties,
    sortBy,
    sortOrder,
  ]);

  // Get all unique tags from campaigns for filters
  const allTags = useMemo(() => {
    return [
      ...new Set(campaigns.flatMap((campaign: Campaign) => campaign.tags)),
    ];
  }, [campaigns]);

  // Update handleApply to route correctly for approval campaigns
  const handleApply = async (
    campaignId: string,
    campaignType: CampaignType,
    campaign?: Campaign
  ) => {
    const currentSocialAccount =
      getCurrentSocialAccount && getCurrentSocialAccount();
    if (!currentTeamId || !currentSocialAccount) {
      toast.error("Please select a team and social account to apply.");
      return;
    }
    if (campaignType !== "approval") {
      // For open and bounty campaigns
      const response = await applyToCampaign({
        campaignId,
        pitch: "",
        engagementStats: [],
        teamId: currentTeamId,
        socialAccountId: currentSocialAccount.id,
        provider: currentSocialAccount.provider,
      });
      if (response && response.draftId) {
        const contentId = response.draftId;
        router.push(`/content/editor?content=${contentId}`);
      }
    } else {
      // For approval-based campaigns, go to application form
      router.push(`/campaigns/${campaignId}/apply`);
    }
  };

  const toggleSortOrder = () => {
    setSortOrder(sortOrder === "desc" ? "asc" : "desc");
  };

  // Get campaign type badge color
  const getCampaignTypeBadge = (type: CampaignType) => {
    switch (type) {
      case "open":
        return "bg-green-700 hover:bg-green-800 text-foreground";
      case "approval":
        return "border-blue-800 text-blue-400";
      case "bounty":
        return "bg-purple-700 hover:bg-purple-800 text-foreground";
      default:
        return "border-border text-muted-foreground";
    }
  };

  // Get campaign type label
  const getCampaignTypeLabel = (type: CampaignType) => {
    switch (type) {
      case "open":
        return "Open";
      case "approval":
        return "Apply";
      case "bounty":
        return "Bounty";
      default:
        return "Unknown";
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="flex flex-col items-center">
          <Loader2 className="h-12 w-12 text-blue-500 animate-spin mb-4" />
          <h3 className="text-xl font-medium text-foreground">
            Loading campaigns...
          </h3>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="container mx-auto py-8 px-4">
          <div className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
            <h3 className="text-xl font-medium text-foreground mb-2">Error</h3>
            <p className="text-muted-foreground mb-6">
              Failed to load campaigns. Please try again.
            </p>
            <Button
              onClick={() => refetch()}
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
    <div className="min-h-screen bg-background text-foreground pb-16">
      {/* Header section with gradient */}
      <div className="flex flex-col md:flex-row justify-between bg-gradient-to-b from-blue-950 to-black pt-8 pb-6 px-4 md:px-8">
        <div className="container mx-auto md:mx-0 max-w-6xl">
          <h1 className="text-3xl font-bold mb-2">Campaign Marketplace</h1>
          <p className="text-muted-foreground py-2">
            Find and collaborate on branded campaigns that match your audience
          </p>
        </div>
        <div className="w-full md:w-auto mt-4 md:mt-0 flex justify-center md:justify-end">
          <Link href="/campaigns/create">
            <button className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-full font-medium flex items-center transition-colors whitespace-nowrap">
              <Zap className="mr-2 h-5 w-5" />
              Create Campaign
            </button>
          </Link>
        </div>
      </div>

      <div className="container mx-auto max-w-6xl px-4 -mt-6">
        {/* Main search and filters */}
        <div className="bg-neutral-900 rounded-xl border border-neutral-800 p-4 mb-6 shadow-lg">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search campaigns, brands, or keywords"
                className="pl-10 bg-neutral-950 border-neutral-800 text-foreground focus:border-blue-500 focus:ring-blue-500"
                value={searchInput}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setSearchInput(e.target.value)
                }
              />
            </div>
            <div className="flex gap-2">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[140px] bg-neutral-950 border-neutral-800 text-foreground">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent className="bg-neutral-900 border-neutral-800 text-foreground">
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
                className="border-neutral-800 text-foreground hover:bg-neutral-800"
              >
                <ArrowUpDown className="h-4 w-4 mx-2" />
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
                        : "flex items-center gap-1 border-neutral-800 text-foreground hover:bg-neutral-800"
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
                  className="bg-neutral-900 border-l border-neutral-800 text-foreground w-full sm:max-w-md overflow-auto"
                  side="right"
                >
                  <SheetHeader className="mb-4">
                    <SheetTitle className="text-foreground flex items-center">
                      <Filter className="h-5 w-5 mr-2 text-blue-400" />
                      Advanced Filters
                    </SheetTitle>
                    <SheetDescription className="text-muted-foreground">
                      Refine your search with these campaign filters
                    </SheetDescription>
                  </SheetHeader>
                  <div className="space-y-6">
                    {/* Campaign Type */}
                    <div>
                      <h3 className="font-medium mb-2 text-foreground">
                        Campaign Type
                      </h3>
                      <div className="flex gap-2 flex-wrap">
                        <Button
                          variant={
                            campaignType === "all" ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => setCampaignType("all")}
                          className={
                            campaignType === "all"
                              ? "bg-blue-600 hover:bg-blue-700 text-white"
                              : "border-border text-foreground hover:bg-neutral-800"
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
                              ? "bg-blue-600 hover:bg-blue-700 text-white"
                              : "border-border text-foreground hover:bg-neutral-800"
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
                              ? "bg-blue-600 hover:bg-blue-700 text-white"
                              : "border-border text-foreground hover:bg-neutral-800"
                          }
                        >
                          Approval
                        </Button>
                        <Button
                          variant={
                            campaignType === "bounty" ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => setCampaignType("bounty")}
                          className={
                            campaignType === "bounty"
                              ? "bg-blue-600 hover:bg-blue-700 text-white"
                              : "border-border text-foreground hover:bg-neutral-800"
                          }
                        >
                          Bounty
                        </Button>
                      </div>
                    </div>

                    {/* Categories */}
                    <div>
                      <h3 className="font-medium mb-2 text-foreground">Category</h3>
                      <Select
                        value={selectedCategory}
                        onValueChange={setSelectedCategory}
                      >
                        <SelectTrigger className="bg-neutral-950 border-neutral-800 text-foreground">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent className="bg-neutral-900 border-neutral-800 text-foreground">
                          <SelectItem value="all">All Categories</SelectItem>
                          {categories.map((category) => (
                            <SelectItem key={category.id} value={category.id}>
                              {category.icon} {category.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Payment Range */}
                    <div>
                      <div className="flex justify-between mb-2">
                        <h3 className="font-medium text-foreground">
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
                        <h3 className="font-medium text-foreground">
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
                      <h3 className="font-medium mb-2 text-foreground">
                        Difficulty
                      </h3>
                      <div className="flex gap-2">
                        {["easy", "medium", "hard"].map((difficulty) => (
                          <Button
                            key={difficulty}
                            variant={
                              selectedDifficulties.includes(difficulty)
                                ? "default"
                                : "outline"
                            }
                            size="sm"
                            onClick={() => toggleDifficulty(difficulty)}
                            className={
                              selectedDifficulties.includes(difficulty)
                                ? "bg-blue-600 hover:bg-blue-700 text-white"
                                : "border-border text-foreground hover:bg-neutral-800"
                            }
                          >
                            {difficulty.charAt(0).toUpperCase() +
                              difficulty.slice(1)}
                          </Button>
                        ))}
                      </div>
                    </div>

                    {/* Content Types */}
                    <div>
                      <h3 className="font-medium mb-2 text-foreground">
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
                                ? "bg-blue-600 hover:bg-blue-700 text-white"
                                : "border-border text-foreground hover:bg-neutral-800"
                            }
                          >
                            {type.name}
                          </Button>
                        ))}
                      </div>
                    </div>

                    {/* Regions */}
                    <div>
                      <h3 className="font-medium mb-2 text-foreground">Regions</h3>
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
                                ? "bg-blue-600 hover:bg-blue-700 text-white"
                                : "border-border text-foreground hover:bg-neutral-800"
                            }
                          >
                            {region.name}
                          </Button>
                        ))}
                      </div>
                    </div>

                    {/* Tags */}
                    {allTags.length > 0 && (
                      <div>
                        <h3 className="font-medium mb-2 text-foreground">
                          Popular Tags
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {allTags.slice(0, 10).map((tag) => (
                            <Button
                              key={tag}
                              variant={
                                filterTags.includes(tag) ? "default" : "outline"
                              }
                              size="sm"
                              onClick={() => toggleTagFilter(tag)}
                              className={
                                filterTags.includes(tag)
                                  ? "bg-blue-600 hover:bg-blue-700 text-white"
                                  : "border-border text-foreground hover:bg-neutral-800"
                              }
                            >
                              #{tag}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Featured campaigns toggle */}
                    <div className="flex items-center space-x-2 pt-2 border-t border-neutral-800">
                      <Checkbox
                        id="featured-only"
                        checked={showFeaturedOnly}
                        onCheckedChange={(checked) =>
                          setShowFeaturedOnly(checked === true)
                        }
                        className="border-neutral-600 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                      />
                      <Label htmlFor="featured-only" className="text-foreground">
                        Featured campaigns only
                      </Label>
                    </div>
                  </div>
                  <SheetFooter className="flex gap-3 mt-6 pt-4 border-t border-neutral-800">
                    <Button
                      variant="outline"
                      onClick={resetFilters}
                      className="border-border text-foreground hover:bg-neutral-800"
                    >
                      <RefreshCw className="h-4 w-4 mr-1" />
                      Reset All
                    </Button>
                    <SheetClose asChild>
                      <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                        Apply Filters
                      </Button>
                    </SheetClose>
                  </SheetFooter>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>

        {/* Campaign cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCampaigns.map((campaign: Campaign) => (
            <div
              key={campaign.id}
              role="button"
              tabIndex={0}
              aria-label={`View details for ${campaign.name}`}
              onClick={() => router.push(`/campaigns/${campaign.id}`)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ")
                  router.push(`/campaigns/${campaign.id}`);
              }}
              className="group outline-none focus:ring-2 focus:ring-blue-500 rounded-xl transition-transform duration-150 hover:scale-[1.025] hover:shadow-lg hover:border-blue-600 cursor-pointer"
              style={{ minHeight: 0 }}
            >
              <Card className="overflow-hidden border-neutral-800 bg-neutral-900 shadow-md group-hover:border-blue-600 group-hover:shadow-xl transition-all">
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
                        <div className="h-10 w-10 rounded-full bg-neutral-800 flex items-center justify-center overflow-hidden border border-border">
                          <img
                            src={campaign.brandLogo}
                            alt={campaign.brandName || "Brand"}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-blue-900 flex items-center justify-center">
                          <Briefcase className="h-5 w-5 text-blue-400" />
                        </div>
                      )}
                      <div>
                        <h3 className="font-semibold text-foreground">
                          {campaign.name}
                        </h3>
                        <div className="flex items-center text-sm text-muted-foreground">
                          <span>{campaign.brandName || "Unknown Brand"}</span>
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
                    <Link href={`/campaigns/${campaign.id}`}>
                      <Badge
                        variant="outline"
                        className={getCampaignTypeBadge(campaign.campaignType)}
                      >
                        {getCampaignTypeLabel(campaign.campaignType)}
                      </Badge>
                    </Link>
                  </div>
                </div>
                <CardContent className="p-4">
                  <p className="text-sm mb-4 text-neutral-300 line-clamp-2">
                    {campaign.description}
                  </p>
                  <div className="flex flex-wrap gap-1 mb-3">
                    {campaign.tags?.slice(0, 3).map((tag: string) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className="text-xs border-border text-neutral-300 hover:text-blue-400"
                      >
                        #{tag}
                      </Badge>
                    ))}
                    {campaign.tags?.length > 3 && (
                      <Badge
                        variant="outline"
                        className="text-xs border-border text-muted-foreground"
                      >
                        +{campaign.tags.length - 3}
                      </Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                    <div className="flex items-center gap-1 text-neutral-300">
                      <Coins className="h-4 w-4 text-blue-400" />
                      <span>${campaign.baseFee} base</span>
                    </div>
                    {campaign.enablePerformanceBonus &&
                      campaign.prizes &&
                      campaign.prizes.length > 0 && (
                        <div className="flex items-center gap-1 text-neutral-300">
                          <TrendingUp className="h-4 w-4 text-green-500" />
                          <span>+${campaign.prizes[0]?.amount || 0} bonus</span>
                        </div>
                      )}
                    <div className="flex items-center gap-1 text-neutral-300">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span>
                        {getApplicationDaysLeft(campaign) !== null
                          ? `${getApplicationDaysLeft(campaign)} days left`
                          : `Due ${campaign.applicationEndDate ? new Date(parseInt(campaign.applicationEndDate)).toLocaleDateString() : "-"}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-neutral-300">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <span>
                        {campaign.availableSlots !== undefined
                          ? `${campaign.availableSlots} open`
                          : `${(campaign.maxCreators || 0) - (campaign.approvedCreatorCount || 0)} open`}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {campaign.estimatedTime && (
                      <div className="inline-flex items-center text-xs bg-neutral-800 px-2 py-1 rounded-full">
                        <Calendar className="h-3 w-3 mr-1 text-blue-400" />
                        {campaign.estimatedTime} min
                      </div>
                    )}
                    {campaign.difficulty && (
                      <div className="inline-flex items-center text-xs bg-neutral-800 px-2 py-1 rounded-full">
                        <BarChart className="h-3 w-3 mr-1 text-blue-400" />
                        {campaign.difficulty}
                      </div>
                    )}
                    {campaign.region && (
                      <div className="inline-flex items-center text-xs bg-neutral-800 px-2 py-1 rounded-full">
                        <MapPin className="h-3 w-3 mr-1 text-blue-400" />
                        {campaign.region}
                      </div>
                    )}
                    {campaign.minFollowers > 0 && (
                      <div className="inline-flex items-center text-xs bg-neutral-800 px-2 py-1 rounded-full">
                        <UserCheck className="h-3 w-3 mr-1 text-blue-400" />
                        {campaign.minFollowers.toLocaleString()}+
                      </div>
                    )}
                  </div>
                  {campaign.contentGuidelines && (
                    <div className="mt-3 pt-3 border-t border-neutral-800">
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        <strong>Guidelines:</strong>{" "}
                        {campaign.contentGuidelines}
                      </p>
                    </div>
                  )}
                </CardContent>
                <CardFooter className="p-4 border-t border-neutral-800 bg-neutral-950">
                  <div className="w-full space-y-2">
                    {(() => {
                      const { label, enabled } = getCampaignAction(campaign);
                      const isLoading = isCampaignApplicationPending;
                      const isDisabled = !enabled || isLoading;

                      return (
                        <Button
                          className={
                            enabled && !isLoading
                              ? "w-full bg-blue-600 hover:bg-blue-700 text-white"
                              : "w-full bg-neutral-700 text-muted-foreground cursor-not-allowed"
                          }
                          disabled={isDisabled}
                          onClick={
                            enabled && !isLoading
                              ? (e) => {
                                  e.stopPropagation();
                                  handleApply(
                                    campaign.id,
                                    campaign.campaignType,
                                    campaign
                                  );
                                }
                              : undefined
                          }
                          onKeyDown={
                            enabled && !isLoading
                              ? (e) => {
                                  e.stopPropagation();
                                }
                              : undefined
                          }
                        >
                          {isLoading ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Applying...
                            </>
                          ) : (
                            label
                          )}
                        </Button>
                      );
                    })()}
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{campaign.applicationCount || 0} applications</span>
                      <span>{campaign.contentCount || 0} submissions</span>
                    </div>
                    {/* Application period always shown */}
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                      <Clock className="h-3 w-3 text-muted-foreground" />
                      <span>
                        Applications:{" "}
                        {campaign.applicationStartDate
                          ? new Date(
                              campaign.applicationStartDate
                            ).toLocaleDateString()
                          : "-"}{" "}
                        -{" "}
                        {campaign.applicationEndDate
                          ? new Date(
                              campaign.applicationEndDate
                            ).toLocaleDateString()
                          : "-"}
                      </span>
                    </div>
                    {/* Status badge */}
                    <div className="flex items-center gap-2 mt-1">
                      <Badge
                        variant="outline"
                        className="text-xs border-border text-muted-foreground"
                      >
                        {statusLabelMap[campaign.status] || campaign.status}
                      </Badge>
                    </div>
                  </div>
                </CardFooter>
              </Card>
            </div>
          ))}
        </div>

        {/* Empty state */}
        {filteredCampaigns.length === 0 && !isLoading && (
          <div className="text-center py-12 border rounded-xl border-neutral-800 bg-neutral-900">
            <Target className="h-16 w-16 text-neutral-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2 text-foreground">
              No campaigns found
            </h3>
            <p className="text-muted-foreground mb-4">
              Try adjusting your filters or search query to find more campaigns
            </p>
            <div className="flex gap-2 justify-center">
              <Button
                variant="outline"
                onClick={resetFilters}
                className="border-border text-foreground hover:bg-neutral-800"
              >
                <RefreshCw className="h-4 w-4 mr-1" />
                Reset Filters
              </Button>
              <Link href="/campaigns/create">
                <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                  <Zap className="h-4 w-4 mr-1" />
                  Create Campaign
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex justify-center mt-8 gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={pagination.page === 1}
              className="border-border text-foreground hover:bg-neutral-800 disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            {/* Page numbers */}
            {Array.from(
              { length: Math.min(pagination.totalPages, 5) },
              (_, i) => {
                let pageNum;
                if (pagination.totalPages <= 5) {
                  pageNum = i + 1;
                } else {
                  // Smart pagination
                  if (pagination.page <= 3) {
                    pageNum = i + 1;
                  } else if (pagination.page >= pagination.totalPages - 2) {
                    pageNum = pagination.totalPages - 4 + i;
                  } else {
                    pageNum = pagination.page - 2 + i;
                  }
                }

                return (
                  <Button
                    key={pageNum}
                    variant={
                      pagination.page === pageNum ? "default" : "outline"
                    }
                    onClick={() => setCurrentPage(pageNum)}
                    className={
                      pagination.page === pageNum
                        ? "bg-blue-600 hover:bg-blue-700 text-white"
                        : "border-border text-foreground hover:bg-neutral-800"
                    }
                  >
                    {pageNum}
                  </Button>
                );
              }
            )}

            {pagination.totalPages > 5 &&
              pagination.page < pagination.totalPages - 2 && (
                <>
                  <span className="flex items-center text-neutral-500">
                    ...
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage(pagination.totalPages)}
                    className="border-border text-foreground hover:bg-neutral-800"
                  >
                    {pagination.totalPages}
                  </Button>
                </>
              )}

            <Button
              variant="outline"
              size="icon"
              onClick={() =>
                setCurrentPage((prev) =>
                  Math.min(prev + 1, pagination.totalPages)
                )
              }
              disabled={pagination.page === pagination.totalPages}
              className="border-border text-foreground hover:bg-neutral-800 disabled:opacity-50"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Campaign Stats Summary */}
        {campaigns.length > 0 && (
          <div className="mt-8 bg-neutral-900 rounded-xl border border-neutral-800 p-6">
            <h3 className="text-lg font-medium mb-4 text-foreground">
              Market Overview
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-400">
                  {campaigns.length}
                </div>
                <div className="text-sm text-muted-foreground">Active Campaigns</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-400">
                  $
                  {Math.round(
                    campaigns.reduce((sum, c) => sum + c.baseFee, 0) /
                      campaigns.length
                  )}
                </div>
                <div className="text-sm text-muted-foreground">Avg Base Fee</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-400">
                  {Math.round(
                    campaigns.reduce(
                      (sum, c) =>
                        sum +
                        (c.availableSlots ||
                          (c.maxCreators || 0) - (c.approvedCreatorCount || 0)),
                      0
                    )
                  )}
                </div>
                <div className="text-sm text-muted-foreground">Available Slots</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-400">
                  {campaigns.filter((c) => c.campaignType === "open").length}
                </div>
                <div className="text-sm text-muted-foreground">Open Campaigns</div>
              </div>
            </div>
          </div>
        )}

        {/* Recommendations Section */}
        <div className="mt-12">
          <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center">
            <Award className="h-5 w-5 mr-2 text-blue-400" />
            Recommended For You
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="border-neutral-800 bg-neutral-900 overflow-hidden">
              <div className="bg-gradient-to-r from-blue-900 to-blue-800 p-3">
                <h3 className="font-medium text-foreground">
                  Based on Your Profile
                </h3>
              </div>
              <CardContent className="p-4">
                <p className="text-sm mb-3 text-neutral-300">
                  Campaigns matching your engagement history and audience:
                </p>
                <div className="space-y-3">
                  {campaigns
                    .filter((c) => c.campaignType === "open")
                    .slice(0, 2)
                    .map((campaign: Campaign) => (
                      <div
                        key={campaign.id}
                        className="flex items-center space-x-2"
                      >
                        <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
                          <BarChart className="h-4 w-4 text-blue-400" />
                        </div>
                        <div className="flex-1">
                          <Link href={`/campaigns/${campaign.id}`}>
                            <p className="text-blue-400 hover:underline cursor-pointer text-sm">
                              {campaign.name}
                            </p>
                          </Link>
                          <p className="text-xs text-neutral-500">
                            {campaign.availableSlots || "Multiple"} slots · $
                            {campaign.baseFee} base
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>

            <Card className="border-neutral-800 bg-neutral-900 overflow-hidden">
              <div className="bg-gradient-to-r from-green-900 to-green-800 p-3">
                <h3 className="font-medium text-foreground">
                  High Earning Potential
                </h3>
              </div>
              <CardContent className="p-4">
                <p className="text-sm mb-3 text-neutral-300">
                  Campaigns with the highest potential earnings:
                </p>
                <div className="space-y-3">
                  {campaigns
                    .sort((a, b) => {
                      const getTotal = (campaign: Campaign) =>
                        campaign.baseFee +
                        (campaign.prizes?.[0]?.amount || 0) +
                        (campaign.engagementMetrics?.reduce(
                          (sum, metric) => sum + metric.value,
                          0
                        ) || 0) /
                          1_000_000;

                      return getTotal(b) - getTotal(a);
                    })

                    .slice(0, 5)
                    .map((campaign) => (
                      <div
                        key={campaign.id}
                        className="flex items-center space-x-2"
                      >
                        <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
                          <TrendingUp className="h-4 w-4 text-green-400" />
                        </div>
                        <div className="flex-1">
                          <Link href={`/campaigns/${campaign.id}`}>
                            <p className="text-blue-400 hover:underline cursor-pointer text-sm">
                              {campaign.name}
                            </p>
                          </Link>
                          <p className="text-xs text-neutral-500">
                            {campaign.availableSlots || "Multiple"} slots · $
                            {campaign.baseFee +
                              (campaign.prizes?.[0]?.amount || 0) /
                                1_000_000}{" "}
                            potential
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>

            <Card className="border-neutral-800 bg-neutral-900 overflow-hidden">
              <div className="bg-gradient-to-r from-purple-900 to-purple-800 p-3">
                <h3 className="font-medium text-foreground">Quick Opportunities</h3>
              </div>
              <CardContent className="p-4">
                <p className="text-sm mb-3 text-neutral-300">
                  Fast and easy campaigns with quick approval:
                </p>
                <div className="space-y-3">
                  {campaigns
                    .filter(
                      (c) =>
                        c.difficulty === "easy" || c.campaignType === "open"
                    )
                    .slice(0, 2)
                    .map((campaign: Campaign) => (
                      <div
                        key={campaign.id}
                        className="flex items-center space-x-2"
                      >
                        <div className="h-8 w-8 rounded-full bg-neutral-800 flex items-center justify-center">
                          <Clock className="h-4 w-4 text-purple-400" />
                        </div>
                        <div className="flex-1">
                          <Link href={`/campaigns/${campaign.id}`}>
                            <p className="text-blue-400 hover:underline cursor-pointer text-sm">
                              {campaign.name}
                            </p>
                          </Link>
                          <p className="text-xs text-neutral-500">
                            {campaign.campaignType} campaign ·{" "}
                            {campaign.estimatedTime || 30} min estimated
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Quick Actions Bar */}
        <div className="mt-8 bg-gradient-to-r from-blue-900/50 to-purple-900/50 rounded-xl border border-neutral-800 p-6">
          <div className="flex flex-col md:flex-row items-center justify-between">
            <div>
              <h3 className="text-lg font-medium text-foreground mb-1">
                Ready to get started?
              </h3>
              <p className="text-neutral-300 text-sm">
                Join thousands of creators earning from branded campaigns
              </p>
            </div>
            <div className="flex gap-3 mt-4 md:mt-0">
              <Button
                variant="outline"
                className="border-neutral-600 text-foreground hover:bg-neutral-800"
                onClick={() => router.push("/dashboard")}
              >
                View Dashboard
              </Button>
              <Link href="/campaigns/create">
                <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                  <Zap className="h-4 w-4 mr-1" />
                  Create Campaign
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
