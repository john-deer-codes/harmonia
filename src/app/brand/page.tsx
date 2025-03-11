// File: app/dashboard/brand/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
// Note: Avatar component would need to be created
// import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ArrowUpRight,
  Check,
  CircleDollarSign,
  MoreHorizontal,
  Plus,
  RefreshCcw,
  Users,
  X,
} from "lucide-react";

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
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Brand Dashboard</h1>
        <Button onClick={handleCreateCampaign}>
          <Plus className="mr-2 h-4 w-4" />
          New Campaign
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  Active Campaigns
                </p>
                <p className="text-2xl font-bold">{activeCampaigns}</p>
              </div>
              <div className="bg-primary/10 p-2 rounded-full">
                <RefreshCcw className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Budget</p>
                <p className="text-2xl font-bold">
                  ${totalBudget.toLocaleString()}
                </p>
              </div>
              <div className="bg-primary/10 p-2 rounded-full">
                <CircleDollarSign className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Budget Spent</p>
                <p className="text-2xl font-bold">
                  ${totalSpent.toLocaleString()}
                </p>
              </div>
              <div className="bg-green-100 p-2 rounded-full">
                <CircleDollarSign className="h-5 w-5 text-green-500" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Creators</p>
                <p className="text-2xl font-bold">{totalCreators}</p>
              </div>
              <div className="bg-primary/10 p-2 rounded-full">
                <Users className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main content tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="applications">
            Applications
            {pendingApplications.length > 0 && (
              <Badge variant="destructive" className="ml-2">
                {pendingApplications.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="content">
            Content Review
            {pendingContent.length > 0 && (
              <Badge variant="destructive" className="ml-2">
                {pendingContent.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        {/* Overview tab */}
        <TabsContent value="overview" className="mt-6">
          <h2 className="text-xl font-bold mb-4">Your Campaigns</h2>
          <div className="grid gap-4">
            {campaigns.map((campaign) => (
              <Card key={campaign.id}>
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold">{campaign.name}</h3>
                        <Badge
                          variant={
                            campaign.status === "active"
                              ? "default"
                              : "secondary"
                          }
                        >
                          {campaign.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Created{" "}
                        {new Date(campaign.createdAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex gap-4 md:gap-8">
                      <div className="text-center">
                        <p className="text-sm text-muted-foreground">Budget</p>
                        <p className="font-medium">
                          ${campaign.budget.toLocaleString()}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-sm text-muted-foreground">Spent</p>
                        <p className="font-medium">
                          ${campaign.spent.toLocaleString()}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-sm text-muted-foreground">
                          Creators
                        </p>
                        <p className="font-medium">
                          {campaign.approvedCreators}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-sm text-muted-foreground">Content</p>
                        <p className="font-medium">
                          {campaign.publishedContent}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        onClick={() => router.push(`/campaigns/${campaign.id}`)}
                      >
                        Details
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>Edit Campaign</DropdownMenuItem>
                          <DropdownMenuItem>Pause Campaign</DropdownMenuItem>
                          <DropdownMenuItem className="text-red-500">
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
        <TabsContent value="applications" className="mt-6">
          <h2 className="text-xl font-bold mb-4">Pending Applications</h2>

          {pendingApplications.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center p-6">
                <p className="text-muted-foreground mb-2">
                  No pending applications
                </p>
                <p className="text-sm text-center max-w-md">
                  When creators apply to your campaigns, they'll appear here for
                  your review.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {pendingApplications.map((application) => (
                <Card key={application.id}>
                  <CardContent className="p-6">
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="font-semibold text-primary">
                            {application.creatorName.charAt(0)}
                          </span>
                        </div>
                        <div>
                          <div className="flex items-center gap-1">
                            <h3 className="font-semibold">
                              {application.creatorName}
                            </h3>
                            <span className="text-sm text-muted-foreground">
                              {application.creatorHandle}
                            </span>
                          </div>
                          <p className="text-sm">
                            {application.followers.toLocaleString()} followers •
                            Applied{" "}
                            {new Date(
                              application.appliedAt
                            ).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <div className="text-sm">
                        <p>
                          <span className="text-muted-foreground">
                            Campaign:{" "}
                          </span>
                          {
                            campaigns.find(
                              (c) => c.id === application.campaignId
                            )?.name
                          }
                        </p>
                        <p>
                          <span className="text-muted-foreground">
                            Previous Work:{" "}
                          </span>
                          <a
                            href={application.previousWork}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-500 hover:underline flex items-center gap-1"
                          >
                            View example <ArrowUpRight className="h-3 w-3" />
                          </a>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 ml-auto">
                        <Button
                          variant="outline"
                          onClick={() =>
                            handleRejectApplication(application.id)
                          }
                        >
                          <X className="mr-2 h-4 w-4" />
                          Decline
                        </Button>
                        <Button
                          onClick={() =>
                            handleApproveApplication(application.id)
                          }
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
        <TabsContent value="content" className="mt-6">
          <h2 className="text-xl font-bold mb-4">Content Awaiting Review</h2>

          {pendingContent.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center p-6">
                <p className="text-muted-foreground mb-2">
                  No content waiting for review
                </p>
                <p className="text-sm text-center max-w-md">
                  When creators submit content for your campaigns, it will
                  appear here for your approval.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {pendingContent.map((content) => (
                <Card key={content.id}>
                  <CardContent className="p-6">
                    <div className="flex flex-col gap-4">
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="font-semibold text-primary">
                            {content.creatorName.charAt(0)}
                          </span>
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-1">
                            <h3 className="font-semibold">
                              {content.creatorName}
                            </h3>
                            <span className="text-sm text-muted-foreground">
                              {content.creatorHandle}
                            </span>
                          </div>
                          <p className="text-sm">
                            <span className="text-muted-foreground">
                              Campaign:{" "}
                            </span>
                            {
                              campaigns.find((c) => c.id === content.campaignId)
                                ?.name
                            }
                          </p>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Submitted{" "}
                          {new Date(content.submittedAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="border rounded-lg p-4 bg-muted/30">
                        <p>{content.content}</p>
                        {content.hasMedia && (
                          <div className="mt-2 grid grid-cols-2 gap-2">
                            <div className="aspect-video bg-muted rounded-md flex items-center justify-center">
                              <p className="text-sm text-muted-foreground">
                                Image Preview
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          onClick={() => handleRejectContent(content.id)}
                        >
                          <X className="mr-2 h-4 w-4" />
                          Reject
                        </Button>
                        <Button
                          onClick={() => handleApproveContent(content.id)}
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
        <TabsContent value="analytics" className="mt-6">
          <h2 className="text-xl font-bold mb-4">Campaign Performance</h2>
          <Card>
            <CardContent className="p-6">
              <p className="text-center text-muted-foreground">
                Analytics visualization would go here, showing engagement, ROI,
                and other metrics
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
