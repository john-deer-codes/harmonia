// File: app/campaigns/create/page.tsx
"use client";

import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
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
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Checkbox } from "@/components/ui/checkbox";

export default function CreateCampaignPage() {
  const { publicKey, connected } = useWallet();
  const router = useRouter();

  // Campaign basic information
  const [campaignName, setCampaignName] = useState("");
  const [campaignDescription, setCampaignDescription] = useState("");
  const [contentGuidelines, setContentGuidelines] = useState("");
  const [campaignBudget, setCampaignBudget] = useState(500);
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [campaignTags, setCampaignTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");

  // Campaign type
  const [campaignType, setCampaignType] = useState<"open" | "approval">(
    "approval"
  );
  const [maxCreators, setMaxCreators] = useState(10);

  // Payment structure
  const [baseFee, setBaseFee] = useState(100);
  const [enablePerformanceBonus, setEnablePerformanceBonus] = useState(true);

  // Granular performance metrics
  const [engagementMetrics, setEngagementMetrics] = useState([
    { type: "likes", name: "Likes", enabled: true, value: 0.5, threshold: 100 },
    {
      type: "retweets",
      name: "Retweets",
      enabled: true,
      value: 2,
      threshold: 50,
    },
    {
      type: "comments",
      name: "Comments",
      enabled: true,
      value: 1,
      threshold: 30,
    },
    {
      type: "clicks",
      name: "Link Clicks",
      enabled: true,
      value: 3,
      threshold: 25,
    },
    {
      type: "views",
      name: "Views",
      enabled: false,
      value: 0.01,
      threshold: 1000,
    },
  ]);

  // Maximum bonus calculation
  const maxBonus = engagementMetrics
    .filter((metric) => metric.enabled)
    .reduce((sum, metric) => sum + metric.value * metric.threshold, 0);

  // Advanced Settings
  const [exclusivity, setExclusivity] = useState(false);
  const [exclusivityDays, setExclusivityDays] = useState(7);
  const [contentApproval, setContentApproval] = useState(true);
  const [maxRevisions, setMaxRevisions] = useState(2);
  const [requireProof, setRequireProof] = useState(true);
  const [restrictContentTypes, setRestrictContentTypes] = useState(false);
  const [allowedContentTypes, setAllowedContentTypes] = useState<string[]>([
    "text",
    "image",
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

  const handleSubmit = async () => {
    if (!connected || !publicKey) {
      alert("Please connect your wallet to create a campaign.");
      return;
    }

    setIsSubmitting(true);

    try {
      // Calculate total potential payout per creator
      const totalPotentialPayout = baseFee + maxBonus;

      // Calculate maximum budget utilization
      const maxBudgetUtilization = totalPotentialPayout * maxCreators;

      // Check if budget is sufficient
      if (maxBudgetUtilization > campaignBudget) {
        if (
          !confirm(
            `Warning: Your maximum potential payout (${maxBudgetUtilization} USDC) exceeds your budget (${campaignBudget} USDC). This might limit the number of creators who can join. Continue anyway?`
          )
        ) {
          setIsSubmitting(false);
          return;
        }
      }

      // Campaign data to be sent to API and/or smart contract
      const campaignData = {
        brand: {
          wallet: publicKey.toString(),
          // Additional brand data could be fetched from your backend based on the wallet
        },
        campaign: {
          name: campaignName,
          description: campaignDescription,
          contentGuidelines,
          budget: campaignBudget,
          startDate: startDate?.toISOString(),
          endDate: endDate?.toISOString(),
          tags: campaignTags,
          type: campaignType,
          maxCreators: maxCreators,
        },
        payment: {
          baseFee,
          performanceBonus: enablePerformanceBonus
            ? {
                metrics: engagementMetrics
                  .filter((m) => m.enabled)
                  .map((m) => ({
                    type: m.type,
                    valuePerUnit: m.value,
                    threshold: m.threshold,
                    maxPayout: m.value * m.threshold,
                  })),
                maxBonus: maxBonus,
              }
            : null,
        },
        terms: {
          exclusivity,
          exclusivityDays,
          contentApproval,
          maxRevisions,
          requireProof,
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
      };

      console.log("Creating campaign with data:", campaignData);

      // 1. Send to your API to create campaign record
      const response = await fetch("/api/campaigns", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(campaignData),
      });

      if (!response.ok) {
        throw new Error("Failed to create campaign");
      }

      const result = await response.json();

      // 2. Initialize smart contract (this is a placeholder - implement actual contract creation)
      // In real implementation, you'd use a Solana connection and program to create the escrow
      // const escrowAccount = await createCampaignEscrow(campaignData);

      // Redirect to campaign details page
      router.push(`/campaigns/${result.id}`);
    } catch (error) {
      console.error("Error creating campaign:", error);
      alert("Failed to create campaign. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Create Campaign Offer</h1>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-4 mb-6">
          <TabsTrigger value="basics">Campaign Basics</TabsTrigger>
          <TabsTrigger value="payment">Payment Structure</TabsTrigger>
          <TabsTrigger value="targeting">Creator Targeting</TabsTrigger>
          <TabsTrigger value="terms">Terms & Conditions</TabsTrigger>
        </TabsList>

        <TabsContent value="basics">
          <Card>
            <CardHeader>
              <CardTitle>Campaign Details</CardTitle>
              <CardDescription>
                Set up the basic information about your campaign offer
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="campaign-name">Campaign Name</Label>
                <Input
                  id="campaign-name"
                  placeholder="Summer Product Launch"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="campaign-description">
                  Campaign Description
                </Label>
                <Textarea
                  id="campaign-description"
                  placeholder="Describe your campaign goals and what you're looking for..."
                  rows={4}
                  value={campaignDescription}
                  onChange={(e) => setCampaignDescription(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="content-guidelines">Content Guidelines</Label>
                <Textarea
                  id="content-guidelines"
                  placeholder="Specific requirements for creators (hashtags, messaging, etc.)"
                  rows={3}
                  value={contentGuidelines}
                  onChange={(e) => setContentGuidelines(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Campaign Tags</Label>
                <div className="flex items-center space-x-2">
                  <Input
                    placeholder="Add a tag..."
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                  />
                  <Button type="button" onClick={handleAddTag} size="sm">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

                {campaignTags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {campaignTags.map((tag) => (
                      <div
                        key={tag}
                        className="flex items-center bg-primary/10 rounded-full px-3 py-1 text-sm"
                      >
                        {tag}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-5 w-5 p-0 ml-1"
                          onClick={() => handleRemoveTag(tag)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="campaign-budget">
                    Total Campaign Budget (USDC)
                  </Label>
                  <div className="flex items-center space-x-2">
                    <Coins className="h-4 w-4 text-muted-foreground" />
                    <Input
                      id="campaign-budget"
                      type="number"
                      value={campaignBudget}
                      onChange={(e) =>
                        setCampaignBudget(Number(e.target.value))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Campaign Duration</Label>
                  <div className="flex gap-2">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full justify-start text-left"
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {startDate
                            ? format(startDate, "PPP")
                            : "Select start date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={startDate}
                          onSelect={setStartDate}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>

                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full justify-start text-left"
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {endDate ? format(endDate, "PPP") : "Select end date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={endDate}
                          onSelect={setEndDate}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </div>

              <div className="space-y-2 border rounded-lg p-4 mt-4">
                <Label className="text-base font-medium mb-2 block">
                  Campaign Type
                </Label>

                <RadioGroup
                  defaultValue={campaignType}
                  onValueChange={(value) =>
                    setCampaignType(value as "open" | "approval")
                  }
                  className="space-y-3"
                >
                  <div className="flex items-start space-x-2">
                    <RadioGroupItem value="open" id="open" />
                    <div>
                      <Label htmlFor="open" className="font-medium">
                        Open Campaign (Bounty)
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Any eligible creator can join and start creating content
                        immediately. Better for quick content generation and
                        broad reach.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-2">
                    <RadioGroupItem value="approval" id="approval" />
                    <div>
                      <Label htmlFor="approval" className="font-medium">
                        Approval-based Campaign
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Creators must apply and be approved before creating
                        content. Better for curated creator selection and brand
                        control.
                      </p>
                    </div>
                  </div>
                </RadioGroup>

                <div className="mt-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="max-creators">
                      Maximum Number of Creators
                    </Label>
                    <span className="text-sm font-medium">{maxCreators}</span>
                  </div>
                  <Slider
                    id="max-creators"
                    value={[maxCreators]}
                    min={1}
                    max={100}
                    step={1}
                    onValueChange={(values) => setMaxCreators(values[0])}
                  />
                  <p className="text-sm text-muted-foreground">
                    Set a limit to control your budget. At max performance
                    payout, this could cost up to{" "}
                    <span className="font-medium">
                      ${(baseFee + maxBonus) * maxCreators} USDC
                    </span>
                    .
                  </p>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button
                variant="outline"
                onClick={() => router.push("/campaigns")}
              >
                Cancel
              </Button>
              <Button onClick={() => setActiveTab("payment")}>
                Next: Payment Structure
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="payment">
          <Card>
            <CardHeader>
              <CardTitle>Payment Structure</CardTitle>
              <CardDescription>
                Define how creators will be compensated for this campaign
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="base-fee">Base Payment per Post (USDC)</Label>
                <div className="flex items-center space-x-2">
                  <Coins className="h-4 w-4 text-muted-foreground" />
                  <Input
                    id="base-fee"
                    type="number"
                    value={baseFee}
                    onChange={(e) => setBaseFee(Number(e.target.value))}
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  This is the guaranteed amount creators will receive upon
                  content approval
                </p>
              </div>

              <div className="border rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium">Performance-Based Bonuses</h3>
                    <p className="text-sm text-muted-foreground">
                      Pay creators based on engagement metrics
                    </p>
                  </div>
                  <Switch
                    checked={enablePerformanceBonus}
                    onCheckedChange={setEnablePerformanceBonus}
                  />
                </div>

                {enablePerformanceBonus && (
                  <div className="space-y-6 pt-2">
                    <p className="text-sm">
                      Set payment rates for different engagement types. For each
                      metric:
                    </p>

                    <div className="space-y-4">
                      {engagementMetrics.map((metric, index) => (
                        <div key={metric.type} className="border rounded p-3">
                          <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center">
                              <Switch
                                checked={metric.enabled}
                                onCheckedChange={(checked) =>
                                  handleMetricChange(index, "enabled", checked)
                                }
                                className="mr-2"
                              />
                              <Label className="font-medium">
                                {metric.name}
                              </Label>
                            </div>

                            {metric.enabled && (
                              <div className="text-right text-sm font-medium">
                                Max: $
                                {(metric.value * metric.threshold).toFixed(2)}{" "}
                                USDC
                              </div>
                            )}
                          </div>

                          {metric.enabled && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                              <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                  <Label htmlFor={`${metric.type}-value`}>
                                    Value per{" "}
                                    {metric.type === "views" ? "1000" : "each"}{" "}
                                    {metric.name} (USDC)
                                  </Label>
                                  <span className="text-sm font-medium">
                                    $
                                    {metric.type === "views"
                                      ? (metric.value * 1000).toFixed(2)
                                      : metric.value.toFixed(2)}
                                  </span>
                                </div>
                                <Slider
                                  id={`${metric.type}-value`}
                                  value={[metric.value]}
                                  min={metric.type === "views" ? 0.001 : 0.1}
                                  max={metric.type === "views" ? 0.05 : 10}
                                  step={metric.type === "views" ? 0.001 : 0.1}
                                  onValueChange={(values) =>
                                    handleMetricChange(
                                      index,
                                      "value",
                                      values[0]
                                    )
                                  }
                                />
                              </div>

                              <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                  <Label htmlFor={`${metric.type}-threshold`}>
                                    Threshold for Max Payout
                                  </Label>
                                  <span className="text-sm font-medium">
                                    {metric.threshold}
                                  </span>
                                </div>
                                <Slider
                                  id={`${metric.type}-threshold`}
                                  value={[metric.threshold]}
                                  min={metric.type === "views" ? 500 : 10}
                                  max={metric.type === "views" ? 10000 : 1000}
                                  step={metric.type === "views" ? 500 : 10}
                                  onValueChange={(values) =>
                                    handleMetricChange(
                                      index,
                                      "threshold",
                                      values[0]
                                    )
                                  }
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="bg-primary/5 p-3 rounded-lg">
                      <div className="flex items-start gap-2">
                        <Info className="h-4 w-4 mt-0.5 text-muted-foreground" />
                        <div className="text-sm">
                          <p className="font-medium">
                            How Performance Bonuses Work:
                          </p>
                          <p className="text-muted-foreground">
                            Creators earn bonuses proportionally to engagement
                            metrics up to the thresholds. For example, if
                            threshold is 100 likes at $0.50 per like, a post
                            with 50 likes earns $25.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-muted p-4 rounded-lg">
                <h3 className="font-medium mb-2">Payment Summary</h3>
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span>Base fee per post:</span>
                    <span>{baseFee} USDC</span>
                  </div>
                  {enablePerformanceBonus && (
                    <div className="flex justify-between">
                      <span>Maximum performance bonus:</span>
                      <span>+{maxBonus.toFixed(2)} USDC</span>
                    </div>
                  )}
                  <div className="flex justify-between font-medium pt-2 border-t mt-2">
                    <span>Maximum payment per creator:</span>
                    <span>
                      {enablePerformanceBonus
                        ? (baseFee + maxBonus).toFixed(2)
                        : baseFee}{" "}
                      USDC
                    </span>
                  </div>
                  <div className="flex justify-between text-amber-600 pt-2">
                    <span>Total potential campaign cost:</span>
                    <span>
                      {enablePerformanceBonus
                        ? ((baseFee + maxBonus) * maxCreators).toFixed(2)
                        : baseFee * maxCreators}{" "}
                      USDC
                    </span>
                  </div>
                </div>

                {(baseFee + maxBonus) * maxCreators > campaignBudget && (
                  <div className="mt-3 p-2 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-md text-sm text-amber-800 dark:text-amber-200">
                    <AlertCircle className="h-4 w-4 inline-block mr-1" />
                    Maximum potential cost exceeds your budget. Consider
                    adjusting your budget, creator limit, or payment structure.
                  </div>
                )}
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button variant="outline" onClick={() => setActiveTab("basics")}>
                Back
              </Button>
              <Button onClick={() => setActiveTab("targeting")}>
                Next: Creator Targeting
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="targeting">
          <Card>
            <CardHeader>
              <CardTitle>Creator Targeting</CardTitle>
              <CardDescription>
                Define which creators are eligible for your campaign
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="min-followers">Minimum Followers</Label>
                <div className="flex items-center gap-4">
                  <Slider
                    value={[minFollowers]}
                    min={1000}
                    max={100000}
                    step={1000}
                    onValueChange={(values) => setMinFollowers(values[0])}
                    className="flex-1"
                  />
                  <span className="w-24 text-right">
                    {minFollowers.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="space-y-2 border-t pt-4">
                <Label className="text-base font-medium mb-2 block">
                  Creator Categories
                </Label>
                <p className="text-sm text-muted-foreground mb-3">
                  Select the creator categories most relevant to your campaign
                </p>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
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
                    <div key={category} className="flex items-center space-x-2">
                      <Checkbox
                        id={`category-${category}`}
                        checked={creatorCategories.includes(category)}
                        onCheckedChange={() =>
                          handleCreatorCategoryChange(category)
                        }
                      />
                      <Label
                        htmlFor={`category-${category}`}
                        className="capitalize"
                      >
                        {category}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t pt-4">
                <Label htmlFor="audience-type">Target Audience</Label>
                <Select value={audienceType} onValueChange={setAudienceType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select audience type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tech">Technology</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="crypto">Crypto/Web3</SelectItem>
                    <SelectItem value="lifestyle">Lifestyle</SelectItem>
                    <SelectItem value="fashion">Fashion</SelectItem>
                    <SelectItem value="gaming">Gaming</SelectItem>
                    <SelectItem value="health">Health & Fitness</SelectItem>
                    <SelectItem value="business">Business</SelectItem>
                    <SelectItem value="entertainment">Entertainment</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="preferred-timezone">
                  Preferred Creator Timezone
                </Label>
                <Select
                  value={preferredTimezone}
                  onValueChange={setPreferredTimezone}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select timezone" />
                  </SelectTrigger>
                  <SelectContent>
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

              <div className="flex items-center space-x-2 border-t pt-4">
                <Switch
                  id="verified-only"
                  checked={verifiedOnly}
                  onCheckedChange={setVerifiedOnly}
                />
                <Label htmlFor="verified-only">Verified creators only</Label>
              </div>

              <div className="bg-amber-50 dark:bg-amber-950 p-4 rounded-lg border border-amber-200 dark:border-amber-800 mt-4">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-amber-800 dark:text-amber-300">
                      Creator Matching
                    </h4>
                    <p className="text-sm text-amber-700 dark:text-amber-400">
                      These criteria will be used to match your campaign with
                      relevant creators. You'll be able to review and approve
                      creators before they join your campaign.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button variant="outline" onClick={() => setActiveTab("payment")}>
                Back
              </Button>
              <Button onClick={() => setActiveTab("terms")}>
                Next: Terms & Conditions
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="terms">
          <Card>
            <CardHeader>
              <CardTitle>Terms & Conditions</CardTitle>
              <CardDescription>
                Set additional terms for your campaign
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="border rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium">Exclusivity Period</h3>
                    <p className="text-sm text-muted-foreground">
                      Creators cannot promote competing products during this
                      period
                    </p>
                  </div>
                  <Switch
                    checked={exclusivity}
                    onCheckedChange={setExclusivity}
                  />
                </div>

                {exclusivity && (
                  <div className="space-y-2 pt-2">
                    <Label htmlFor="exclusivity-days">
                      Exclusivity Period (Days)
                    </Label>
                    <div className="flex items-center space-x-2">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <Input
                        id="exclusivity-days"
                        type="number"
                        value={exclusivityDays}
                        onChange={(e) =>
                          setExclusivityDays(Number(e.target.value))
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="border rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium">Content Pre-Approval</h3>
                    <p className="text-sm text-muted-foreground">
                      Review and approve content before it goes live
                    </p>
                  </div>
                  <Switch
                    checked={contentApproval}
                    onCheckedChange={setContentApproval}
                  />
                </div>

                {contentApproval && (
                  <div className="space-y-2 pt-2">
                    <Label htmlFor="max-revisions">Maximum Revisions</Label>
                    <Select
                      value={maxRevisions.toString()}
                      onValueChange={(val) => setMaxRevisions(Number(val))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select maximum revisions" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 revision</SelectItem>
                        <SelectItem value="2">2 revisions</SelectItem>
                        <SelectItem value="3">3 revisions</SelectItem>
                        <SelectItem value="5">5 revisions</SelectItem>
                        <SelectItem value="10">Unlimited</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <div className="border rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium">Performance Verification</h3>
                    <p className="text-sm text-muted-foreground">
                      Require creators to provide proof of performance metrics
                    </p>
                  </div>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Switch
                          checked={requireProof}
                          onCheckedChange={setRequireProof}
                        />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="text-sm">
                          For metrics that can't be automatically verified,
                          creators will need to provide screenshots
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </div>

              <div className="border rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-medium">Content Type Restrictions</h3>
                    <p className="text-sm text-muted-foreground">
                      Specify what types of content are allowed for this
                      campaign
                    </p>
                  </div>
                  <Switch
                    checked={restrictContentTypes}
                    onCheckedChange={setRestrictContentTypes}
                  />
                </div>

                {restrictContentTypes && (
                  <div className="space-y-2 pt-2">
                    <Label className="mb-2 block">Allowed Content Types</Label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      {["text", "image", "video", "poll", "link", "thread"].map(
                        (type) => (
                          <div
                            key={type}
                            className="flex items-center space-x-2"
                          >
                            <Checkbox
                              id={`content-type-${type}`}
                              checked={allowedContentTypes.includes(type)}
                              onCheckedChange={() =>
                                handleContentTypeChange(type)
                              }
                            />
                            <Label
                              htmlFor={`content-type-${type}`}
                              className="capitalize"
                            >
                              {type}
                            </Label>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-medium">Payment Terms</h3>
                <div className="bg-muted p-4 rounded-lg space-y-2">
                  <p className="text-sm">
                    <strong>Base Payment:</strong> Released automatically when
                    the post is verified live on Twitter
                  </p>
                  {enablePerformanceBonus && (
                    <p className="text-sm">
                      <strong>Performance Bonuses:</strong> Released
                      automatically when engagement thresholds are reached and
                      verified
                    </p>
                  )}
                  <p className="text-sm">
                    <strong>Dispute Resolution:</strong> All payments are held
                    in smart contract escrow with 7-day dispute period
                  </p>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col space-y-4">
              <div className="w-full flex justify-between">
                <Button
                  variant="outline"
                  onClick={() => setActiveTab("targeting")}
                >
                  Back
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={isSubmitting || !connected}
                >
                  {isSubmitting
                    ? "Creating Campaign..."
                    : "Create Campaign Offer"}
                </Button>
              </div>

              {!connected && (
                <p className="text-sm text-red-500">
                  Please connect your wallet to create a campaign.
                </p>
              )}
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="mt-8 bg-muted p-4 rounded-lg">
        <h2 className="font-semibold mb-2">How Campaign Offers Work</h2>
        <ol className="list-decimal list-inside space-y-1 text-sm">
          <li>
            Create your campaign with specific payment terms and requirements
          </li>
          <li>Funds are held in a secure escrow smart contract</li>
          <li>Matched creators can apply to join your campaign</li>
          <li>You approve the creators you want to work with</li>
          <li>Creators schedule and post content through our platform</li>
          <li>
            Smart contracts automatically release payments based on verified
            performance
          </li>
        </ol>
      </div>
    </div>
  );
}
