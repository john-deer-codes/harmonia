// File: app/dashboard/brand/page.tsx
"use client";

import { useState } from "react";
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
  AlertCircle,
  ArrowUpRight,
  Check,
  CircleDollarSign,
  LineChart,
  MoreHorizontal,
  Plus,
  RefreshCcw,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/utils/ts-merge";

// Mock data - would come from API
const campaigns = [
  {
    id: "1",
    name: "Summer Product Launch",
    status: "active",
    createdAt: "2025-06-01",
    budget: 2000,
    spent: 600,
    applicants: 15,
    approvedCreators: 4,
    pendingContent: 2,
    publishedContent: 3,
  },
  {
    id: "2",
    name: "Crypto Education Series",
    status: "active",
    createdAt: "2025-06-05",
    budget: 5000,
    spent: 1500,
    applicants: 28,
    approvedCreators: 6,
    pendingContent: 3,
    publishedContent: 7,
  },
  {
    id: "3",
    name: "Spring Collection",
    status: "completed",
    createdAt: "2025-03-15",
    budget: 3000,
    spent: 3000,
    applicants: 32,
    approvedCreators: 10,
    pendingContent: 0,
    publishedContent: 15,
  },
];

const pendingApplications = [
  {
    id: "app1",
    campaignId: "1",
    creatorName: "Alex Style",
    creatorHandle: "@alexstyle",
    creatorAvatar: "/creators/alex.jpg",
    followers: 15000,
    appliedAt: "2025-06-10",
    previousWork: "https://twitter.com/alexstyle/status/1234567890",
  },
  {
    id: "app2",
    campaignId: "1",
    creatorName: "Fashion Forward",
    creatorHandle: "@fashionforward",
    creatorAvatar: "/creators/fashion.jpg",
    followers: 22000,
    appliedAt: "2025-06-11",
    previousWork: "https://twitter.com/fashionforward/status/9876543210",
  },
];

const pendingContent = [
  {
    id: "content1",
    campaignId: "1",
    creatorName: "Maria Style",
    creatorHandle: "@mariastyle",
    creatorAvatar: "/creators/maria.jpg",
    content:
      "Just got my hands on the new summer collection from @FashionBrand and I'm obsessed! The fabrics are perfect for hot days and the designs are 🔥 #SummerStyle #FashionBrand",
    submittedAt: "2025-06-12",
    hasMedia: true,
  },
  {
    id: "content2",
    campaignId: "2",
    creatorName: "Crypto Chris",
    creatorHandle: "@cryptochris",
    creatorAvatar: "/creators/chris.jpg",
    content:
      "A thread on @BlockchainInc's new DeFi platform and how it's changing the game for decentralized finance. Let me break down how it works... #LearnDeFi #BlockchainInc",
    submittedAt: "2025-06-13",
    hasMedia: false,
  },
];

