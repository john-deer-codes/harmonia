// File: app/campaigns/create/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import {
  CalendarIcon,
  Clock,
  Coins,
  BarChart,
  AlertCircle,
  Trash2,
  Plus,
  Info,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  X,
  CheckCircle,
  Sparkles,
  Loader2,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { DateRange } from "react-day-picker";
import { format } from "date-fns";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useTransactionToast } from "@/components/ui/ui-layout";
import {
  CampaignType,
  CreateCampaignData,
  useCreateCampaignWithEscrow,
} from "@/hooks/helm/campaign-management-data-access";
import { USDCMINT } from "@/utils/helm";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { nanoid } from "nanoid";
import toast from "react-hot-toast";
import { useUserAccount } from "@/components/editor/context/account";
import { addDays, startOfDay } from "date-fns";

export default function CreateCampaignPage() {
  const router = useRouter();
  const transactionToast = useTransactionToast();
  const { currentTeamId } = useUserAccount();

  // Use the campaign creation hook from your data access layer
  const {
    mutateAsync: createCampaignWithEscrow,

    isPending: isCreatingCampaign,
  } = useCreateCampaignWithEscrow();

  // Campaign basic information
  const [campaignName, setCampaignName] = useState("");
  const [campaignDescription, setCampaignDescription] = useState("");
  const [contentGuidelines, setContentGuidelines] = useState("");
  const [campaignBudget, setCampaignBudget] = useState(1500);
  const [campaignTags, setCampaignTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [campaignId, setCampaignId] = useState("");

  // Campaign type
  const [campaignType, setCampaignType] = useState<CampaignType>("bounty");
  const [maxCreators, setMaxCreators] = useState(10);
  const [maxSubmissions, setMaxSubmissions] = useState(200);

  // Payment structure
  const [baseFee, setBaseFee] = useState(100);
  const [enablePerformanceBonus, setEnablePerformanceBonus] = useState(true);

  // Granular performance metrics
  const [engagementMetrics, setEngagementMetrics] = useState([
    {
      type: "likes",
      name: "Likes",
      enabled: true,
      value: 0.5,
      maxTotalPayout: 50,
    },
    {
      type: "retweets",
      name: "Retweets",
      enabled: true,
      value: 2,
      maxTotalPayout: 50,
    },
    {
      type: "comments",
      name: "Comments",
      enabled: true,
      value: 1,
      maxTotalPayout: 50,
    },
    {
      type: "clicks",
      name: "Link Clicks",
      enabled: true,
      value: 3,
      maxTotalPayout: 50,
    },
    {
      type: "views",
      name: "Views",
      enabled: false,
      value: 0.01,
      maxTotalPayout: 50,
    },
  ]);

  // Maximum bonus calculation
  const maxBonus = engagementMetrics
    .filter((metric) => metric.enabled)
    .reduce((sum, metric) => sum + metric.value * metric.maxTotalPayout, 0);

  // Advanced Settings
  const [exclusivity, setExclusivity] = useState(false);
  const [exclusivityDays, setExclusivityDays] = useState(7);
  const [contentApproval, setContentApproval] = useState(false);
  const [maxRevisions, setMaxRevisions] = useState(2);
  const [restrictContentTypes, setRestrictContentTypes] = useState(false);
  const [allowedContentTypes, setAllowedContentTypes] = useState<string[]>([
    "text",
    "image",
    "video",
    "link",
    "thread",
  ]);

  // Targeting
  const [minFollowers, setMinFollowers] = useState(5000);
  const [audienceType, setAudienceType] = useState("tech");
  const [preferredTimezone, setPreferredTimezone] = useState("global");
  const [creatorCategories, setCreatorCategories] = useState<string[]>([
    "tech",
  ]);
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  // UI states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState("basics");
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [formProgress, setFormProgress] = useState(25);

  // Add these state variables to your existing useState declarations
  const [prizes, setPrizes] = useState([
    { rank: 1, amount: 250, label: "1st Prize" },
    { rank: 2, amount: 150, label: "2nd Prize" },
    { rank: 3, amount: 100, label: "3rd Prize" },
  ]);

  // Add this helper function
  const addPrize = () => {
    const nextRank = prizes.length + 1;
    const newPrize = {
      rank: nextRank,
      amount: 50,
      label: `${nextRank}${getOrdinalSuffix(nextRank)} Prize`,
    };
    setPrizes([...prizes, newPrize]);
  };

  const removePrize = (rank: number) => {
    if (prizes.length > 1) {
      setPrizes((prev) => {
        const filtered = prev.filter((prize) => prize.rank !== rank);
        // Reorder ranks and labels
        return filtered.map((prize, index) => ({
          ...prize,
          rank: index + 1,
          label: `${index + 1}${getOrdinalSuffix(index + 1)} Prize`,
        }));
      });
    }
  };

  const updatePrizeAmount = (rank: number, amount: number) => {
    setPrizes(
      prizes.map((prize) =>
        prize.rank === rank ? { ...prize, amount } : prize
      )
    );
  };

  const getOrdinalSuffix = (num: number) => {
    const j = num % 10;
    const k = num % 100;
    if (j === 1 && k !== 11) return "st";
    if (j === 2 && k !== 12) return "nd";
    if (j === 3 && k !== 13) return "rd";
    return "th";
  };

  // Add state for application period
  // Set default application range: today to 5 days from now
  const today = startOfDay(new Date());
  const defaultApplicationRange = {
    from: today,
    to: addDays(today, 5),
  };
  const [applicationRange, setApplicationRange] = useState<
    DateRange | undefined
  >(defaultApplicationRange);
  const [applicationDateError, setApplicationDateError] = useState<string>("");

  // Add state for budget error
  const [budgetError, setBudgetError] = useState<string>("");

  // Set default campaign range: one day after application end to 2 weeks after that
  const [campaignRange, setCampaignRange] = useState<DateRange | undefined>({
    from: addDays(defaultApplicationRange.to!, 1),
    to: addDays(defaultApplicationRange.to!, 14),
  });
  // Update campaign range when application range changes
  useEffect(() => {
    if (applicationRange?.to) {
      setCampaignRange({
        from: addDays(applicationRange.to, 1),
        to: addDays(applicationRange.to, 14),
      });
    }
  }, [applicationRange?.to]);

  useEffect(() => {
    setCampaignId(nanoid());
  }, []);

  // Calculate form progress based on active tab
  useEffect(() => {
    switch (activeTab) {
      case "basics":
        setFormProgress(25);
        break;
      case "payment":
        setFormProgress(50);
        break;
      case "targeting":
        setFormProgress(75);
        break;
      case "terms":
        setFormProgress(100);
        break;
    }
  }, [activeTab]);

  const handleAddTag = () => {
    if (newTag && !campaignTags.includes(newTag)) {
      setCampaignTags([...campaignTags, newTag]);
      setNewTag("");
    }
  };

  const handleRemoveTag = (tag: string) => {
    setCampaignTags(campaignTags.filter((t) => t !== tag));
  };

  const handleMetricChange = (index: number, field: string, value: any) => {
    const updatedMetrics = [...engagementMetrics];
    if (field === "value") {
      value = Math.min(Number(value), 100);
    }
    if (field === "maxTotalPayout") {
      value = Math.max(1, Math.min(Number(value), 10000));
    }
    updatedMetrics[index] = { ...updatedMetrics[index], [field]: value };
    setEngagementMetrics(updatedMetrics);
  };

  const handleContentTypeChange = (type: string) => {
    if (allowedContentTypes.includes(type)) {
      setAllowedContentTypes(allowedContentTypes.filter((t) => t !== type));
    } else {
      setAllowedContentTypes([...allowedContentTypes, type]);
    }
  };

  const handleCreatorCategoryChange = (category: string) => {
    if (creatorCategories.includes(category)) {
      setCreatorCategories(creatorCategories.filter((c) => c !== category));
    } else {
      setCreatorCategories([...creatorCategories, category]);
    }
  };

  // Helper to get date-only (zero time)
  const getDateOnly = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  };

  useEffect(() => {
    // Only show the first error encountered
    if (!campaignName.trim()) {
      setApplicationDateError("Please enter a campaign name.");
      return;
    }
    if (!campaignDescription.trim()) {
      setApplicationDateError("Please enter a campaign description.");
      return;
    }
    if (!campaignRange?.from || !campaignRange?.to) {
      setApplicationDateError(
        "Please select both campaign start and end dates."
      );
      return;
    }
    if (!applicationRange?.from || !applicationRange?.to) {
      setApplicationDateError(
        "Please select both application start and end dates."
      );
      return;
    }
    if (applicationRange?.from >= applicationRange?.to) {
      setApplicationDateError(
        "Application start must be before application end."
      );
      return;
    }
    if (applicationRange?.to > campaignRange?.to) {
      setApplicationDateError(
        "Application period must end before or on campaign end date."
      );
      return;
    }
    if (applicationRange?.from >= campaignRange?.from) {
      setApplicationDateError(
        "Application period must start before campaign start date."
      );
      return;
    }
    if (campaignRange?.from >= campaignRange?.to) {
      setApplicationDateError(
        "Campaign start must be before campaign end date."
      );
      return;
    }
    const now = new Date();
    if (getDateOnly(applicationRange?.from) < getDateOnly(now)) {
      setApplicationDateError("Application start must be today or later.");
      return;
    }
    setApplicationDateError("");
  }, [campaignName, campaignDescription, campaignRange, applicationRange]);

  const validateBasicsTab = () => {
    if (!campaignName.trim()) return false;
    if (!campaignDescription.trim()) return false;
    if (!campaignRange?.from || !campaignRange?.to) return false;
    if (!applicationRange?.from || !applicationRange?.to) return false;
    if (applicationRange?.from >= applicationRange?.to) return false;
    if (applicationRange?.to > campaignRange?.to) return false; // allow ==
    if (applicationRange?.from >= campaignRange?.from) return false;
    if (campaignRange?.from >= campaignRange?.to) return false;
    const now = new Date();
    if (getDateOnly(applicationRange?.from) < getDateOnly(now)) return false;
    return true;
  };

  const handleNext = () => {
    if (activeTab === "basics" && !validateBasicsTab()) {
      toast.error("Please fill in all required fields before proceeding.");
      return;
    }

    switch (activeTab) {
      case "basics":
        setActiveTab("payment");
        break;
      case "payment":
        setActiveTab("targeting");
        break;
      case "targeting":
        setActiveTab("terms");
        break;
      case "terms":
        setShowConfirmDialog(true);
        break;
    }
  };

  const handleBack = () => {
    switch (activeTab) {
      case "payment":
        setActiveTab("basics");
        break;
      case "targeting":
        setActiveTab("payment");
        break;
      case "terms":
        setActiveTab("targeting");
        break;
    }
  };

  // Helper to calculate total cost
  const getTotalCost = () => {
    if (campaignType === "bounty") {
      return prizes.reduce((sum, prize) => sum + prize.amount, 0);
    } else {
      // For open/approval, max possible payout
      return enablePerformanceBonus
        ? (baseFee + maxBonus) * maxCreators
        : baseFee * maxCreators;
    }
  };

  // Update confirmation dialog and handleSubmit
  useEffect(() => {
    const totalCost = getTotalCost();
    if (totalCost > campaignBudget) {
      setBudgetError(
        `Total possible payout (${totalCost} USDC) exceeds your campaign budget (${campaignBudget} USDC). Please adjust your settings or increase your budget.`
      );
    } else {
      setBudgetError("");
    }
  }, [
    campaignType,
    prizes,
    baseFee,
    maxBonus,
    maxCreators,
    campaignBudget,
    enablePerformanceBonus,
  ]);

  const handleSubmit = async () => {
    if (budgetError) {
      toast.error(budgetError);
      return;
    }
    if (!currentTeamId) {
      toast.error("Please select a team before creating a campaign.");
      return;
    }
    if (!campaignId) {
      toast.error("Missing campaign ID.");
      return;
    }
    setIsSubmitting(true);
    try {
      const startUnixTime = campaignRange?.from
        ? Math.floor(campaignRange.from.getTime())
        : Math.floor(Date.now());
      const endUnixTime = campaignRange?.to
        ? Math.floor(campaignRange.to.getTime())
        : Math.floor(Date.now()) + 30 * 24 * 60 * 60; // Default 30 days

      // Convert budget to USDC format (6 decimals)
      const totalBudget = campaignBudget * 1_000_000; // USDC has 6 decimals

      // Prepare campaign data based on campaign type
      let campaignData: CreateCampaignData;

      if (campaignType === "bounty") {
        // For bounty campaigns, use prizes instead of base fee + performance bonus
        campaignData = {
          ownerId: currentTeamId,
          campaignId,
          name: campaignName,
          description: campaignDescription,
          contentGuidelines,
          budget: totalBudget,
          startDate: startUnixTime.toString(),
          endDate: endUnixTime.toString(),
          tags: campaignTags,
          campaignType,
          maxCreators,
          maxSubmissions,
          // Prize-specific fields
          prizes: prizes.map((prize) => ({
            rank: prize.rank,
            amount: prize.amount * 1_000_000, // Convert to USDC format
            label: prize.label,
          })),
          // Set these to null/false for bounty campaigns
          baseFee: 0,
          enablePerformanceBonus: false,
          engagementMetrics: undefined,
          // Targeting and other fields
          minFollowers,
          audienceType,
          preferredTimezone,
          creatorCategories,
          verifiedOnly,
          exclusivity,
          exclusivityDays,
          contentApproval,
          maxRevisions,
          restrictContentTypes,
          allowedContentTypes: restrictContentTypes
            ? allowedContentTypes
            : undefined,
          applicationStartDate:
            applicationRange?.from?.getTime().toString() || "",
          applicationEndDate: applicationRange?.to?.getTime().toString() || "",
          teamId: currentTeamId,
        } as CreateCampaignData;
      } else {
        // For approval and open campaigns, use the existing structure
        campaignData = {
          ownerId: currentTeamId,
          campaignId,
          name: campaignName,
          description: campaignDescription,
          contentGuidelines,
          budget: totalBudget,
          startDate: startUnixTime.toString(),
          endDate: endUnixTime.toString(),
          tags: campaignTags,
          campaignType,
          maxCreators,
          maxSubmissions,
          baseFee: baseFee * 1_000_000, // Convert to USDC format
          enablePerformanceBonus,
          engagementMetrics: enablePerformanceBonus
            ? engagementMetrics
                .filter((m) => m.enabled)
                .map((metric) => ({
                  ...metric,
                  enabled: undefined,
                  name: undefined,
                  value: metric.value * 1_000_000, // Convert to USDC format
                  maxTotalPayout: metric.maxTotalPayout * 1_000_000, // Convert to USDC format
                }))
            : [],
          minFollowers,
          audienceType,
          preferredTimezone,
          creatorCategories,
          verifiedOnly,
          exclusivity,
          exclusivityDays,
          contentApproval,
          maxRevisions,
          restrictContentTypes,
          allowedContentTypes: restrictContentTypes
            ? allowedContentTypes
            : undefined,
          applicationStartDate:
            applicationRange?.from?.getTime().toString() || "",
          applicationEndDate: applicationRange?.to?.getTime().toString() || "",
          teamId: currentTeamId,
        } as CreateCampaignData;
      }

      // Create campaign with escrow using the hook
      const result = await createCampaignWithEscrow({
        twitterId: currentTeamId,
        campaignData,
        usdcMint: USDCMINT,
      });

      if (result.signature) {
        // Successfully created campaign
        // Now save additional metadata to your database or indexer
        await saveCampaignDetailsToDatabase();

        // Show success message
        transactionToast(result.signature);

        // Redirect to campaign details page
        router.push(`/campaigns/${campaignId}`);
      }
    } catch (error) {
      console.error("Error creating campaign:", error);
      toast.error("Failed to create campaign. Please try again.");
    } finally {
      setIsSubmitting(false);
      setShowConfirmDialog(false);
    }
  };

  // Save extended campaign details to database
  const saveCampaignDetailsToDatabase = async (): Promise<void> => {
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        const campaignDetails = {
          campaignId,
          ownerId: currentTeamId,
          name: campaignName,
          description: campaignDescription,
          contentGuidelines,
          budget: campaignBudget,
          startDate: campaignRange?.from,
          endDate: campaignRange?.to,
          tags: campaignTags,
          type: campaignType,
          maxCreators,
          createdAt: new Date().toISOString(),
          applicationStartDate: applicationRange?.from,
          applicationEndDate: applicationRange?.to,
        };

        // Add payment structure based on campaign type
        if (campaignType === "bounty") {
          Object.assign(campaignDetails, {
            prizes: prizes,
            totalPrizePool: prizes.reduce(
              (sum, prize) => sum + prize.amount,
              0
            ),
          });
        } else {
          Object.assign(campaignDetails, {
            payments: {
              baseFee,
              enablePerformanceBonus,
              engagementMetrics: engagementMetrics.filter((m) => m.enabled),
            },
          });
        }

        // Add common fields
        Object.assign(campaignDetails, {
          terms: {
            exclusivity,
            exclusivityDays,
            contentApproval,
            maxRevisions,
            restrictContentTypes,
            allowedContentTypes: restrictContentTypes
              ? allowedContentTypes
              : null,
          },
          targeting: {
            minFollowers,
            audienceType,
            preferredTimezone,
            creatorCategories,
            verifiedOnly,
          },
        });

        console.log("Saving campaign details to database:", campaignDetails);
        resolve();
      }, 1000);
    });
  };

  const tabIndicator = (
    <div className="w-full mb-8">
      <div className="flex justify-between mb-2">
        <span className="text-sm font-medium text-blue-400">
          Campaign Setup Progress
        </span>
        <span className="text-sm text-muted-foreground">
          {formProgress}% complete
        </span>
      </div>
      <Progress
        value={formProgress}
        className="h-2 bg-muted"
        indicatorClassName="bg-blue-500"
      />
    </div>
  );

  useEffect(() => {
    if (campaignType === "approval") {
      setContentApproval(true);
    } else {
      setContentApproval(false);
    }
  }, [campaignType]);

  return (
    <div className="container mx-auto py-8 text-neutral-200 px-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Create Campaign Offer</h1>
        <p className="text-muted-foreground mt-2">
          Set up your campaign to find and collaborate with creators who match
          your brand
        </p>
      </div>
      {tabIndicator}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-4 mb-6 bg-card p-1 rounded-xl">
          <TabsTrigger
            value="basics"
            className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
          >
            Campaign Basics
          </TabsTrigger>
          <TabsTrigger
            value="payment"
            className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
          >
            Payment Structure
          </TabsTrigger>
          <TabsTrigger
            value="targeting"
            className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
          >
            Creator Targeting
          </TabsTrigger>
          <TabsTrigger
            value="terms"
            className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
          >
            Terms & Conditions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="basics">
          <Card className="bg-background border border-border shadow-lg rounded-xl">
            <CardHeader>
              <CardTitle className="text-foreground text-xl">
                Campaign Details
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                Set up the basic information about your campaign offer
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="campaign-name" className="text-muted-foreground">
                  Campaign Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="campaign-name"
                  placeholder="Summer Product Launch"
                  value={campaignName}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setCampaignName(e.target.value)
                  }
                  className="bg-card border-border text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label
                  htmlFor="campaign-description"
                  className="text-muted-foreground"
                >
                  Campaign Description <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="campaign-description"
                  placeholder="Describe your campaign goals and what you're looking for..."
                  rows={4}
                  value={campaignDescription}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setCampaignDescription(e.target.value)
                  }
                  className="bg-card border-border text-foreground resize-none"
                />
              </div>
              <div className="space-y-2">
                <Label
                  htmlFor="content-guidelines"
                  className="text-muted-foreground"
                >
                  Content Guidelines
                </Label>
                <Textarea
                  id="content-guidelines"
                  placeholder="Specific requirements for creators (hashtags, messaging, etc.)"
                  rows={3}
                  value={contentGuidelines}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setContentGuidelines(e.target.value)
                  }
                  className="bg-card border-border text-foreground resize-none"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground">Campaign Tags</Label>
                <div className="flex items-center space-x-2">
                  <Input
                    placeholder="Add a tag..."
                    value={newTag}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setNewTag(e.target.value)
                    }
                    onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    className="bg-card border-border text-foreground"
                  />
                  <Button
                    type="button"
                    onClick={handleAddTag}
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700 text-white rounded-full"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

                {campaignTags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {campaignTags.map((tag) => (
                      <div
                        key={tag}
                        className="flex items-center bg-muted text-neutral-200 rounded-full px-3 py-1 text-sm"
                      >
                        {tag}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-5 w-5 p-0 ml-1 text-muted-foreground hover:text-foreground"
                          onClick={() => handleRemoveTag(tag)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Budget Input */}
                <div className="space-y-2">
                  <Label htmlFor="campaign-budget" className="text-muted-foreground">
                    Total Campaign Budget (USDC)
                  </Label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2">
                      <Coins className="h-4 w-4 text-blue-400" />
                    </div>
                    <Input
                      id="campaign-budget"
                      type="number"
                      value={campaignBudget}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setCampaignBudget(Number(e.target.value))
                      }
                      className="bg-card border-border text-foreground pl-10"
                    />
                  </div>
                </div>
                {/* Application Period Range Picker */}
                <div className="space-y-2">
                  <Label className="text-muted-foreground">
                    Application Period <span className="text-red-500">* </span>
                  </Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal bg-card border-border text-foreground hover:bg-muted",
                          !applicationRange?.from &&
                            !applicationRange?.to &&
                            "text-neutral-500"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 text-blue-400" />
                        {applicationRange?.from && applicationRange?.to
                          ? `${format(applicationRange.from, "PPP")} - ${format(applicationRange.to, "PPP")}`
                          : "Select application period"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 bg-card border border-border">
                      <Calendar
                        mode="range"
                        selected={applicationRange}
                        onSelect={setApplicationRange}
                        numberOfMonths={2}
                        initialFocus
                        className="bg-card text-foreground"
                        disabled={(date) =>
                          date < new Date(new Date().setHours(0, 0, 0, 0))
                        }
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                {/* Campaign Duration Range Picker */}
                <div className="space-y-2">
                  <Label className="text-muted-foreground">
                    Campaign Duration <span className="text-red-500">* </span>
                  </Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal bg-card border-border text-foreground hover:bg-muted",
                          !campaignRange?.from &&
                            !campaignRange?.to &&
                            "text-neutral-500"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 text-blue-400" />
                        {campaignRange?.from && campaignRange?.to
                          ? `${format(campaignRange.from, "PPP")} - ${format(campaignRange.to, "PPP")}`
                          : "Select campaign date range"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 bg-card border border-border">
                      <Calendar
                        mode="range"
                        selected={campaignRange}
                        onSelect={setCampaignRange}
                        numberOfMonths={2}
                        initialFocus
                        className="bg-card text-foreground"
                        disabled={(date) =>
                          date < new Date(new Date().setHours(0, 0, 0, 0))
                        }
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              {applicationDateError && (
                <div className="text-sm text-red-400 mt-1 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  {applicationDateError}
                </div>
              )}
            </CardContent>

            <CardContent>
              <div className="space-y-3 border border-border rounded-xl p-4 mt-4 bg-card/50">
                <div className="flex justify-between items-center">
                  <Label htmlFor="max-submissions" className="text-muted-foreground">
                    Maximum Total Submissions to Review
                  </Label>
                  <span className="text-sm font-medium text-blue-400">
                    {maxSubmissions}
                  </span>
                </div>
                <Slider
                  id="max-submissions"
                  value={[maxSubmissions]}
                  min={10}
                  max={500}
                  step={10}
                  onValueChange={(values) => setMaxSubmissions(values[0])}
                  className="py-2"
                />
                <p className="text-sm text-muted-foreground">
                  Set your review capacity limit. Additional submissions beyond
                  this may receive lower priority
                </p>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t border-border pt-6">
              <Button
                variant="outline"
                onClick={() => router.push("/campaigns")}
                className="bg-transparent border-border text-muted-foreground hover:bg-muted"
              >
                Cancel
              </Button>
              <div className="flex flex-col items-end w-full max-w-xs">
                <Button
                  onClick={handleNext}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium w-full"
                  disabled={!validateBasicsTab()}
                >
                  Next: Payment Structure
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                {/* Show error if validation fails and user can't proceed */}
                {(!validateBasicsTab() || applicationDateError) && (
                  <div className="text-sm text-red-400 mt-2 flex items-center gap-2 w-full">
                    <AlertCircle className="h-4 w-4" />
                    {applicationDateError ||
                      "Please fill in all required fields and ensure dates are valid to proceed."}
                  </div>
                )}
              </div>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="payment">
          <Card className="bg-background border border-border shadow-lg rounded-xl">
            <CardHeader>
              <CardTitle className="text-foreground text-xl">
                Payment Structure
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                {campaignType === "bounty" || campaignType === "open"
                  ? "Set up prize distribution for your campaign contest"
                  : "Define how creators will be compensated for this campaign"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {campaignType === "bounty" ? (
                // Prize-based payment for open campaigns
                <div className="space-y-6">
                  <div className="border border-border rounded-xl p-4 space-y-4 bg-card/50">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <h3 className="font-medium text-foreground">
                          Contest Prizes
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Set up prizes for the best performing content
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {prizes.map((prize, _) => (
                        <div
                          key={prize.rank}
                          className="flex items-center gap-3 p-3 border border-border rounded-lg bg-muted/30"
                        >
                          <div className="flex-shrink-0">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-r from-yellow-400 to-orange-500 flex items-center justify-center text-foreground text-sm font-bold">
                              {prize.rank}
                            </div>
                          </div>

                          <div className="flex-1">
                            <Label className="text-muted-foreground text-sm">
                              {prize.label}
                            </Label>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="relative">
                              <div className="absolute left-3 top-1/2 -translate-y-1/2">
                                <Coins className="h-4 w-4 text-blue-400" />
                              </div>
                              <Input
                                type="number"
                                value={prize.amount}
                                onChange={(
                                  e: React.ChangeEvent<HTMLInputElement>
                                ) =>
                                  updatePrizeAmount(
                                    prize.rank,
                                    Number(e.target.value)
                                  )
                                }
                                className="bg-card border-border text-foreground pl-10 w-24"
                                min="0"
                              />
                            </div>
                            <span className="text-muted-foreground text-sm">
                              USDC
                            </span>

                            {prizes.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removePrize(prize.rank)}
                                className="text-muted-foreground hover:text-red-400 h-8 w-8 p-0"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          onClick={addPrize}
                          size="sm"
                          disabled={prizes.length >= maxCreators}
                          className="bg-blue-600 hover:bg-blue-700 text-white"
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add Prize
                        </Button>
                      </div>
                    </div>

                    {prizes.length >= maxCreators && (
                      <div className="text-sm text-amber-400 flex items-center gap-2">
                        <AlertCircle className="h-4 w-4" />
                        <span>
                          You've reached the maximum number of prizes (
                          {maxCreators})
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-xl bg-blue-950/30 border border-blue-800/30">
                    <h3 className="font-medium text-foreground mb-3">
                      Prize Distribution Summary
                    </h3>
                    <div className="space-y-2">
                      {prizes.map((prize) => (
                        <div
                          key={prize.rank}
                          className="flex justify-between text-muted-foreground"
                        >
                          <span>{prize.label}:</span>
                          <span className="text-foreground">
                            {prize.amount} USDC
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between font-medium pt-2 border-t border-blue-800/30 mt-2 text-neutral-200">
                        <span>Total Prize Pool:</span>
                        <span className="text-blue-400">
                          {prizes.reduce((sum, prize) => sum + prize.amount, 0)}{" "}
                          USDC
                        </span>
                      </div>
                    </div>

                    {prizes.reduce((sum, prize) => sum + prize.amount, 0) >
                      campaignBudget && (
                      <div className="mt-3 p-2 bg-amber-950/30 border border-amber-800/50 rounded-lg text-sm text-amber-400 flex items-start gap-2">
                        <AlertCircle className="h-5 w-5 mt-0.5 flex-shrink-0" />
                        <p>
                          Total prize pool exceeds your campaign budget. Please
                          adjust your prizes or increase your budget.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-xl border border-border bg-card/70">
                    <div className="flex items-start gap-2">
                      <Info className="h-5 w-5 mt-0.5 text-blue-400" />
                      <div className="text-sm">
                        <p className="font-medium text-foreground">
                          How Prize Distribution Works:
                        </p>
                        <p className="text-muted-foreground">
                          At the end of your campaign, content will be ranked
                          based on performance metrics. The top performers will
                          receive prizes according to your distribution. Funds
                          are held in escrow until the campaign ends.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                // Your existing base fee + performance bonus structure for approval campaigns
                <>
                  <div className="space-y-2">
                    <Label htmlFor="base-fee" className="text-muted-foreground">
                      Base Payment per Post (USDC)
                    </Label>
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2">
                        <Coins className="h-4 w-4 text-blue-400" />
                      </div>
                      <Input
                        id="base-fee"
                        type="number"
                        value={baseFee}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setBaseFee(Number(e.target.value))
                        }
                        className="bg-card border-border text-foreground pl-10"
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      This is the guaranteed amount creators will receive upon
                      content approval
                    </p>
                  </div>

                  {/* Your existing performance bonus section */}
                  <div className="border border-border rounded-xl p-4 space-y-4 bg-card/50">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <h3 className="font-medium text-foreground">
                          Performance-Based Bonuses
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Pay creators based on engagement metrics
                        </p>
                      </div>
                      <Switch
                        checked={enablePerformanceBonus}
                        onCheckedChange={setEnablePerformanceBonus}
                        className="data-[state=checked]:bg-blue-600"
                      />
                    </div>
                    {enablePerformanceBonus && (
                      <div className="space-y-6 pt-2">
                        <p className="text-sm text-muted-foreground">
                          Set payment rates for different engagement types:
                        </p>
                        <div className="space-y-4">
                          {engagementMetrics.map((metric, index) => (
                            <div
                              key={metric.type}
                              className={cn(
                                "border rounded-xl p-4 transition-colors",
                                metric.enabled
                                  ? "border-border bg-muted/30"
                                  : "border-border bg-transparent"
                              )}
                            >
                              <div className="flex justify-between items-center mb-2">
                                <div className="flex items-center">
                                  <Switch
                                    checked={metric.enabled}
                                    onCheckedChange={(checked) =>
                                      handleMetricChange(
                                        index,
                                        "enabled",
                                        checked
                                      )
                                    }
                                    className="mr-3 data-[state=checked]:bg-blue-600"
                                  />
                                  <Label
                                    className={cn(
                                      "font-medium",
                                      metric.enabled
                                        ? "text-foreground"
                                        : "text-muted-foreground"
                                    )}
                                  >
                                    {metric.name}
                                  </Label>
                                </div>
                              </div>
                              {metric.enabled && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                                  <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                      <Label
                                        htmlFor={`${metric.type}-value`}
                                        className="text-muted-foreground text-sm"
                                      >
                                        Value per 1000 {metric.name} (USDC)
                                      </Label>
                                      <span className="text-sm text-blue-400">
                                        ${metric.value.toFixed(2)}
                                      </span>
                                    </div>
                                    <Slider
                                      id={`${metric.type}-value`}
                                      value={[metric.value]}
                                      min={0.5}
                                      max={50}
                                      step={0.5}
                                      onValueChange={(values) =>
                                        handleMetricChange(
                                          index,
                                          "value",
                                          values[0]
                                        )
                                      }
                                      className="py-1"
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                      <Label
                                        htmlFor={`${metric.type}-maxTotalPayout`}
                                        className="text-muted-foreground text-sm"
                                      >
                                        Max Total Payout (USDC)
                                      </Label>
                                      <span className="text-sm text-blue-400">
                                        ${metric.maxTotalPayout}
                                      </span>
                                    </div>
                                    <Slider
                                      id={`${metric.type}-maxTotalPayout`}
                                      value={[metric.maxTotalPayout]}
                                      min={1}
                                      max={1000}
                                      step={0.5}
                                      onValueChange={(values) =>
                                        handleMetricChange(
                                          index,
                                          "maxTotalPayout",
                                          values[0]
                                        )
                                      }
                                      className="py-1"
                                    />
                                  </div>
                                </div>
                              )}
                              {/* Show the calculated engagement threshold for info */}
                              {metric.enabled && metric.value > 0 && (
                                <div className="text-xs text-muted-foreground mt-2">
                                  Max {metric.name.toLowerCase()} paid:{" "}
                                  {Math.floor(
                                    (metric.maxTotalPayout / metric.value) *
                                      1000
                                  ).toLocaleString()}{" "}
                                  (at ${metric.value.toFixed(2)} per 1000)
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Your existing payment summary section */}
                  <div className="p-4 rounded-xl bg-blue-950/30 border border-blue-800/30">
                    <h3 className="font-medium text-foreground mb-3">
                      Payment Summary
                    </h3>
                    <div className="space-y-2">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Base fee per post:</span>
                        <span className="text-foreground">{baseFee} USDC</span>
                      </div>
                      {enablePerformanceBonus && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Maximum performance bonus:</span>
                          <span className="text-foreground">
                            +{maxBonus.toFixed(2)} USDC
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between font-medium pt-2 border-t border-blue-800/30 mt-2 text-neutral-200">
                        <span>Maximum payment per creator:</span>
                        <span className="text-blue-400">
                          {enablePerformanceBonus
                            ? (baseFee + maxBonus).toFixed(2)
                            : baseFee}{" "}
                          USDC
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
            <CardFooter className="flex justify-between border-t border-border pt-6">
              <Button
                variant="outline"
                onClick={handleBack}
                className="bg-transparent border-border text-muted-foreground hover:bg-muted"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              <Button
                onClick={handleNext}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium"
              >
                Next: Creator Targeting
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        <TabsContent value="targeting">
          <Card className="bg-background border border-border shadow-lg rounded-xl">
            <CardHeader>
              <CardTitle className="text-foreground text-xl">
                Creator Targeting
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                Define which creators are eligible for your campaign
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="min-followers" className="text-muted-foreground">
                    Minimum Followers
                  </Label>
                  <span className="text-blue-400 font-medium">
                    {minFollowers.toLocaleString()}
                  </span>
                </div>
                <Slider
                  value={[minFollowers]}
                  min={0}
                  max={100000}
                  step={500}
                  onValueChange={(values) => setMinFollowers(values[0])}
                  className="py-2"
                />
                <div className="flex justify-between text-xs text-neutral-500 px-1">
                  <span>500</span>
                  <span>10k</span>
                  <span>20k</span>
                  <span>30k</span>
                  <span>40k</span>
                  <span>50k</span>
                  <span>60k</span>
                  <span>70</span>
                  <span>80K</span>
                  <span>90K</span>
                  <span>100K</span>
                </div>
              </div>

              <div className="space-y-4 border-t border-border pt-6">
                <Label className="text-lg font-medium text-foreground block">
                  Creator Categories
                </Label>
                <p className="text-sm text-muted-foreground mb-3">
                  Select the creator categories most relevant to your campaign
                </p>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {[
                    "tech",
                    "finance",
                    "crypto",
                    "lifestyle",
                    "fashion",
                    "beauty",
                    "gaming",
                    "health",
                    "fitness",
                    "business",
                    "education",
                    "entertainment",
                    "food",
                    "travel",
                    "sports",
                  ].map((category) => (
                    <div
                      key={category}
                      className={cn(
                        "flex items-center px-3 py-2 rounded-lg border cursor-pointer transition-all",
                        creatorCategories.includes(category)
                          ? "bg-blue-900/20 border-blue-600/50 text-foreground"
                          : "bg-card border-border text-muted-foreground hover:border-border"
                      )}
                      onClick={() => handleCreatorCategoryChange(category)}
                    >
                      {creatorCategories.includes(category) && (
                        <CheckCircle className="h-4 w-4 text-blue-400 mr-2" />
                      )}
                      <span className="capitalize">{category}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-border pt-6">
                <div className="space-y-2">
                  <Label htmlFor="audience-type" className="text-muted-foreground">
                    Target Audience
                  </Label>
                  <Select value={audienceType} onValueChange={setAudienceType}>
                    <SelectTrigger className="bg-card border-border text-foreground">
                      <SelectValue placeholder="Select audience type" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border text-foreground">
                      <SelectItem value="tech">Technology</SelectItem>
                      <SelectItem value="finance">Finance</SelectItem>
                      <SelectItem value="crypto">Crypto/Web3</SelectItem>
                      <SelectItem value="lifestyle">Lifestyle</SelectItem>
                      <SelectItem value="fashion">Fashion</SelectItem>
                      <SelectItem value="gaming">Gaming</SelectItem>
                      <SelectItem value="health">Health & Fitness</SelectItem>
                      <SelectItem value="business">Business</SelectItem>
                      <SelectItem value="entertainment">
                        Entertainment
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="preferred-timezone"
                    className="text-muted-foreground"
                  >
                    Preferred Creator Timezone
                  </Label>
                  <Select
                    value={preferredTimezone}
                    onValueChange={setPreferredTimezone}
                  >
                    <SelectTrigger className="bg-card border-border text-foreground">
                      <SelectValue placeholder="Select timezone" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border text-foreground">
                      <SelectItem value="global">
                        Global (No Preference)
                      </SelectItem>
                      <SelectItem value="us-east">US Eastern</SelectItem>
                      <SelectItem value="us-west">US Western</SelectItem>
                      <SelectItem value="europe">Europe</SelectItem>
                      <SelectItem value="asia">Asia</SelectItem>
                      <SelectItem value="australia">Australia</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center space-x-3 border-t border-border pt-6">
                <Switch
                  id="verified-only"
                  checked={verifiedOnly}
                  onCheckedChange={setVerifiedOnly}
                  className="data-[state=checked]:bg-blue-600"
                />
                <div>
                  <Label htmlFor="verified-only" className="text-foreground">
                    Verified creators only
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Limit your campaign to creators with verified status
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-950/30 border border-blue-800/30 flex items-start gap-3 mt-6">
                <Sparkles className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                <div>
                  <h4 className="font-medium text-foreground">
                    Smart Creator Matching
                  </h4>
                  <p className="text-muted-foreground text-sm mt-1">
                    These criteria will be used to match your campaign with the
                    most relevant creators for your brand. You'll still have
                    final approval before any creator can join your campaign.
                  </p>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t border-border pt-6">
              <Button
                variant="outline"
                onClick={handleBack}
                className="bg-transparent border-border text-muted-foreground hover:bg-muted"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              <Button
                onClick={handleNext}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium"
              >
                Next: Terms & Conditions
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="terms">
          <Card className="bg-background border border-border shadow-lg rounded-xl">
            <CardHeader>
              <CardTitle className="text-foreground text-xl">
                Terms & Conditions
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                Set additional terms for your campaign
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="border border-border rounded-xl p-4 space-y-4 bg-card/50">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium text-foreground">
                      Exclusivity Period
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Creators cannot promote competing products during this
                      period
                    </p>
                  </div>
                  <Switch
                    checked={exclusivity}
                    onCheckedChange={setExclusivity}
                    className="data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                  />
                </div>

                {exclusivity && (
                  <div className="space-y-2 pt-2">
                    <Label
                      htmlFor="exclusivity-days"
                      className="text-muted-foreground"
                    >
                      Exclusivity Period (Days)
                    </Label>
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2">
                        <Clock className="h-4 w-4 text-blue-400" />
                      </div>
                      <Input
                        id="exclusivity-days"
                        type="number"
                        value={exclusivityDays}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setExclusivityDays(Number(e.target.value))
                        }
                        className="bg-card border-border text-foreground pl-10"
                      />
                    </div>
                  </div>
                )}
              </div>

              {campaignType === "approval" && (
                <div className="border border-border rounded-xl p-4 space-y-4 bg-card/50">
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col">
                      <h3 className="font-medium text-foreground">
                        Content Pre-Approval
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Review and approve content before it goes live
                      </p>
                    </div>
                    <Switch
                      checked={contentApproval}
                      onCheckedChange={setContentApproval}
                      className="data-[state=checked]:bg-blue-600"
                    />
                  </div>

                  {contentApproval && (
                    <div className="space-y-2 pt-2">
                      <Label
                        htmlFor="max-revisions"
                        className="text-muted-foreground"
                      >
                        Maximum Revisions
                      </Label>
                      <Select
                        value={maxRevisions.toString()}
                        onValueChange={(val) => setMaxRevisions(Number(val))}
                      >
                        <SelectTrigger className="bg-card border-border text-foreground">
                          <SelectValue placeholder="Select maximum revisions" />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border text-foreground">
                          <SelectItem value="1">1 revision</SelectItem>
                          <SelectItem value="2">2 revisions</SelectItem>
                          <SelectItem value="3">3 revisions</SelectItem>
                          <SelectItem value="5">5 revisions</SelectItem>
                          <SelectItem value="7">7 revisions</SelectItem>
                          <SelectItem value="10">10 revisions</SelectItem>
                          <SelectItem value="99">Unlimited</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}

              <div className="border border-border rounded-xl p-4 space-y-4 bg-card/50">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium text-foreground">
                      Content Type Restrictions
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Specify what types of content are allowed for this
                      campaign
                    </p>
                  </div>
                  <Switch
                    checked={restrictContentTypes}
                    onCheckedChange={setRestrictContentTypes}
                    className="data-[state=checked]:bg-blue-600"
                  />
                </div>

                {restrictContentTypes && (
                  <div className="space-y-3 pt-2">
                    <Label className="text-muted-foreground block">
                      Allowed Content Types
                    </Label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {["text", "image", "video", "poll", "link", "thread"].map(
                        (type) => (
                          <div
                            key={type}
                            className={cn(
                              "flex items-center px-3 py-2 rounded-lg border cursor-pointer transition-all",
                              allowedContentTypes.includes(type)
                                ? "bg-blue-900/20 border-blue-600/50 text-foreground"
                                : "bg-card border-border text-muted-foreground hover:border-border"
                            )}
                            onClick={() => handleContentTypeChange(type)}
                          >
                            {allowedContentTypes.includes(type) && (
                              <CheckCircle className="h-4 w-4 text-blue-400 mr-2" />
                            )}
                            <span className="capitalize">{type}</span>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h3 className="font-medium text-foreground">Payment Terms</h3>
                <div className="p-4 rounded-xl bg-blue-950/30 border border-blue-800/30 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mt-0.5">
                      1
                    </div>
                    <div>
                      <p className="text-foreground font-medium">Base Payment</p>
                      <p className="text-muted-foreground text-sm">
                        Released automatically when the post is verified live
                      </p>
                    </div>
                  </div>

                  {enablePerformanceBonus && (
                    <div className="flex items-start gap-3">
                      <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mt-0.5">
                        2
                      </div>
                      <div>
                        <p className="text-foreground font-medium">
                          Performance Bonuses
                        </p>
                        <p className="text-muted-foreground text-sm">
                          Released automatically when engagement thresholds are
                          reached and verified
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mt-0.5">
                      3
                    </div>
                    <div>
                      <p className="text-foreground font-medium">
                        Dispute Resolution
                      </p>
                      <p className="text-muted-foreground text-sm">
                        All payments are held in smart contract escrow with
                        7-day dispute period
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col space-y-4 border-t border-border pt-6">
              <div className="w-full flex justify-between">
                <Button
                  variant="outline"
                  onClick={handleBack}
                  className="bg-transparent border-border text-muted-foreground hover:bg-muted"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button
                  onClick={() => setShowConfirmDialog(true)}
                  disabled={isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating Campaign...
                    </>
                  ) : (
                    "Create Campaign"
                  )}
                </Button>
              </div>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="mt-8 bg-card border border-border p-5 rounded-xl">
        <h2 className="font-semibold text-foreground mb-4 text-lg flex items-center">
          <Info className="h-5 w-5 text-blue-400 mr-2" />
          How Campaign Offers Work
        </h2>
        <ol className="space-y-3 text-muted-foreground">
          <li className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mt-0.5">
              1
            </div>
            <span>
              Create your campaign with specific payment terms and requirements
            </span>
          </li>
          <li className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mt-0.5">
              2
            </div>
            <span>Funds are held in a secure escrow smart contract</span>
          </li>
          <li className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mt-0.5">
              3
            </div>
            <span>Matched creators can apply to join your campaign</span>
          </li>
          <li className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mt-0.5">
              4
            </div>
            <span>You approve the creators you want to work with</span>
          </li>
          <li className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mt-0.5">
              5
            </div>
            <span>Creators schedule and post content through our platform</span>
          </li>
          <li className="flex items-start gap-3">
            <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold mt-0.5">
              6
            </div>
            <span>
              Smart contracts automatically release payments based on verified
              performance
            </span>
          </li>
        </ol>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="sm:max-w-md rounded-xl border border-border bg-background shadow-lg">
          <DialogHeader className="space-y-3">
            <DialogTitle className="text-xl font-semibold text-foreground">
              Confirm Campaign Creation
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              You're about to create a new campaign offer that will be visible
              to creators.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 my-2">
            <div className="bg-card rounded-lg p-3 border border-border">
              <h4 className="text-sm font-medium text-foreground mb-2">
                Campaign Summary
              </h4>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Name:</span>
                  <span className="text-neutral-200">{campaignName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Type:</span>
                  <span className="text-neutral-200 capitalize">
                    {campaignType}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Budget:</span>
                  <span className="text-neutral-200">
                    {campaignBudget} USDC
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Max creators:</span>
                  <span className="text-neutral-200">{maxCreators}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Max submissions to review:
                  </span>
                  <span className="text-neutral-200">{maxSubmissions}</span>
                </div>

                {campaignType === "bounty" ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Total prize pool:
                      </span>
                      <span className="text-neutral-200">
                        {prizes.reduce((sum, prize) => sum + prize.amount, 0)}{" "}
                        USDC
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Number of prizes:
                      </span>
                      <span className="text-neutral-200">{prizes.length}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Max pay per creator:
                    </span>
                    <span className="text-neutral-200">
                      {enablePerformanceBonus
                        ? (baseFee + maxBonus).toFixed(2)
                        : baseFee}{" "}
                      USDC
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Update the warning condition */}
            {campaignType === "bounty"
              ? // Warning for bounty campaigns
                prizes.reduce((sum, prize) => sum + prize.amount, 0) >
                  campaignBudget && (
                  <div className="flex items-start gap-2 p-3 bg-amber-950/30 border border-amber-800/50 rounded-lg text-amber-400 text-sm">
                    <AlertCircle className="h-5 w-5 mt-0.5 flex-shrink-0" />
                    <p>
                      Total prize pool (
                      {prizes.reduce((sum, prize) => sum + prize.amount, 0)}{" "}
                      USDC) exceeds your budget ({campaignBudget} USDC). Please
                      adjust your prizes or increase your budget.
                    </p>
                  </div>
                )
              : // Warning for approval/open campaigns
                (baseFee + maxBonus) * maxCreators > campaignBudget && (
                  <div className="flex items-start gap-2 p-3 bg-amber-950/30 border border-amber-800/50 rounded-lg text-amber-400 text-sm">
                    <AlertCircle className="h-5 w-5 mt-0.5 flex-shrink-0" />
                    <p>
                      Maximum potential payout (
                      {((baseFee + maxBonus) * maxCreators).toFixed(2)} USDC)
                      exceeds your budget ({campaignBudget} USDC). This might
                      limit the number of creators who can join.
                    </p>
                  </div>
                )}
          </div>

          <DialogFooter className="flex sm:justify-between">
            <Button
              variant="outline"
              onClick={() => setShowConfirmDialog(false)}
              className="bg-transparent border-border text-muted-foreground hover:bg-muted"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || isCreatingCampaign || !!budgetError}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {isSubmitting || isCreatingCampaign ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Campaign"
              )}
            </Button>
          </DialogFooter>
          {budgetError && (
            <div className="flex items-start gap-2 p-3 bg-amber-950/30 border border-amber-800/50 rounded-lg text-amber-400 text-sm mt-2">
              <AlertCircle className="h-5 w-5 mt-0.5 flex-shrink-0" />
              <p>{budgetError}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
