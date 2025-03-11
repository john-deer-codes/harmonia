// File: app/campaigns/[id]/page.tsx
"use client";

import { useState } from "react";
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
  ExternalLink,
  FileText,
  Info,
  MessageSquare,
  Share2,
  Users,
} from "lucide-react";

// Mock data - would come from API based on the campaign ID
const campaignDetails = {
  id: "1",
  name: "Summer Product Launch",
  description: "Promote our new summer collection with lifestyle content.",
  brandName: "Fashion Brand",
  brandLogo: "/brands/fashion-brand.png",
  brandVerified: true,
  status: "active", // draft, active, paused, completed
  type: "open", // open or approval
  createdAt: "2025-06-01",
  deadline: "2025-07-15",
  budget: {
    total: 2000,
    spent: 600,
    remaining: 1400,
  },
  payments: {
    baseFee: 200,
    bonusFee: 100,
    bonusMetric: "engagement",
    bonusThreshold: 500,
  },
  guidelines:
    "Show our products in outdoor summer settings. Include product link in your bio. Use hashtags #SummerStyle #FashionBrand.",
  requirements: [
    "Minimum 5,000 followers",
    "Previous fashion content",
    "High-quality images",
  ],
  stats: {
    applicants: 15,
    approvedCreators: 4,
    pendingContent: 2,
    publishedContent: 3,
    averageEngagement: 320,
    clicks: 87,
  },
  contentExamples: [
    {
      id: "example1",
      content:
        "Just got my hands on the new summer collection from @FashionBrand and I'm obsessed! The fabrics are perfect for hot days and the designs are 🔥 #SummerStyle #FashionBrand",
      hasMedia: true,
    },
    {
      id: "example2",
      content:
        "Beach day essentials from @FashionBrand's summer collection! Their new linen shirts are perfect for staying cool while looking hot 😎 #SummerStyle #FashionBrand",
      hasMedia: true,
    },
  ],
  terms: {
    exclusivity: true,
    exclusivityDays: 7,
    contentApproval: true,
    revisions: 2,
  },
};

// Mock list of creators for this campaign
const campaignCreators = [
  {
    id: "creator1",
    name: "Alex Style",
    handle: "@alexstyle",
    avatar: "/creators/alex.jpg",
    followers: 15000,
    status: "active", // active, pending, rejected
    contentCount: 2,
    totalEngagement: 450,
    earnings: 300,
  },
  {
    id: "creator2",
    name: "Fashion Forward",
    handle: "@fashionforward",
    avatar: "/creators/fashion.jpg",
    followers: 22000,
    status: "active",
    contentCount: 1,
    totalEngagement: 380,
    earnings: 200,
  },
  {
    id: "creator3",
    name: "Style Guru",
    handle: "@styleguru",
    avatar: "/creators/style.jpg",
    followers: 10500,
    status: "pending",
    contentCount: 0,
    totalEngagement: 0,
    earnings: 0,
  },
];

