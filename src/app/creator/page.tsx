// File: app/dashboard/creator/page.tsx
"use client";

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
  ThumbsUp,
  TrendingUp,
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
    brandLogo: "/brands/fashion-brand.png",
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
    brandLogo: "/brands/blockchain-inc.png",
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
    brandLogo: "/brands/fitlife.png",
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
    brandLogo: "/brands/fashion-brand.png",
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
    brandLogo: "/brands/fashion-brand.png",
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

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Creator Dashboard</h1>
        <Button onClick={handleBrowseCampaigns}>
          <Search className="mr-2 h-4 w-4" />
          Browse Campaigns
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">This Month</p>
                <p className="text-2xl font-bold">
                  ${earningsSummary.thisMonth}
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
                <p className="text-sm text-muted-foreground">Last Month</p>
                <p className="text-2xl font-bold">
                  ${earningsSummary.lastMonth}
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
                <p className="text-sm text-muted-foreground">
                  Pending Earnings
                </p>
                <p className="text-2xl font-bold">${earningsSummary.pending}</p>
              </div>
              <div className="bg-amber-100 p-2 rounded-full">
                <CircleDollarSign className="h-5 w-5 text-amber-500" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  Lifetime Earnings
                </p>
                <p className="text-2xl font-bold">
                  ${earningsSummary.lifetimeEarnings}
                </p>
              </div>
              <div className="bg-green-100 p-2 rounded-full">
                <TrendingUp className="h-5 w-5 text-green-500" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main content tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="applications">My Applications</TabsTrigger>
          <TabsTrigger value="content">My Content</TabsTrigger>
        </TabsList>

        {/* Overview tab */}
        <TabsContent value="overview" className="mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h2 className="text-xl font-bold mb-4">Recent Applications</h2>

              {appliedCampaigns.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center p-6">
                    <p className="text-muted-foreground mb-2">
                      No applications yet
                    </p>
                    <Button onClick={handleBrowseCampaigns}>
                      Browse Campaigns
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {appliedCampaigns.slice(0, 2).map((application) => (
                    <Card key={application.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          {application.brandLogo ? (
                            <img
                              src={application.brandLogo}
                              alt={application.brandName}
                              className="h-10 w-10 rounded-full"
                            />
                          ) : (
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <span className="font-semibold text-primary">
                                {application.brandName.charAt(0)}
                              </span>
                            </div>
                          )}

                          <div className="flex-1">
                            <div className="flex justify-between items-start">
                              <div>
                                <h3 className="font-semibold">
                                  {application.campaignName}
                                </h3>
                                <p className="text-sm text-muted-foreground">
                                  {application.brandName}
                                </p>
                              </div>
                              <Badge
                                variant={
                                  application.status === "approved"
                                    ? "default"
                                    : application.status === "applied"
                                      ? "outline"
                                      : "destructive"
                                }
                              >
                                {application.status === "approved"
                                  ? "Approved"
                                  : application.status === "applied"
                                    ? "Under Review"
                                    : "Rejected"}
                              </Badge>
                            </div>
                            <div className="mt-2 flex justify-between items-center">
                              <div className="text-sm">
                                <span className="text-muted-foreground">
                                  Applied:
                                </span>{" "}
                                {new Date(
                                  application.appliedAt
                                ).toLocaleDateString()}
                              </div>
                              <div className="text-sm font-medium">
                                ${application.baseFee + application.bonusFee}{" "}
                                max
                              </div>
                            </div>
                          </div>
                        </div>

                        {application.status === "rejected" &&
                          application.rejectionReason && (
                            <div className="mt-2 text-sm p-2 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/20 rounded text-red-600 dark:text-red-300">
                              Reason: {application.rejectionReason}
                            </div>
                          )}

                        {application.status === "approved" && (
                          <div className="mt-3 flex justify-end">
                            <Button
                              size="sm"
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
                  ))}

                  {appliedCampaigns.length > 2 && (
                    <div className="text-center">
                      <Button
                        variant="link"
                        onClick={() => setActiveTab("applications")}
                      >
                        View all {appliedCampaigns.length} applications
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <h2 className="text-xl font-bold mb-4">Recent Content</h2>

              {createdContent.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center p-6">
                    <p className="text-muted-foreground mb-2">
                      No content created yet
                    </p>
                    <p className="text-sm text-center mb-4">
                      Apply to campaigns and start creating content to earn
                    </p>
                    <Button onClick={handleBrowseCampaigns}>
                      Browse Campaigns
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {createdContent.slice(0, 2).map((content) => (
                    <Card key={content.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="font-semibold text-primary">
                              {content.brandName.charAt(0)}
                            </span>
                          </div>

                          <div className="flex-1">
                            <div className="flex justify-between items-start">
                              <div>
                                <h3 className="font-semibold">
                                  {content.campaignName}
                                </h3>
                                <p className="text-sm text-muted-foreground">
                                  {content.brandName}
                                </p>
                              </div>
                              <Badge
                                variant={
                                  content.status === "approved"
                                    ? "default"
                                    : content.status === "pending"
                                      ? "outline"
                                      : content.status === "rejected"
                                        ? "destructive"
                                        : "secondary"
                                }
                              >
                                {content.status === "approved"
                                  ? "Approved"
                                  : content.status === "pending"
                                    ? "Under Review"
                                    : content.status === "rejected"
                                      ? "Rejected"
                                      : "Draft"}
                              </Badge>
                            </div>

                            <p className="mt-2 text-sm line-clamp-2">
                              {content.content}
                            </p>

                            {content.status === "approved" &&
                              content.payments && (
                                <div className="mt-3">
                                  <div className="flex justify-between text-sm mb-1">
                                    <span className="text-muted-foreground">
                                      Progress towards bonus:
                                    </span>
                                    <span className="font-medium">
                                      {content.payments.bonusProgress}%
                                    </span>
                                  </div>
                                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-primary"
                                      style={{
                                        width: `${content.payments.bonusProgress}%`,
                                      }}
                                    ></div>
                                  </div>

                                  <div className="mt-3 grid grid-cols-4 gap-2 text-center text-sm">
                                    <div>
                                      <p className="font-medium">
                                        {content.stats.likes}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        Likes
                                      </p>
                                    </div>
                                    <div>
                                      <p className="font-medium">
                                        {content.stats.retweets}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        Retweets
                                      </p>
                                    </div>
                                    <div>
                                      <p className="font-medium">
                                        {content.stats.replies}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        Replies
                                      </p>
                                    </div>
                                    <div>
                                      <p className="font-medium">
                                        {content.stats.engagement}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        Total
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              )}

                            {content.status === "pending" && (
                              <div className="mt-3 flex justify-end space-x-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleViewContent(content.id)}
                                >
                                  <Eye className="mr-2 h-4 w-4" />
                                  View
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => handleEditContent(content.id)}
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
                  ))}

                  {createdContent.length > 2 && (
                    <div className="text-center">
                      <Button
                        variant="link"
                        onClick={() => setActiveTab("content")}
                      >
                        View all {createdContent.length} content pieces
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Applications tab */}
        <TabsContent value="applications" className="mt-6">
          <h2 className="text-xl font-bold mb-4">All Applications</h2>

          {appliedCampaigns.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center p-6">
                <p className="text-muted-foreground mb-2">
                  No applications yet
                </p>
                <Button onClick={handleBrowseCampaigns}>
                  Browse Campaigns
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {appliedCampaigns.map((application) => (
                <Card key={application.id}>
                  <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        {application.brandLogo ? (
                          <img
                            src={application.brandLogo}
                            alt={application.brandName}
                            className="h-10 w-10 rounded-full"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="font-semibold text-primary">
                              {application.brandName.charAt(0)}
                            </span>
                          </div>
                        )}

                        <div>
                          <h3 className="font-semibold">
                            {application.campaignName}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {application.brandName}
                          </p>
                          <p className="text-sm">
                            <span className="text-muted-foreground">
                              Applied:
                            </span>{" "}
                            {new Date(
                              application.appliedAt
                            ).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground">
                            Base Fee
                          </p>
                          <p className="font-medium">${application.baseFee}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground">
                            Potential Bonus
                          </p>
                          <p className="font-medium">${application.bonusFee}</p>
                        </div>
                        <Badge
                          variant={
                            application.status === "approved"
                              ? "default"
                              : application.status === "applied"
                                ? "outline"
                                : "destructive"
                          }
                          className="ml-2"
                        >
                          {application.status === "approved"
                            ? "Approved"
                            : application.status === "applied"
                              ? "Under Review"
                              : "Rejected"}
                        </Badge>
                      </div>

                      {application.status === "approved" && (
                        <Button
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
                        <div className="mt-3 text-sm p-3 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/20 rounded text-red-600 dark:text-red-300">
                          <strong>Rejection reason:</strong>{" "}
                          {application.rejectionReason}
                        </div>
                      )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <Button
              variant="outline"
              className="mr-2"
              onClick={() => setActiveTab("overview")}
            >
              Back to Overview
            </Button>
            <Button onClick={handleBrowseCampaigns}>
              <Search className="mr-2 h-4 w-4" />
              Browse More Campaigns
            </Button>
          </div>
        </TabsContent>

        {/* Content tab */}
        <TabsContent value="content" className="mt-6">
          <h2 className="text-xl font-bold mb-4">My Content</h2>

          {createdContent.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center p-6">
                <p className="text-muted-foreground mb-2">
                  No content created yet
                </p>
                <Button onClick={handleBrowseCampaigns}>
                  Browse Campaigns
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {createdContent.map((content) => (
                <Card key={content.id}>
                  <CardContent className="p-4">
                    <div className="flex flex-col gap-4">
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="font-semibold text-primary">
                            {content.brandName.charAt(0)}
                          </span>
                        </div>

                        <div className="flex-1">
                          <div className="flex justify-between items-start">
                            <div>
                              <h3 className="font-semibold">
                                {content.campaignName}
                              </h3>
                              <p className="text-sm text-muted-foreground">
                                {content.brandName}
                              </p>
                              <p className="text-sm">
                                <span className="text-muted-foreground">
                                  Submitted:{" "}
                                </span>
                                {new Date(
                                  content.submittedAt
                                ).toLocaleDateString()}
                                {content.publishedAt && (
                                  <span>
                                    {" • "}
                                    <span className="text-muted-foreground">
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
                              variant={
                                content.status === "approved"
                                  ? "default"
                                  : content.status === "pending"
                                    ? "outline"
                                    : content.status === "rejected"
                                      ? "destructive"
                                      : "secondary"
                              }
                            >
                              {content.status === "approved"
                                ? "Published"
                                : content.status === "pending"
                                  ? "Under Review"
                                  : content.status === "rejected"
                                    ? "Rejected"
                                    : "Draft"}
                            </Badge>
                          </div>

                          <div className="mt-3 p-3 border rounded-lg bg-muted/20">
                            <p>{content.content}</p>
                            {content.hasMedia && (
                              <div className="grid grid-cols-2 gap-2 mt-2">
                                <div className="bg-slate-200 dark:bg-slate-800 rounded-md h-20 flex items-center justify-center">
                                  <p className="text-xs text-muted-foreground">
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
                              <div className="mt-4 border-t pt-4">
                                <div className="flex justify-between items-center mb-2">
                                  <h4 className="font-medium">
                                    Payment Status
                                  </h4>
                                  <div>
                                    <span className="text-sm mr-2">
                                      {content.payments.basePaid ? (
                                        <span className="text-green-600 dark:text-green-400">
                                          Base payment received
                                        </span>
                                      ) : (
                                        <span className="text-amber-600 dark:text-amber-400">
                                          Base payment pending
                                        </span>
                                      )}
                                    </span>

                                    <span className="text-sm">
                                      {content.payments.bonusPaid ? (
                                        <span className="text-green-600 dark:text-green-400">
                                          Bonus payment received
                                        </span>
                                      ) : (
                                        <span className="text-muted-foreground">
                                          Bonus payment in progress
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex justify-between text-sm mb-1">
                                  <span className="text-muted-foreground">
                                    Progress towards bonus:
                                  </span>
                                  <span className="font-medium">
                                    {content.payments.bonusProgress}%
                                  </span>
                                </div>

                                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-primary"
                                    style={{
                                      width: `${content.payments.bonusProgress}%`,
                                    }}
                                  ></div>
                                </div>

                                <div className="grid grid-cols-4 gap-2 text-center mt-4">
                                  <div className="border rounded-lg p-2">
                                    <p className="text-2xl font-bold">
                                      {content.stats.likes}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      Likes
                                    </p>
                                  </div>
                                  <div className="border rounded-lg p-2">
                                    <p className="text-2xl font-bold">
                                      {content.stats.retweets}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      Retweets
                                    </p>
                                  </div>
                                  <div className="border rounded-lg p-2">
                                    <p className="text-2xl font-bold">
                                      {content.stats.replies}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      Replies
                                    </p>
                                  </div>
                                  <div className="border rounded-lg p-2 bg-muted/20">
                                    <p className="text-2xl font-bold">
                                      {content.stats.engagement}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      Total Engagement
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}

                          {/* Actions based on status */}
                          {content.status === "pending" && (
                            <div className="mt-4 flex justify-end space-x-2">
                              <Button
                                variant="outline"
                                onClick={() => handleViewContent(content.id)}
                              >
                                <Eye className="mr-2 h-4 w-4" />
                                View
                              </Button>
                              <Button
                                onClick={() => handleEditContent(content.id)}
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
              ))}
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <Button
              variant="outline"
              className="mr-2"
              onClick={() => setActiveTab("overview")}
            >
              Back to Overview
            </Button>
            <Button onClick={handleBrowseCampaigns}>
              <Search className="mr-2 h-4 w-4" />
              Find More Opportunities
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
