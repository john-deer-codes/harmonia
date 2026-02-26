// File: app/campaigns/[id]/page.tsx
"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  Check,
  Clock,
  Coins,
  Copy,
  Edit,
  Eye,
  ExternalLink,
  FileText,
  Info,
  MessageSquare,
  Share2,
  Users,
  Star,
  AlertCircle,
  ChevronRight,
  Heart,
  Repeat,
  MessageCircle,
  TrendingUp,
  Loader2,
  Award,
  Target,
  Zap,
  MapPin,
  UserCheck,
  Tag,
} from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useHelmProgram } from "@/hooks/helm/helm-program-data-access";
import {
  Campaign,
  useCampaign,
  useCampaignApplications,
  useReviewApplication,
} from "@/hooks/helm/campaign-management-data-access";
import { useTransactionToast } from "@/components/ui/ui-layout";
import { draftStorage } from "@/utils/draftStorage";
import toast from "react-hot-toast";
import { useUserAccount } from "@/components/editor/context/account";
import { useApplyToCampaign } from "@/hooks/helm/campaign-management-data-access";

export default function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Unwrap the params Promise
  const resolvedParams = use(params);
  const campaignId = resolvedParams.id;

  const router = useRouter();
  const { connected, publicKey } = useWallet();
  const { program, programId } = useHelmProgram();
  const transactionToast = useTransactionToast();
  const { currentTeamId, getCurrentSocialAccount } = useUserAccount();
  const {
    isPending: isCampaignApplicationPending,
    data: campaignApplicationData,
    mutateAsync: applyToCampaign,
  } = useApplyToCampaign();

  // Use the campaign hooks from your data access layer
  const [twitterId, setTwitterId] = useState<string>("demo-twitter-account");
  const { data: campaignDetails, isLoading: isLoadingCampaign } = useCampaign({
    campaignId,
  });

  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // const [campaignCreators, setCampaignCreators] = useState<any[]>([]);
  const [contentSubmissions, setContentSubmissions] = useState<any[]>([]);

  const [applicationsPage, setApplicationsPage] = useState(1);
  const { data: applicationsData, isLoading: isLoadingApplications } =
    useCampaignApplications({
      campaignId,
      page: applicationsPage,
      limit: 10,
    });

  const reviewApplicationMutation = useReviewApplication();

  // Add this after your existing data fetching hooks
  const [creatorsPage, setCreatorsPage] = useState(1);
  const { data: approvedCreatorsData, isLoading: isLoadingCreators } =
    useCampaignApplications({
      campaignId,
      page: creatorsPage,
      limit: 10,
    });

  // Filter for approved creators
  const approvedCreators =
    approvedCreatorsData?.data?.filter(
      (app: any) => app.status === "approved"
    ) || [];

  // Load user details from localStorage
  useEffect(() => {
    const loadUserData = async () => {
      setLoading(true);

      const userId = await draftStorage.getCurrentUserId();

      setTwitterId(userId || "");

      if (userId) {
        try {
          const userDetails = await draftStorage.getUserDetails();

          // Additional user data loading logic can go here
        } catch (e) {
          console.error("Error loading user data:", e);
        }
      }

      setLoading(false);
    };

    loadUserData();
  }, [connected, publicKey]);

  // Process campaign data from blockchain
  useEffect(() => {
    if (campaignDetails && !isLoadingCampaign) {
      try {
        // Campaign data is already processed by the hook
        console.log("Campaign loaded:", campaignDetails);
      } catch (err) {
        console.error("Error processing campaign data:", err);
        setError("Failed to process campaign data");
      }
    }
  }, [campaignDetails, isLoadingCampaign, campaignId]);

  // Debug: Log campaignDetails and currentTeamId
  useEffect(() => {
    console.log("[DEBUG] campaignDetails:", campaignDetails);
    console.log("[DEBUG] currentTeamId:", currentTeamId);
  }, [campaignDetails, currentTeamId]);

  // Determine if the current user is the campaign owner (by twitterId or team)
  const isOwner =
    twitterId === campaignDetails?.ownerId ||
    (typeof campaignDetails?.ownerId === "string" &&
      currentTeamId &&
      campaignDetails.ownerId === currentTeamId);

  // Check if user can apply/join this campaign
  const canApplyOrJoin =
    connected &&
    !isOwner &&
    campaignDetails?.status === "accepting_apps" &&
    (!campaignDetails?.ownerId ||
      typeof campaignDetails.ownerId !== "string" ||
      !currentTeamId ||
      campaignDetails.ownerId !== currentTeamId);

  // Handle edit campaign (owner only)
  const handleEditCampaign = () => {
    if (!isOwner) return;
    router.push(`/campaigns/${campaignId}/edit`);
  };

  // Handle apply to campaign (non-owners only)
  const handleApplyCampaign = () => {
    if (!canApplyOrJoin) {
      toast.error("Please connect your wallet to apply for this campaign");
      return;
    }
    router.push(`/campaigns/${campaignId}/apply`);
  };

  // Handle create content (for open campaigns)
  const handleCreateContent = async () => {
    if (!canApplyOrJoin) {
      toast.error("Please connect your wallet to create content");
      return;
    }
    const currentSocialAccount =
      getCurrentSocialAccount && getCurrentSocialAccount();
    if (!currentTeamId || !currentSocialAccount) {
      toast.error("Please select a team and social account to start creating.");
      return;
    }
    try {
      const response = await applyToCampaign({
        campaignId,
        pitch: "",
        engagementStats: [],
        teamId: currentTeamId,
        socialAccountId: currentSocialAccount.id,
        provider: currentSocialAccount.provider,
      });
      if (response && response.draftId) {
        router.push(`/content/editor?content=${response.draftId}`);
      }
    } catch (error) {
      toast.error("Failed to start creating content. Please try again.");
    }
  };

  // Handle share campaign
  const handleShareCampaign = () => {
    const shareUrl = `${window.location.origin}/campaigns/${campaignId}`;
    navigator.clipboard.writeText(shareUrl);
    toast.success("Campaign URL copied to clipboard!");
  };

  // Get badge variants based on status
  const getStatusVariant = (status: string) => {
    switch (status) {
      case "active":
        return "bg-blue-500/10 text-blue-500 border-blue-500/20";
      case "published":
        return "bg-green-500/10 text-green-500 border-green-500/20";
      case "pending":
        return "bg-amber-500/10 text-amber-500 border-amber-500/20";
      case "paused":
        return "bg-slate-500/10 text-slate-400 border-slate-500/20";
      case "completed":
        return "bg-purple-500/10 text-purple-500 border-purple-500/20";
      case "draft":
      case "rejected":
        return "bg-red-500/10 text-red-500 border-red-500/20";
      default:
        return "bg-neutral-500/10 text-neutral-500 border-neutral-500/20";
    }
  };

  // Get campaign type display info
  const getCampaignTypeInfo = (type: string) => {
    switch (type) {
      case "open":
        return {
          label: "Open Campaign",
          description:
            "Anyone eligible can join and create content immediately",
          color: "bg-green-500/10 text-green-500 border-green-500/20",
          icon: Zap,
        };
      case "approval":
        return {
          label: "Approval Required",
          description: "Creators must apply and be approved before joining",
          color: "bg-blue-500/10 text-blue-500 border-blue-500/20",
          icon: UserCheck,
        };
      case "bounty":
        return {
          label: "Bounty Campaign",
          description: "Contest-style campaign with ranked prizes",
          color: "bg-purple-500/10 text-purple-500 border-purple-500/20",
          icon: Award,
        };
      default:
        return {
          label: "Campaign",
          description: "Standard campaign",
          color: "bg-neutral-500/10 text-neutral-500 border-neutral-500/20",
          icon: Target,
        };
    }
  };

  // Loading state
  if (loading || isLoadingCampaign) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="flex flex-col items-center">
          <Loader2 className="h-12 w-12 text-blue-500 animate-spin mb-4" />
          <h3 className="text-xl font-medium text-foreground">
            Loading campaign details...
          </h3>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !campaignDetails) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="container mx-auto py-6 px-4 md:px-6">
          <Button
            variant="ghost"
            className="mb-6 text-muted-foreground hover:text-foreground hover:bg-accent"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          <div className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
            <h3 className="text-xl font-medium text-foreground mb-2">
              Failed to load campaign
            </h3>
            <p className="text-muted-foreground mb-6">
              {error || "Campaign details not found"}
            </p>
            <Button
              onClick={() => router.push("/campaigns")}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              View All Campaigns
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const campaignTypeInfo = getCampaignTypeInfo(campaignDetails.campaignType);
  const TypeIcon = campaignTypeInfo.icon;

  // Helper: Determine if applications are open and calculate days left
  const getApplicationPeriodStatus = () => {
    if (!campaignDetails) return { isOpen: false, daysLeft: 0 };
    const now = Date.now();
    const appStart = campaignDetails.applicationStartDate
      ? new Date(campaignDetails.applicationStartDate).getTime()
      : null;
    const appEnd = campaignDetails.applicationEndDate
      ? new Date(campaignDetails.applicationEndDate).getTime()
      : null;
    let isOpen = false;
    let daysLeft = 0;
    if (appStart && appEnd) {
      isOpen = now >= appStart && now <= appEnd;
      if (isOpen) {
        daysLeft = Math.max(
          0,
          Math.ceil((appEnd - now) / (1000 * 60 * 60 * 24))
        );
      }
    }
    return { isOpen, daysLeft, appStart, appEnd };
  };

  const applicationPeriod = getApplicationPeriodStatus();

  // Helper: Dynamic days left (application or campaign)
  const getDynamicDaysLeft = () => {
    if (applicationPeriod.isOpen) {
      return {
        label: "Applications close in",
        days: applicationPeriod.daysLeft,
      };
    } else if (campaignDetails) {
      const campaignEnd = new Date(campaignDetails.endDate).getTime();
      const now = Date.now();
      const days = Math.max(
        0,
        Math.ceil((campaignEnd - now) / (1000 * 60 * 60 * 24))
      );
      return { label: "Campaign ends in", days };
    }
    return null;
  };
  const dynamicDaysLeft = getDynamicDaysLeft();

  // Helper: Format date
  const formatDate = (timestamp: string | number | null | undefined) => {
    if (!timestamp) return "-";
    const date = new Date(timestamp);
    return date.toLocaleDateString();
  };

  // Helper: Calculate max performance bonus (using maxTotalPayout per metric)
  const calculateMaxPerformanceBonus = () => {
    if (!campaignDetails || !campaignDetails.engagementMetrics) return 0;
    return campaignDetails.engagementMetrics.reduce((sum, metric) => {
      // maxTotalPayout is in micro-units
      const maxBonus = (metric.maxTotalPayout || 0) / 1_000_000;
      return sum + maxBonus;
    }, 0);
  };

  // Helper: Calculate maximum earning (baseFee + max performance bonus)
  const calculateMaximumEarning = () => {
    const base = campaignDetails?.baseFee || 0;
    const bonus = calculateMaxPerformanceBonus();
    return base + bonus;
  };

  // Helper: Calculate allocated (max earning per creator * max creators, or total prizes for bounty)
  const calculateAllocated = () => {
    if (campaignDetails?.campaignType === "bounty") {
      // Sum all prizes (convert from micro-units to dollars)
      const prizes = Array.isArray(campaignDetails.prizes)
        ? campaignDetails.prizes
        : [];
      return prizes.reduce(
        (sum, prize) => sum + (prize.amount || 0) / 1_000_000,
        0
      );
    }
    return calculateMaximumEarning() * (campaignDetails.maxCreators || 1);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto py-6 px-4 md:px-6">
        <Button
          variant="ghost"
          className="mb-6 text-muted-foreground hover:text-foreground hover:bg-accent"
          onClick={() => router.back()}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Campaigns
        </Button>

        {/* Campaign Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            {campaignDetails.brandLogo ? (
              <div className="h-16 w-16 rounded-full border border-border overflow-hidden bg-card flex items-center justify-center">
                <img
                  src={campaignDetails.brandLogo}
                  alt={campaignDetails.brandName}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="h-16 w-16 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                <span className="font-semibold text-blue-500 text-xl">
                  {campaignDetails.brandName?.charAt(0) || "B"}
                </span>
              </div>
            )}

            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-foreground">
                  {campaignDetails.name}
                </h1>
                {campaignDetails.featured && (
                  <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20">
                    <Star className="h-3 w-3 mr-1 fill-current" />
                    Featured
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="font-medium">
                    {campaignDetails.brandName}
                  </span>
                  {campaignDetails.brandVerified && (
                    <div className="h-4 w-4 bg-blue-500 rounded-full flex items-center justify-center text-white">
                      <Check className="h-3 w-3" />
                    </div>
                  )}
                </div>

                <div className="h-1 w-1 bg-neutral-600 rounded-full"></div>

                <Badge className={campaignTypeInfo.color}>
                  <TypeIcon className="h-3 w-3 mr-1" />
                  {campaignTypeInfo.label}
                </Badge>

                <div className="h-1 w-1 bg-neutral-600 rounded-full"></div>

                <Badge className={getStatusVariant(campaignDetails.status)}>
                  {campaignDetails.status.charAt(0).toUpperCase() +
                    campaignDetails.status.slice(1)}
                </Badge>
              </div>

              <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                <Calendar className="h-4 w-4" />
                <span>
                  Created{" "}
                  {new Date(campaignDetails.createdAt).toLocaleDateString()}
                </span>
                <span className="mx-1">•</span>
                <Clock className="h-4 w-4" />
                <span>Ends {formatDate(campaignDetails.endDate)}</span>
                {/* Application period display */}
                {/* Removed from here: application period and dynamic days left */}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2 items-center">
            <Button
              variant="outline"
              className="bg-transparent border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              onClick={handleShareCampaign}
            >
              <Share2 className="mr-2 h-4 w-4" />
              Share
            </Button>
            <span className="mx-2 h-6 w-px bg-muted inline-block align-middle"></span>
            {/* Only show Apply Now or Start Creating if current team does NOT own the campaign */}
            {!(currentTeamId && campaignDetails.ownerId === currentTeamId) && (
              <>
                {campaignDetails.campaignType === "approval" ? (
                  <Button
                    className={
                      canApplyOrJoin
                        ? "bg-blue-500 hover:bg-blue-600 text-white"
                        : "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                    }
                    disabled={!canApplyOrJoin}
                    onClick={() => {
                      if (canApplyOrJoin) {
                        router.push(`/campaigns/${campaignId}/apply`);
                      }
                    }}
                  >
                    <Check className="mr-2 h-4 w-4" />
                    {campaignDetails.status === "accepting_apps"
                      ? "Apply Now"
                      : applicationPeriod.appStart &&
                          Date.now() < applicationPeriod.appStart
                        ? "Applications Not Started"
                        : "Applications Closed"}
                  </Button>
                ) : (
                  <Button
                    className={
                      canApplyOrJoin
                        ? "bg-green-500 hover:bg-green-600 text-white"
                        : "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                    }
                    disabled={!canApplyOrJoin}
                    onClick={() => {
                      if (canApplyOrJoin) {
                        handleCreateContent();
                      }
                    }}
                  >
                    <Zap className="mr-2 h-4 w-4" />
                    Start Creating
                  </Button>
                )}
              </>
            )}
            {isOwner && (
              <Button
                className="bg-blue-500 hover:bg-blue-600 text-white"
                onClick={handleEditCampaign}
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit Campaign
              </Button>
            )}
            {/* Remove duplicate Start Creating button below, as it's now handled above */}
            {/* {!connected && (
              <Button
                variant="outline"
                className="bg-transparent border border-border text-muted-foreground cursor-not-allowed"
                disabled
              >
                Connect Wallet to Join
              </Button>
            )} */}
          </div>
        </div>

        {/* Campaign Type Description */}
        <div className="mb-6">
          <Card className="bg-card/50 border-border">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <TypeIcon className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-medium text-foreground mb-1">
                    {campaignTypeInfo.label}
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    {campaignTypeInfo.description}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Application Details Card - new, clearer location */}
        <div className="mb-6">
          <Card className="bg-blue-950/30 border-blue-800/30">
            <CardHeader className="border-b border-blue-800/30 bg-blue-950/10 pb-4">
              <CardTitle className="text-lg text-foreground flex items-center">
                <Info className="h-4 w-4 mr-2 text-blue-400" />
                Application Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                <div className="flex-1 space-y-2">
                  {campaignDetails.applicationStartDate &&
                    campaignDetails.applicationEndDate && (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-blue-400" />
                        <span className="text-muted-foreground">
                          Application Period:
                        </span>
                        <span className="text-foreground font-medium">
                          {formatDate(campaignDetails.applicationStartDate)} -{" "}
                          {formatDate(campaignDetails.applicationEndDate)}
                        </span>
                      </div>
                    )}
                  {dynamicDaysLeft && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-amber-400" />
                      <span className="text-muted-foreground">
                        {dynamicDaysLeft.label}
                      </span>
                      <span className="text-amber-400 font-semibold">
                        {dynamicDaysLeft.days} days
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-blue-400" />
                    <span className="text-muted-foreground">Campaign Duration:</span>
                    <span className="text-foreground font-medium">
                      {formatDate(campaignDetails.startDate)} -{" "}
                      {formatDate(campaignDetails.endDate)}
                    </span>
                  </div>
                </div>
                {/* You can add more details here if desired, e.g. min followers, region, etc. */}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main content tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="border-b border-border mb-6">
            <TabsList className="bg-transparent h-12 p-0">
              <TabsTrigger
                value="overview"
                className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-muted-foreground data-[state=active]:shadow-none bg-transparent"
              >
                Overview
              </TabsTrigger>

              {/* Owner-only tabs */}
              {isOwner && (
                <>
                  <TabsTrigger
                    value="content"
                    className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-muted-foreground data-[state=active]:shadow-none bg-transparent"
                  >
                    Content
                  </TabsTrigger>
                  <TabsTrigger
                    value="creators"
                    className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-muted-foreground data-[state=active]:shadow-none bg-transparent"
                  >
                    Creators
                  </TabsTrigger>
                  <TabsTrigger
                    value="analytics"
                    className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-muted-foreground data-[state=active]:shadow-none bg-transparent"
                  >
                    Analytics
                  </TabsTrigger>
                </>
              )}

              {campaignDetails.campaignType === "approval" && (
                <TabsTrigger
                  value="applications"
                  className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-muted-foreground data-[state=active]:shadow-none bg-transparent"
                >
                  Applications
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          {/* Overview Tab */}
          <TabsContent value="overview">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left column - Campaign details */}
              <div className="lg:col-span-2 space-y-6">
                {/* Description */}
                <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                  <CardHeader className="border-b border-border bg-background/50 pb-4">
                    <CardTitle className="text-lg text-foreground flex items-center">
                      <Info className="h-4 w-4 mr-2 text-blue-400" />
                      Campaign Description
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <p className="text-muted-foreground leading-relaxed">
                      {campaignDetails.description}
                    </p>
                  </CardContent>
                </Card>

                {/* Content Guidelines */}
                {campaignDetails.contentGuidelines && (
                  <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                    <CardHeader className="border-b border-border bg-background/50 pb-4">
                      <CardTitle className="text-lg text-foreground flex items-center">
                        <FileText className="h-4 w-4 mr-2 text-blue-400" />
                        Content Guidelines
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                      <p className="text-muted-foreground mb-4 leading-relaxed">
                        {campaignDetails.contentGuidelines}
                      </p>

                      {campaignDetails.requirements &&
                        campaignDetails.requirements.length > 0 && (
                          <div className="bg-background rounded-lg border border-border p-4">
                            <h4 className="font-medium text-foreground mb-3">
                              Requirements:
                            </h4>
                            <ul className="space-y-2">
                              {campaignDetails.requirements.map(
                                (req: string, index: number) => (
                                  <li
                                    key={index}
                                    className="flex items-center text-muted-foreground"
                                  >
                                    <Check className="h-4 w-4 mr-2 text-blue-500 flex-shrink-0" />
                                    {req}
                                  </li>
                                )
                              )}
                            </ul>
                          </div>
                        )}
                    </CardContent>
                  </Card>
                )}

                {/* Tags */}
                {campaignDetails.tags && campaignDetails.tags.length > 0 && (
                  <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                    <CardHeader className="border-b border-border bg-background/50 pb-4">
                      <CardTitle className="text-lg text-foreground flex items-center">
                        <Tag className="h-4 w-4 mr-2 text-blue-400" />
                        Campaign Tags
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                      <div className="flex flex-wrap gap-2">
                        {campaignDetails.tags.map(
                          (tag: string, index: number) => (
                            <Badge
                              key={index}
                              variant="outline"
                              className="border-border text-muted-foreground hover:text-blue-400"
                            >
                              #{tag}
                            </Badge>
                          )
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Terms & Conditions */}
                <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                  <CardHeader className="border-b border-border bg-background/50 pb-4">
                    <CardTitle className="text-lg text-foreground flex items-center">
                      <AlertCircle className="h-4 w-4 mr-2 text-blue-400" />
                      Terms & Conditions
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-background p-4 rounded-lg border border-border">
                        <h4 className="font-medium text-foreground mb-2 flex items-center">
                          <Clock className="h-4 w-4 mr-2 text-blue-400" />
                          Exclusivity Period
                        </h4>
                        <p className="text-muted-foreground">
                          {campaignDetails.exclusivity
                            ? `${campaignDetails.exclusivityDays} days`
                            : "None"}
                        </p>
                      </div>

                      <div className="bg-background p-4 rounded-lg border border-border">
                        <h4 className="font-medium text-foreground mb-2 flex items-center">
                          <Check className="h-4 w-4 mr-2 text-blue-400" />
                          Content Approval
                        </h4>
                        <p className="text-muted-foreground">
                          {campaignDetails.contentApproval
                            ? `Required (up to ${campaignDetails.maxRevisions} revisions)`
                            : "Not required"}
                        </p>
                      </div>

                      <div className="bg-background p-4 rounded-lg border border-border">
                        <h4 className="font-medium text-foreground mb-2 flex items-center">
                          <Users className="h-4 w-4 mr-2 text-blue-400" />
                          Creator Limit
                        </h4>
                        <p className="text-muted-foreground">
                          {campaignDetails.maxCreators || "Unlimited"} creators
                        </p>
                      </div>

                      <div className="bg-background p-4 rounded-lg border border-border">
                        <h4 className="font-medium text-foreground mb-2 flex items-center">
                          <Calendar className="h-4 w-4 mr-2 text-blue-400" />
                          Deadline
                        </h4>
                        <p className="text-muted-foreground">
                          {formatDate(campaignDetails.endDate)}
                        </p>
                      </div>

                      {campaignDetails.minFollowers > 0 && (
                        <div className="bg-background p-4 rounded-lg border border-border">
                          <h4 className="font-medium text-foreground mb-2 flex items-center">
                            <UserCheck className="h-4 w-4 mr-2 text-blue-400" />
                            Minimum Followers
                          </h4>
                          <p className="text-muted-foreground">
                            {campaignDetails.minFollowers.toLocaleString()}
                          </p>
                        </div>
                      )}

                      {campaignDetails.region && (
                        <div className="bg-background p-4 rounded-lg border border-border">
                          <h4 className="font-medium text-foreground mb-2 flex items-center">
                            <MapPin className="h-4 w-4 mr-2 text-blue-400" />
                            Region
                          </h4>
                          <p className="text-muted-foreground capitalize">
                            {campaignDetails.region}
                          </p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right column - Payment and stats */}
              <div className="space-y-6">
                {/* Payment Details - Campaign Type Specific */}
                <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                  <CardHeader className="border-b border-border bg-background/50 pb-4">
                    <CardTitle className="text-lg text-foreground flex items-center">
                      <Coins className="h-4 w-4 mr-2 text-blue-400" />
                      {campaignDetails.campaignType === "bounty"
                        ? "Prize Pool"
                        : "Payment Details"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-6">
                    {campaignDetails.campaignType === "bounty" ? (
                      // Bounty Campaign Payment Display
                      <div className="space-y-4">
                        {Array.isArray(campaignDetails.prizes) &&
                        campaignDetails.prizes.length > 0 ? (
                          <div className="space-y-3">
                            {campaignDetails.prizes.map((prize, index) => (
                              <div
                                key={index}
                                className="flex items-center justify-between p-3 bg-background rounded-lg border border-border"
                              >
                                <div className="flex items-center gap-3">
                                  <div className="h-8 w-8 rounded-full bg-gradient-to-r from-yellow-400 to-orange-500 flex items-center justify-center text-foreground text-sm font-bold">
                                    {prize.rank}
                                  </div>
                                  <span className="text-muted-foreground">
                                    {prize.label}
                                  </span>
                                </div>
                                <span className="font-bold text-foreground">
                                  ${prize.amount / 1_000_000}
                                </span>
                              </div>
                            ))}
                            <div className="flex justify-between items-center border-t border-border pt-3 mt-4">
                              <span className="font-medium text-foreground">
                                Total Prize Pool:
                              </span>
                              <span className="font-bold text-blue-400 text-lg">
                                $
                                {campaignDetails.prizes.reduce(
                                  (sum, prize) => sum + prize.amount,
                                  0
                                ) / 1_000_000}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="text-center py-4 text-muted-foreground">
                            Prize structure not configured
                          </div>
                        )}
                      </div>
                    ) : (
                      // Regular Campaign Payment Display
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-muted-foreground">
                            Base payment:
                          </span>
                          <span className="font-medium text-foreground">
                            ${campaignDetails.baseFee}
                          </span>
                        </div>

                        {campaignDetails.enablePerformanceBonus && (
                          <div className="flex justify-between items-center">
                            <span className="text-muted-foreground">
                              Max performance bonus:
                            </span>
                            <span className="font-medium text-foreground">
                              +${calculateMaxPerformanceBonus().toFixed(2)}
                            </span>
                          </div>
                        )}

                        <div className="flex justify-between items-center border-t border-border pt-3 mt-3">
                          <span className="font-medium text-foreground">
                            Maximum earning:
                          </span>
                          <span className="font-bold text-blue-400">
                            ${calculateMaximumEarning().toFixed(2)}
                          </span>
                        </div>
                      </div>
                    )}

                    {campaignDetails.campaignType !== "bounty" &&
                      campaignDetails.enablePerformanceBonus && (
                        <div className="bg-background p-4 rounded-lg border border-border">
                          <div className="flex items-start gap-2">
                            <Info className="h-5 w-5 mt-0.5 text-blue-400 flex-shrink-0" />
                            <div>
                              <p className="font-medium text-foreground mb-1">
                                Performance Bonuses:
                              </p>
                              <div className="space-y-1">
                                {campaignDetails.engagementMetrics?.map(
                                  (metric, index) => {
                                    const perThousandValue =
                                      (metric.value || 0) / 1_000_000;
                                    const maxBonus =
                                      (metric.maxTotalPayout || 0) / 1_000_000;
                                    // Calculate max units: how many 1,000s until max payout is reached
                                    const maxUnits = metric.value
                                      ? Math.floor(
                                          (metric.maxTotalPayout || 0) /
                                            (metric.value || 1)
                                        ) * 1000
                                      : 0;
                                    return (
                                      <p
                                        key={index}
                                        className="text-sm text-muted-foreground"
                                      >
                                        ${perThousandValue.toFixed(2)}/1,000{" "}
                                        {metric.type} (max $
                                        {maxBonus.toFixed(2)} at{" "}
                                        {maxUnits.toLocaleString()}+{" "}
                                        {metric.type})
                                      </p>
                                    );
                                  }
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                  </CardContent>
                </Card>

                {/* Campaign Budget - Owner Only */}
                {isOwner && (
                  <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                    <CardHeader className="border-b border-border bg-background/50 pb-4">
                      <CardTitle className="text-lg text-foreground flex items-center">
                        <BarChart3 className="h-4 w-4 mr-2 text-blue-400" />
                        Campaign Budget
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 p-6">
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-muted-foreground">
                            Total budget:
                          </span>
                          <span className="font-medium text-foreground">
                            ${campaignDetails.budget}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-muted-foreground">Allocated:</span>
                          <span className="font-medium text-amber-500">
                            ${calculateAllocated().toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center border-t border-border pt-3 mt-3">
                          <span className="font-medium text-foreground">
                            Remaining:
                          </span>
                          <span className="font-bold text-green-500">
                            $
                            {Math.max(
                              0,
                              campaignDetails.budget - calculateAllocated()
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-muted-foreground">
                            {Math.round(
                              (Math.min(
                                calculateAllocated(),
                                campaignDetails.budget
                              ) /
                                campaignDetails.budget) *
                                100
                            )}
                            % allocated
                          </span>
                          <span className="text-muted-foreground">
                            $
                            {Math.min(
                              calculateAllocated(),
                              campaignDetails.budget
                            ).toFixed(2)}{" "}
                            of ${campaignDetails.budget}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500"
                            style={{
                              width: `${Math.min(100, (Math.min(calculateAllocated(), campaignDetails.budget) / campaignDetails.budget) * 100)}%`,
                            }}
                          ></div>
                        </div>
                      </div>

                      {calculateAllocated() > campaignDetails.budget && (
                        <div className="mt-4 p-3 bg-amber-950/30 border border-amber-800/50 rounded-lg">
                          <div className="flex items-start gap-2">
                            <AlertCircle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                            <div className="text-sm">
                              <p className="text-amber-400 font-medium">
                                Budget Warning
                              </p>
                              <p className="text-amber-300 mt-1">
                                Maximum potential payout exceeds budget.
                                Consider adjusting creator limit or payment
                                structure.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Campaign Stats */}
                <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                  <CardHeader className="border-b border-border bg-background/50 pb-4">
                    <CardTitle className="text-lg text-foreground flex items-center">
                      <TrendingUp className="h-4 w-4 mr-2 text-blue-400" />
                      Campaign Stats
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="text-center p-4 rounded-lg border border-border bg-background">
                        <div className="flex flex-col items-center">
                          <Users className="h-5 w-5 text-blue-500 mb-2" />
                          <p className="text-2xl font-bold text-foreground">
                            {campaignDetails.approvedCreatorCount || 0}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {isOwner ? "Approved" : "Active"} Creators
                          </p>
                        </div>
                      </div>

                      <div className="text-center p-4 rounded-lg border border-border bg-background">
                        <div className="flex flex-col items-center">
                          <Target className="h-5 w-5 text-blue-500 mb-2" />
                          <p className="text-2xl font-bold text-foreground">
                            {campaignDetails.availableSlots || 0}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Available Slots
                          </p>
                        </div>
                      </div>

                      <div className="text-center p-4 rounded-lg border border-border bg-background">
                        <div className="flex flex-col items-center">
                          <FileText className="h-5 w-5 text-blue-500 mb-2" />
                          <p className="text-2xl font-bold text-foreground">
                            {campaignDetails.contentCount || 0}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Content Pieces
                          </p>
                        </div>
                      </div>

                      <div className="text-center p-4 rounded-lg border border-border bg-background">
                        <div className="flex flex-col items-center">
                          <MessageSquare className="h-5 w-5 text-blue-500 mb-2" />
                          <p className="text-2xl font-bold text-foreground">
                            {campaignDetails.applicationCount || 0}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {isOwner ? "Applications" : "Interested"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Creator Requirements */}
                {(campaignDetails.minFollowers > 0 ||
                  campaignDetails.verifiedOnly ||
                  (campaignDetails.creatorCategories &&
                    campaignDetails.creatorCategories.length > 0)) && (
                  <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                    <CardHeader className="border-b border-border bg-background/50 pb-4">
                      <CardTitle className="text-lg text-foreground flex items-center">
                        <UserCheck className="h-4 w-4 mr-2 text-blue-400" />
                        Creator Requirements
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6 space-y-3">
                      {campaignDetails.minFollowers > 0 && (
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-blue-400" />
                          <span className="text-muted-foreground">
                            Minimum{" "}
                            {campaignDetails.minFollowers.toLocaleString()}{" "}
                            followers
                          </span>
                        </div>
                      )}

                      {campaignDetails.verifiedOnly && (
                        <div className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-blue-400" />
                          <span className="text-muted-foreground">
                            Verified accounts only
                          </span>
                        </div>
                      )}

                      {campaignDetails.creatorCategories &&
                        campaignDetails.creatorCategories.length > 0 && (
                          <div>
                            <div className="flex items-center gap-2 mb-2">
                              <Tag className="h-4 w-4 text-blue-400" />
                              <span className="text-muted-foreground">
                                Preferred categories:
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1 ml-6">
                              {campaignDetails.creatorCategories.map(
                                (category, index) => (
                                  <Badge
                                    key={index}
                                    variant="outline"
                                    className="border-border text-muted-foreground text-xs"
                                  >
                                    {category}
                                  </Badge>
                                )
                              )}
                            </div>
                          </div>
                        )}

                      {campaignDetails.allowedContentTypes &&
                        campaignDetails.allowedContentTypes.length > 0 && (
                          <div>
                            <div className="flex items-center gap-2 mb-2">
                              <FileText className="h-4 w-4 text-blue-400" />
                              <span className="text-muted-foreground">
                                Allowed content types:
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1 ml-6">
                              {campaignDetails.allowedContentTypes.map(
                                (type, index) => (
                                  <Badge
                                    key={index}
                                    variant="outline"
                                    className="border-border text-muted-foreground text-xs capitalize"
                                  >
                                    {type}
                                  </Badge>
                                )
                              )}
                            </div>
                          </div>
                        )}
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          {/* Content Tab - Owner Only */}
          {isOwner && (
            <TabsContent value="content">
              <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                <CardHeader className="border-b border-border bg-background/50 pb-4">
                  <CardTitle className="text-lg text-foreground flex items-center">
                    <FileText className="h-4 w-4 mr-2 text-blue-400" />
                    Campaign Content
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  {contentSubmissions.length === 0 ? (
                    <div className="text-center py-12 bg-background rounded-lg border border-border">
                      <FileText className="h-12 w-12 text-neutral-600 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-foreground mb-2">
                        No Content Yet
                      </h3>
                      <p className="text-muted-foreground mb-4">
                        Content submissions will appear here once creators start
                        creating
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2 justify-center">
                        <Button
                          variant="outline"
                          onClick={handleShareCampaign}
                          className="border-border text-foreground hover:bg-accent"
                        >
                          <Share2 className="mr-2 h-4 w-4" />
                          Share Campaign
                        </Button>
                        <Button
                          onClick={() => router.push("/campaigns")}
                          className="bg-blue-600 hover:bg-blue-700 text-white"
                        >
                          View All Campaigns
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {contentSubmissions.map((submission) => (
                        <div
                          key={submission.id}
                          className="rounded-xl overflow-hidden border border-border bg-background"
                        >
                          <div className="bg-background p-4 flex justify-between items-start border-b border-border">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                                <span className="font-semibold text-blue-500">
                                  {submission.creatorName?.charAt(0) || "C"}
                                </span>
                              </div>
                              <div>
                                <div className="flex items-center gap-1">
                                  <h3 className="font-semibold text-foreground">
                                    {submission.creatorName ||
                                      "Anonymous Creator"}
                                  </h3>
                                  <span className="text-sm text-muted-foreground">
                                    {submission.userName || "@creator"}
                                  </span>
                                </div>
                                <p className="text-sm text-muted-foreground">
                                  {submission.status === "published"
                                    ? "Published:"
                                    : "Submitted:"}{" "}
                                  {new Date(
                                    submission.publishedAt ||
                                      submission.submittedAt ||
                                      Date.now()
                                  ).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                            <Badge
                              className={getStatusVariant(
                                submission.status || "pending"
                              )}
                            >
                              {(submission.status || "pending")
                                .charAt(0)
                                .toUpperCase() +
                                (submission.status || "pending").slice(1)}
                            </Badge>
                          </div>

                          <div className="p-4">
                            <p className="text-foreground mb-4">
                              {submission.content ||
                                "Content preview not available"}
                            </p>

                            {submission.hasMedia && (
                              <div className="rounded-xl overflow-hidden bg-muted h-60 mb-4 flex items-center justify-center">
                                <p className="text-sm text-neutral-500">
                                  Media Preview Placeholder
                                </p>
                              </div>
                            )}

                            {submission.status === "published" &&
                              submission.stats && (
                                <div className="grid grid-cols-4 gap-4 mt-6 p-4 rounded-lg bg-card border border-border">
                                  <div className="text-center">
                                    <div className="flex items-center justify-center mb-2">
                                      <Heart className="h-5 w-5 text-red-500" />
                                    </div>
                                    <p className="text-xl font-bold text-foreground">
                                      {submission.stats.likes || 0}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      Likes
                                    </p>
                                  </div>
                                  <div className="text-center">
                                    <div className="flex items-center justify-center mb-2">
                                      <Repeat className="h-5 w-5 text-green-500" />
                                    </div>
                                    <p className="text-xl font-bold text-foreground">
                                      {submission.stats.retweets || 0}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      Retweets
                                    </p>
                                  </div>
                                  <div className="text-center">
                                    <div className="flex items-center justify-center mb-2">
                                      <MessageCircle className="h-5 w-5 text-blue-500" />
                                    </div>
                                    <p className="text-xl font-bold text-foreground">
                                      {submission.stats.replies || 0}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      Replies
                                    </p>
                                  </div>
                                  <div className="text-center">
                                    <div className="flex items-center justify-center mb-2">
                                      <TrendingUp className="h-5 w-5 text-purple-500" />
                                    </div>
                                    <p className="text-xl font-bold text-foreground">
                                      {submission.stats.engagement || 0}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      Total
                                    </p>
                                  </div>
                                </div>
                              )}

                            {submission.status === "published" &&
                              submission.payments && (
                                <div className="mt-6 p-4 rounded-lg bg-card border border-border">
                                  <div className="flex justify-between items-center mb-3">
                                    <h4 className="font-medium text-foreground flex items-center">
                                      <Coins className="h-4 w-4 mr-2 text-blue-500" />
                                      Payment Status
                                    </h4>
                                    <div className="text-right">
                                      <p className="font-medium text-foreground">
                                        ${submission.payments.totalPaid || 0}{" "}
                                        paid
                                      </p>
                                      <p className="text-sm text-muted-foreground mt-1">
                                        {submission.payments.bonusPaid
                                          ? "All payments completed"
                                          : `Base payment received, bonus ${submission.payments.bonusProgress || 0}% complete`}
                                      </p>
                                    </div>
                                  </div>

                                  {!submission.payments.bonusPaid && (
                                    <div>
                                      <div className="flex justify-between text-xs mb-1">
                                        <span className="text-muted-foreground">
                                          Progress to bonus
                                        </span>
                                        <span className="text-muted-foreground">
                                          {submission.payments.bonusProgress ||
                                            0}
                                          %
                                        </span>
                                      </div>
                                      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                                        <div
                                          className="h-full bg-blue-500"
                                          style={{
                                            width: `${submission.payments.bonusProgress || 0}%`,
                                          }}
                                        ></div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                            <div className="flex justify-end mt-4 gap-2">
                              {submission.status === "published" &&
                                submission.tweetUrl && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="bg-transparent border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
                                    onClick={() =>
                                      window.open(submission.tweetUrl, "_blank")
                                    }
                                  >
                                    <ExternalLink className="mr-2 h-4 w-4" />
                                    View on Twitter
                                  </Button>
                                )}

                              {submission.status === "pending" && (
                                <div className="flex gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="bg-transparent border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
                                    onClick={() => {
                                      toast(
                                        "Request changes functionality would be implemented here"
                                      );
                                    }}
                                  >
                                    Request Changes
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="bg-blue-500 hover:bg-blue-600 text-white"
                                    onClick={() => {
                                      toast(
                                        "Approve content functionality would be implemented here"
                                      );
                                    }}
                                  >
                                    <Check className="mr-2 h-4 w-4" />
                                    Approve
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {/* Creators Tab - Owner Only */}
          {isOwner && (
            <TabsContent value="creators">
              <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                <CardHeader className="border-b border-border bg-background/50 pb-4">
                  <CardTitle className="text-lg text-foreground flex items-center justify-between">
                    <div className="flex items-center">
                      <Users className="h-4 w-4 mr-2 text-green-400" />
                      Approved Creators
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {approvedCreators.length} approved creators
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  {isLoadingCreators ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-8 w-8 animate-spin text-green-500" />
                    </div>
                  ) : !approvedCreators.length ? (
                    <div className="text-center py-12 bg-background rounded-lg border border-border">
                      <Users className="h-12 w-12 text-neutral-600 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-foreground mb-2">
                        No Approved Creators Yet
                      </h3>
                      <p className="text-muted-foreground mb-4">
                        Approved creators will appear here after you approve
                        their applications
                      </p>
                      <Button
                        variant="outline"
                        onClick={() => setActiveTab("applications")}
                        className="border-border text-foreground hover:bg-accent"
                      >
                        <MessageSquare className="mr-2 h-4 w-4" />
                        View Applications
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {approvedCreators.map((creator: any) => (
                        <div
                          key={creator.id}
                          className="rounded-xl border border-border bg-background p-6"
                        >
                          <div className="flex flex-col md:flex-row justify-between gap-4">
                            <div className="flex items-start gap-4 flex-1">
                              <div className="h-12 w-12 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center">
                                <span className="font-semibold text-green-500">
                                  {creator.creatorName?.charAt(0) || "C"}
                                </span>
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <h3 className="font-semibold text-foreground">
                                    {creator.creatorName || "Creator"}
                                  </h3>
                                  <span className="text-sm text-muted-foreground">
                                    {creator.creatorHandle || "@creator"}
                                  </span>
                                  {creator.isVerified && (
                                    <div className="h-4 w-4 bg-blue-500 rounded-full flex items-center justify-center text-white">
                                      <Check className="h-3 w-3" />
                                    </div>
                                  )}
                                  <Badge className="bg-green-500/10 text-green-400 border-green-500/20">
                                    Approved
                                  </Badge>
                                </div>
                                <div className="text-sm text-muted-foreground mb-3">
                                  {(
                                    creator.followerCount || 0
                                  ).toLocaleString()}{" "}
                                  followers • Approved{" "}
                                  {new Date(
                                    creator.updatedAt || creator.createdAt
                                  ).toLocaleDateString()}
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                  <div className="bg-card rounded-lg p-3">
                                    <div className="text-xs text-muted-foreground mb-1">
                                      Base Fee
                                    </div>
                                    <div className="text-foreground font-medium">
                                      $
                                      {creator.agreedBaseFee ||
                                        campaignDetails.baseFee}
                                    </div>
                                  </div>
                                  <div className="bg-card rounded-lg p-3">
                                    <div className="text-xs text-muted-foreground mb-1">
                                      Content Status
                                    </div>
                                    <div className="text-foreground font-medium">
                                      {creator.contentSubmitted
                                        ? "Submitted"
                                        : "Pending"}
                                    </div>
                                  </div>
                                  <div className="bg-card rounded-lg p-3">
                                    <div className="text-xs text-muted-foreground mb-1">
                                      Payment Status
                                    </div>
                                    <div className="text-foreground font-medium">
                                      {creator.paymentStatus || "Pending"}
                                    </div>
                                  </div>
                                </div>
                                {creator.pitch && (
                                  <div className="bg-card rounded-lg p-4 mb-4">
                                    <h4 className="font-medium text-foreground mb-2">
                                      Original Pitch:
                                    </h4>
                                    <p className="text-muted-foreground text-sm leading-relaxed">
                                      {creator.pitch}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col gap-2 min-w-fit">
                              <Button
                                variant="outline"
                                size="sm"
                                className="bg-transparent border border-border text-muted-foreground hover:bg-accent"
                                onClick={() => {
                                  // Navigate to creator's profile or content
                                  console.log(
                                    "View creator details:",
                                    creator.id
                                  );
                                }}
                              >
                                <Eye className="mr-2 h-4 w-4" />
                                View Details
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="bg-transparent border border-blue-600/50 text-blue-400 hover:bg-blue-950/20"
                                onClick={() => {
                                  // Navigate to content tab filtered by this creator
                                  setActiveTab("content");
                                }}
                              >
                                <FileText className="mr-2 h-4 w-4" />
                                View Content
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Pagination for creators */}
                      {approvedCreatorsData?.pagination &&
                        approvedCreatorsData.pagination.totalPages > 1 && (
                          <div className="flex justify-center gap-2 mt-6">
                            <Button
                              variant="outline"
                              size="sm"
                              className="bg-transparent border border-border text-muted-foreground"
                              disabled={creatorsPage === 1}
                              onClick={() =>
                                setCreatorsPage((prev) => prev - 1)
                              }
                            >
                              Previous
                            </Button>
                            <span className="text-muted-foreground text-sm px-3 py-2">
                              Page {creatorsPage} of{" "}
                              {approvedCreatorsData.pagination.totalPages}
                            </span>
                            <Button
                              variant="outline"
                              size="sm"
                              className="bg-transparent border border-border text-muted-foreground"
                              disabled={
                                creatorsPage ===
                                approvedCreatorsData.pagination.totalPages
                              }
                              onClick={() =>
                                setCreatorsPage((prev) => prev + 1)
                              }
                            >
                              Next
                            </Button>
                          </div>
                        )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {/* Analytics Tab - Owner Only */}
          {isOwner && (
            <TabsContent value="analytics">
              <div className="space-y-6">
                <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                  <CardHeader className="border-b border-border bg-background/50 pb-4">
                    <CardTitle className="text-lg text-foreground flex items-center">
                      <BarChart3 className="h-4 w-4 mr-2 text-blue-400" />
                      Campaign Performance
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="border border-border rounded-xl p-8 h-64 flex items-center justify-center mb-6 bg-background">
                      <div className="text-center">
                        <BarChart3 className="h-12 w-12 text-neutral-600 mx-auto mb-4" />
                        <p className="text-muted-foreground">
                          Campaign performance charts will be displayed here
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-background p-4 rounded-lg border border-border">
                        <div className="flex items-center gap-2 mb-2">
                          <TrendingUp className="h-4 w-4 text-green-500" />
                          <span className="text-sm font-medium text-foreground">
                            Total Reach
                          </span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">125.5K</p>
                        <p className="text-xs text-green-400 mt-1">
                          +15% from last week
                        </p>
                      </div>

                      <div className="bg-background p-4 rounded-lg border border-border">
                        <div className="flex items-center gap-2 mb-2">
                          <MessageSquare className="h-4 w-4 text-blue-500" />
                          <span className="text-sm font-medium text-foreground">
                            Engagement Rate
                          </span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">4.8%</p>
                        <p className="text-xs text-blue-400 mt-1">
                          Above average
                        </p>
                      </div>

                      <div className="bg-background p-4 rounded-lg border border-border">
                        <div className="flex items-center gap-2 mb-2">
                          <Coins className="h-4 w-4 text-amber-500" />
                          <span className="text-sm font-medium text-foreground">
                            Cost per Engagement
                          </span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">$0.12</p>
                        <p className="text-xs text-green-400 mt-1">
                          -8% vs benchmark
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                    <CardHeader className="border-b border-border bg-background/50 pb-4">
                      <CardTitle className="text-lg text-foreground flex items-center">
                        <MessageSquare className="h-4 w-4 mr-2 text-blue-400" />
                        Engagement Breakdown
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                      <div className="border border-border rounded-xl p-6 h-48 flex items-center justify-center bg-background">
                        <p className="text-muted-foreground">
                          Engagement distribution chart
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                    <CardHeader className="border-b border-border bg-background/50 pb-4">
                      <CardTitle className="text-lg text-foreground flex items-center">
                        <Coins className="h-4 w-4 mr-2 text-blue-400" />
                        ROI Analysis
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                      <div className="border border-border rounded-xl p-6 h-48 flex items-center justify-center bg-background">
                        <p className="text-muted-foreground">
                          Cost per engagement metrics
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                  <CardHeader className="border-b border-border bg-background/50 pb-4">
                    <CardTitle className="text-lg text-foreground flex items-center">
                      <TrendingUp className="h-4 w-4 mr-2 text-blue-400" />
                      Campaign Insights
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      <div className="bg-background border border-border rounded-xl p-5">
                        <div className="flex items-start gap-3">
                          <div className="h-8 w-8 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                            <TrendingUp className="h-4 w-4 text-green-500" />
                          </div>
                          <div>
                            <h4 className="font-medium text-foreground mb-1">
                              Performance Above Average
                            </h4>
                            <p className="text-muted-foreground text-sm">
                              This campaign is performing 15% better than
                              average in terms of engagement rate. Content with
                              outdoor settings is generating the most
                              interactions.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-background border border-border rounded-xl p-5">
                        <div className="flex items-start gap-3">
                          <div className="h-8 w-8 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                            <Users className="h-4 w-4 text-blue-500" />
                          </div>
                          <div>
                            <h4 className="font-medium text-foreground mb-1">
                              Creator Quality
                            </h4>
                            <p className="text-muted-foreground text-sm">
                              Your approved creators have an average engagement
                              rate of 4.8%, which is significantly higher than
                              the platform average of 3.2%.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-background border border-border rounded-xl p-5">
                        <div className="flex items-start gap-3">
                          <div className="h-8 w-8 rounded-full bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                            <Clock className="h-4 w-4 text-amber-500" />
                          </div>
                          <div>
                            <h4 className="font-medium text-foreground mb-1">
                              Optimization Suggestion
                            </h4>
                            <p className="text-muted-foreground text-sm">
                              Consider extending the campaign deadline by 5-7
                              days to maximize results. Current momentum
                              suggests additional high-quality submissions are
                              likely.
                            </p>
                          </div>
                        </div>
                      </div>

                      {campaignDetails.campaignType === "bounty" && (
                        <div className="bg-background border border-border rounded-xl p-5">
                          <div className="flex items-start gap-3">
                            <div className="h-8 w-8 rounded-full bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                              <Award className="h-4 w-4 text-purple-500" />
                            </div>
                            <div>
                              <h4 className="font-medium text-foreground mb-1">
                                Competition Insights
                              </h4>
                              <p className="text-muted-foreground text-sm">
                                Top-performing content is currently achieving
                                2.3x the average engagement. Prize distribution
                                is driving healthy competition among creators.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Export and Actions */}
                <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                  <CardHeader className="border-b border-border bg-background/50 pb-4">
                    <CardTitle className="text-lg text-foreground flex items-center">
                      <BarChart3 className="h-4 w-4 mr-2 text-blue-400" />
                      Export & Actions
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row gap-3">
                      <Button
                        variant="outline"
                        className="bg-transparent border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
                        onClick={() => {
                          toast(
                            "Export analytics functionality would be implemented here"
                          );
                        }}
                      >
                        <BarChart3 className="mr-2 h-4 w-4" />
                        Export Analytics
                      </Button>

                      <Button
                        variant="outline"
                        className="bg-transparent border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
                        onClick={() => {
                          toast(
                            "Download report functionality would be implemented here"
                          );
                        }}
                      >
                        <FileText className="mr-2 h-4 w-4" />
                        Download Report
                      </Button>

                      <Button
                        className="bg-blue-600 hover:bg-blue-700 text-white"
                        onClick={() => {
                          toast(
                            "Schedule report functionality would be implemented here"
                          );
                        }}
                      >
                        <Calendar className="mr-2 h-4 w-4" />
                        Schedule Reports
                      </Button>
                    </div>

                    <div className="mt-4 p-4 bg-background rounded-lg border border-border">
                      <p className="text-sm text-muted-foreground">
                        <strong className="text-muted-foreground">Note:</strong>{" "}
                        Analytics data is updated every hour. Real-time
                        engagement tracking is available for premium campaigns.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          )}

          {/* Applications Tab - Owner Only */}
          {isOwner && campaignDetails.campaignType === "approval" && (
            <TabsContent value="applications">
              <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
                <CardHeader className="border-b border-border bg-background/50 pb-4">
                  <CardTitle className="text-lg text-foreground flex items-center justify-between">
                    <div className="flex items-center">
                      <MessageSquare className="h-4 w-4 mr-2 text-blue-400" />
                      Creator Applications
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {applicationsData?.pagination?.total || 0} total
                      applications
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  {isLoadingApplications ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                    </div>
                  ) : !applicationsData?.data?.length ? (
                    <div className="text-center py-12 bg-background rounded-lg border border-border">
                      <MessageSquare className="h-12 w-12 text-neutral-600 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-foreground mb-2">
                        No Applications Yet
                      </h3>
                      <p className="text-muted-foreground mb-4">
                        Creator applications will appear here when they apply
                        for your campaign
                      </p>
                      <Button
                        variant="outline"
                        onClick={handleShareCampaign}
                        className="border-border text-foreground hover:bg-accent"
                      >
                        <Share2 className="mr-2 h-4 w-4" />
                        Share Campaign to Get Applications
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {applicationsData.data.map((application: any) => (
                        <div
                          key={application.id}
                          className="rounded-xl border border-border bg-background p-6"
                        >
                          <div className="flex flex-col md:flex-row justify-between gap-4">
                            <div className="flex items-start gap-4 flex-1">
                              <div className="h-12 w-12 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                                <span className="font-semibold text-blue-500">
                                  {application.creatorName?.charAt(0) || "C"}
                                </span>
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <h3 className="font-semibold text-foreground">
                                    {application.creatorName || "Creator"}
                                  </h3>
                                  <span className="text-sm text-muted-foreground">
                                    {application.creatorHandle || "@creator"}
                                  </span>
                                  {application.isVerified && (
                                    <div className="h-4 w-4 bg-blue-500 rounded-full flex items-center justify-center text-white">
                                      <Check className="h-3 w-3" />
                                    </div>
                                  )}
                                </div>
                                <div className="text-sm text-muted-foreground mb-3">
                                  {(
                                    application.followerCount || 0
                                  ).toLocaleString()}{" "}
                                  followers • Applied{" "}
                                  {new Date(
                                    application.createdAt
                                  ).toLocaleDateString()}
                                </div>
                                <div className="bg-card rounded-lg p-4 mb-4">
                                  <h4 className="font-medium text-foreground mb-2">
                                    Application Pitch:
                                  </h4>
                                  <p className="text-muted-foreground text-sm leading-relaxed">
                                    {application.pitch || "No pitch provided"}
                                  </p>
                                </div>
                                {application.mediaLinks &&
                                  application.mediaLinks.length > 0 && (
                                    <div className="mb-4">
                                      <h4 className="font-medium text-foreground mb-2">
                                        Portfolio Links:
                                      </h4>
                                      <div className="flex flex-wrap gap-2">
                                        {application.mediaLinks.map(
                                          (link: string, index: number) => (
                                            <Button
                                              key={index}
                                              variant="outline"
                                              size="sm"
                                              className="bg-transparent border border-border text-muted-foreground hover:bg-accent"
                                              onClick={() =>
                                                window.open(link, "_blank")
                                              }
                                            >
                                              <ExternalLink className="mr-2 h-3 w-3" />
                                              Link {index + 1}
                                            </Button>
                                          )
                                        )}
                                      </div>
                                    </div>
                                  )}
                              </div>
                            </div>
                            <div className="flex flex-col gap-2 min-w-fit">
                              <Badge
                                className={getStatusVariant(
                                  application.status || "pending"
                                )}
                              >
                                {(application.status || "pending")
                                  .charAt(0)
                                  .toUpperCase() +
                                  (application.status || "pending").slice(1)}
                              </Badge>
                              {application.status === "pending" && (
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="bg-transparent border border-red-600/50 text-red-400 hover:bg-red-950/20"
                                    onClick={() => {
                                      if (!currentTeamId || !twitterId) {
                                        toast.error(
                                          "Reviewer or team information missing. Please try again."
                                        );
                                        return;
                                      }
                                      if (
                                        confirm(
                                          "Are you sure you want to reject this application?"
                                        )
                                      ) {
                                        reviewApplicationMutation.mutate({
                                          campaignId,
                                          applicationId: application.id,
                                          status: "rejected",
                                          rejectionReason:
                                            "Not a good fit for this campaign",
                                          teamId: currentTeamId,
                                          reviewedBy: twitterId,
                                        });
                                      }
                                    }}
                                  >
                                    Reject
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="bg-blue-500 hover:bg-blue-600 text-white"
                                    onClick={() => {
                                      if (!currentTeamId || !twitterId) {
                                        toast.error(
                                          "Reviewer or team information missing. Please try again."
                                        );
                                        return;
                                      }
                                      reviewApplicationMutation.mutate(
                                        {
                                          campaignId,
                                          applicationId: application.id,
                                          status: "approved",
                                          teamId: currentTeamId,
                                          reviewedBy: twitterId,
                                        },
                                        {
                                          onSuccess: () => {
                                            // This will refresh both applications and creators data
                                            // since they use the same hook with different filters
                                          },
                                        }
                                      );
                                    }}
                                  >
                                    <Check className="mr-2 h-4 w-4" />
                                    Approve
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Pagination */}
                      {applicationsData?.pagination &&
                        applicationsData.pagination.totalPages > 1 && (
                          <div className="flex justify-center gap-2 mt-6">
                            <Button
                              variant="outline"
                              size="sm"
                              className="bg-transparent border border-border text-muted-foreground"
                              disabled={applicationsPage === 1}
                              onClick={() =>
                                setApplicationsPage((prev) => prev - 1)
                              }
                            >
                              Previous
                            </Button>
                            <span className="text-muted-foreground text-sm px-3 py-2">
                              Page {applicationsPage} of{" "}
                              {applicationsData.pagination.totalPages}
                            </span>
                            <Button
                              variant="outline"
                              size="sm"
                              className="bg-transparent border border-border text-muted-foreground"
                              disabled={
                                applicationsPage ===
                                applicationsData.pagination.totalPages
                              }
                              onClick={() =>
                                setApplicationsPage((prev) => prev + 1)
                              }
                            >
                              Next
                            </Button>
                          </div>
                        )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>

        {/* Campaign Actions Section - Owner Only */}
        {isOwner && campaignDetails.status === "active" && (
          <div className="mt-8">
            <Card className="bg-card border-border rounded-xl shadow-md overflow-hidden">
              <CardHeader className="border-b border-border bg-background/50 pb-4">
                <CardTitle className="text-lg text-foreground flex items-center">
                  <Zap className="h-4 w-4 mr-2 text-blue-400" />
                  Campaign Management
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Button
                    variant="outline"
                    className="bg-transparent border border-amber-600/50 text-amber-400 hover:bg-amber-950/20 hover:text-amber-300 p-4 h-auto flex-col items-start"
                    onClick={() => {
                      toast(
                        "Pause campaign functionality would be implemented here"
                      );
                    }}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <Clock className="h-4 w-4" />
                      <span className="font-medium">Pause Campaign</span>
                    </div>
                    <p className="text-xs text-left">
                      Temporarily stop new applications while keeping existing
                      creators active
                    </p>
                  </Button>

                  <Button
                    variant="outline"
                    className="bg-transparent border border-blue-600/50 text-blue-400 hover:bg-blue-950/20 hover:text-blue-300 p-4 h-auto flex-col items-start"
                    onClick={handleEditCampaign}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <Edit className="h-4 w-4" />
                      <span className="font-medium">Modify Campaign</span>
                    </div>
                    <p className="text-xs text-left">
                      Update payment structure, requirements, or extend deadline
                    </p>
                  </Button>

                  <Button
                    variant="outline"
                    className="bg-transparent border border-red-600/50 text-red-400 hover:bg-red-950/20 hover:text-red-300 p-4 h-auto flex-col items-start"
                    onClick={() => {
                      if (
                        confirm(
                          "Are you sure you want to end this campaign early? This action cannot be undone."
                        )
                      ) {
                        toast(
                          "End campaign functionality would be implemented here"
                        );
                      }
                    }}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <AlertCircle className="h-4 w-4" />
                      <span className="font-medium">End Campaign</span>
                    </div>
                    <p className="text-xs text-left">
                      End the campaign early and process final payments
                    </p>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Information Cards for Non-Owners */}
        {!isOwner && (
          <div className="mt-8 space-y-6">
            {/* How to Apply/Join */}
            <Card className="bg-gradient-to-r from-blue-950/30 to-purple-950/30 border-blue-800/30">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                    <Info className="h-6 w-6 text-blue-400" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                      {campaignDetails.campaignType === "open"
                        ? "Ready to Create?"
                        : "Want to Join This Campaign?"}
                    </h3>
                    <p className="text-muted-foreground mb-4">
                      {campaignDetails.campaignType === "open"
                        ? "This is an open campaign - you can start creating content immediately once you meet the requirements."
                        : campaignDetails.campaignType === "bounty"
                          ? "This is a bounty campaign - compete with other creators for ranked prizes based on performance."
                          : "This campaign requires approval. Submit an application explaining why you're the perfect fit."}
                    </p>
                    {canApplyOrJoin && (
                      <div className="flex flex-col sm:flex-row gap-2">
                        {campaignDetails.campaignType === "open" ? (
                          <Button
                            className="bg-green-500 hover:bg-green-600 text-white"
                            onClick={handleCreateContent}
                          >
                            <Zap className="mr-2 h-4 w-4" />
                            Start Creating Content
                          </Button>
                        ) : (
                          <Button
                            className="bg-blue-500 hover:bg-blue-600 text-white"
                            onClick={handleApplyCampaign}
                          >
                            <Check className="mr-2 h-4 w-4" />
                            Submit Application
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          className="border-border text-foreground hover:bg-accent"
                          onClick={handleShareCampaign}
                        >
                          <Share2 className="mr-2 h-4 w-4" />
                          Share Campaign
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Success Tips */}
            <Card className="bg-card border-border">
              <CardHeader className="border-b border-border bg-background/50 pb-4">
                <CardTitle className="text-lg text-foreground flex items-center">
                  <Target className="h-4 w-4 mr-2 text-blue-400" />
                  Tips for Success
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Check className="h-3 w-3 text-blue-400" />
                      </div>
                      <div>
                        <h4 className="font-medium text-foreground">
                          Follow Guidelines
                        </h4>
                        <p className="text-sm text-muted-foreground">
                          Carefully read and follow all content guidelines to
                          increase approval chances
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Check className="h-3 w-3 text-blue-400" />
                      </div>
                      <div>
                        <h4 className="font-medium text-foreground">
                          Authentic Voice
                        </h4>
                        <p className="text-sm text-muted-foreground">
                          Maintain your authentic voice while incorporating the
                          brand message naturally
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Check className="h-3 w-3 text-blue-400" />
                      </div>
                      <div>
                        <h4 className="font-medium text-foreground">
                          Engage Actively
                        </h4>
                        <p className="text-sm text-muted-foreground">
                          Respond to comments and engage with your audience to
                          maximize performance bonuses
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Check className="h-3 w-3 text-blue-400" />
                      </div>
                      <div>
                        <h4 className="font-medium text-foreground">
                          Quality Content
                        </h4>
                        <p className="text-sm text-muted-foreground">
                          Focus on creating high-quality, engaging content that
                          resonates with your audience
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Footer Actions */}
        <div className="mt-8 flex flex-col sm:flex-row justify-between items-center gap-4 p-6 bg-card/50 rounded-xl border border-border">
          <div className="text-center sm:text-left">
            <p className="text-muted-foreground text-sm">
              Campaign ID:{" "}
              <span className="font-mono text-muted-foreground">{campaignId}</span>
            </p>
            <p className="text-muted-foreground text-sm">
              Created by {campaignDetails.brandName} •
              {campaignDetails.brandVerified && " Verified Brand • "}
              Last updated{" "}
              {new Date(campaignDetails.updatedAt).toLocaleDateString()}
            </p>
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="bg-transparent border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              onClick={() => {
                navigator.clipboard.writeText(campaignId);
                toast.success("Campaign ID copied to clipboard!");
              }}
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy ID
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="bg-transparent border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              onClick={handleShareCampaign}
            >
              <Share2 className="mr-2 h-4 w-4" />
              Share
            </Button>

            {!isOwner && connected && (
              <Button
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white"
                onClick={() => {
                  toast("Follow brand functionality would be implemented here");
                }}
              >
                <Star className="mr-2 h-4 w-4" />
                Follow Brand
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