// Mock content submissions for this campaign
const contentSubmissions = [
  {
    id: "submission1",
    creatorId: "creator1",
    creatorName: "Alex Style",
    creatorHandle: "@alexstyle",
    creatorAvatar: "/creators/alex.jpg",
    content:
      "Just got my hands on the new summer collection from @FashionBrand and I'm obsessed! The fabrics are perfect for hot days and the designs are 🔥 #SummerStyle #FashionBrand",
    submittedAt: "2025-06-12",
    status: "published", // draft, pending, approved, published, rejected
    publishedAt: "2025-06-13",
    hasMedia: true,
    tweetUrl: "https://twitter.com/alexstyle/status/1234567890",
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
      totalPaid: 200,
    },
  },
  {
    id: "submission2",
    creatorId: "creator1",
    creatorName: "Alex Style",
    creatorHandle: "@alexstyle",
    creatorAvatar: "/creators/alex.jpg",
    content:
      "Beach vibes with @FashionBrand's new summer line! These shorts are so comfortable and the material is perfect for hot summer days. #SummerStyle #FashionBrand",
    submittedAt: "2025-06-16",
    status: "published",
    publishedAt: "2025-06-17",
    hasMedia: true,
    tweetUrl: "https://twitter.com/alexstyle/status/1234567891",
    stats: {
      likes: 201,
      retweets: 28,
      replies: 18,
      engagement: 247,
    },
    payments: {
      basePaid: true,
      bonusPaid: false,
      bonusProgress: 49,
      totalPaid: 100,
    },
  },
  {
    id: "submission3",
    creatorId: "creator2",
    creatorName: "Fashion Forward",
    creatorHandle: "@fashionforward",
    creatorAvatar: "/creators/fashion.jpg",
    content:
      "Lounging by the pool in this amazing new swimwear from @FashionBrand. Perfect fit and so many compliments! #SummerStyle #FashionBrand",
    submittedAt: "2025-06-18",
    status: "published",
    publishedAt: "2025-06-19",
    hasMedia: true,
    tweetUrl: "https://twitter.com/fashionforward/status/9876543210",
    stats: {
      likes: 380,
      retweets: 41,
      replies: 32,
      engagement: 453,
    },
    payments: {
      basePaid: true,
      bonusPaid: true,
      bonusProgress: 100,
      totalPaid: 300,
    },
  },
  {
    id: "submission4",
    creatorId: "creator1",
    creatorName: "Alex Style",
    creatorHandle: "@alexstyle",
    creatorAvatar: "/creators/alex.jpg",
    content:
      "Evening outfit inspiration with @FashionBrand's summer collection! This dress is a must-have for summer nights out. #SummerStyle #FashionBrand",
    submittedAt: "2025-06-20",
    status: "pending",
    hasMedia: true,
  },
];

