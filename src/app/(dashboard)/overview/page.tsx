// File: app/dashboard/creator/page.tsx
"use client";
import dynamic from "next/dynamic";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
} from "lucide-react";

// Mock data - would come from API
const earningsSummary = {
  thisMonth: 1580,
  lastMonth: 1200,
  pending: 400,
  lifetimeEarnings: 5600,
};

const appliedCampaigns = [
  {
    id: "app1",
    campaignId: "1",
    campaignName: "Summer Product Launch",
    brandName: "Fashion Brand",
    brandLogo: "https://avatar.iran.liara.run/public",
    appliedAt: "2025-06-10",
    status: "approved", // applied, approved, rejected
    baseFee: 200,
    bonusFee: 100,
  },
  {
    id: "app2",
    campaignId: "2",
    campaignName: "Crypto Education Series",
    brandName: "BlockChain Inc",
    brandLogo: "https://avatar.iran.liara.run/public",
    appliedAt: "2025-06-11",
    status: "applied", // applied, approved, rejected
    baseFee: 500,
    bonusFee: 250,
  },
  {
    id: "app3",
    campaignId: "3",
    campaignName: "Fitness Challenge",
    brandName: "FitLife",
    brandLogo: "https://avatar.iran.liara.run/public",
    appliedAt: "2025-06-05",
    status: "rejected", // applied, approved, rejected
    baseFee: 300,
    bonusFee: 150,
    rejectionReason: "Looking for creators with more fitness-focused content",
  },
];

const createdContent = [
  {
    id: "content1",
    campaignId: "1",
    campaignName: "Summer Product Launch",
    brandName: "Fashion Brand",
    brandLogo: "https://avatar.iran.liara.run/public",
    content:
      "Just got my hands on the new summer collection from @FashionBrand and I'm obsessed! The fabrics are perfect for hot days and the designs are 🔥 #SummerStyle #FashionBrand",
    submittedAt: "2025-06-12",
    status: "approved", // draft, pending, approved, rejected
    publishedAt: "2025-06-13",
    hasMedia: true,
    stats: {
      likes: 348,
      retweets: 52,
      replies: 24,
      engagement: 424,
    },
    payments: {
      basePaid: true,
      bonusPaid: false,
      bonusProgress: 85, // percentage towards bonus goal
    },
  },
  {
    id: "content2",
    campaignId: "1",
    campaignName: "Summer Product Launch",
    brandName: "Fashion Brand",
    brandLogo: "https://avatar.iran.liara.run/public",
    content:
      "Beach day essentials from @FashionBrand's summer collection! Their new linen shirts are perfect for staying cool while looking hot 😎 #SummerStyle #FashionBrand",
    submittedAt: "2025-06-18",
    status: "pending", // draft, pending, approved, rejected
    hasMedia: true,
  },
];

