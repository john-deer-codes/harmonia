// // File: app/(dashboard)/dashboard/page.tsx

"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CircleDollarSign,
  Edit,
  ExternalLink,
  Eye,
  FileText,
  MoreHorizontal,
  Search,
  Rocket,
  ThumbsUp,
  TrendingUp,
  Calendar,
  ArrowRight,
  MessageCircle,
  Repeat,
  Heart,
  AlertTriangle,
  Clock,
  CheckCircle,
  XCircle,
  Twitter,
  Plus,
  RefreshCcw,
  Users,
  Sparkles,
  LineChart,
  AlertCircle,
  Check,
  X,
  ArrowUpRight,
} from "lucide-react";
import { cn } from "@/utils/ts-merge";
import {
  ApplicationData,
  Campaign,
  CampaignApplicationData,
  useCampaignApplications,
  useCampaigns,
  useReviewApplication,
  useUserApplications,
  useUserCampaignApplications,
} from "@/hooks/helm/campaign-management-data-access";
import { draftStorage } from "@/utils/localStorage";
import SocialAccountDebugPanel from "@/components/debug/SocialAccountDebugPanel";

// Creator Mock Data
const creatorEarningsSummary = {
  thisMonth: 0,
  lastMonth: 0,
  pending: 0,
  lifetimeEarnings: 0,
};

interface Content {
  id: string;
  campaignId: string;
  campaignName: string;
  brandName: string;
  brandLogo: string;
  content: string;
  submittedAt: string;
  status: string;
  publishedAt?: string; // Made optional as it might not be present for 'pending' status
  hasMedia?: boolean; // Made optional
  stats?: {
    // Made optional
    likes: number;
    retweets: number;
    replies: number;
    engagement: number;
  };
  payments?: {
    // Made optional
    basePaid: boolean;
    bonusPaid: boolean;
    bonusProgress: number;
  };
}
const createdContent: Content[] = [
  // {
  //   id: "content1",
  //   campaignId: "1",
  //   campaignName: "Summer Product Launch",
  //   brandName: "Fashion Brand",
  //   brandLogo: "https://avatar.iran.liara.run/public",
  //   content:
  //     "Just got my hands on the new summer collection from @FashionBrand and I'm obsessed! The fabrics are perfect for hot days and the designs are 🔥 #SummerStyle #FashionBrand",
  //   submittedAt: "2025-06-12",
  //   status: "approved",
  //   publishedAt: "2025-06-13",
  //   hasMedia: true,
  //   stats: {
  //     likes: 348,
  //     retweets: 52,
  //     replies: 24,
  //     engagement: 424,
  //   },
  //   payments: {
  //     basePaid: true,
  //     bonusPaid: false,
  //     bonusProgress: 85,
  //   },
  // },
  // {
  //   id: "content2",
  //   campaignId: "1",
  //   campaignName: "Summer Product Launch",
  //   brandName: "Fashion Brand",
  //   brandLogo: "https://avatar.iran.liara.run/public",
  //   content:
  //     "Beach day essentials from @FashionBrand's summer collection! Their new linen shirts are perfect for staying cool while looking hot 😎 #SummerStyle #FashionBrand",
  //   submittedAt: "2025-06-18",
  //   status: "pending",
  //   hasMedia: true,
  // },
];

// // // // Brand Stuffs

// const pendingApplications = [
//   {
//     id: "app1",
//     campaignId: "1",
//     creatorName: "Alex Style",
//     creatorHandle: "@alexstyle",
//     creatorAvatar: "/creators/alex.jpg",
//     followers: 15000,
//     appliedAt: "2025-06-10",
//     previousWork: "https://twitter.com/alexstyle/status/1234567890",
//   },
//   {
//     id: "app2",
//     campaignId: "1",
//     creatorName: "Fashion Forward",
//     creatorHandle: "@fashionforward",
//     creatorAvatar: "/creators/fashion.jpg",
//     followers: 22000,
//     appliedAt: "2025-06-11",
//     previousWork: "https://twitter.com/fashionforward/status/9876543210",
//   },
// ];

interface PendingContentItem {
  id: string;
  campaignId: string;
  creatorName: string;
  creatorHandle: string;
  creatorAvatar: string;
  content: string;
  submittedAt: string; // Assuming this is a date string, e.g., "YYYY-MM-DD"
  hasMedia: boolean;
}

const pendingContent: PendingContentItem[] = [
  // {
  //   id: "content1",
  //   campaignId: "1",
  //   creatorName: "Maria Style",
  //   creatorHandle: "@mariastyle",
  //   creatorAvatar: "/creators/maria.jpg",
  //   content:
  //     "Just got my hands on the new summer collection from @FashionBrand and I'm obsessed! The fabrics are perfect for hot days and the designs are 🔥 #SummerStyle #FashionBrand",
  //   submittedAt: "2025-06-12",
  //   hasMedia: true,
  // },
  // {
  //   id: "content2",
  //   campaignId: "2",
  //   creatorName: "Crypto Chris",
  //   creatorHandle: "@cryptochris",
  //   creatorAvatar: "/creators/chris.jpg",
  //   content:
  //     "A thread on @BlockchainInc's new DeFi platform and how it's changing the game for decentralized finance. Let me break down how it works... #LearnDeFi #BlockchainInc",
  //   submittedAt: "2025-06-13",
  //   hasMedia: false,
  // },
];