export default function CampaignDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");

  // Determine if user is a brand or creator - would come from auth context
  const userType = "brand"; // brand or creator

  const handleEditCampaign = () => {
    router.push(`/campaigns/${params.id}/edit`);
  };

  const handleApplyCampaign = () => {
    router.push(`/campaigns/${params.id}/apply`);
  };

  const handleCreateContent = () => {
    router.push(`/campaigns/${params.id}/create`);
  };

  const handleShareCampaign = () => {
    // In a real app, show share modal/copy link
    const shareUrl = `${window.location.origin}/campaigns/${params.id}`;
    navigator.clipboard.writeText(shareUrl);
    alert("Campaign URL copied to clipboard!");
  };

  return (
    <div className="container mx-auto py-8">
      <Button variant="ghost" className="mb-6" onClick={() => router.back()}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        {userType === "brand" ? "Back to Dashboard" : "Back to Campaigns"}
      </Button>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          {campaignDetails.brandLogo ? (
            <img
              src={campaignDetails.brandLogo}
              alt={campaignDetails.brandName}
              className="h-12 w-12 rounded-full"
            />
          ) : (
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="font-semibold text-primary">
                {campaignDetails.brandName.charAt(0)}
              </span>
            </div>
          )}

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold">{campaignDetails.name}</h1>
              <Badge
                variant={
                  campaignDetails.status === "active"
                    ? "default"
                    : campaignDetails.status === "paused"
                      ? "outline"
                      : campaignDetails.status === "completed"
                        ? "secondary"
                        : "destructive"
                }
              >
                {campaignDetails.status.charAt(0).toUpperCase() +
                  campaignDetails.status.slice(1)}
              </Badge>
            </div>
            <p className="text-muted-foreground">
              By {campaignDetails.brandName} • Created{" "}
              {new Date(campaignDetails.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {userType === "brand" ? (
            <>
              <Button variant="outline" onClick={handleShareCampaign}>
                <Share2 className="mr-2 h-4 w-4" />
                Share
              </Button>
              <Button onClick={handleEditCampaign}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Campaign
              </Button>
            </>
          ) : campaignDetails.type === "open" ? (
            <Button onClick={handleCreateContent}>
              <FileText className="mr-2 h-4 w-4" />
              Create Content
            </Button>
          ) : (
            <Button onClick={handleApplyCampaign}>
              <Check className="mr-2 h-4 w-4" />
              Apply Now
            </Button>
          )}
        </div>
      </div>

      {/* Main content tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-3 md:grid-cols-4 w-full mb-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="content">Content</TabsTrigger>
          <TabsTrigger value="creators">Creators</TabsTrigger>
          {userType === "brand" && (
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          )}
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Left column - Campaign details */}
            <div className="md:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Campaign Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h3 className="text-lg font-medium mb-2">Description</h3>
                    <p>{campaignDetails.description}</p>
                  </div>

                  <Separator />

                  <div>
                    <h3 className="text-lg font-medium mb-2">
                      Content Guidelines
                    </h3>
                    <p className="mb-3">{campaignDetails.guidelines}</p>

                    <h4 className="font-medium text-sm mb-1">Requirements:</h4>
                    <ul className="list-disc pl-5 space-y-1">
                      {campaignDetails.requirements.map((req, index) => (
                        <li key={index}>{req}</li>
                      ))}
                    </ul>
                  </div>

                  <Separator />

                  <div>
                    <h3 className="text-lg font-medium mb-2">
                      Content Examples
                    </h3>
                    <div className="space-y-3">
                      {campaignDetails.contentExamples.map((example) => (
                        <div key={example.id} className="p-3 border rounded-lg">
                          <p>{example.content}</p>
                          {example.hasMedia && (
                            <div className="mt-2 grid grid-cols-2 gap-2">
                              <div className="aspect-video bg-muted rounded-md flex items-center justify-center">
                                <p className="text-sm text-muted-foreground">
                                  Example Image
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <Separator />

                  <div>
                    <h3 className="text-lg font-medium mb-2">
                      Terms & Conditions
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <h4 className="font-medium text-sm mb-1">
                          Exclusivity Period:
                        </h4>
                        <p>
                          {campaignDetails.terms.exclusivity
                            ? `${campaignDetails.terms.exclusivityDays} days`
                            : "None"}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium text-sm mb-1">
                          Content Approval:
                        </h4>
                        <p>
                          {campaignDetails.terms.contentApproval
                            ? `Required (up to ${campaignDetails.terms.revisions} revisions)`
                            : "Not required"}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium text-sm mb-1">
                          Campaign Type:
                        </h4>
                        <p>
                          {campaignDetails.type === "open"
                            ? "Open (no approval needed to join)"
                            : "Approval-based (application required)"}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium text-sm mb-1">Deadline:</h4>
                        <p>
                          {new Date(
                            campaignDetails.deadline
                          ).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right column - Payment and stats */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Payment Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span>Base payment:</span>
                      <span className="font-medium">
                        ${campaignDetails.payments.baseFee}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Performance bonus:</span>
                      <span className="font-medium">
                        ${campaignDetails.payments.bonusFee}
                      </span>
                    </div>
                    <div className="flex justify-between items-center border-t pt-2 mt-2">
                      <span className="font-medium">Maximum per post:</span>
                      <span className="font-bold">
                        $
                        {campaignDetails.payments.baseFee +
                          campaignDetails.payments.bonusFee}
                      </span>
                    </div>
                  </div>

                  <div className="bg-muted p-3 rounded-lg">
                    <div className="flex items-start gap-2">
                      <Info className="h-4 w-4 mt-0.5 text-muted-foreground" />
                      <div className="text-sm">
                        <p className="font-medium">Bonus Requirements:</p>
                        <p>
                          Achieve {campaignDetails.payments.bonusThreshold}+{" "}
                          {campaignDetails.payments.bonusMetric} to unlock your
                          bonus payment
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {userType === "brand" && (
                <Card>
                  <CardHeader>
                    <CardTitle>Campaign Budget</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span>Total budget:</span>
                        <span className="font-medium">
                          ${campaignDetails.budget.total}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Spent:</span>
                        <span className="font-medium text-amber-600">
                          ${campaignDetails.budget.spent}
                        </span>
                      </div>
                      <div className="flex justify-between items-center border-t pt-2 mt-2">
                        <span className="font-medium">Remaining:</span>
                        <span className="font-bold text-green-600">
                          ${campaignDetails.budget.remaining}
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary"
                        style={{
                          width: `${(campaignDetails.budget.spent / campaignDetails.budget.total) * 100}%`,
                        }}
                      ></div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle>Campaign Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-3 border rounded-lg">
                      <div className="flex flex-col items-center">
                        <Users className="h-5 w-5 text-muted-foreground mb-1" />
                        <p className="text-2xl font-bold">
                          {campaignDetails.stats.approvedCreators}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Creators
                        </p>
                      </div>
                    </div>
                    <div className="text-center p-3 border rounded-lg">
                      <div className="flex flex-col items-center">
                        <FileText className="h-5 w-5 text-muted-foreground mb-1" />
                        <p className="text-2xl font-bold">
                          {campaignDetails.stats.publishedContent}
                        </p>
                        <p className="text-xs text-muted-foreground">Posts</p>
                      </div>
                    </div>
                    <div className="text-center p-3 border rounded-lg">
                      <div className="flex flex-col items-center">
                        <MessageSquare className="h-5 w-5 text-muted-foreground mb-1" />
                        <p className="text-2xl font-bold">
                          {campaignDetails.stats.averageEngagement}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Avg. Engagement
                        </p>
                      </div>
                    </div>
                    <div className="text-center p-3 border rounded-lg">
                      <div className="flex flex-col items-center">
                        <ExternalLink className="h-5 w-5 text-muted-foreground mb-1" />
                        <p className="text-2xl font-bold">
                          {campaignDetails.stats.clicks}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Link Clicks
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Content Tab */}
        <TabsContent value="content">
          <Card>
            <CardHeader>
              <CardTitle>Campaign Content</CardTitle>
            </CardHeader>
            <CardContent>
              {contentSubmissions.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground mb-2">
                    No content has been published yet
                  </p>
                  {userType === "creator" && (
                    <Button
                      onClick={
                        campaignDetails.type === "open"
                          ? handleCreateContent
                          : handleApplyCampaign
                      }
                    >
                      {campaignDetails.type === "open"
                        ? "Create Content"
                        : "Apply to Campaign"}
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {contentSubmissions.map((submission) => (
                    <div
                      key={submission.id}
                      className="border rounded-lg overflow-hidden"
                    >
                      <div className="bg-muted p-4 flex justify-between items-start">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="font-semibold text-primary">
                              {submission.creatorName.charAt(0)}
                            </span>
                          </div>

                          <div>
                            <div className="flex items-center gap-1">
                              <h3 className="font-semibold">
                                {submission.creatorName}
                              </h3>
                              <span className="text-sm text-muted-foreground">
                                {submission.creatorHandle}
                              </span>
                            </div>
                            <p className="text-sm">
                              <span className="text-muted-foreground">
                                {submission.status === "published"
                                  ? "Published:"
                                  : "Submitted:"}
                              </span>{" "}
                              {new Date(
                                submission.publishedAt || submission.submittedAt
                              ).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <Badge
                          variant={
                            submission.status === "published"
                              ? "default"
                              : submission.status === "pending"
                                ? "outline"
                                : submission.status === "approved"
                                  ? "secondary"
                                  : "destructive"
                          }
                        >
                          {submission.status.charAt(0).toUpperCase() +
                            submission.status.slice(1)}
                        </Badge>
                      </div>

                      <div className="p-4">
                        <p className="mb-3">{submission.content}</p>

                        {submission.hasMedia && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-3">
                            <div className="bg-slate-200 dark:bg-slate-800 rounded-md h-40 flex items-center justify-center">
                              <p className="text-sm text-muted-foreground">
                                Media Preview
                              </p>
                            </div>
                          </div>
                        )}

                        {submission.status === "published" &&
                          submission.stats && (
                            <div className="grid grid-cols-4 gap-4 mt-4 border-t pt-4">
                              <div className="text-center">
                                <p className="text-xl font-bold">
                                  {submission.stats.likes}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Likes
                                </p>
                              </div>
                              <div className="text-center">
                                <p className="text-xl font-bold">
                                  {submission.stats.retweets}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Retweets
                                </p>
                              </div>
                              <div className="text-center">
                                <p className="text-xl font-bold">
                                  {submission.stats.replies}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Replies
                                </p>
                              </div>
                              <div className="text-center">
                                <p className="text-xl font-bold">
                                  {submission.stats.engagement}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Total
                                </p>
                              </div>
                            </div>
                          )}

                        {submission.status === "published" &&
                          submission.payments && (
                            <div className="mt-4 border-t pt-4">
                              <div className="flex justify-between items-center mb-2">
                                <h4 className="font-medium">Payment Status</h4>
                                <div className="text-right">
                                  <p className="font-medium">
                                    ${submission.payments.totalPaid} paid
                                  </p>
                                  <p className="text-sm text-muted-foreground">
                                    {submission.payments.bonusPaid
                                      ? "All payments completed"
                                      : `Base payment received, bonus ${submission.payments.bonusProgress}% complete`}
                                  </p>
                                </div>
                              </div>

                              {!submission.payments.bonusPaid && (
                                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-primary"
                                    style={{
                                      width: `${submission.payments.bonusProgress}%`,
                                    }}
                                  ></div>
                                </div>
                              )}
                            </div>
                          )}

                        {submission.status === "published" &&
                          submission.tweetUrl && (
                            <div className="mt-4 flex justify-end">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  window.open(submission.tweetUrl, "_blank")
                                }
                              >
                                <ExternalLink className="mr-2 h-4 w-4" />
                                View on Twitter
                              </Button>
                            </div>
                          )}

                        {submission.status === "pending" &&
                          userType === "brand" && (
                            <div className="mt-4 flex justify-end gap-2">
                              <Button variant="outline" size="sm">
                                Request Changes
                              </Button>
                              <Button size="sm">Approve Content</Button>
                            </div>
                          )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Creators Tab */}
        <TabsContent value="creators">
          <Card>
            <CardHeader>
              <CardTitle>Campaign Creators</CardTitle>
            </CardHeader>
            <CardContent>
              {campaignCreators.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground mb-2">
                    No creators have joined yet
                  </p>
                  {userType === "creator" && (
                    <Button onClick={handleApplyCampaign}>
                      Apply to Campaign
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {campaignCreators.map((creator) => (
                    <div key={creator.id} className="border rounded-lg p-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="font-semibold text-primary">
                              {creator.name.charAt(0)}
                            </span>
                          </div>

                          <div>
                            <div className="flex items-center gap-1">
                              <h3 className="font-semibold">{creator.name}</h3>
                              <span className="text-sm text-muted-foreground">
                                {creator.handle}
                              </span>
                            </div>
                            <p className="text-sm">
                              {creator.followers.toLocaleString()} followers
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 md:gap-8">
                          <div className="text-center">
                            <p className="text-lg font-bold">
                              {creator.contentCount}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Posts
                            </p>
                          </div>
                          <div className="text-center">
                            <p className="text-lg font-bold">
                              {creator.totalEngagement}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Engagement
                            </p>
                          </div>
                          {userType === "brand" && (
                            <div className="text-center">
                              <p className="text-lg font-bold">
                                ${creator.earnings}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Paid
                              </p>
                            </div>
                          )}
                          <Badge
                            variant={
                              creator.status === "active"
                                ? "default"
                                : creator.status === "pending"
                                  ? "outline"
                                  : "destructive"
                            }
                          >
                            {creator.status.charAt(0).toUpperCase() +
                              creator.status.slice(1)}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analytics Tab - Brand only */}
        {userType === "brand" && (
          <TabsContent value="analytics">
            <Card>
              <CardHeader>
                <CardTitle>Campaign Analytics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="border rounded-lg p-4 h-64 flex items-center justify-center mb-6">
                  <p className="text-muted-foreground">
                    Campaign performance charts would be displayed here
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  <div>
                    <h3 className="font-medium text-lg mb-4">
                      Engagement Breakdown
                    </h3>
                    <div className="border rounded-lg p-4 h-48 flex items-center justify-center">
                      <p className="text-muted-foreground">
                        Engagement distribution chart
                      </p>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-medium text-lg mb-4">ROI Analysis</h3>
                    <div className="border rounded-lg p-4 h-48 flex items-center justify-center">
                      <p className="text-muted-foreground">
                        Cost per engagement metrics
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border rounded-lg p-4 bg-muted/30">
                  <div className="flex items-start">
                    <BarChart3 className="h-5 w-5 mr-2 mt-0.5 text-blue-500" />
                    <div>
                      <h4 className="font-medium">Campaign Insights</h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        This campaign is performing 15% better than average in
                        terms of engagement. Content with outdoor settings is
                        generating the most interactions. Consider extending the
                        campaign deadline to maximize results.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
