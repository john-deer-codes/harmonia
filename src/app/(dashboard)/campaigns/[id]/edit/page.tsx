"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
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
  Coins,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  X,
  Loader2,
  AlertCircle,
  Info,
  CheckCircle,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Progress } from "@/components/ui/progress";
import { useTransactionToast } from "@/components/ui/ui-layout";
import {
  CampaignType,
  useCampaign,
  Campaign,
} from "@/hooks/helm/campaign-management-data-access";
import toast from "react-hot-toast";
import { useMutation } from "@tanstack/react-query";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import React from "react";

// Helper for rendering summary values
function renderSummaryValue(value: any) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function EditCampaignPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: campaignId } = React.use(params);
  const router = useRouter();
  const { publicKey, connected } = useWallet();
  const transactionToast = useTransactionToast();
  const { data: campaign, isLoading } = useCampaign({ campaignId });

  // State for all editable fields (mirroring create page, but prefilled)
  const [campaignName, setCampaignName] = useState("");
  const [campaignDescription, setCampaignDescription] = useState("");
  const [contentGuidelines, setContentGuidelines] = useState("");
  const [campaignBudget, setCampaignBudget] = useState<number>(0);
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [applicationStartDate, setApplicationStartDate] = useState<Date>();
  const [applicationEndDate, setApplicationEndDate] = useState<Date>();
  const [campaignTags, setCampaignTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [campaignType, setCampaignType] = useState<CampaignType>("bounty");
  const [maxCreators, setMaxCreators] = useState(10);
  const [maxSubmissions, setMaxSubmissions] = useState(200);
  const [baseFee, setBaseFee] = useState(0);
  const [enablePerformanceBonus, setEnablePerformanceBonus] = useState(true);
  const [engagementMetrics, setEngagementMetrics] = useState<any[]>([]);
  const [prizes, setPrizes] = useState<any[]>([]);
  const [exclusivity, setExclusivity] = useState(false);
  const [exclusivityDays, setExclusivityDays] = useState(7);
  const [contentApproval, setContentApproval] = useState(true);
  const [maxRevisions, setMaxRevisions] = useState(2);
  const [requireProof, setRequireProof] = useState(true);
  const [restrictContentTypes, setRestrictContentTypes] = useState(false);
  const [allowedContentTypes, setAllowedContentTypes] = useState<string[]>([]);
  const [minFollowers, setMinFollowers] = useState(0);
  const [audienceType, setAudienceType] = useState("");
  const [preferredTimezone, setPreferredTimezone] = useState("");
  const [creatorCategories, setCreatorCategories] = useState<string[]>([]);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState("basics");
  const [formProgress, setFormProgress] = useState(25);
  const [applicationDateError, setApplicationDateError] = useState("");
  const [budgetError, setBudgetError] = useState("");
  const [baseFeeError, setBaseFeeError] = useState("");
  const [prizeError, setPrizeError] = useState("");
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  // Track original values for comparison
  const [original, setOriginal] = useState<any>(null);

  // Prefill state from campaign data
  useEffect(() => {
    if (!campaign) return;
    setCampaignName(campaign.name || "");
    setCampaignDescription(campaign.description || "");
    setContentGuidelines(campaign.contentGuidelines || "");
    setCampaignBudget(campaign.budget / 1_000_000);
    setStartDate(new Date(parseInt(campaign.startDate)));
    setEndDate(new Date(parseInt(campaign.endDate)));
    setApplicationStartDate(new Date(parseInt(campaign.applicationStartDate)));
    setApplicationEndDate(new Date(parseInt(campaign.applicationEndDate)));
    setCampaignTags(campaign.tags || []);
    setCampaignType(campaign.campaignType);
    setMaxCreators(campaign.maxCreators || 10);
    setMaxSubmissions(campaign.maxSubmissions || 200);
    setBaseFee((campaign.baseFee || 0) / 1_000_000);
    setEnablePerformanceBonus(campaign.enablePerformanceBonus);
    setEngagementMetrics(campaign.engagementMetrics || []);
    setPrizes(campaign.prizes || []);
    setExclusivity(campaign.exclusivity);
    setExclusivityDays(campaign.exclusivityDays || 7);
    setContentApproval(campaign.contentApproval);
    setMaxRevisions(campaign.maxRevisions);
    setRequireProof(campaign.requireProof);
    setRestrictContentTypes(campaign.restrictContentTypes);
    setAllowedContentTypes(campaign.allowedContentTypes || []);
    setMinFollowers(campaign.minFollowers);
    setAudienceType(campaign.audienceType || "");
    setPreferredTimezone(campaign.preferredTimezone || "");
    setCreatorCategories(campaign.creatorCategories || []);
    setVerifiedOnly(campaign.verifiedOnly);
    setOriginal({
      name: campaign.name || "",
      description: campaign.description || "",
      contentGuidelines: campaign.contentGuidelines || "",
      budget: campaign.budget / 1_000_000,
      startDate: new Date(parseInt(campaign.startDate)),
      endDate: new Date(parseInt(campaign.endDate)),
      applicationStartDate: new Date(parseInt(campaign.applicationStartDate)),
      applicationEndDate: new Date(parseInt(campaign.applicationEndDate)),
      tags: campaign.tags || [],
      campaignType: campaign.campaignType,
      maxCreators: campaign.maxCreators || 10,
      maxSubmissions: campaign.maxSubmissions || 200,
      baseFee: (campaign.baseFee || 0) / 1_000_000,
      enablePerformanceBonus: campaign.enablePerformanceBonus,
      engagementMetrics: campaign.engagementMetrics || [],
      prizes: campaign.prizes || [],
      exclusivity: campaign.exclusivity,
      exclusivityDays: campaign.exclusivityDays || 7,
      contentApproval: campaign.contentApproval,
      maxRevisions: campaign.maxRevisions,
      requireProof: campaign.requireProof,
      restrictContentTypes: campaign.restrictContentTypes,
      allowedContentTypes: campaign.allowedContentTypes || [],
      minFollowers: campaign.minFollowers,
      audienceType: campaign.audienceType || "",
      preferredTimezone: campaign.preferredTimezone || "",
      creatorCategories: campaign.creatorCategories || [],
      verifiedOnly: campaign.verifiedOnly,
    });
  }, [campaign]);

  // PATCH mutation
  const mutation = useMutation({
    mutationFn: async (updates: any) => {
      const res = await fetch(`/api/campaigns/${campaignId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update campaign");
      }
      return res.json();
    },
    onSuccess: () => {
      toast.success("Campaign updated!");
      router.push(`/campaigns/${campaignId}`);
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update campaign");
    },
  });

  // Validation helpers
  const validateBasicsTab = () => {
    if (!campaignName.trim()) return false;
    if (!campaignDescription.trim()) return false;
    if (!startDate || !endDate) return false;
    if (!applicationStartDate || !applicationEndDate) return false;
    if (applicationStartDate >= applicationEndDate) {
      setApplicationDateError(
        "Application start must be before application end."
      );
      return false;
    }
    if (applicationEndDate > startDate) {
      setApplicationDateError(
        "Application end must be before or on campaign start date."
      );
      return false;
    }
    setApplicationDateError("");
    return true;
  };

  // Only allow budget, baseFee, and prizes to go up
  const canIncrease = (field: string, value: number) => {
    if (!original) return true;
    return value >= (original[field] || 0);
  };
  const canIncreasePrize = (rank: number, value: number) => {
    if (!original) return true;
    const orig = (original.prizes || []).find((p: any) => p.rank === rank);
    return !orig || value >= orig.amount;
  };

  // Build PATCH payload with only changed fields
  const buildPatchPayload = () => {
    if (!original) return {};
    const updates: any = {};
    if (campaignName !== original.name) updates.name = campaignName;
    if (campaignDescription !== original.description)
      updates.description = campaignDescription;
    if (contentGuidelines !== original.contentGuidelines)
      updates.contentGuidelines = contentGuidelines;
    if (
      campaignBudget !== original.budget &&
      canIncrease("budget", campaignBudget)
    )
      updates.budget = campaignBudget * 1_000_000;
    if (startDate && startDate.getTime() !== original.startDate.getTime())
      updates.startDate = startDate.getTime().toString();
    if (endDate && endDate.getTime() !== original.endDate.getTime())
      updates.endDate = endDate.getTime().toString();
    if (
      applicationStartDate &&
      applicationStartDate.getTime() !== original.applicationStartDate.getTime()
    )
      updates.applicationStartDate = applicationStartDate.getTime().toString();
    if (
      applicationEndDate &&
      applicationEndDate.getTime() !== original.applicationEndDate.getTime()
    )
      updates.applicationEndDate = applicationEndDate.getTime().toString();
    if (JSON.stringify(campaignTags) !== JSON.stringify(original.tags))
      updates.tags = campaignTags;
    if (campaignType !== original.campaignType)
      updates.campaignType = campaignType;
    if (maxCreators !== original.maxCreators) updates.maxCreators = maxCreators;
    if (maxSubmissions !== original.maxSubmissions)
      updates.maxSubmissions = maxSubmissions;
    if (baseFee !== original.baseFee && canIncrease("baseFee", baseFee))
      updates.baseFee = baseFee * 1_000_000;
    if (enablePerformanceBonus !== original.enablePerformanceBonus)
      updates.enablePerformanceBonus = enablePerformanceBonus;
    if (
      JSON.stringify(engagementMetrics) !==
      JSON.stringify(original.engagementMetrics)
    )
      updates.engagementMetrics = engagementMetrics;
    if (JSON.stringify(prizes) !== JSON.stringify(original.prizes)) {
      // Only allow increasing prize amounts
      updates.prizes = prizes.map((p: any) => {
        const orig = (original.prizes || []).find(
          (op: any) => op.rank === p.rank
        );
        return {
          ...p,
          amount: canIncreasePrize(p.rank, p.amount)
            ? p.amount * 1_000_000
            : orig.amount * 1_000_000,
        };
      });
    }
    if (exclusivity !== original.exclusivity) updates.exclusivity = exclusivity;
    if (exclusivityDays !== original.exclusivityDays)
      updates.exclusivityDays = exclusivityDays;
    if (contentApproval !== original.contentApproval)
      updates.contentApproval = contentApproval;
    if (maxRevisions !== original.maxRevisions)
      updates.maxRevisions = maxRevisions;
    if (requireProof !== original.requireProof)
      updates.requireProof = requireProof;
    if (restrictContentTypes !== original.restrictContentTypes)
      updates.restrictContentTypes = restrictContentTypes;
    if (
      JSON.stringify(allowedContentTypes) !==
      JSON.stringify(original.allowedContentTypes)
    )
      updates.allowedContentTypes = allowedContentTypes;
    if (minFollowers !== original.minFollowers)
      updates.minFollowers = minFollowers;
    if (audienceType !== original.audienceType)
      updates.audienceType = audienceType;
    if (preferredTimezone !== original.preferredTimezone)
      updates.preferredTimezone = preferredTimezone;
    if (
      JSON.stringify(creatorCategories) !==
      JSON.stringify(original.creatorCategories)
    )
      updates.creatorCategories = creatorCategories;
    if (verifiedOnly !== original.verifiedOnly)
      updates.verifiedOnly = verifiedOnly;
    return updates;
  };

  // UI rendering
  if (isLoading || !original) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-950 via-black to-blue-900">
        <Loader2 className="h-12 w-12 text-blue-500 animate-spin mb-4" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 text-neutral-200 px-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white bg-gradient-to-r from-blue-500 via-sky-400 to-blue-700 bg-clip-text text-transparent">
          Edit Campaign
        </h1>
        <p className="text-neutral-400 mt-2">
          Update your campaign details. Some fields (budget, base fee, prizes)
          can only be increased.
        </p>
      </div>
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-4 mb-6 bg-neutral-900 p-1 rounded-xl">
          <TabsTrigger
            value="basics"
            className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
          >
            Basics
          </TabsTrigger>
          <TabsTrigger
            value="payment"
            className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
          >
            Payment
          </TabsTrigger>
          <TabsTrigger
            value="targeting"
            className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
          >
            Targeting
          </TabsTrigger>
          <TabsTrigger
            value="terms"
            className="data-[state=active]:bg-blue-600 data-[state=active]:text-white rounded-lg"
          >
            Terms
          </TabsTrigger>
        </TabsList>
        {/* BASICS TAB */}
        <TabsContent value="basics">
          <Card className="bg-black border border-neutral-800 shadow-lg rounded-xl">
            <CardHeader>
              <CardTitle className="text-white text-xl">
                Campaign Details
              </CardTitle>
              <CardDescription className="text-neutral-400">
                Edit the basic information about your campaign
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="campaign-name" className="text-neutral-300">
                  Campaign Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="campaign-name"
                  value={campaignName}
                  onChange={(e: any) => setCampaignName(e.target.value)}
                  className="bg-neutral-900 border-neutral-700 text-white"
                />
              </div>
              <div className="space-y-2">
                <Label
                  htmlFor="campaign-description"
                  className="text-neutral-300"
                >
                  Description <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="campaign-description"
                  value={campaignDescription}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setCampaignDescription(e.target.value)
                  }
                  className="bg-neutral-900 border-neutral-700 text-white resize-none"
                />
              </div>
              <div className="space-y-2">
                <Label
                  htmlFor="content-guidelines"
                  className="text-neutral-300"
                >
                  Content Guidelines
                </Label>
                <Textarea
                  id="content-guidelines"
                  value={contentGuidelines}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setContentGuidelines(e.target.value)
                  }
                  className="bg-neutral-900 border-neutral-700 text-white resize-none"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-neutral-300">Tags</Label>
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
                        if (newTag && !campaignTags.includes(newTag)) {
                          setCampaignTags([...campaignTags, newTag]);
                          setNewTag("");
                        }
                      }
                    }}
                    className="bg-neutral-900 border-neutral-700 text-white"
                  />
                  <Button
                    type="button"
                    onClick={() => {
                      if (newTag && !campaignTags.includes(newTag)) {
                        setCampaignTags([...campaignTags, newTag]);
                        setNewTag("");
                      }
                    }}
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
                        className="flex items-center bg-neutral-800 text-neutral-200 rounded-full px-3 py-1 text-sm"
                      >
                        {tag}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-5 w-5 p-0 ml-1 text-neutral-400 hover:text-white"
                          onClick={() =>
                            setCampaignTags(
                              campaignTags.filter((t) => t !== tag)
                            )
                          }
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="campaign-budget" className="text-neutral-300">
                    Budget (USDC)
                  </Label>
                  <Input
                    id="campaign-budget"
                    type="number"
                    value={campaignBudget}
                    min={original.budget}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setCampaignBudget(Number(e.target.value))
                    }
                    className={cn(
                      "bg-neutral-900 border-neutral-700 text-white",
                      campaignBudget < original.budget && "border-red-500"
                    )}
                  />
                  {campaignBudget < original.budget && (
                    <div className="text-sm text-red-400">
                      Budget can only be increased
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="text-neutral-300">
                    Campaign Duration <span className="text-red-500">*</span>
                  </Label>
                  <div className="flex gap-2">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal bg-neutral-900 border-neutral-700 text-white hover:bg-neutral-800",
                            !startDate && "text-neutral-500"
                          )}
                        >
                          {" "}
                          <CalendarIcon className="mr-2 h-4 w-4 text-blue-400" />{" "}
                          {startDate
                            ? format(startDate, "PPP")
                            : "Select start date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 bg-neutral-900 border border-neutral-700">
                        <Calendar
                          mode="single"
                          selected={startDate}
                          onSelect={setStartDate}
                          initialFocus
                          className="bg-neutral-900 text-white"
                        />
                      </PopoverContent>
                    </Popover>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal bg-neutral-900 border-neutral-700 text-white hover:bg-neutral-800",
                            !endDate && "text-neutral-500"
                          )}
                        >
                          {" "}
                          <CalendarIcon className="mr-2 h-4 w-4 text-blue-400" />{" "}
                          {endDate ? format(endDate, "PPP") : "Select end date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 bg-neutral-900 border border-neutral-700">
                        <Calendar
                          mode="single"
                          selected={endDate}
                          onSelect={setEndDate}
                          initialFocus
                          className="bg-neutral-900 text-white"
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-neutral-300">
                    Application Period <span className="text-red-500">*</span>
                  </Label>
                  <div className="flex gap-2">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal bg-neutral-900 border-neutral-700 text-white hover:bg-neutral-800",
                            !applicationStartDate && "text-neutral-500"
                          )}
                        >
                          {" "}
                          <CalendarIcon className="mr-2 h-4 w-4 text-blue-400" />{" "}
                          {applicationStartDate
                            ? format(applicationStartDate, "PPP")
                            : "Select application start date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 bg-neutral-900 border border-neutral-700">
                        <Calendar
                          mode="single"
                          selected={applicationStartDate}
                          onSelect={(date) => {
                            if (
                              original &&
                              new Date() >= original.applicationStartDate
                            )
                              return;
                            setApplicationStartDate(date);
                          }}
                          initialFocus
                          className="bg-neutral-900 text-white"
                        />
                      </PopoverContent>
                    </Popover>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal bg-neutral-900 border-neutral-700 text-white hover:bg-neutral-800",
                            !applicationEndDate && "text-neutral-500"
                          )}
                        >
                          {" "}
                          <CalendarIcon className="mr-2 h-4 w-4 text-blue-400" />{" "}
                          {applicationEndDate
                            ? format(applicationEndDate, "PPP")
                            : "Select application end date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 bg-neutral-900 border border-neutral-700">
                        <Calendar
                          mode="single"
                          selected={applicationEndDate}
                          onSelect={(date) => {
                            if (
                              original &&
                              new Date() >= original.applicationEndDate
                            )
                              return;
                            setApplicationEndDate(date);
                          }}
                          initialFocus
                          className="bg-neutral-900 text-white"
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                  {applicationDateError && (
                    <div className="text-sm text-red-400 mt-1">
                      {applicationDateError}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t border-neutral-800 pt-6">
              <Button
                variant="outline"
                onClick={() => router.push(`/campaigns/${campaignId}`)}
                className="bg-transparent border-neutral-700 text-neutral-300 hover:bg-neutral-800"
              >
                Cancel
              </Button>
              <Button
                onClick={() => setActiveTab("payment")}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium"
              >
                Next: Payment <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        {/* PAYMENT TAB */}
        <TabsContent value="payment">
          <Card className="bg-black border border-neutral-800 shadow-lg rounded-xl">
            <CardHeader>
              <CardTitle className="text-white text-xl">
                Payment Structure
              </CardTitle>
              <CardDescription className="text-neutral-400">
                Edit how creators are compensated
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {campaignType === "bounty" ? (
                <div className="space-y-6">
                  <div className="border border-neutral-800 rounded-xl p-4 space-y-4 bg-neutral-900/50">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <h3 className="font-medium text-white">
                          Contest Prizes
                        </h3>
                        <p className="text-sm text-neutral-400">
                          Edit prizes for the best performing content
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {prizes.map((prize: any, idx: number) => (
                        <div
                          key={prize.rank}
                          className="flex items-center gap-3 p-3 border border-neutral-700 rounded-lg bg-neutral-800/30"
                        >
                          <div className="flex-shrink-0">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-r from-yellow-400 to-orange-500 flex items-center justify-center text-white text-sm font-bold">
                              {prize.rank}
                            </div>
                          </div>
                          <div className="flex-1">
                            <Label className="text-neutral-300 text-sm">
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
                                min={original.prizes[idx]?.amount || 0}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                  const val = Number(e.target.value);
                                  setPrizes(
                                    prizes.map((p: any, i: number) =>
                                      i === idx ? { ...p, amount: val } : p
                                    )
                                  );
                                }}
                                className={cn(
                                  "bg-neutral-900 border-neutral-700 text-white pl-10 w-24",
                                  prize.amount <
                                    (original.prizes[idx]?.amount || 0) &&
                                    "border-red-500"
                                )}
                              />
                            </div>
                            <span className="text-neutral-400 text-sm">
                              USDC
                            </span>
                            {prizes.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setPrizes(
                                    prizes.filter(
                                      (_: any, i: number) => i !== idx
                                    )
                                  )
                                }
                                className="text-neutral-400 hover:text-red-400 h-8 w-8 p-0"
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
                          onClick={() =>
                            setPrizes([
                              ...prizes,
                              {
                                rank: prizes.length + 1,
                                amount:
                                  original.prizes[prizes.length]?.amount || 50,
                                label: `${prizes.length + 1}th Prize`,
                              },
                            ])
                          }
                          size="sm"
                          className="bg-blue-600 hover:bg-blue-700 text-white"
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add Prize
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="base-fee" className="text-neutral-300">
                      Base Payment per Post (USDC)
                    </Label>
                    <Input
                      id="base-fee"
                      type="number"
                      value={baseFee}
                      min={original.baseFee}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setBaseFee(Number(e.target.value))
                      }
                      className={cn(
                        "bg-neutral-900 border-neutral-700 text-white",
                        baseFee < original.baseFee && "border-red-500"
                      )}
                    />
                    {baseFee < original.baseFee && (
                      <div className="text-sm text-red-400">
                        Base fee can only be increased
                      </div>
                    )}
                  </div>
                  <div className="border border-neutral-800 rounded-xl p-4 space-y-4 bg-neutral-900/50">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <h3 className="font-medium text-white">
                          Performance-Based Bonuses
                        </h3>
                        <p className="text-sm text-neutral-400">
                          Edit payment rates for engagement metrics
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
                        <div className="space-y-4">
                          {engagementMetrics.map((metric, index) => (
                            <div
                              key={metric.type}
                              className={cn(
                                "border rounded-xl p-4 transition-colors",
                                metric.enabled
                                  ? "border-neutral-700 bg-neutral-800/30"
                                  : "border-neutral-800 bg-transparent"
                              )}
                            >
                              {" "}
                              <div className="flex justify-between items-center mb-2">
                                <div className="flex items-center">
                                  <Switch
                                    checked={metric.enabled}
                                    onCheckedChange={(checked) =>
                                      setEngagementMetrics(
                                        engagementMetrics.map((m, i) =>
                                          i === index
                                            ? { ...m, enabled: checked }
                                            : m
                                        )
                                      )
                                    }
                                    className="mr-3 data-[state=checked]:bg-blue-600"
                                  />
                                  <Label
                                    className={cn(
                                      "font-medium",
                                      metric.enabled
                                        ? "text-white"
                                        : "text-neutral-400"
                                    )}
                                  >
                                    {metric.name}
                                  </Label>
                                </div>
                              </div>
                              {metric.enabled && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                                  <div className="space-y-2">
                                    <Label
                                      htmlFor={`${metric.type}-value`}
                                      className="text-neutral-300 text-sm"
                                    >
                                      Value per{" "}
                                      {metric.type === "views"
                                        ? "1000"
                                        : "each"}{" "}
                                      {metric.name} (USDC)
                                    </Label>
                                    <Slider
                                      id={`${metric.type}-value`}
                                      value={[metric.value]}
                                      min={
                                        metric.type === "views" ? 0.001 : 0.1
                                      }
                                      max={metric.type === "views" ? 0.05 : 10}
                                      step={
                                        metric.type === "views" ? 0.001 : 0.1
                                      }
                                      onValueChange={(values) =>
                                        setEngagementMetrics(
                                          engagementMetrics.map((m, i) =>
                                            i === index
                                              ? { ...m, value: values[0] }
                                              : m
                                          )
                                        )
                                      }
                                      className="py-1"
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <Label
                                      htmlFor={`${metric.type}-threshold`}
                                      className="text-neutral-300 text-sm"
                                    >
                                      Threshold for Max Payout
                                    </Label>
                                    <Slider
                                      id={`${metric.type}-threshold`}
                                      value={[metric.threshold]}
                                      min={metric.type === "views" ? 500 : 10}
                                      max={
                                        metric.type === "views" ? 10000 : 1000
                                      }
                                      step={metric.type === "views" ? 500 : 10}
                                      onValueChange={(values) =>
                                        setEngagementMetrics(
                                          engagementMetrics.map((m, i) =>
                                            i === index
                                              ? { ...m, threshold: values[0] }
                                              : m
                                          )
                                        )
                                      }
                                      className="py-1"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent>
            <CardFooter className="flex justify-between border-t border-neutral-800 pt-6">
              <Button
                variant="outline"
                onClick={() => setActiveTab("basics")}
                className="bg-transparent border-neutral-700 text-neutral-300 hover:bg-neutral-800"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              <Button
                onClick={() => setActiveTab("targeting")}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium"
              >
                Next: Targeting <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        {/* TARGETING TAB */}
        <TabsContent value="targeting">
          <Card className="bg-black border border-neutral-800 shadow-lg rounded-xl">
            <CardHeader>
              <CardTitle className="text-white text-xl">
                Creator Targeting
              </CardTitle>
              <CardDescription className="text-neutral-400">
                Edit which creators are eligible for your campaign
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Label htmlFor="min-followers" className="text-neutral-300">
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
              </div>
              <div className="space-y-4 border-t border-neutral-800 pt-6">
                <Label className="text-lg font-medium text-white block">
                  Creator Categories
                </Label>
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
                          ? "bg-blue-900/20 border-blue-600/50 text-white"
                          : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:border-neutral-700"
                      )}
                      onClick={() =>
                        setCreatorCategories(
                          creatorCategories.includes(category)
                            ? creatorCategories.filter((c) => c !== category)
                            : [...creatorCategories, category]
                        )
                      }
                    >
                      {creatorCategories.includes(category) && (
                        <CheckCircle className="h-4 w-4 text-blue-400 mr-2" />
                      )}
                      <span className="capitalize">{category}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-neutral-800 pt-6">
                <div className="space-y-2">
                  <Label htmlFor="audience-type" className="text-neutral-300">
                    Target Audience
                  </Label>
                  <Select value={audienceType} onValueChange={setAudienceType}>
                    <SelectTrigger className="bg-neutral-900 border-neutral-700 text-white">
                      <SelectValue placeholder="Select audience type" />
                    </SelectTrigger>
                    <SelectContent className="bg-neutral-900 border-neutral-700 text-white">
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
                    className="text-neutral-300"
                  >
                    Preferred Creator Timezone
                  </Label>
                  <Select
                    value={preferredTimezone}
                    onValueChange={setPreferredTimezone}
                  >
                    <SelectTrigger className="bg-neutral-900 border-neutral-700 text-white">
                      <SelectValue placeholder="Select timezone" />
                    </SelectTrigger>
                    <SelectContent className="bg-neutral-900 border-neutral-700 text-white">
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
              <div className="flex items-center space-x-3 border-t border-neutral-800 pt-6">
                <Switch
                  id="verified-only"
                  checked={verifiedOnly}
                  onCheckedChange={setVerifiedOnly}
                  className="data-[state=checked]:bg-blue-600"
                />
                <div>
                  <Label htmlFor="verified-only" className="text-white">
                    Verified creators only
                  </Label>
                  <p className="text-sm text-neutral-400 mt-1">
                    Limit your campaign to creators with verified status
                  </p>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t border-neutral-800 pt-6">
              <Button
                variant="outline"
                onClick={() => setActiveTab("payment")}
                className="bg-transparent border-neutral-700 text-neutral-300 hover:bg-neutral-800"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              <Button
                onClick={() => setActiveTab("terms")}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium"
              >
                Next: Terms <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        {/* TERMS TAB */}
        <TabsContent value="terms">
          <Card className="bg-black border border-neutral-800 shadow-lg rounded-xl">
            <CardHeader>
              <CardTitle className="text-white text-xl">
                Terms & Conditions
              </CardTitle>
              <CardDescription className="text-neutral-400">
                Edit additional terms for your campaign
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="border border-neutral-800 rounded-xl p-4 space-y-4 bg-neutral-900/50">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium text-white">
                      Exclusivity Period
                    </h3>
                    <p className="text-sm text-neutral-400">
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
                      className="text-neutral-300"
                    >
                      Exclusivity Period (Days)
                    </Label>
                    <Input
                      id="exclusivity-days"
                      type="number"
                      value={exclusivityDays}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setExclusivityDays(Number(e.target.value))
                      }
                      className="bg-neutral-900 border-neutral-700 text-white pl-10"
                    />
                  </div>
                )}
              </div>
              <div className="border border-neutral-800 rounded-xl p-4 space-y-4 bg-neutral-900/50">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium text-white">
                      Content Pre-Approval
                    </h3>
                    <p className="text-sm text-neutral-400">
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
                    <Label htmlFor="max-revisions" className="text-neutral-300">
                      Maximum Revisions
                    </Label>
                    <Select
                      value={maxRevisions.toString()}
                      onValueChange={(val) => setMaxRevisions(Number(val))}
                    >
                      <SelectTrigger className="bg-neutral-900 border-neutral-700 text-white">
                        <SelectValue placeholder="Select maximum revisions" />
                      </SelectTrigger>
                      <SelectContent className="bg-neutral-900 border-neutral-700 text-white">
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
              <div className="border border-neutral-800 rounded-xl p-4 space-y-4 bg-neutral-900/50">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium text-white">
                      Performance Verification
                    </h3>
                    <p className="text-sm text-neutral-400">
                      Require creators to provide proof of performance metrics
                    </p>
                  </div>
                  <Switch
                    checked={requireProof}
                    onCheckedChange={setRequireProof}
                    className="data-[state=checked]:bg-blue-600"
                  />
                </div>
              </div>
              <div className="border border-neutral-800 rounded-xl p-4 space-y-4 bg-neutral-900/50">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium text-white">
                      Content Type Restrictions
                    </h3>
                    <p className="text-sm text-neutral-400">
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
                    <Label className="text-neutral-300 block">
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
                                ? "bg-blue-900/20 border-blue-600/50 text-white"
                                : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:border-neutral-700"
                            )}
                            onClick={() =>
                              setAllowedContentTypes(
                                allowedContentTypes.includes(type)
                                  ? allowedContentTypes.filter(
                                      (t) => t !== type
                                    )
                                  : [...allowedContentTypes, type]
                              )
                            }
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
            </CardContent>
            <CardFooter className="flex flex-col space-y-4 border-t border-neutral-800 pt-6">
              <div className="w-full flex justify-between">
                <Button
                  variant="outline"
                  onClick={() => setActiveTab("targeting")}
                  className="bg-transparent border-neutral-700 text-neutral-300 hover:bg-neutral-800"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button
                  onClick={() => setShowConfirmDialog(true)}
                  disabled={isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium"
                >
                  Save Changes
                </Button>
              </div>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="sm:max-w-md rounded-xl border border-neutral-800 bg-black shadow-lg">
          <DialogHeader className="space-y-3">
            <DialogTitle className="text-xl font-semibold text-white">
              Confirm Campaign Update
            </DialogTitle>
            <DialogDescription className="text-neutral-400">
              You're about to update your campaign. Some changes are
              irreversible.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 my-2">
            <div className="bg-neutral-900 rounded-lg p-3 border border-neutral-800">
              <h4 className="text-sm font-medium text-white mb-2">
                Summary of Changes
              </h4>
              <div className="space-y-1 text-sm">
                {Object.entries(buildPatchPayload()).length === 0 ? (
                  <span className="text-neutral-400">No changes detected.</span>
                ) : (
                  Object.entries(buildPatchPayload()).map(([key, value]) => (
                    <div key={key} className="flex justify-between">
                      <span className="text-neutral-400">{key}:</span>
                      <span className="text-neutral-200">
                        {renderSummaryValue(value)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
          <DialogFooter className="flex sm:justify-between">
            <Button
              variant="outline"
              onClick={() => setShowConfirmDialog(false)}
              className="bg-transparent border-neutral-700 text-neutral-300 hover:bg-neutral-800"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                setIsSubmitting(true);
                mutation.mutate(buildPatchPayload());
              }}
              disabled={
                isSubmitting || Object.entries(buildPatchPayload()).length === 0
              }
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Campaign"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