export default function UnifiedDashboard() {
  const router = useRouter();
  const [activeRole, setActiveRole] = useState("creator");
  const [creatorTab, setCreatorTab] = useState("overview");
  const [brandTab, setBrandTab] = useState("overview");
  const {
    data: userApplications,
    isLoading,
    error,
    refetch,
  } = useUserApplications({});
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const reviewApplicationMutation = useReviewApplication();

  const {
    data: brandCampaignApplications,
    isLoading: isBrandCampaignApplicationsLoading,
    error: BrandCampaignApplicationserror,
  } = useUserCampaignApplications({
    userId: currentUserId,
    status: "pending",
    page: 1,
    limit: 20,
  });

  // Load user details from localStorage
  useEffect(() => {
    const fetchUserId = async () => {
      const userId = await draftStorage.getCurrentUserId();

      setCurrentUserId(userId || "");
    };

    fetchUserId();
  }, []);

  //   useEffect(() => {
  //   if (reviewApplicationMutation.isSuccess) {
  //     toast({
  //       title: "Application reviewed",
  //       description: "The application has been processed successfully.",
  //     });
  //   }
  //   if (reviewApplicationMutation.isError) {
  //     toast({
  //       title: "Error",
  //       description: "Failed to process application. Please try again.",
  //       variant: "destructive",
  //     });
  //   }
  // }, [reviewApplicationMutation.isSuccess, reviewApplicationMutation.isError]);

  const campaignFilters = useMemo(() => {
    const filters: any = {
      activeOnly: false,
      page: 1,
      limit: 20,
      orderBy: "createdAt",
      orderDirection: "desc",
    };

    if (currentUserId) {
      filters.ownerId = currentUserId;
    }

    return filters;
  }, [currentUserId]);

  // Use the campaigns hook
  const { data: brandCampaigns, isLoading: isbrandCampaignsLoading } =
    useCampaigns(campaignFilters);

  // Brand calculations
  const totalBudget =
    brandCampaigns != null
      ? brandCampaigns!?.data.reduce(
          (sum: number, campaign: Campaign) => sum + campaign.budget,
          0
        )
      : 0;

  const totalSpent =
    brandCampaigns != null
      ? brandCampaigns!?.data.reduce(
          (sum: number, campaign: Campaign) => sum + campaign.budget * 0.5, //TODO: fix later
          0
        )
      : 0;

  const activeCampaigns =
    brandCampaigns != null
      ? brandCampaigns!?.data.filter((c: Campaign) => c.status === "active")
          .length
      : 0;

  const totalCreators =
    brandCampaigns != null
      ? brandCampaigns!?.data.reduce(
          (sum: number, campaign: Campaign) =>
            sum + (campaign.approvedCreatorCount ?? 0),
          0
        )
      : 0;

  // Navigation handlers
  const handleBrowseCampaigns = () => {
    router.push("/campaigns/");
  };

  const handleCreateCampaign = () => {
    router.push("/campaigns/create");
  };

  const handleEditContent = (contentId: string) => {
    router.push(`/content/${contentId}/edit`);
  };

  const handleViewContent = (contentId: string) => {
    router.push(`/content/${contentId}`);
  };

  const handleApproveContent = async (contentId: string) => {
    console.log(`Approving content ${contentId}`);
  };

  const handleRejectContent = async (contentId: string) => {
    console.log(`Rejecting content ${contentId}`);
  };

  // Helper function to get status badge styling
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return {
          variant: "default" as const,
          icon: <CheckCircle className="mr-1 h-3 w-3" />,
          text: "Approved",
          className: "bg-blue-500 hover:bg-blue-600 text-white",
        };
      case "applied":
        return {
          variant: "outline" as const,
          icon: <Clock className="mr-1 h-3 w-3" />,
          text: "Under Review",
          className: "border-blue-500 text-blue-500",
        };
      case "rejected":
        return {
          variant: "destructive" as const,
          icon: <XCircle className="mr-1 h-3 w-3" />,
          text: "Rejected",
          className: "bg-red-500 hover:bg-red-600 text-white",
        };
      case "pending":
        return {
          variant: "outline" as const,
          icon: <Clock className="mr-1 h-3 w-3" />,
          text: "Under Review",
          className: "border-blue-500 text-blue-500",
        };
      case "draft":
        return {
          variant: "secondary" as const,
          icon: <Edit className="mr-1 h-3 w-3" />,
          text: "Draft",
          className: "bg-neutral-800 text-neutral-300",
        };
      default:
        return {
          variant: "outline" as const,
          icon: null,
          text: status,
          className: "",
        };
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto py-8 px-4 sm:px-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white">Dashboard</h1>
            <p className="text-neutral-400 mt-1">
              Manage your creator content and brand campaigns
            </p>
          </div>
        </div>

        {/* Role Switcher - Main Tabs */}
        <Tabs
          value={activeRole}
          onValueChange={setActiveRole}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2 bg-neutral-900 p-1 rounded-xl border border-neutral-800 mb-6">
            <TabsTrigger
              value="creator"
              className="rounded-lg data-[state=active]:bg-blue-500 data-[state=active]:text-white text-neutral-400 transition-all flex items-center gap-2"
            >
              <Rocket className="h-4 w-4" />
              Creator
              {userApplications!?.data.filter(
                (a: ApplicationData) => a.status === "approved"
              ).length > 0 && (
                <Badge className="bg-green-500/20 text-green-400 text-xs">
                  {
                    userApplications!?.data.filter(
                      (a: ApplicationData) => a.status === "approved"
                    ).length
                  }
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="brand"
              className="rounded-lg data-[state=active]:bg-blue-500 data-[state=active]:text-white text-neutral-400 transition-all flex items-center gap-2"
            >
              <Sparkles className="h-4 w-4" />
              Brand
              {brandCampaignApplications!?.data.length + pendingContent.length >
                0 && (
                <Badge className="bg-blue-500/20 text-blue-400 text-xs animate-pulse">
                  {brandCampaignApplications!?.data.length +
                    pendingContent.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Debug Panel for Social Account Context */}
          {/* <div className="mb-6">
            <SocialAccountDebugPanel />
          </div> */}

          {/* CREATOR ROLE CONTENT */}
          <TabsContent value="creator" className="mt-0">
            {/* Creator Quick Actions */}
            <div className="flex gap-2 md:gap-4 w-full mb-6">
              <Button
                variant="outline"
                onClick={() => router.push("/content/editor/twitter")}
                className="gap-2 text-xs sm:text-sm flex-1 sm:flex-initial justify-center border-neutral-700 bg-black text-neutral-300 hover:bg-neutral-900 hover:text-white"
              >
                <Twitter className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden xs:inline">New </span> Tweet
              </Button>
              <Button
                onClick={handleBrowseCampaigns}
                className="rounded-full bg-blue-500 hover:bg-blue-600 text-white transition-all px-4 py-2 text-sm font-medium"
              >
                <Search className="mr-2 h-4 w-4" />
                Browse Campaigns
              </Button>
            </div>

            {/* Creator Summary Cards */}
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {[...Array(4)].map((_, i) => (
                  <Card
                    key={i}
                    className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden"
                  >
                    <CardContent className="pt-6">
                      <div className="animate-pulse">
                        <div className="h-4 bg-neutral-700 rounded w-20 mb-2"></div>
                        <div className="h-8 bg-neutral-700 rounded w-16"></div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-md hover:shadow-lg transition-all">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-neutral-400">This Month</p>
                        <p className="text-2xl font-bold text-white">
                          ${creatorEarningsSummary.thisMonth}
                        </p>
                      </div>
                      <div className="bg-blue-500/20 p-2 rounded-full">
                        <CircleDollarSign className="h-5 w-5 text-blue-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-md hover:shadow-lg transition-all">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-neutral-400">Last Month</p>
                        <p className="text-2xl font-bold text-white">
                          ${creatorEarningsSummary.lastMonth}
                        </p>
                      </div>
                      <div className="bg-blue-500/20 p-2 rounded-full">
                        <CircleDollarSign className="h-5 w-5 text-blue-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-md hover:shadow-lg transition-all">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-neutral-400">
                          Pending Earnings
                        </p>
                        <p className="text-2xl font-bold text-white">
                          ${creatorEarningsSummary.pending}
                        </p>
                      </div>
                      <div className="bg-amber-500/20 p-2 rounded-full">
                        <Clock className="h-5 w-5 text-amber-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-md hover:shadow-lg transition-all">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-neutral-400">
                          Lifetime Earnings
                        </p>
                        <p className="text-2xl font-bold text-white">
                          ${creatorEarningsSummary.lifetimeEarnings}
                        </p>
                      </div>
                      <div className="bg-green-500/20 p-2 rounded-full">
                        <TrendingUp className="h-5 w-5 text-green-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Brand Summary for Creator */}
            <Card className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-xl mb-6">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="bg-blue-500/20 p-2 rounded-full">
                      <Sparkles className="h-5 w-5 text-blue-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">
                        Your Brand Campaigns
                      </h3>
                      <p className="text-sm text-neutral-300">
                        {activeCampaigns} active campaigns • $
                        {totalSpent.toLocaleString()} spent
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => setActiveRole("brand")}
                    className="border-blue-500/30 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20"
                  >
                    Switch to Brand
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Creator Sub-tabs */}
            <Tabs
              value={creatorTab}
              onValueChange={setCreatorTab}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-3 bg-neutral-900 p-1 rounded-xl border border-neutral-800 mb-4">
                <TabsTrigger
                  value="overview"
                  className="rounded-lg data-[state=active]:bg-blue-500 data-[state=active]:text-white text-neutral-400 transition-all"
                >
                  Overview
                </TabsTrigger>
                <TabsTrigger
                  value="applications"
                  className="rounded-lg data-[state=active]:bg-blue-500 data-[state=active]:text-white text-neutral-400 transition-all"
                >
                  My Applications
                </TabsTrigger>
                <TabsTrigger
                  value="content"
                  className="rounded-lg data-[state=active]:bg-blue-500 data-[state=active]:text-white text-neutral-400 transition-all"
                >
                  My Content
                </TabsTrigger>
              </TabsList>

              {/* Creator Overview */}
              <TabsContent value="overview" className="mt-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <h2 className="text-xl font-bold text-white">
                        Recent Applications
                      </h2>
                      <Button
                        variant="link"
                        className="text-blue-400 hover:text-blue-500 p-0 h-auto font-medium"
                        onClick={() => setCreatorTab("applications")}
                      >
                        View all
                        <ArrowRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>

                    {userApplications!?.data.length === 0 ? (
                      <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
                        <CardContent className="flex flex-col items-center justify-center p-8">
                          <p className="text-neutral-400 mb-3">
                            No applications yet
                          </p>
                          <Button
                            onClick={handleBrowseCampaigns}
                            className="rounded-full bg-blue-500 hover:bg-blue-600 text-white"
                          >
                            Browse Campaigns
                          </Button>
                        </CardContent>
                      </Card>
                    ) : (
                      <div className="space-y-4">
                        {userApplications!?.data
                          .slice(0, 3)
                          .map((application: ApplicationData) => {
                            const status = getStatusBadge(application.status);

                            return (
                              <Card
                                key={application.id}
                                className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden hover:border-neutral-700 transition-all"
                              >
                                <CardContent className="p-4">
                                  <div className="flex items-start gap-3">
                                    {application.campaign.owner
                                      .profileImageUrl ? (
                                      <div className="h-12 w-12 rounded-full bg-neutral-800 flex items-center justify-center overflow-hidden border border-neutral-700">
                                        <img
                                          src={
                                            application.campaign.owner
                                              .profileImageUrl
                                          }
                                          alt={application.campaign.owner.name}
                                          className="h-full w-full object-cover"
                                        />
                                      </div>
                                    ) : (
                                      <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                        <span className="font-semibold text-blue-400">
                                          {application.campaign.owner.name.charAt(
                                            0
                                          )}
                                        </span>
                                      </div>
                                    )}

                                    <div className="flex-1">
                                      <div className="flex justify-between items-start">
                                        <div>
                                          <h3 className="font-semibold text-white">
                                            {application.campaign.name}
                                          </h3>
                                          <p className="text-sm text-neutral-400">
                                            {application.campaign.owner.name}
                                          </p>
                                        </div>
                                        <Badge
                                          variant={status.variant}
                                          className={`flex items-center text-xs px-2 py-1 ${status.className}`}
                                        >
                                          {status.icon}
                                          {status.text}
                                        </Badge>
                                      </div>
                                      <div className="mt-3 flex justify-between items-center">
                                        <div
                                          className="text-sm"
                                          suppressHydrationWarning
                                        >
                                          <span className="text-neutral-400">
                                            <Calendar className="inline-block mr-1 h-3 w-3" />
                                            Applied:
                                          </span>{" "}
                                          {new Date(
                                            application.createdAt
                                          ).toLocaleDateString()}
                                        </div>
                                        <div className="text-sm font-medium text-blue-400">
                                          {/* <CircleDollarSign className="inline-block mr-1 h-3 w-3" /> */}
                                          $
                                          {(application.campaign.baseFee +
                                            application.campaign.bonusFee) /
                                            1_000_000}{" "}
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  {application.status === "rejected" &&
                                    application.rejectionReason && (
                                      <div className="mt-3 text-sm p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400">
                                        <AlertTriangle className="inline-block mr-2 h-4 w-4" />
                                        {application.rejectionReason}
                                      </div>
                                    )}

                                  {application.status === "approved" && (
                                    <div className="mt-3 flex justify-end">
                                      <Button
                                        className="rounded-full bg-blue-500 hover:bg-blue-600 text-white transition-all"
                                        onClick={() =>
                                          router.push(
                                            `/content/editor/twitter?content=${application.campaign.draftId}`
                                          )
                                        }
                                      >
                                        <FileText className="mr-2 h-4 w-4" />
                                        Create Content
                                      </Button>
                                    </div>
                                  )}
                                </CardContent>
                              </Card>
                            );
                          })}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <h2 className="text-xl font-bold text-white">
                        Recent Content
                      </h2>
                      <Button
                        variant="link"
                        className="text-blue-400 hover:text-blue-500 p-0 h-auto font-medium"
                        onClick={() => setCreatorTab("content")}
                      >
                        View all
                        <ArrowRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>

                    {createdContent.length === 0 ? (
                      <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
                        <CardContent className="flex flex-col items-center justify-center p-8">
                          <p className="text-neutral-400 mb-2">
                            No content created yet
                          </p>
                          <p className="text-sm text-center mb-4 text-neutral-500">
                            Apply to campaigns and start creating content to
                            earn
                          </p>
                          <Button
                            onClick={handleBrowseCampaigns}
                            className="rounded-full bg-blue-500 hover:bg-blue-600 text-white"
                          >
                            Browse Campaigns
                          </Button>
                        </CardContent>
                      </Card>
                    ) : (
                      <div className="space-y-4">
                        {createdContent.slice(0, 2).map((content) => {
                          const status = getStatusBadge(content.status);

                          return (
                            <Card
                              key={content.id}
                              className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden hover:border-neutral-700 transition-all"
                            >
                              <CardContent className="p-4">
                                <div className="flex items-start gap-3">
                                  <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                    <span className="font-semibold text-blue-400">
                                      {content.brandName.charAt(0)}
                                    </span>
                                  </div>

                                  <div className="flex-1">
                                    <div className="flex justify-between items-start">
                                      <div>
                                        <h3 className="font-semibold text-white">
                                          {content.campaignName}
                                        </h3>
                                        <p className="text-sm text-neutral-400">
                                          {content.brandName}
                                        </p>
                                      </div>
                                      <Badge
                                        variant={status.variant}
                                        className={`flex items-center text-xs px-2 py-1 ${status.className}`}
                                      >
                                        {status.icon}
                                        {status.text}
                                      </Badge>
                                    </div>

                                    <div className="mt-3 p-3 bg-neutral-800 border border-neutral-700 rounded-lg">
                                      <p className="text-neutral-200">
                                        {content.content}
                                      </p>
                                      {content.hasMedia && (
                                        <div className="grid grid-cols-2 gap-2 mt-2">
                                          <div className="bg-neutral-700 rounded-md h-20 flex items-center justify-center">
                                            <p className="text-xs text-neutral-400">
                                              Media Preview
                                            </p>
                                          </div>
                                        </div>
                                      )}
                                    </div>

                                    {content.status === "approved" &&
                                      content.payments && (
                                        <div className="mt-3">
                                          <div className="flex justify-between text-sm mb-1">
                                            <span className="text-neutral-400">
                                              Bonus progress:
                                            </span>
                                            <span className="font-medium text-blue-400">
                                              {content.payments.bonusProgress}%
                                            </span>
                                          </div>
                                          <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden">
                                            <div
                                              className="h-full bg-blue-500"
                                              style={{
                                                width: `${content.payments.bonusProgress}%`,
                                              }}
                                            ></div>
                                          </div>

                                          <div className="mt-3 grid grid-cols-4 gap-2 text-center text-sm">
                                            <div className="p-1 rounded-lg bg-neutral-800">
                                              <div className="flex items-center justify-center mb-1">
                                                <Heart className="h-3 w-3 text-red-400 mr-1" />
                                                <p className="font-medium text-white">
                                                  {content.stats?.likes}
                                                </p>
                                              </div>
                                              <p className="text-xs text-neutral-400">
                                                Likes
                                              </p>
                                            </div>
                                            <div className="p-1 rounded-lg bg-neutral-800">
                                              <div className="flex items-center justify-center mb-1">
                                                <Repeat className="h-3 w-3 text-green-400 mr-1" />
                                                <p className="font-medium text-white">
                                                  {content.stats?.retweets}
                                                </p>
                                              </div>
                                              <p className="text-xs text-neutral-400">
                                                Retweets
                                              </p>
                                            </div>
                                            <div className="p-1 rounded-lg bg-neutral-800">
                                              <div className="flex items-center justify-center mb-1">
                                                <MessageCircle className="h-3 w-3 text-blue-400 mr-1" />
                                                <p className="font-medium text-white">
                                                  {content.stats?.replies}
                                                </p>
                                              </div>
                                              <p className="text-xs text-neutral-400">
                                                Replies
                                              </p>
                                            </div>
                                            <div className="p-1 rounded-lg bg-blue-500/10 border border-blue-500/20">
                                              <div className="flex items-center justify-center mb-1">
                                                <Rocket className="h-3 w-3 text-blue-400 mr-1" />
                                                <p className="font-medium text-white">
                                                  {content.stats?.engagement}
                                                </p>
                                              </div>
                                              <p className="text-xs text-neutral-400">
                                                Total
                                              </p>
                                            </div>
                                          </div>
                                        </div>
                                      )}

                                    {content.status === "pending" && (
                                      <div className="mt-3 flex justify-end space-x-2">
                                        <Button
                                          className="rounded-full bg-neutral-800 hover:bg-neutral-700 text-white"
                                          variant="outline"
                                          onClick={() =>
                                            handleViewContent(content.id)
                                          }
                                        >
                                          <Eye className="mr-2 h-4 w-4" />
                                          View
                                        </Button>
                                        <Button
                                          className="rounded-full bg-blue-500 hover:bg-blue-600 text-white"
                                          onClick={() =>
                                            handleEditContent(content.id)
                                          }
                                        >
                                          <Edit className="mr-2 h-4 w-4" />
                                          Edit
                                        </Button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

              {/* Creator Applications Tab */}
              <TabsContent value="applications" className="mt-6">
                <h2 className="text-xl font-bold text-white mb-4">
                  All Applications
                </h2>

                {userApplications?.data.length === 0 ? (
                  <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
                    <CardContent className="flex flex-col items-center justify-center p-8">
                      <div className="animate-bounce mb-4">
                        <Search className="h-12 w-12 text-blue-400" />
                      </div>
                      <p className="text-neutral-400 mb-3">
                        No applications yet
                      </p>
                      <div className="flex gap-2">
                        <Button
                          onClick={handleBrowseCampaigns}
                          className="rounded-full bg-blue-500 hover:bg-blue-600 text-white"
                        >
                          Browse Campaigns
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => refetch()}
                          className="rounded-full border-neutral-700"
                        >
                          <RefreshCcw className="mr-2 h-4 w-4" />
                          Refresh
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-4">
                    {userApplications!?.data.map(
                      (application: ApplicationData) => {
                        const status = getStatusBadge(application.status);

                        return (
                          <Card
                            key={application.id}
                            className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden hover:border-neutral-700 transition-all"
                          >
                            <CardContent className="p-4">
                              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                <div className="flex items-start gap-3">
                                  {application.campaign.owner
                                    .profileImageUrl ? (
                                    <div className="h-12 w-12 rounded-full bg-neutral-800 flex items-center justify-center overflow-hidden border border-neutral-700">
                                      <img
                                        src={
                                          application.campaign.owner
                                            .profileImageUrl
                                        }
                                        alt={application.campaign.owner.name}
                                        className="h-full w-full object-cover"
                                      />
                                    </div>
                                  ) : (
                                    <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                      <span className="font-semibold text-blue-400">
                                        {application.campaign.owner.name.charAt(
                                          0
                                        )}
                                      </span>
                                    </div>
                                  )}

                                  <div>
                                    <h3 className="font-semibold text-white">
                                      {application.campaign.name}
                                    </h3>
                                    <p className="text-sm text-neutral-400">
                                      {application.campaign.owner.name}
                                    </p>
                                    <p className="text-sm mt-1">
                                      <span className="text-neutral-400">
                                        <Calendar className="inline-block mr-1 h-3 w-3" />
                                        Applied:
                                      </span>{" "}
                                      {new Date(
                                        application.createdAt
                                      ).toLocaleDateString()}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-4 ml-0 lg:ml-4">
                                  <div className="text-center bg-neutral-800 px-3 py-2 rounded-lg">
                                    <p className="text-sm text-neutral-400">
                                      Base Fee
                                    </p>
                                    <p className="font-medium text-white">
                                      $
                                      {application.campaign.baseFee / 1_000_000}
                                    </p>
                                  </div>
                                  <div className="text-center bg-neutral-800 px-3 py-2 rounded-lg">
                                    <p className="text-sm text-neutral-400">
                                      Potential Bonus
                                    </p>
                                    <p className="font-medium text-white">
                                      $
                                      {application.campaign.bonusFee /
                                        1_000_000}
                                    </p>
                                  </div>
                                  <Badge
                                    variant={status.variant}
                                    className={`flex items-center text-xs px-2 py-1 ${status.className}`}
                                  >
                                    {status.icon}
                                    {status.text}
                                  </Badge>
                                </div>

                                {/* TODO: need to fix this one yes */}
                                {application.status === "approved" && (
                                  <Button
                                    className="rounded-full bg-blue-500 hover:bg-blue-600 text-white transition-all mt-2 lg:mt-0"
                                    onClick={() =>
                                      router.push(
                                        `/campaigns/${application.campaignId}/create`
                                      )
                                    }
                                  >
                                    <FileText className="mr-2 h-4 w-4" />
                                    Create Content
                                  </Button>
                                )}
                              </div>

                              {application.status === "rejected" &&
                                application.rejectionReason && (
                                  <div className="mt-3 text-sm p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400">
                                    <AlertTriangle className="inline-block mr-2 h-4 w-4" />
                                    <strong>Rejection reason:</strong>{" "}
                                    {application.rejectionReason}
                                  </div>
                                )}
                            </CardContent>
                          </Card>
                        );
                      }
                    )}
                  </div>
                )}

                <div className="mt-6 flex justify-center gap-3">
                  <Button
                    variant="outline"
                    className="rounded-full border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-white"
                    onClick={() => setCreatorTab("overview")}
                  >
                    Back to Overview
                  </Button>
                  <Button
                    className="rounded-full bg-blue-500 hover:bg-blue-600 text-white transition-all"
                    onClick={handleBrowseCampaigns}
                  >
                    <Search className="mr-2 h-4 w-4" />
                    Browse More Campaigns
                  </Button>
                </div>
              </TabsContent>

              {/* Creator Content Tab */}
              <TabsContent value="content" className="mt-6">
                <h2 className="text-xl font-bold text-white mb-4">
                  My Content
                </h2>

                {createdContent.length === 0 ? (
                  <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
                    <CardContent className="flex flex-col items-center justify-center p-8">
                      <p className="text-neutral-400 mb-2">
                        No content created yet
                      </p>
                      <Button
                        onClick={handleBrowseCampaigns}
                        className="rounded-full bg-blue-500 hover:bg-blue-600 text-white"
                      >
                        Browse Campaigns
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-4">
                    {createdContent.map((content) => {
                      const status = getStatusBadge(content.status);

                      return (
                        <Card
                          key={content.id}
                          className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden hover:border-neutral-700 transition-all"
                        >
                          <CardContent className="p-4">
                            <div className="flex flex-col gap-4">
                              <div className="flex items-start gap-3">
                                <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                  <span className="font-semibold text-blue-400">
                                    {content.brandName.charAt(0)}
                                  </span>
                                </div>

                                <div className="flex-1">
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <h3 className="font-semibold text-white">
                                        {content.campaignName}
                                      </h3>
                                      <p className="text-sm text-neutral-400">
                                        {content.brandName}
                                      </p>
                                      <p className="text-sm mt-1">
                                        <span className="text-neutral-400">
                                          <Calendar className="inline-block mr-1 h-3 w-3" />
                                          Submitted:{" "}
                                        </span>
                                        {new Date(
                                          content.submittedAt
                                        ).toLocaleDateString()}
                                        {content.publishedAt && (
                                          <span>
                                            {" • "}
                                            <span className="text-neutral-400">
                                              Published:{" "}
                                            </span>
                                            {new Date(
                                              content.publishedAt
                                            ).toLocaleDateString()}
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                    <Badge
                                      variant={status.variant}
                                      className={`flex items-center text-xs px-2 py-1 ${status.className}`}
                                    >
                                      {status.icon}
                                      {status.text}
                                    </Badge>
                                  </div>

                                  <div className="mt-4 p-4 bg-neutral-800 border border-neutral-700 rounded-lg">
                                    <p className="text-neutral-200">
                                      {content.content}
                                    </p>
                                    {content.hasMedia && (
                                      <div className="grid grid-cols-2 gap-2 mt-3">
                                        <div className="bg-neutral-700 rounded-md h-24 flex items-center justify-center">
                                          <p className="text-xs text-neutral-400">
                                            Media Preview
                                          </p>
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  {/* Payment and engagement stats */}
                                  {content.status === "approved" &&
                                    content.stats &&
                                    content.payments && (
                                      <div className="mt-4 border-t border-neutral-800 pt-4">
                                        <div className="flex justify-between items-center mb-3">
                                          <h4 className="font-medium text-white">
                                            Payment Status
                                          </h4>
                                          <div>
                                            <span className="text-sm mr-3 flex items-center">
                                              {content.payments.basePaid ? (
                                                <span className="text-green-400 flex items-center">
                                                  <CheckCircle className="mr-1 h-3 w-3" />
                                                  Base payment received
                                                </span>
                                              ) : (
                                                <span className="text-amber-400 flex items-center">
                                                  <Clock className="mr-1 h-3 w-3" />
                                                  Base payment pending
                                                </span>
                                              )}
                                            </span>

                                            <span className="text-sm flex items-center">
                                              {content.payments.bonusPaid ? (
                                                <span className="text-green-400 flex items-center">
                                                  <CheckCircle className="mr-1 h-3 w-3" />
                                                  Bonus payment received
                                                </span>
                                              ) : (
                                                <span className="text-neutral-400 flex items-center">
                                                  <Clock className="mr-1 h-3 w-3" />
                                                  Bonus payment in progress
                                                </span>
                                              )}
                                            </span>
                                          </div>
                                        </div>

                                        <div className="flex justify-between text-sm mb-2">
                                          <span className="text-neutral-400">
                                            Progress towards bonus:
                                          </span>
                                          <span className="font-medium text-blue-400">
                                            {content.payments.bonusProgress}%
                                          </span>
                                        </div>

                                        <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden">
                                          <div
                                            className="h-full bg-blue-500"
                                            style={{
                                              width: `${content.payments.bonusProgress}%`,
                                            }}
                                          ></div>
                                        </div>

                                        <div className="grid grid-cols-4 gap-3 text-center mt-4">
                                          <div className="border border-neutral-700 bg-neutral-800 rounded-lg p-3 hover:border-neutral-600 transition-all">
                                            <div className="flex items-center justify-center mb-1">
                                              <Heart className="h-4 w-4 text-red-400 mr-1" />
                                              <p className="text-xl font-bold text-white">
                                                {content.stats.likes}
                                              </p>
                                            </div>
                                            <p className="text-xs text-neutral-400">
                                              Likes
                                            </p>
                                          </div>
                                          <div className="border border-neutral-700 bg-neutral-800 rounded-lg p-3 hover:border-neutral-600 transition-all">
                                            <div className="flex items-center justify-center mb-1">
                                              <Repeat className="h-4 w-4 text-green-400 mr-1" />
                                              <p className="text-xl font-bold text-white">
                                                {content.stats.retweets}
                                              </p>
                                            </div>
                                            <p className="text-xs text-neutral-400">
                                              Retweets
                                            </p>
                                          </div>
                                          <div className="border border-neutral-700 bg-neutral-800 rounded-lg p-3 hover:border-neutral-600 transition-all">
                                            <div className="flex items-center justify-center mb-1">
                                              <MessageCircle className="h-4 w-4 text-blue-400 mr-1" />
                                              <p className="text-xl font-bold text-white">
                                                {content.stats.replies}
                                              </p>
                                            </div>
                                            <p className="text-xs text-neutral-400">
                                              Replies
                                            </p>
                                          </div>
                                          <div className="border border-blue-500/30 bg-blue-500/10 rounded-lg p-3">
                                            <div className="flex items-center justify-center mb-1">
                                              <Rocket className="h-4 w-4 text-blue-400 mr-1" />
                                              <p className="text-xl font-bold text-white">
                                                {content.stats.engagement}
                                              </p>
                                            </div>
                                            <p className="text-xs text-neutral-400">
                                              Total Engagement
                                            </p>
                                          </div>
                                        </div>
                                      </div>
                                    )}

                                  {/* Actions based on status */}
                                  {content.status === "pending" && (
                                    <div className="mt-4 flex justify-end space-x-3">
                                      <Button
                                        variant="outline"
                                        className="rounded-full border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-white"
                                        onClick={() =>
                                          handleViewContent(content.id)
                                        }
                                      >
                                        <Eye className="mr-2 h-4 w-4" />
                                        View
                                      </Button>
                                      <Button
                                        className="rounded-full bg-blue-500 hover:bg-blue-600 text-white"
                                        onClick={() =>
                                          handleEditContent(content.id)
                                        }
                                      >
                                        <Edit className="mr-2 h-4 w-4" />
                                        Edit
                                      </Button>
                                    </div>
                                  )}

                                  {content.status === "approved" && (
                                    <div className="mt-4 flex justify-end">
                                      <Button
                                        variant="outline"
                                        className="rounded-full border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-white flex items-center"
                                        onClick={() =>
                                          window.open(
                                            `https://twitter.com/status/${content.id}`,
                                            "_blank"
                                          )
                                        }
                                      >
                                        <ExternalLink className="mr-2 h-4 w-4" />
                                        View on Twitter
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}

                <div className="mt-6 flex justify-center gap-3">
                  <Button
                    variant="outline"
                    className="rounded-full border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-white"
                    onClick={() => setCreatorTab("overview")}
                  >
                    Back to Overview
                  </Button>
                  <Button
                    className="rounded-full bg-blue-500 hover:bg-blue-600 text-white transition-all"
                    onClick={handleBrowseCampaigns}
                  >
                    <Search className="mr-2 h-4 w-4" />
                    Find More Opportunities
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </TabsContent>

          {/* BRAND ROLE CONTENT */}
          <TabsContent value="brand" className="mt-0">
            {/* Brand Quick Actions */}
            <div className="flex justify-end mb-6">
              <Button
                onClick={handleCreateCampaign}
                className="bg-blue-500 hover:bg-blue-600 text-white rounded-full"
              >
                <Plus className="mr-2 h-4 w-4" />
                New Campaign
              </Button>
            </div>

            {/* Brand Summary Cards */}
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {[...Array(4)].map((_, i) => (
                  <Card
                    key={i}
                    className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden"
                  >
                    <CardContent className="pt-6">
                      <div className="animate-pulse">
                        <div className="h-4 bg-neutral-700 rounded w-20 mb-2"></div>
                        <div className="h-8 bg-neutral-700 rounded w-16"></div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <Card className="bg-neutral-900 border border-neutral-800 rounded-xl shadow-lg overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-neutral-400 mb-1">
                          Active Campaigns
                        </p>
                        <p className="text-2xl font-bold text-white">
                          {activeCampaigns}
                        </p>
                      </div>
                      <div className="bg-blue-500/10 p-3 rounded-full">
                        <RefreshCcw className="h-5 w-5 text-blue-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-neutral-900 border border-neutral-800 rounded-xl shadow-lg overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-neutral-400 mb-1">
                          Total Budget
                        </p>
                        <p className="text-2xl font-bold text-white">
                          ${totalBudget.toLocaleString()}
                        </p>
                      </div>
                      <div className="bg-blue-500/10 p-3 rounded-full">
                        <CircleDollarSign className="h-5 w-5 text-blue-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-neutral-900 border border-neutral-800 rounded-xl shadow-lg overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-neutral-400 mb-1">
                          Budget Spent
                        </p>
                        <p className="text-2xl font-bold text-white">
                          ${totalSpent.toLocaleString()}
                        </p>
                      </div>
                      <div className="bg-green-500/10 p-3 rounded-full">
                        <CircleDollarSign className="h-5 w-5 text-green-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-neutral-900 border border-neutral-800 rounded-xl shadow-lg overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-neutral-400 mb-1">
                          Active Creators
                        </p>
                        <p className="text-2xl font-bold text-white">
                          {totalCreators}
                        </p>
                      </div>
                      <div className="bg-blue-500/10 p-3 rounded-full">
                        <Users className="h-5 w-5 text-blue-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Creator Summary for Brand */}
            <Card className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/20 rounded-xl mb-6">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="bg-purple-500/20 p-2 rounded-full">
                      <Rocket className="h-5 w-5 text-purple-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">
                        Your Creator Profile
                      </h3>
                      <p className="text-sm text-neutral-300">
                        ${creatorEarningsSummary.thisMonth} earned this month •{" "}
                        {userApplications!?.data.length} applications
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => setActiveRole("creator")}
                    className="border-purple-500/30 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20"
                  >
                    Switch to Creator
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Brand Sub-tabs */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl shadow-lg overflow-hidden">
              <Tabs
                value={brandTab}
                onValueChange={setBrandTab}
                className="w-full"
              >
                <div className="border-b border-neutral-800">
                  <TabsList className="flex w-full bg-neutral-900 p-0">
                    <TabsTrigger
                      value="overview"
                      className={cn(
                        "flex-1 py-4 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-500 data-[state=active]:bg-transparent data-[state=active]:text-white text-neutral-400",
                        brandTab === "overview" && "border-blue-500 text-white"
                      )}
                    >
                      Overview
                    </TabsTrigger>
                    <TabsTrigger
                      value="applications"
                      className={cn(
                        "flex-1 py-4 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-500 data-[state=active]:bg-transparent data-[state=active]:text-white text-neutral-400",
                        brandTab === "applications" &&
                          "border-blue-500 text-white"
                      )}
                    >
                      <div className="flex items-center">
                        Applications
                        {brandCampaignApplications!?.data.length > 0 && (
                          <Badge className="ml-2 bg-blue-500 text-white">
                            {brandCampaignApplications!?.data.length}
                          </Badge>
                        )}
                      </div>
                    </TabsTrigger>
                    <TabsTrigger
                      value="content"
                      className={cn(
                        "flex-1 py-4 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-500 data-[state=active]:bg-transparent data-[state=active]:text-white text-neutral-400",
                        brandTab === "content" && "border-blue-500 text-white"
                      )}
                    >
                      <div className="flex items-center">
                        Content Review
                        {pendingContent.length > 0 && (
                          <Badge className="ml-2 bg-blue-500 text-white">
                            {pendingContent.length}
                          </Badge>
                        )}
                      </div>
                    </TabsTrigger>
                    <TabsTrigger
                      value="analytics"
                      className={cn(
                        "flex-1 py-4 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-500 data-[state=active]:bg-transparent data-[state=active]:text-white text-neutral-400",
                        brandTab === "analytics" && "border-blue-500 text-white"
                      )}
                    >
                      Analytics
                    </TabsTrigger>
                  </TabsList>
                </div>

                {/* Brand Overview tab */}
                <TabsContent value="overview" className="p-6">
                  <h2 className="text-xl font-bold mb-6 flex items-center">
                    <Sparkles className="mr-2 h-5 w-5 text-blue-400" />
                    Your Campaigns
                  </h2>
                  <div className="grid gap-4">
                    {brandCampaigns?.data.map((campaign: Campaign) => (
                      <Card
                        key={campaign.id}
                        className="bg-neutral-800 border border-neutral-700 rounded-xl overflow-hidden hover:border-neutral-600 transition-all"
                      >
                        <CardContent className="p-6">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <h3 className="font-semibold text-white">
                                  {campaign.name}
                                </h3>
                                <Badge
                                  variant={
                                    campaign.status === "active"
                                      ? "default"
                                      : "secondary"
                                  }
                                  className={
                                    campaign.status === "active"
                                      ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                      : "bg-neutral-700 text-neutral-300"
                                  }
                                >
                                  {campaign.status}
                                </Badge>
                              </div>
                              <p className="text-sm text-neutral-400">
                                Created{" "}
                                {new Date(
                                  campaign.createdAt
                                ).toLocaleDateString()}
                              </p>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                              <div className="text-center">
                                <p className="text-sm text-neutral-400 mb-1">
                                  Budget
                                </p>
                                <p className="font-medium text-white">
                                  ${campaign.budget.toLocaleString()}
                                </p>
                              </div>
                              <div className="text-center">
                                <p className="text-sm text-neutral-400 mb-1">
                                  Spent
                                </p>
                                <p className="font-medium text-white">
                                  {/* TODO: need to fix budget */}$
                                  {(campaign.budget * 0.5).toLocaleString()}
                                </p>
                              </div>
                              <div className="text-center">
                                <p className="text-sm text-neutral-400 mb-1">
                                  Creators
                                </p>
                                <p className="font-medium text-white">
                                  {campaign.approvedCreatorCount}
                                </p>
                              </div>
                              <div className="text-center">
                                <p className="text-sm text-neutral-400 mb-1">
                                  Content
                                </p>
                                <p className="font-medium text-white">
                                  {campaign.contentCount}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 ml-auto">
                              <Button
                                variant="outline"
                                onClick={() =>
                                  router.push(`/campaigns/${campaign.id}`)
                                }
                                className="rounded-full border border-neutral-700 bg-transparent text-white hover:bg-neutral-700"
                              >
                                Details
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="rounded-full text-neutral-400 hover:text-white hover:bg-neutral-700"
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  className="bg-neutral-900 border border-neutral-800 text-white"
                                >
                                  <DropdownMenuItem className="hover:bg-neutral-800 cursor-pointer">
                                    Edit Campaign
                                  </DropdownMenuItem>
                                  <DropdownMenuItem className="hover:bg-neutral-800 cursor-pointer">
                                    Pause Campaign
                                  </DropdownMenuItem>
                                  <DropdownMenuItem className="text-red-400 hover:bg-neutral-800 cursor-pointer">
                                    End Campaign
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>

                {/* Brand Applications tab */}
                <TabsContent value="applications" className="p-6">
                  <h2 className="text-xl font-bold mb-6 flex items-center">
                    <Users className="mr-2 h-5 w-5 text-blue-400" />
                    Pending Applications
                  </h2>

                  {brandCampaignApplications!?.data.length === 0 ? (
                    <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-8 text-center">
                      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-neutral-700 mb-4">
                        <Users className="h-8 w-8 text-neutral-400" />
                      </div>
                      <p className="text-neutral-300 mb-2 font-medium">
                        No pending applications
                      </p>
                      <p className="text-sm text-neutral-400 max-w-md mx-auto">
                        When creators apply to your campaigns, they'll appear
                        here for your review.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-4">
                      {brandCampaignApplications!?.data.map(
                        (application: CampaignApplicationData) => (
                          <Card
                            key={application.id}
                            className="bg-neutral-800 border border-neutral-700 rounded-xl overflow-hidden hover:border-neutral-600 transition-all"
                          >
                            <CardContent className="p-6">
                              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                                <div className="flex items-center gap-3">
                                  <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 font-bold">
                                    {application.applicant.name.charAt(0)}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h3 className="font-semibold text-white">
                                        {application.applicant.name}
                                      </h3>
                                      <span className="text-sm text-neutral-400">
                                        {application.applicant.username}
                                      </span>
                                    </div>
                                    <p className="text-sm text-neutral-300 mt-1">
                                      {application.applicant.followerCount.toLocaleString()}{" "}
                                      followers • Applied{" "}
                                      {new Date(
                                        application.createdAt
                                      ).toLocaleDateString()}
                                    </p>
                                  </div>
                                </div>

                                <div className="text-sm bg-neutral-900 p-3 rounded-lg border border-neutral-700">
                                  <p className="mb-1">
                                    <span className="text-neutral-400">
                                      Campaign:{" "}
                                    </span>
                                    <span className="text-white">
                                      {
                                        brandCampaigns?.data.find(
                                          (c: Campaign) =>
                                            c.id === application.campaignId
                                        )?.name
                                      }
                                    </span>
                                  </p>
                                  <p className="flex items-center">
                                    <span className="text-neutral-400 mr-1">
                                      Previous Work:{" "}
                                    </span>
                                    <a
                                      href={application.mediaLinks[0]}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-blue-400 hover:text-blue-300 flex items-center gap-1"
                                    >
                                      View example{" "}
                                      <ArrowUpRight className="h-3 w-3" />
                                    </a>
                                  </p>
                                </div>

                                <div className="flex items-center gap-2 ml-auto">
                                  <Button
                                    variant="outline"
                                    onClick={() => {
                                      // Use empty string as fallback if teamId does not exist
                                      const teamId =
                                        (application.campaign as any)?.teamId ||
                                        "";
                                      if (!currentUserId) {
                                        alert(
                                          "Reviewer information missing. Please try again."
                                        );
                                        return;
                                      }
                                      if (
                                        confirm(
                                          "Are you sure you want to reject this application?"
                                        )
                                      ) {
                                        reviewApplicationMutation.mutate(
                                          {
                                            campaignId: application.campaign.id,
                                            applicationId: application.id,
                                            status: "rejected",
                                            rejectionReason:
                                              "Not a good fit for this campaign",
                                            teamId,
                                            reviewedBy: currentUserId,
                                          },
                                          {
                                            onSuccess: () => {
                                              // Force refresh of applications data
                                              refetch();
                                            },
                                          }
                                        );
                                      }
                                    }}
                                    disabled={
                                      reviewApplicationMutation.isPending
                                    }
                                    className="rounded-full border border-neutral-700 bg-transparent text-white hover:bg-neutral-700"
                                  >
                                    {reviewApplicationMutation.isPending ? (
                                      <RefreshCcw className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                      <X className="mr-2 h-4 w-4" />
                                    )}
                                    {reviewApplicationMutation.isPending
                                      ? "Processing..."
                                      : "Decline"}
                                  </Button>
                                  <Button
                                    onClick={() => {
                                      // Use empty string as fallback if teamId does not exist
                                      const teamId =
                                        (application.campaign as any)?.teamId ||
                                        "";
                                      if (!currentUserId) {
                                        alert(
                                          "Reviewer information missing. Please try again."
                                        );
                                        return;
                                      }
                                      reviewApplicationMutation.mutate(
                                        {
                                          campaignId: application.campaignId,
                                          applicationId: application.id,
                                          status: "approved",
                                          teamId,
                                          reviewedBy: currentUserId,
                                        },
                                        {
                                          onSuccess: () => {
                                            refetch();

                                            // This will refresh both applications and creators data
                                            // since they use the same hook with different filters
                                          },
                                        }
                                      );
                                    }}
                                    disabled={
                                      reviewApplicationMutation.isPending
                                    }
                                    className="rounded-full bg-blue-500 hover:bg-blue-600 text-white"
                                  >
                                    {reviewApplicationMutation.isPending ? (
                                      <RefreshCcw className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                      <Check className="mr-2 h-4 w-4" />
                                    )}
                                    {reviewApplicationMutation.isPending
                                      ? "Processing..."
                                      : "Approve"}
                                  </Button>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        )
                      )}
                    </div>
                  )}
                </TabsContent>

                {/* Brand Content Review tab */}
                <TabsContent value="content" className="p-6">
                  <h2 className="text-xl font-bold mb-6 flex items-center">
                    <AlertCircle className="mr-2 h-5 w-5 text-blue-400" />
                    Content Awaiting Review
                  </h2>

                  {pendingContent.length === 0 ? (
                    <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-8 text-center">
                      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-neutral-700 mb-4">
                        <AlertCircle className="h-8 w-8 text-neutral-400" />
                      </div>
                      <p className="text-neutral-300 mb-2 font-medium">
                        No content waiting for review
                      </p>
                      <p className="text-sm text-neutral-400 max-w-md mx-auto">
                        When creators submit content for your campaigns, it will
                        appear here for your approval.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-6">
                      {pendingContent.map((content) => (
                        <Card
                          key={content.id}
                          className="bg-neutral-800 border border-neutral-700 rounded-xl overflow-hidden hover:border-neutral-600 transition-all"
                        >
                          <CardContent className="p-6">
                            <div className="flex flex-col gap-6">
                              <div className="flex items-start gap-3">
                                <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 font-bold">
                                  {content.creatorName.charAt(0)}
                                </div>
                                <div className="flex-1">
                                  <div className="flex items-center flex-wrap gap-2">
                                    <h3 className="font-semibold text-white">
                                      {content.creatorName}
                                    </h3>
                                    <span className="text-sm text-neutral-400">
                                      {content.creatorHandle}
                                    </span>
                                    <Badge className="bg-blue-500/20 text-blue-300 border border-blue-500/30 ml-auto">
                                      {
                                        brandCampaigns?.data.find(
                                          (c: Campaign) =>
                                            c.id === content.campaignId
                                        )?.name
                                      }
                                    </Badge>
                                  </div>
                                  <p className="text-sm text-neutral-400 mt-1">
                                    Submitted{" "}
                                    {new Date(
                                      content.submittedAt
                                    ).toLocaleDateString()}
                                  </p>
                                </div>
                              </div>

                              <div className="border border-neutral-700 rounded-xl p-5 bg-neutral-900">
                                <p className="text-white">{content.content}</p>
                                {content.hasMedia && (
                                  <div className="mt-4 grid grid-cols-2 gap-3">
                                    <div className="aspect-video bg-neutral-800 rounded-lg flex items-center justify-center border border-neutral-700">
                                      <p className="text-sm text-neutral-400">
                                        Image Preview
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center justify-end gap-3 mt-2">
                                <Button
                                  variant="outline"
                                  onClick={() =>
                                    handleRejectContent(content.id)
                                  }
                                  className="rounded-full border border-neutral-700 bg-transparent text-white hover:bg-neutral-700"
                                >
                                  <X className="mr-2 h-4 w-4" />
                                  Reject
                                </Button>
                                <Button
                                  onClick={() =>
                                    handleApproveContent(content.id)
                                  }
                                  className="rounded-full bg-blue-500 hover:bg-blue-600 text-white"
                                >
                                  <Check className="mr-2 h-4 w-4" />
                                  Approve & Pay
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </TabsContent>

                {/* Brand Analytics tab */}
                <TabsContent value="analytics" className="p-6">
                  <h2 className="text-xl font-bold mb-6 flex items-center">
                    <LineChart className="mr-2 h-5 w-5 text-blue-400" />
                    Campaign Performance
                  </h2>

                  <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-8">
                    <div className="h-64 flex items-center justify-center">
                      <div className="text-center">
                        <LineChart className="h-12 w-12 text-neutral-500 mx-auto mb-4" />
                        <p className="text-neutral-300 mb-2 font-medium">
                          Analytics Dashboard
                        </p>
                        <p className="text-sm text-neutral-400 max-w-md">
                          Detailed metrics visualizations for engagement, ROI,
                          and creator performance will appear here.
                        </p>
                        <Button className="mt-4 rounded-full bg-blue-500 hover:bg-blue-600 text-white">
                          Set Up Analytics
                        </Button>
                      </div>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
