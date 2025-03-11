// File: app/campaigns/marketplace/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
} from "lucide-react";

// Mock data - would come from API
const campaigns = [
  {
    id: "1",
    name: "Summer Product Launch",
    description: "Promote our new summer collection with lifestyle content.",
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
    description: "Create educational content about our new DeFi platform.",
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
    description: "Promote our 30-day fitness challenge and workout app.",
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
    description: "Share your experiences at our luxury resort destinations.",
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
    description: "Create and share unique recipes using our organic ingredients.",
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
  
  // Main filters
  const [campaignType, setCampaignType] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("created");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [showFeaturedOnly, setShowFeaturedOnly] = useState<boolean>(false);
  
  // Advanced filters
  const [showFilters, setShowFilters] = useState<boolean>(false);
  const [filterTags, setFilterTags] = useState<string[]>([]);
  const [paymentRange, setPaymentRange] = useState<[number, number]>([0, 1000]);
  const [followerRange, setFollowerRange] = useState<[number, number]>([0, 50000]);
  const [selectedContentTypes, setSelectedContentTypes] = useState<string[]>([]);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>([]);
  const [activeFiltersCount, setActiveFiltersCount] = useState<number>(0);
  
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
    selectedDifficulties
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
      setFilterTags(filterTags.filter(t => t !== tag));
    } else {
      setFilterTags([...filterTags, tag]);
    }
  };
  
  // Toggle content type filter
  const toggleContentType = (typeId: string) => {
    if (selectedContentTypes.includes(typeId)) {
      setSelectedContentTypes(selectedContentTypes.filter(t => t !== typeId));
    } else {
      setSelectedContentTypes([...selectedContentTypes, typeId]);
    }
  };
  
  // Toggle region filter
  const toggleRegion = (regionId: string) => {
    if (selectedRegions.includes(regionId)) {
      setSelectedRegions(selectedRegions.filter(r => r !== regionId));
    } else {
      setSelectedRegions([...selectedRegions, regionId]);
    }
  };
  
  // Toggle difficulty filter
  const toggleDifficulty = (difficulty: string) => {
    if (selectedDifficulties.includes(difficulty)) {
      setSelectedDifficulties(selectedDifficulties.filter(d => d !== difficulty));
    } else {
      setSelectedDifficulties([...selectedDifficulties, difficulty]);
    }
  };
  
  // Apply all filters and sorting to campaigns
  const filteredCampaigns = campaigns.filter((campaign) => {
    // Basic filters
    const matchesType = campaignType === "all" || campaign.type === campaignType;
    const matchesSearch = campaign.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         campaign.brandName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         campaign.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || campaign.category === selectedCategory;
    const matchesFeatured = !showFeaturedOnly || campaign.featured;
    
    // Advanced filters
    const matchesTags = filterTags.length === 0 || 
                       filterTags.some(tag => campaign.tags.includes(tag));
    const totalPayment = campaign.baseFee + campaign.bonusFee;
    const matchesPayment = totalPayment >= paymentRange[0] && totalPayment <= paymentRange[1];
    const matchesFollowers = campaign.minFollowers >= followerRange[0] && 
                           campaign.minFollowers <= followerRange[1];
    const matchesContentTypes = selectedContentTypes.length === 0 || 
                              selectedContentTypes.some(type => campaign.contentTypes.includes(type));
    const matchesRegion = selectedRegions.length === 0 || 
                        selectedRegions.includes(campaign.region);
    const matchesDifficulty = selectedDifficulties.length === 0 || 
                            selectedDifficulties.includes(campaign.difficulty);
    
    return matchesType && matchesSearch && matchesCategory && matchesFeatured &&
           matchesTags && matchesPayment && matchesFollowers && matchesContentTypes &&
           matchesRegion && matchesDifficulty;
  }).sort((a, b) => {
    let comparison = 0;
    
    if (sortBy === "created") {
      comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    } else if (sortBy === "payment") {
      comparison = (a.baseFee + a.bonusFee) - (b.baseFee + b.bonusFee);
    } else if (sortBy === "deadline") {
      comparison = new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    } else if (sortBy === "slots") {
      comparison = (a.slots - a.applicants) - (b.slots - b.applicants);
    }
    
    return sortOrder === "desc" ? -comparison : comparison;
  });

  // Get all unique tags from campaigns for filters
  const allTags = [...new Set(campaigns.flatMap(campaign => campaign.tags))];

  const handleApply = (campaignId: string, campaignType: string) => {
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

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Campaign Marketplace</h1>
      
      {/* Main search and filters */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search campaigns, brands, or keywords"
            className="pl-10"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        
        <div className="flex gap-2">
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="created">Newest</SelectItem>
              <SelectItem value="payment">Highest Paying</SelectItem>
              <SelectItem value="deadline">Deadline</SelectItem>
              <SelectItem value="slots">Available Slots</SelectItem>
            </SelectContent>
          </Select>
          
          <Button variant="outline" size="icon" onClick={toggleSortOrder}>
            {sortOrder === "desc" ? (
              <ArrowUpDown className="h-4 w-4" />
            ) : (
              <ArrowUpDown className="h-4 w-4 rotate-180" />
            )}
          </Button>
          
          <Button 
            variant={showFilters ? "default" : "outline"} 
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-1"
          >
            <SlidersHorizontal className="h-4 w-4 mr-1" />
            Filters
            {activeFiltersCount > 0 && (
              <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center">
                {activeFiltersCount}
              </Badge>
            )}
          </Button>
        </div>
      </div>
      
      {/* Categories bar */}
      <div className="mb-6 overflow-x-auto pb-2">
        <div className="flex gap-2">
          <Button
            variant={selectedCategory === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory("all")}
            className="whitespace-nowrap"
          >
            All Categories
          </Button>
          
          {categories.map((category) => (
            <Button
              key={category.id}
              variant={selectedCategory === category.id ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(category.id)}
              className="whitespace-nowrap"
            >
              <span className="mr-1">{category.icon}</span> {category.name}
            </Button>
          ))}
        </div>
      </div>
      
      {/* Advanced filters panel */}
      {showFilters && (
        <div className="border rounded-lg p-4 mb-6 bg-muted/20">
          <div className="flex justify-between mb-4">
            <h2 className="text-lg font-semibold">Advanced Filters</h2>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                <RefreshCw className="h-4 w-4 mr-1" />
                Reset
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setShowFilters(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Campaign Type */}
            <div>
              <h3 className="font-medium mb-2">Campaign Type</h3>
              <div className="flex gap-2">
                <Button
                  variant={campaignType === "all" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCampaignType("all")}
                >
                  All
                </Button>
                <Button
                  variant={campaignType === "open" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCampaignType("open")}
                >
                  Open
                </Button>
                <Button
                  variant={campaignType === "approval" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCampaignType("approval")}
                >
                  Approval
                </Button>
              </div>
            </div>
            
            {/* Payment Range */}
            <div>
              <div className="flex justify-between mb-2">
                <h3 className="font-medium">Payment Range</h3>
                <span className="text-sm">
                  ${paymentRange[0]} - ${paymentRange[1]}
                </span>
              </div>
              <Slider
                value={paymentRange}
                min={0}
                max={1000}
                step={10}
                onValueChange={(value) => setPaymentRange(value as [number, number])}
                className="mb-2"
              />
            </div>
            
            {/* Follower Requirement */}
            <div>
              <div className="flex justify-between mb-2">
                <h3 className="font-medium">Follower Requirement</h3>
                <span className="text-sm">
                  {followerRange[0].toLocaleString()} - {followerRange[1].toLocaleString()}
                </span>
              </div>
              <Slider
                value={followerRange}
                min={0}
                max={50000}
                step={1000}
                onValueChange={(value) => setFollowerRange(value as [number, number])}
                className="mb-2"
              />
            </div>
            
            {/* Content Types */}
            <div>
              <h3 className="font-medium mb-2">Content Types</h3>
              <div className="flex flex-wrap gap-2">
                {contentTypes.map((type) => (
                  <Button
                    key={type.id}
                    variant={selectedContentTypes.includes(type.id) ? "default" : "outline"}
                    size="sm"
                    onClick={() => toggleContentType(type.id)}
                  >
                    {type.name}
                  </Button>
                ))}
              </div>
            </div>
            
            {/* Regions */}
            <div>
              <h3 className="font-medium mb-2">Regions</h3>
              <div className="flex flex-wrap gap-2">
                {regions.map((region) => (
                  <Button
                    key={region.id}
                    variant={selectedRegions.includes(region.id) ? "default" : "outline"}
                    size="sm"
                    onClick={() => toggleRegion(region.id)}
                  >
                    {region.name}
                  </Button>
                ))}
              </div>
            </div>
            
            {/* Difficulty */}
            <div>
              <h3 className="font-medium mb-2">Difficulty</h3>
              <div className="flex gap-2">
                <Button
                  variant={selectedDifficulties.includes("easy") ? "default" : "outline"}
                  size="sm"
                  onClick={() => toggleDifficulty("easy")}
                >
                  Easy
                </Button>
                <Button
                  variant={selectedDifficulties.includes("medium") ? "default" : "outline"}
                  size="sm"
                  onClick={() => toggleDifficulty("medium")}
                >
                  Medium
                </Button>
                <Button
                  variant={selectedDifficulties.includes("hard") ? "default" : "outline"}
                  size="sm"
                  onClick={() => toggleDifficulty("hard")}
                >
                  Hard
                </Button>
              </div>
            </div>
            
            {/* Tags */}
            <div className="md:col-span-2 lg:col-span-3">
              <h3 className="font-medium mb-2">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {allTags.map((tag) => (
                  <Button
                    key={tag}
                    variant={filterTags.includes(tag) ? "default" : "outline"}
                    size="sm"
                    onClick={() => toggleTagFilter(tag)}
                  >
                    #{tag}
                  </Button>
                ))}
              </div>
            </div>
            
            {/* Featured campaigns toggle */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="featured-only"
                checked={showFeaturedOnly}
                onCheckedChange={() => setShowFeaturedOnly(!showFeaturedOnly)}
              />
              <Label htmlFor="featured-only">Featured campaigns only</Label>
            </div>
          </div>
        </div>
      )}
      
      {/* Campaign type tabs */}
      <Tabs defaultValue="all" className="w-full mb-6" onValueChange={setCampaignType}>
        <TabsList className="grid grid-cols-3 w-full md:w-1/2">
          <TabsTrigger value="all">All Campaigns</TabsTrigger>
          <TabsTrigger value="open">Open Campaigns</TabsTrigger>
          <TabsTrigger value="approval">Approval Required</TabsTrigger>
        </TabsList>
      </Tabs>
      
      {/* Results summary */}
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">
          {filteredCampaigns.length} {filteredCampaigns.length === 1 ? 'campaign' : 'campaigns'} found
        </h2>
        {activeFiltersCount > 0 && (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Reset all filters
          </Button>
        )}
      </div>

      {/* Campaign cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCampaigns.map((campaign) => (
          <Card key={campaign.id} className="overflow-hidden">
            {campaign.featured && (
              <div className="bg-primary text-primary-foreground text-xs font-semibold py-1 px-3 text-center">
                Featured Campaign
              </div>
            )}
            <div className="p-4 border-b">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  {campaign.brandLogo ? (
                    <img 
                      src={campaign.brandLogo} 
                      alt={campaign.brandName} 
                      className="h-8 w-8 rounded-full"
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <Briefcase className="h-4 w-4 text-primary" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-semibold">{campaign.name}</h3>
                    <div className="flex items-center text-sm text-muted-foreground">
                      <span>{campaign.brandName}</span>
                      {campaign.brandVerified && (
                        <Badge variant="secondary" className="ml-1 h-4 px-1">Verified</Badge>
                      )}
                    </div>
                  </div>
                </div>
                <Badge variant={campaign.type === "open" ? "secondary" : "outline"}>
                  {campaign.type === "open" ? "Open" : "Apply"}
                </Badge>
              </div>
            </div>
            
            <CardContent className="p-4">
              <p className="text-sm mb-4 line-clamp-2">{campaign.description}</p>
              
              <div className="flex flex-wrap gap-1 mb-3">
                {campaign.tags.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-xs">
                    #{tag}
                  </Badge>
                ))}
              </div>
              
              <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                <div className="flex items-center gap-1">
                  <Coins className="h-4 w-4 text-muted-foreground" />
                  <span>${campaign.baseFee} base</span>
                </div>
                <div className="flex items-center gap-1">
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  <span>+${campaign.bonusFee} bonus</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span>Ends {new Date(campaign.deadline).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Briefcase className="h-4 w-4 text-muted-foreground" />
                  <span>{campaign.applicants}/{campaign.slots} slots</span>
                </div>
              </div>
              
              <div className="flex flex-wrap gap-2">
                <div className="inline-flex items-center text-xs bg-muted px-2 py-1 rounded">
                  <Calendar className="h-3 w-3 mr-1" />
                  {campaign.estimatedTime} min
                </div>
                <div className="inline-flex items-center text-xs bg-muted px-2 py-1 rounded">
                  <BarChart className="h-3 w-3 mr-1" />
                  {campaign.difficulty}
                </div>
                <div className="inline-flex items-center text-xs bg-muted px-2 py-1 rounded">
                  <Tag className="h-3 w-3 mr-1" />
                  {campaign.contentTypes.join(", ")}
                </div>
              </div>
            </CardContent>
            
            <CardFooter className="p-4 border-t bg-muted/50">
              <Button 
                className="w-full" 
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
        <div className="text-center py-12 border rounded-lg bg-muted/20">
          <h3 className="text-lg font-medium mb-2">No campaigns found</h3>
          <p className="text-muted-foreground mb-4">Try adjusting your filters or search query</p>
          <Button variant="outline" onClick={resetFilters}>
            Reset Filters
          </Button>
        </div>
      )}
      
      {/* Load more button */}
      {filteredCampaigns.length > 0 && (
        <div className="mt-8 text-center">
          <Button variant="outline">Load More Campaigns</Button>
        </div>
      )}
      
      {/* Recommendations and insights */}
      <div className="mt-12 border rounded-lg p-6 bg-muted/10">
        <h2 className="text-xl font-semibold mb-4">Recommended for You</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <h3 className="font-medium mb-2">Based on Your Profile</h3>
              <p className="text-sm mb-3">Your tech and gaming content performs well. Try these campaigns:</p>
              <ul className="text-sm space-y-1">
                <li className="text-primary hover:underline cursor-pointer">Gaming Accessories Review</li>
                <li className="text-primary hover:underline cursor-pointer">Crypto Education Series</li>
              </ul>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <h3 className="font-medium mb-2">High Earning Potential</h3>
              <p className="text-sm mb-3">These campaigns offer the highest potential earnings:</p>
              <ul className="text-sm space-y-1">
                <li className="text-primary hover:underline cursor-pointer">Travel Destination Showcase ($1,000)</li>
                <li className="text-primary hover:underline cursor-pointer">Crypto Education Series ($750)</li>
              </ul>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <h3 className="font-medium mb-2">Quick Opportunities</h3>
              <p className="text-sm mb-3">Easy campaigns with fast approval:</p>
              <ul className="text-sm space-y-1">
                <li className="text-primary hover:underline cursor-pointer">Summer Product Launch (Open)</li>
                <li className="text-primary hover:underline cursor-pointer">Food Recipe Collaboration (Open)</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}