export default function CreatorDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");

  const handleBrowseCampaigns = () => {
    router.push("/campaigns/marketplace");
  };

  const handleEditContent = (contentId: string) => {
    // In a real app, navigate to the content editor for this piece
    router.push(`/content/${contentId}/edit`);
  };

  const handleViewContent = (contentId: string) => {
    // In a real app, navigate to the content details/preview page
    router.push(`/content/${contentId}`);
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
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white">Creator Dashboard</h1>
            <p className="text-neutral-400 mt-1">
              Real-time monitoring and system status
            </p>
          </div>
          <div className="flex gap-2 md:gap-4 w-full sm:w-auto">
            <Button
              variant="outline"
              onClick={() => router.push("/content/compose/twitter")}
              className="gap-2 text-xs sm:text-sm flex-1 sm:flex-initial justify-center border-neutral-700 bg-black text-neutral-300 hover:bg-neutral-900 hover:text-white focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black"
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
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-md hover:shadow-lg transition-all">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-neutral-400">This Month</p>
                  <p className="text-2xl font-bold text-white">
                    ${earningsSummary.thisMonth}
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
                    ${earningsSummary.lastMonth}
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
                  <p className="text-sm text-neutral-400">Pending Earnings</p>
                  <p className="text-2xl font-bold text-white">
                    ${earningsSummary.pending}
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
                  <p className="text-sm text-neutral-400">Lifetime Earnings</p>
                  <p className="text-2xl font-bold text-white">
                    ${earningsSummary.lifetimeEarnings}
                  </p>
                </div>
                <div className="bg-green-500/20 p-2 rounded-full">
                  <TrendingUp className="h-5 w-5 text-green-400" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main content tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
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

          {/* Overview tab */}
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
                    onClick={() => setActiveTab("applications")}
                  >
                    View all
                    <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>

                {appliedCampaigns.length === 0 ? (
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
                    {appliedCampaigns.slice(0, 2).map((application) => {
                      const status = getStatusBadge(application.status);

                      return (
                        <Card
                          key={application.id}
                          className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden hover:border-neutral-700 transition-all"
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start gap-3">
                              {application.brandLogo ? (
                                <div className="h-12 w-12 rounded-full bg-neutral-800 flex items-center justify-center overflow-hidden border border-neutral-700">
                                  <img
                                    src={application.brandLogo}
                                    alt={application.brandName}
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              ) : (
                                <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                  <span className="font-semibold text-blue-400">
                                    {application.brandName.charAt(0)}
                                  </span>
                                </div>
                              )}

                              <div className="flex-1">
                                <div className="flex justify-between items-start">
                                  <div>
                                    <h3 className="font-semibold text-white">
                                      {application.campaignName}
                                    </h3>
                                    <p className="text-sm text-neutral-400">
                                      {application.brandName}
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
                                      application.appliedAt
                                    ).toLocaleDateString()}
                                  </div>
                                  <div className="text-sm font-medium text-blue-400">
                                    <CircleDollarSign className="inline-block mr-1 h-3 w-3" />
                                    $
                                    {application.baseFee + application.bonusFee}{" "}
                                    max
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
                                      `/campaigns/${application.campaignId}/create`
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
                    onClick={() => setActiveTab("content")}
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
                        Apply to campaigns and start creating content to earn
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
                                              {content.stats.likes}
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
                                              {content.stats.retweets}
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
                                              {content.stats.replies}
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
                                              {content.stats.engagement}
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

          {/* Applications tab */}
          <TabsContent value="applications" className="mt-6">
            <h2 className="text-xl font-bold text-white mb-4">
              All Applications
            </h2>

            {appliedCampaigns.length === 0 ? (
              <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden">
                <CardContent className="flex flex-col items-center justify-center p-8">
                  <p className="text-neutral-400 mb-3">No applications yet</p>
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
                {appliedCampaigns.map((application) => {
                  const status = getStatusBadge(application.status);

                  return (
                    <Card
                      key={application.id}
                      className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden hover:border-neutral-700 transition-all"
                    >
                      <CardContent className="p-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="flex items-start gap-3">
                            {application.brandLogo ? (
                              <div className="h-12 w-12 rounded-full bg-neutral-800 flex items-center justify-center overflow-hidden border border-neutral-700">
                                <img
                                  src={application.brandLogo}
                                  alt={application.brandName}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            ) : (
                              <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                <span className="font-semibold text-blue-400">
                                  {application.brandName.charAt(0)}
                                </span>
                              </div>
                            )}

                            <div>
                              <h3 className="font-semibold text-white">
                                {application.campaignName}
                              </h3>
                              <p className="text-sm text-neutral-400">
                                {application.brandName}
                              </p>
                              <p className="text-sm mt-1">
                                <span className="text-neutral-400">
                                  <Calendar className="inline-block mr-1 h-3 w-3" />
                                  Applied:
                                </span>{" "}
                                {new Date(
                                  application.appliedAt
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
                                ${application.baseFee}
                              </p>
                            </div>
                            <div className="text-center bg-neutral-800 px-3 py-2 rounded-lg">
                              <p className="text-sm text-neutral-400">
                                Potential Bonus
                              </p>
                              <p className="font-medium text-white">
                                ${application.bonusFee}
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
                })}
              </div>
            )}

            <div className="mt-6 flex justify-center gap-3">
              <Button
                variant="outline"
                className="rounded-full border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-white"
                onClick={() => setActiveTab("overview")}
              >
                Back to Overview
              </Button>
              <Button
                className="rounded-full bg-blue-500 hover:bg-blue-600 text-white transition-all"
                onClick={handleBrowseCampaigns}
              >
                <Search className="mr-2 h-4 w-4" />
                Browse More Campaigns
                {/* Content tab continued from previous artifact */}
              </Button>
            </div>
          </TabsContent>

          {/* Content tab */}
          <TabsContent value="content" className="mt-6">
            <h2 className="text-xl font-bold text-white mb-4">My Content</h2>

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
                onClick={() => setActiveTab("overview")}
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
      </div>
    </div>
  );
}