export default function BrandDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");

  // Calculate summary metrics
  const totalBudget = campaigns.reduce(
    (sum, campaign) => sum + campaign.budget,
    0
  );
  const totalSpent = campaigns.reduce(
    (sum, campaign) => sum + campaign.spent,
    0
  );
  const activeCampaigns = campaigns.filter((c) => c.status === "active").length;
  const totalCreators = campaigns.reduce(
    (sum, campaign) => sum + campaign.approvedCreators,
    0
  );

  const handleCreateCampaign = () => {
    router.push("/campaigns/create");
  };

  const handleApproveApplication = async (applicationId: string) => {
    // In a real app, this would call an API to approve the application
    console.log(`Approving application ${applicationId}`);
    // await fetch(`/api/applications/${applicationId}/approve`, { method: 'POST' });

    // Then refresh the data
  };

  const handleRejectApplication = async (applicationId: string) => {
    // In a real app, this would call an API to reject the application
    console.log(`Rejecting application ${applicationId}`);
    // await fetch(`/api/applications/${applicationId}/reject`, { method: 'POST' });

    // Then refresh the data
  };

  const handleApproveContent = async (contentId: string) => {
    // In a real app, this would call an API to approve the content
    // This would also trigger the smart contract to release the base payment
    console.log(`Approving content ${contentId}`);
    // await fetch(`/api/content/${contentId}/approve`, { method: 'POST' });

    // Then refresh the data
  };

  const handleRejectContent = async (contentId: string) => {
    // In a real app, this would call an API to reject the content
    console.log(`Rejecting content ${contentId}`);
    // await fetch(`/api/content/${contentId}/reject`, { method: 'POST' });

    // Then refresh the data
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto py-8 px-4 md:px-6">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-white">Brand Dashboard</h1>
          <Button
            onClick={handleCreateCampaign}
            className="bg-blue-500 hover:bg-blue-600 text-white rounded-full"
          >
            <Plus className="mr-2 h-4 w-4" />
            New Campaign
          </Button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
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
                  <p className="text-sm text-neutral-400 mb-1">Total Budget</p>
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
                  <p className="text-sm text-neutral-400 mb-1">Budget Spent</p>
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

        {/* Main content tabs */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl shadow-lg overflow-hidden mb-8">
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            <div className="border-b border-neutral-800">
              <TabsList className="flex w-full bg-neutral-900 p-0">
                <TabsTrigger
                  value="overview"
                  className={cn(
                    "flex-1 py-4 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-500 data-[state=active]:bg-transparent data-[state=active]:text-white text-neutral-400",
                    activeTab === "overview" && "border-blue-500 text-white"
                  )}
                >
                  Overview
                </TabsTrigger>
                <TabsTrigger
                  value="applications"
                  className={cn(
                    "flex-1 py-4 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-500 data-[state=active]:bg-transparent data-[state=active]:text-white text-neutral-400",
                    activeTab === "applications" && "border-blue-500 text-white"
                  )}
                >
                  <div className="flex items-center">
                    Applications
                    {pendingApplications.length > 0 && (
                      <Badge className="ml-2 bg-blue-500 text-white">
                        {pendingApplications.length}
                      </Badge>
                    )}
                  </div>
                </TabsTrigger>
                <TabsTrigger
                  value="content"
                  className={cn(
                    "flex-1 py-4 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-500 data-[state=active]:bg-transparent data-[state=active]:text-white text-neutral-400",
                    activeTab === "content" && "border-blue-500 text-white"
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
                    activeTab === "analytics" && "border-blue-500 text-white"
                  )}
                >
                  Analytics
                </TabsTrigger>
              </TabsList>
            </div>

            {/* Overview tab */}
            <TabsContent value="overview" className="p-6">
              <h2 className="text-xl font-bold mb-6 flex items-center">
                <Sparkles className="mr-2 h-5 w-5 text-blue-400" />
                Your Campaigns
              </h2>
              <div className="grid gap-4">
                {campaigns.map((campaign) => (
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
                            {new Date(campaign.createdAt).toLocaleDateString()}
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
                              ${campaign.spent.toLocaleString()}
                            </p>
                          </div>
                          <div className="text-center">
                            <p className="text-sm text-neutral-400 mb-1">
                              Creators
                            </p>
                            <p className="font-medium text-white">
                              {campaign.approvedCreators}
                            </p>
                          </div>
                          <div className="text-center">
                            <p className="text-sm text-neutral-400 mb-1">
                              Content
                            </p>
                            <p className="font-medium text-white">
                              {campaign.publishedContent}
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

            {/* Applications tab */}
            <TabsContent value="applications" className="p-6">
              <h2 className="text-xl font-bold mb-6 flex items-center">
                <Users className="mr-2 h-5 w-5 text-blue-400" />
                Pending Applications
              </h2>

              {pendingApplications.length === 0 ? (
                <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-8 text-center">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-neutral-700 mb-4">
                    <Users className="h-8 w-8 text-neutral-400" />
                  </div>
                  <p className="text-neutral-300 mb-2 font-medium">
                    No pending applications
                  </p>
                  <p className="text-sm text-neutral-400 max-w-md mx-auto">
                    When creators apply to your campaigns, they'll appear here
                    for your review.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4">
                  {pendingApplications.map((application) => (
                    <Card
                      key={application.id}
                      className="bg-neutral-800 border border-neutral-700 rounded-xl overflow-hidden hover:border-neutral-600 transition-all"
                    >
                      <CardContent className="p-6">
                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                          <div className="flex items-center gap-3">
                            <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 font-bold">
                              {application.creatorName.charAt(0)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold text-white">
                                  {application.creatorName}
                                </h3>
                                <span className="text-sm text-neutral-400">
                                  {application.creatorHandle}
                                </span>
                              </div>
                              <p className="text-sm text-neutral-300 mt-1">
                                {application.followers.toLocaleString()}{" "}
                                followers • Applied{" "}
                                {new Date(
                                  application.appliedAt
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
                                  campaigns.find(
                                    (c) => c.id === application.campaignId
                                  )?.name
                                }
                              </span>
                            </p>
                            <p className="flex items-center">
                              <span className="text-neutral-400 mr-1">
                                Previous Work:{" "}
                              </span>
                              <a
                                href={application.previousWork}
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
                              onClick={() =>
                                handleRejectApplication(application.id)
                              }
                              className="rounded-full border border-neutral-700 bg-transparent text-white hover:bg-neutral-700"
                            >
                              <X className="mr-2 h-4 w-4" />
                              Decline
                            </Button>
                            <Button
                              onClick={() =>
                                handleApproveApplication(application.id)
                              }
                              className="rounded-full bg-blue-500 hover:bg-blue-600 text-white"
                            >
                              <Check className="mr-2 h-4 w-4" />
                              Approve
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Content Review tab */}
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
                                    campaigns.find(
                                      (c) => c.id === content.campaignId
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
                              onClick={() => handleRejectContent(content.id)}
                              className="rounded-full border border-neutral-700 bg-transparent text-white hover:bg-neutral-700"
                            >
                              <X className="mr-2 h-4 w-4" />
                              Reject
                            </Button>
                            <Button
                              onClick={() => handleApproveContent(content.id)}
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

            {/* Analytics tab */}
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
                      Detailed metrics visualizations for engagement, ROI, and
                      creator performance will appear here.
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
      </div>
    </div>
  );
}
