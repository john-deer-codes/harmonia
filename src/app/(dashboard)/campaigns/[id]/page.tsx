// File: app/campaigns/[id]/page.tsx
"use client";

import { useState, useEffect } from "react";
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
  Star,
  AlertCircle,
  ChevronRight,
  Heart,
  Repeat,
  MessageCircle,
  TrendingUp,
  Loader2,
} from "lucide-react";
import { useCampaign } from "@/hooks/helm/useCampaign";
import { useHelm } from "@/hooks/helm/useHelm";
import { PublicKey } from "@solana/web3.js";
import { useWallet } from "@solana/wallet-adapter-react";
import { BN } from "@coral-xyz/anchor";

// User type definition
type UserType = "brand" | "creator";

export default function CampaignDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  const { connected, publicKey } = useWallet();
  const { program, handleTransaction } = useHelm();
  const { fetchCampaign } = useCampaign();

  const [activeTab, setActiveTab] = useState("overview");
  const [campaign, setCampaign] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [campaignDetails, setCampaignDetails] = useState<any>(null);
  const [campaignCreators, setCampaignCreators] = useState<any[]>([]);
  const [contentSubmissions, setContentSubmissions] = useState<any[]>([]);

  // Determine if user is a brand or creator
  // In a real app, this would come from a user context or profile data
  const [userType, setUserType] = useState<UserType>("brand");

  // Fetch campaign data from blockchain
  useEffect(() => {
    const fetchCampaignData = async () => {
      if (!params.id) return;

      try {
        setLoading(true);

        // First, fetch on-chain campaign data using the campaign ID
        const campaignId = params.id;
        const onChainCampaign = await fetchCampaign(campaignId);

        if (!onChainCampaign) {
          throw new Error("Campaign not found on the blockchain");
        }

        setCampaign(onChainCampaign);

        // Then, fetch extended campaign details from the database
        // This would typically be an API call to your backend
        await fetchCampaignDetailsFromDB(
          campaignId,
          onChainCampaign.configHash
        );
      } catch (err) {
        console.error("Error fetching campaign:", err);
        setError(
          err instanceof Error ? err.message : "Failed to load campaign"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchCampaignData();
  }, [params.id, fetchCampaign]);

  // This function would be replaced with an actual API call to your backend
  const fetchCampaignDetailsFromDB = async (
    campaignId: string,
    configHash: string
  ) => {
    // In a real implementation, this would be an API call to fetch campaign details
    // using the campaignId and verifying against the configHash

    // MOCK DATA - Replace with actual API call
    const mockFetch = () => {
      return new Promise<any>((resolve) => {
        setTimeout(() => {
          // This is mock data that would normally come from your database
          const mockCampaignDetails = {
            id: campaignId,
            name: "Summer Product Launch",
            description:
              "Promote our new summer collection with lifestyle content.",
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
            // Verify the config hash matches what's on the blockchain
            configHash: configHash,
          };

          // Mock campaign creators data
          const mockCreators = [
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

          // Mock content submissions data
          const mockSubmissions = [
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

          resolve({
            campaignDetails: mockCampaignDetails,
            creators: mockCreators,
            submissions: mockSubmissions,
          });
        }, 1000); // Simulate network delay
      });
    };

    try {
      // Simulate API call
      const data = await mockFetch();

      // Verify the config hash matches what's on the blockchain
      if (data.campaignDetails.configHash !== configHash) {
        throw new Error(
          "Campaign data verification failed: Config hash mismatch"
        );
      }

      setCampaignDetails(data.campaignDetails);
      setCampaignCreators(data.creators);
      setContentSubmissions(data.submissions);
    } catch (error) {
      console.error("Error fetching campaign details from database:", error);
      setError("Failed to verify campaign details");
    }
  };

  // Handle edit campaign
  const handleEditCampaign = () => {
    router.push(`/campaigns/${params.id}/edit`);
  };

  // Handle apply to campaign
  const handleApplyCampaign = () => {
    if (!connected) {
      alert("Please connect your wallet to apply for this campaign");
      return;
    }
    router.push(`/campaigns/${params.id}/apply`);
  };

  // Handle create content
  const handleCreateContent = () => {
    if (!connected) {
      alert("Please connect your wallet to create content");
      return;
    }
    router.push(`/campaigns/${params.id}/create`);
  };

  // Handle share campaign
  const handleShareCampaign = () => {
    const shareUrl = `${window.location.origin}/campaigns/${params.id}`;
    navigator.clipboard.writeText(shareUrl);
    alert("Campaign URL copied to clipboard!");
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

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="flex flex-col items-center">
          <Loader2 className="h-12 w-12 text-blue-500 animate-spin mb-4" />
          <h3 className="text-xl font-medium text-white">
            Loading campaign details...
          </h3>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !campaignDetails) {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="container mx-auto py-6 px-4 md:px-6">
          <Button
            variant="ghost"
            className="mb-6 text-neutral-400 hover:text-white hover:bg-neutral-900"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          <div className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
            <h3 className="text-xl font-medium text-white mb-2">
              Failed to load campaign
            </h3>
            <p className="text-neutral-400 mb-6">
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

  // Determine if the current user is the campaign owner
  const isOwner =
    publicKey && campaign.brandWallet.toString() === publicKey.toString();

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto py-6 px-4 md:px-6">
        <Button
          variant="ghost"
          className="mb-6 text-neutral-400 hover:text-white hover:bg-neutral-900"
          onClick={() => router.back()}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {userType === "brand" ? "Back to Dashboard" : "Back to Campaigns"}
        </Button>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            {campaignDetails.brandLogo ? (
              <div className="h-14 w-14 rounded-full border border-neutral-800 overflow-hidden bg-neutral-900 flex items-center justify-center">
                <img
                  src={campaignDetails.brandLogo}
                  alt={campaignDetails.brandName}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="h-14 w-14 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                <span className="font-semibold text-blue-500">
                  {campaignDetails.brandName.charAt(0)}
                </span>
              </div>
            )}

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-white">
                  {campaignDetails.name}
                </h1>
                <div
                  className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusVariant(campaignDetails.status)}`}
                >
                  {campaignDetails.status.charAt(0).toUpperCase() +
                    campaignDetails.status.slice(1)}
                </div>
              </div>
              <div className="flex items-center gap-1 text-neutral-400 mt-1">
                <span>{campaignDetails.brandName}</span>
                {campaignDetails.brandVerified && (
                  <div className="h-4 w-4 bg-blue-500 rounded-full flex items-center justify-center text-white">
                    <Check className="h-3 w-3" />
                  </div>
                )}
                <span className="mx-1">•</span>
                <span>
                  Created{" "}
                  {new Date(campaignDetails.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {userType === "brand" && isOwner ? (
              <>
                <Button
                  variant="outline"
                  className="bg-transparent border border-neutral-800 text-neutral-300 hover:bg-neutral-900 hover:text-white"
                  onClick={handleShareCampaign}
                >
                  <Share2 className="mr-2 h-4 w-4" />
                  Share
                </Button>
                <Button
                  className="bg-blue-500 hover:bg-blue-600 text-white"
                  onClick={handleEditCampaign}
                >
                  <Edit className="mr-2 h-4 w-4" />
                  Edit Campaign
                </Button>
              </>
            ) : campaignDetails.type === "open" ? (
              <Button
                className="bg-blue-500 hover:bg-blue-600 text-white"
                onClick={handleCreateContent}
              >
                <FileText className="mr-2 h-4 w-4" />
                Create Content
              </Button>
            ) : (
              <Button
                className="bg-blue-500 hover:bg-blue-600 text-white"
                onClick={handleApplyCampaign}
              >
                <Check className="mr-2 h-4 w-4" />
                Apply Now
              </Button>
            )}
          </div>
        </div>

        {/* Main content tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="border-b border-neutral-800 mb-6">
            <TabsList className="bg-transparent h-12 p-0">
              <TabsTrigger
                value="overview"
                className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-neutral-400 data-[state=active]:shadow-none bg-transparent"
              >
                Overview
              </TabsTrigger>
              <TabsTrigger
                value="content"
                className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-neutral-400 data-[state=active]:shadow-none bg-transparent"
              >
                Content
              </TabsTrigger>
              <TabsTrigger
                value="creators"
                className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-neutral-400 data-[state=active]:shadow-none bg-transparent"
              >
                Creators
              </TabsTrigger>
              {userType === "brand" && isOwner && (
                <TabsTrigger
                  value="analytics"
                  className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-neutral-400 data-[state=active]:shadow-none bg-transparent"
                >
                  Analytics
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          {/* Overview Tab */}
          <TabsContent value="overview">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Left column - Campaign details */}
              <div className="md:col-span-2 space-y-6">
                <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
                  <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
                    <CardTitle className="text-lg text-white">
                      Campaign Details
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6 p-6">
                    <div>
                      <h3 className="text-lg font-medium mb-3 text-white flex items-center">
                        <Info className="h-4 w-4 mr-2 text-blue-500" />
                        Description
                      </h3>
                      <p className="text-neutral-300">
                        {campaignDetails.description}
                      </p>
                    </div>

                    <Separator className="bg-neutral-800" />

                    <div>
                      <h3 className="text-lg font-medium mb-3 text-white flex items-center">
                        <FileText className="h-4 w-4 mr-2 text-blue-500" />
                        Content Guidelines
                      </h3>
                      <p className="mb-4 text-neutral-300">
                        {campaignDetails.guidelines}
                      </p>

                      <div className="bg-neutral-950 rounded-lg border border-neutral-800 p-4">
                        <h4 className="font-medium text-white mb-2">
                          Requirements:
                        </h4>
                        <ul className="space-y-2">
                          {campaignDetails.requirements.map(
                            (req: string, index: number) => (
                              <li
                                key={index}
                                className="flex items-center text-neutral-300"
                              >
                                <Check className="h-4 w-4 mr-2 text-blue-500" />
                                {req}
                              </li>
                            )
                          )}
                        </ul>
                      </div>
                    </div>

                    <Separator className="bg-neutral-800" />

                    <div>
                      <h3 className="text-lg font-medium mb-3 text-white flex items-center">
                        <Star className="h-4 w-4 mr-2 text-blue-500" />
                        Content Examples
                      </h3>
                      <div className="space-y-4">
                        {campaignDetails.contentExamples.map((example: any) => (
                          <div
                            key={example.id}
                            className="p-4 rounded-lg border border-neutral-800 bg-neutral-950"
                          >
                            <p className="text-neutral-300">
                              {example.content}
                            </p>
                            {example.hasMedia && (
                              <div className="mt-3 grid grid-cols-2 gap-2">
                                <div className="aspect-video bg-neutral-800 rounded-md flex items-center justify-center">
                                  <p className="text-sm text-neutral-500">
                                    Example Image
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <Separator className="bg-neutral-800" />

                    <div>
                      <h3 className="text-lg font-medium mb-3 text-white flex items-center">
                        <AlertCircle className="h-4 w-4 mr-2 text-blue-500" />
                        Terms & Conditions
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-neutral-950 p-4 rounded-lg border border-neutral-800">
                          <h4 className="font-medium text-white mb-1 flex items-center">
                            <Clock className="h-4 w-4 mr-2 text-blue-500" />
                            Exclusivity Period
                          </h4>
                          <p className="text-neutral-300">
                            {campaignDetails.terms.exclusivity
                              ? `${campaignDetails.terms.exclusivityDays} days`
                              : "None"}
                          </p>
                        </div>
                        <div className="bg-neutral-950 p-4 rounded-lg border border-neutral-800">
                          <h4 className="font-medium text-white mb-1 flex items-center">
                            <Check className="h-4 w-4 mr-2 text-blue-500" />
                            Content Approval
                          </h4>
                          <p className="text-neutral-300">
                            {campaignDetails.terms.contentApproval
                              ? `Required (up to ${campaignDetails.terms.revisions} revisions)`
                              : "Not required"}
                          </p>
                        </div>
                        <div className="bg-neutral-950 p-4 rounded-lg border border-neutral-800">
                          <h4 className="font-medium text-white mb-1 flex items-center">
                            <Users className="h-4 w-4 mr-2 text-blue-500" />
                            Campaign Type
                          </h4>
                          <p className="text-neutral-300">
                            {campaignDetails.type === "open"
                              ? "Open (no approval needed to join)"
                              : "Approval-based (application required)"}
                          </p>
                        </div>
                        <div className="bg-neutral-950 p-4 rounded-lg border border-neutral-800">
                          <h4 className="font-medium text-white mb-1 flex items-center">
                            <Calendar className="h-4 w-4 mr-2 text-blue-500" />
                            Deadline
                          </h4>
                          <p className="text-neutral-300">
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
                <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
                  <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
                    <CardTitle className="text-lg text-white flex items-center">
                      <Coins className="h-4 w-4 mr-2 text-blue-500" />
                      Payment Details
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 p-6">
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-neutral-300">Base payment:</span>
                        <span className="font-medium text-white">
                          ${campaignDetails.payments.baseFee}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-neutral-300">
                          Performance bonus:
                        </span>
                        <span className="font-medium text-white">
                          ${campaignDetails.payments.bonusFee}
                        </span>
                      </div>
                      <div className="flex justify-between items-center border-t border-neutral-800 pt-3 mt-3">
                        <span className="font-medium text-white">
                          Maximum per post:
                        </span>
                        <span className="font-bold text-blue-500">
                          $
                          {campaignDetails.payments.baseFee +
                            campaignDetails.payments.bonusFee}
                        </span>
                      </div>
                    </div>

                    <div className="bg-neutral-950 p-4 rounded-lg border border-neutral-800">
                      <div className="flex items-start gap-2">
                        <Info className="h-5 w-5 mt-0.5 text-blue-500" />
                        <div>
                          <p className="font-medium text-white">
                            Bonus Requirements:
                          </p>
                          <p className="text-neutral-300">
                            Achieve {campaignDetails.payments.bonusThreshold}+{" "}
                            {campaignDetails.payments.bonusMetric} to unlock
                            your bonus payment
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {userType === "brand" && isOwner && (
                  <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
                    <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
                      <CardTitle className="text-lg text-white flex items-center">
                        <BarChart3 className="h-4 w-4 mr-2 text-blue-500" />
                        Campaign Budget
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 p-6">
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-neutral-300">
                            Total budget:
                          </span>
                          <span className="font-medium text-white">
                            ${campaignDetails.budget.total}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-neutral-300">Spent:</span>
                          <span className="font-medium text-amber-500">
                            ${campaignDetails.budget.spent}
                          </span>
                        </div>
                        <div className="flex justify-between items-center border-t border-neutral-800 pt-3 mt-3">
                          <span className="font-medium text-white">
                            Remaining:
                          </span>
                          <span className="font-bold text-green-500">
                            ${campaignDetails.budget.remaining}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-neutral-400">
                            {Math.round(
                              (campaignDetails.budget.spent /
                                campaignDetails.budget.total) *
                                100
                            )}
                            %
                          </span>
                          <span className="text-neutral-400">
                            ${campaignDetails.budget.spent} of $
                            {campaignDetails.budget.total}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500"
                            style={{
                              width: `${(campaignDetails.budget.spent / campaignDetails.budget.total) * 100}%`,
                            }}
                          ></div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
                  <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
                    <CardTitle className="text-lg text-white flex items-center">
                      <TrendingUp className="h-4 w-4 mr-2 text-blue-500" />
                      Campaign Stats
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="text-center p-4 rounded-lg border border-neutral-800 bg-neutral-950">
                        <div className="flex flex-col items-center">
                          <Users className="h-5 w-5 text-blue-500 mb-2" />
                          <p className="text-2xl font-bold text-white">
                            {campaignDetails.stats.approvedCreators}
                          </p>
                          <p className="text-xs text-neutral-400 mt-1">
                            Creators
                          </p>
                        </div>
                      </div>
                      <div className="text-center p-4 rounded-lg border border-neutral-800 bg-neutral-950">
                        <div className="flex flex-col items-center">
                          <FileText className="h-5 w-5 text-blue-500 mb-2" />
                          <p className="text-2xl font-bold text-white">
                            {campaignDetails.stats.publishedContent}
                          </p>
                          <p className="text-xs text-neutral-400 mt-1">Posts</p>
                        </div>
                      </div>
                      <div className="text-center p-4 rounded-lg border border-neutral-800 bg-neutral-950">
                        <div className="flex flex-col items-center">
                          <MessageSquare className="h-5 w-5 text-blue-500 mb-2" />
                          <p className="text-2xl font-bold text-white">
                            {campaignDetails.stats.averageEngagement}
                          </p>
                          <p className="text-xs text-neutral-400 mt-1">
                            Avg. Engagement
                          </p>
                        </div>
                      </div>
                      <div className="text-center p-4 rounded-lg border border-neutral-800 bg-neutral-950">
                        <div className="flex flex-col items-center">
                          <ExternalLink className="h-5 w-5 text-blue-500 mb-2" />
                          <p className="text-2xl font-bold text-white">
                            {campaignDetails.stats.clicks}
                          </p>
                          <p className="text-xs text-neutral-400 mt-1">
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
            <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
              <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
                <CardTitle className="text-lg text-white">
                  Campaign Content
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {contentSubmissions.length === 0 ? (
                  <div className="text-center py-12 bg-neutral-950 rounded-lg border border-neutral-800">
                    <p className="text-neutral-400 mb-4">
                      No content has been published yet
                    </p>
                    {userType === "creator" && (
                      <Button
                        className="bg-blue-500 hover:bg-blue-600 text-white"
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
                        className="rounded-xl overflow-hidden border border-neutral-800 bg-neutral-950"
                      >
                        <div className="bg-neutral-950 p-4 flex justify-between items-start border-b border-neutral-800">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                              <span className="font-semibold text-blue-500">
                                {submission.creatorName.charAt(0)}
                              </span>
                            </div>

                            <div>
                              <div className="flex items-center gap-1">
                                <h3 className="font-semibold text-white">
                                  {submission.creatorName}
                                </h3>
                                <span className="text-sm text-neutral-400">
                                  {submission.creatorHandle}
                                </span>
                              </div>
                              <p className="text-sm text-neutral-400">
                                {submission.status === "published"
                                  ? "Published:"
                                  : "Submitted:"}{" "}
                                {new Date(
                                  submission.publishedAt ||
                                    submission.submittedAt
                                ).toLocaleDateString()}
                              </p>
                            </div>
                          </div>

                          <div
                            className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusVariant(submission.status)}`}
                          >
                            {submission.status.charAt(0).toUpperCase() +
                              submission.status.slice(1)}
                          </div>
                        </div>

                        <div className="p-4">
                          <p className="text-white mb-4">
                            {submission.content}
                          </p>

                          {submission.hasMedia && (
                            <div className="rounded-xl overflow-hidden bg-neutral-800 h-60 mb-4 flex items-center justify-center">
                              <p className="text-sm text-neutral-500">
                                Media Preview
                              </p>
                            </div>
                          )}

                          {submission.status === "published" &&
                            submission.stats && (
                              <div className="grid grid-cols-4 gap-4 mt-6 p-4 rounded-lg bg-neutral-900 border border-neutral-800">
                                <div className="text-center">
                                  <div className="flex items-center justify-center mb-2">
                                    <Heart className="h-5 w-5 text-red-500" />
                                  </div>
                                  <p className="text-xl font-bold text-white">
                                    {submission.stats.likes}
                                  </p>
                                  <p className="text-xs text-neutral-400 mt-1">
                                    Likes
                                  </p>
                                </div>
                                <div className="text-center">
                                  <div className="flex items-center justify-center mb-2">
                                    <Repeat className="h-5 w-5 text-green-500" />
                                  </div>
                                  <p className="text-xl font-bold text-white">
                                    {submission.stats.retweets}
                                  </p>
                                  <p className="text-xs text-neutral-400 mt-1">
                                    Retweets
                                  </p>
                                </div>
                                <div className="text-center">
                                  <div className="flex items-center justify-center mb-2">
                                    <MessageCircle className="h-5 w-5 text-blue-500" />
                                  </div>
                                  <p className="text-xl font-bold text-white">
                                    {submission.stats.replies}
                                  </p>
                                  <p className="text-xs text-neutral-400 mt-1">
                                    Replies
                                  </p>
                                </div>
                                <div className="text-center">
                                  <div className="flex items-center justify-center mb-2">
                                    <TrendingUp className="h-5 w-5 text-purple-500" />
                                  </div>
                                  <p className="text-xl font-bold text-white">
                                    {submission.stats.engagement}
                                  </p>
                                  <p className="text-xs text-neutral-400 mt-1">
                                    Total
                                  </p>
                                </div>
                              </div>
                            )}

                          {submission.status === "published" &&
                            submission.payments && (
                              <div className="mt-6 p-4 rounded-lg bg-neutral-900 border border-neutral-800">
                                <div className="flex justify-between items-center mb-3">
                                  <h4 className="font-medium text-white flex items-center">
                                    <Coins className="h-4 w-4 mr-2 text-blue-500" />
                                    Payment Status
                                  </h4>
                                  <div className="text-right">
                                    <p className="font-medium text-white">
                                      ${submission.payments.totalPaid} paid
                                    </p>
                                    <p className="text-sm text-neutral-400 mt-1">
                                      {submission.payments.bonusPaid
                                        ? "All payments completed"
                                        : `Base payment received, bonus ${submission.payments.bonusProgress}% complete`}
                                    </p>
                                  </div>
                                </div>

                                {!submission.payments.bonusPaid && (
                                  <div>
                                    <div className="flex justify-between text-xs mb-1">
                                      <span className="text-neutral-400">
                                        Progress to bonus
                                      </span>
                                      <span className="text-neutral-400">
                                        {submission.payments.bonusProgress}%
                                      </span>
                                    </div>
                                    <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-blue-500"
                                        style={{
                                          width: `${submission.payments.bonusProgress}%`,
                                        }}
                                      ></div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                          <div className="flex justify-end mt-4">
                            {submission.status === "published" &&
                              submission.tweetUrl && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="bg-transparent border border-neutral-800 text-neutral-300 hover:bg-neutral-900 hover:text-white"
                                  onClick={() =>
                                    window.open(submission.tweetUrl, "_blank")
                                  }
                                >
                                  <ExternalLink className="mr-2 h-4 w-4" />
                                  View on Twitter
                                </Button>
                              )}

                            {submission.status === "pending" &&
                              userType === "brand" &&
                              isOwner && (
                                <div className="flex gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="bg-transparent border border-neutral-800 text-neutral-300 hover:bg-neutral-900 hover:text-white"
                                    onClick={() => {
                                      // This would call blockchain functionality to request changes
                                      alert(
                                        "Request changes functionality would go here"
                                      );
                                    }}
                                  >
                                    Request Changes
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="bg-blue-500 hover:bg-blue-600 text-white"
                                    onClick={() => {
                                      // This would call blockchain functionality to approve content
                                      alert(
                                        "Approve content functionality would go here"
                                      );
                                    }}
                                  >
                                    Approve Content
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

          {/* Creators Tab */}
          <TabsContent value="creators">
            <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
              <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
                <CardTitle className="text-lg text-white">
                  Campaign Creators
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {campaignCreators.length === 0 ? (
                  <div className="text-center py-12 bg-neutral-950 rounded-lg border border-neutral-800">
                    <p className="text-neutral-400 mb-4">
                      No creators have joined yet
                    </p>
                    {userType === "creator" && (
                      <Button
                        className="bg-blue-500 hover:bg-blue-600 text-white"
                        onClick={handleApplyCampaign}
                      >
                        Apply to Campaign
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {campaignCreators.map((creator) => (
                      <div
                        key={creator.id}
                        className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 hover:bg-neutral-900 transition-colors"
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex items-start gap-3">
                            <div className="h-12 w-12 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                              <span className="font-semibold text-blue-500">
                                {creator.name.charAt(0)}
                              </span>
                            </div>

                            <div>
                              <div className="flex items-center gap-1">
                                <h3 className="font-semibold text-white">
                                  {creator.name}
                                </h3>
                                <span className="text-sm text-neutral-400">
                                  {creator.handle}
                                </span>
                              </div>
                              <p className="text-sm text-neutral-400 mt-1">
                                {creator.followers.toLocaleString()} followers
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 md:gap-8">
                            <div className="text-center">
                              <p className="text-lg font-bold text-white">
                                {creator.contentCount}
                              </p>
                              <p className="text-xs text-neutral-400 mt-1">
                                Posts
                              </p>
                            </div>
                            <div className="text-center">
                              <p className="text-lg font-bold text-white">
                                {creator.totalEngagement}
                              </p>
                              <p className="text-xs text-neutral-400 mt-1">
                                Engagement
                              </p>
                            </div>
                            {userType === "brand" && isOwner && (
                              <div className="text-center">
                                <p className="text-lg font-bold text-white">
                                  ${creator.earnings}
                                </p>
                                <p className="text-xs text-neutral-400 mt-1">
                                  Paid
                                </p>
                              </div>
                            )}
                            <div
                              className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusVariant(creator.status)}`}
                            >
                              {creator.status.charAt(0).toUpperCase() +
                                creator.status.slice(1)}
                            </div>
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
          {userType === "brand" && isOwner && (
            <TabsContent value="analytics">
              <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
                <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
                  <CardTitle className="text-lg text-white">
                    Campaign Analytics
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="border border-neutral-800 rounded-xl p-4 h-64 flex items-center justify-center mb-6 bg-neutral-950">
                    <p className="text-neutral-400">
                      Campaign performance charts would be displayed here
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div>
                      <h3 className="font-medium text-lg mb-4 text-white flex items-center">
                        <MessageSquare className="h-4 w-4 mr-2 text-blue-500" />
                        Engagement Breakdown
                      </h3>
                      <div className="border border-neutral-800 rounded-xl p-4 h-48 flex items-center justify-center bg-neutral-950">
                        <p className="text-neutral-400">
                          Engagement distribution chart
                        </p>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-medium text-lg mb-4 text-white flex items-center">
                        <Coins className="h-4 w-4 mr-2 text-blue-500" />
                        ROI Analysis
                      </h3>
                      <div className="border border-neutral-800 rounded-xl p-4 h-48 flex items-center justify-center bg-neutral-950">
                        <p className="text-neutral-400">
                          Cost per engagement metrics
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="border border-neutral-800 rounded-xl p-5 bg-neutral-950">
                    <div className="flex items-start">
                      <TrendingUp className="h-5 w-5 mr-3 mt-0.5 text-blue-500" />
                      <div>
                        <h4 className="font-medium text-white">
                          Campaign Insights
                        </h4>
                        <p className="text-neutral-300 mt-2">
                          This campaign is performing 15% better than average in
                          terms of engagement. Content with outdoor settings is
                          generating the most interactions. Consider extending
                          the campaign deadline to maximize results.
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
    </div>
  );
}

// // File: app/campaigns/[id]/page.tsx
// "use client";

// import { useState } from "react";
// import { useRouter } from "next/navigation";
// import { Button } from "@/components/ui/button";
// import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { Badge } from "@/components/ui/badge";
// import { Separator } from "@/components/ui/separator";
// import {
//   ArrowLeft,
//   BarChart3,
//   Calendar,
//   Check,
//   Clock,
//   Coins,
//   Copy,
//   Edit,
//   ExternalLink,
//   FileText,
//   Info,
//   MessageSquare,
//   Share2,
//   Users,
//   Star,
//   AlertCircle,
//   ChevronRight,
//   Heart,
//   Repeat,
//   MessageCircle,
//   TrendingUp,
// } from "lucide-react";

// // Mock data - would come from API based on the campaign ID
// const campaignDetails = {
//   id: "1",
//   name: "Summer Product Launch",
//   description: "Promote our new summer collection with lifestyle content.",
//   brandName: "Fashion Brand",
//   brandLogo: "/brands/fashion-brand.png",
//   brandVerified: true,
//   status: "active", // draft, active, paused, completed
//   type: "open", // open or approval
//   createdAt: "2025-06-01",
//   deadline: "2025-07-15",
//   budget: {
//     total: 2000,
//     spent: 600,
//     remaining: 1400,
//   },
//   payments: {
//     baseFee: 200,
//     bonusFee: 100,
//     bonusMetric: "engagement",
//     bonusThreshold: 500,
//   },
//   guidelines:
//     "Show our products in outdoor summer settings. Include product link in your bio. Use hashtags #SummerStyle #FashionBrand.",
//   requirements: [
//     "Minimum 5,000 followers",
//     "Previous fashion content",
//     "High-quality images",
//   ],
//   stats: {
//     applicants: 15,
//     approvedCreators: 4,
//     pendingContent: 2,
//     publishedContent: 3,
//     averageEngagement: 320,
//     clicks: 87,
//   },
//   contentExamples: [
//     {
//       id: "example1",
//       content:
//         "Just got my hands on the new summer collection from @FashionBrand and I'm obsessed! The fabrics are perfect for hot days and the designs are 🔥 #SummerStyle #FashionBrand",
//       hasMedia: true,
//     },
//     {
//       id: "example2",
//       content:
//         "Beach day essentials from @FashionBrand's summer collection! Their new linen shirts are perfect for staying cool while looking hot 😎 #SummerStyle #FashionBrand",
//       hasMedia: true,
//     },
//   ],
//   terms: {
//     exclusivity: true,
//     exclusivityDays: 7,
//     contentApproval: true,
//     revisions: 2,
//   },
// };

// // Mock list of creators for this campaign
// const campaignCreators = [
//   {
//     id: "creator1",
//     name: "Alex Style",
//     handle: "@alexstyle",
//     avatar: "/creators/alex.jpg",
//     followers: 15000,
//     status: "active", // active, pending, rejected
//     contentCount: 2,
//     totalEngagement: 450,
//     earnings: 300,
//   },
//   {
//     id: "creator2",
//     name: "Fashion Forward",
//     handle: "@fashionforward",
//     avatar: "/creators/fashion.jpg",
//     followers: 22000,
//     status: "active",
//     contentCount: 1,
//     totalEngagement: 380,
//     earnings: 200,
//   },
//   {
//     id: "creator3",
//     name: "Style Guru",
//     handle: "@styleguru",
//     avatar: "/creators/style.jpg",
//     followers: 10500,
//     status: "pending",
//     contentCount: 0,
//     totalEngagement: 0,
//     earnings: 0,
//   },
// ];

// // Mock content submissions for this campaign
// const contentSubmissions = [
//   {
//     id: "submission1",
//     creatorId: "creator1",
//     creatorName: "Alex Style",
//     creatorHandle: "@alexstyle",
//     creatorAvatar: "/creators/alex.jpg",
//     content:
//       "Just got my hands on the new summer collection from @FashionBrand and I'm obsessed! The fabrics are perfect for hot days and the designs are 🔥 #SummerStyle #FashionBrand",
//     submittedAt: "2025-06-12",
//     status: "published", // draft, pending, approved, published, rejected
//     publishedAt: "2025-06-13",
//     hasMedia: true,
//     tweetUrl: "https://twitter.com/alexstyle/status/1234567890",
//     stats: {
//       likes: 348,
//       retweets: 52,
//       replies: 24,
//       engagement: 424,
//     },
//     payments: {
//       basePaid: true,
//       bonusPaid: false,
//       bonusProgress: 85, // percentage towards bonus goal
//       totalPaid: 200,
//     },
//   },
//   {
//     id: "submission2",
//     creatorId: "creator1",
//     creatorName: "Alex Style",
//     creatorHandle: "@alexstyle",
//     creatorAvatar: "/creators/alex.jpg",
//     content:
//       "Beach vibes with @FashionBrand's new summer line! These shorts are so comfortable and the material is perfect for hot summer days. #SummerStyle #FashionBrand",
//     submittedAt: "2025-06-16",
//     status: "published",
//     publishedAt: "2025-06-17",
//     hasMedia: true,
//     tweetUrl: "https://twitter.com/alexstyle/status/1234567891",
//     stats: {
//       likes: 201,
//       retweets: 28,
//       replies: 18,
//       engagement: 247,
//     },
//     payments: {
//       basePaid: true,
//       bonusPaid: false,
//       bonusProgress: 49,
//       totalPaid: 100,
//     },
//   },
//   {
//     id: "submission3",
//     creatorId: "creator2",
//     creatorName: "Fashion Forward",
//     creatorHandle: "@fashionforward",
//     creatorAvatar: "/creators/fashion.jpg",
//     content:
//       "Lounging by the pool in this amazing new swimwear from @FashionBrand. Perfect fit and so many compliments! #SummerStyle #FashionBrand",
//     submittedAt: "2025-06-18",
//     status: "published",
//     publishedAt: "2025-06-19",
//     hasMedia: true,
//     tweetUrl: "https://twitter.com/fashionforward/status/9876543210",
//     stats: {
//       likes: 380,
//       retweets: 41,
//       replies: 32,
//       engagement: 453,
//     },
//     payments: {
//       basePaid: true,
//       bonusPaid: true,
//       bonusProgress: 100,
//       totalPaid: 300,
//     },
//   },
//   {
//     id: "submission4",
//     creatorId: "creator1",
//     creatorName: "Alex Style",
//     creatorHandle: "@alexstyle",
//     creatorAvatar: "/creators/alex.jpg",
//     content:
//       "Evening outfit inspiration with @FashionBrand's summer collection! This dress is a must-have for summer nights out. #SummerStyle #FashionBrand",
//     submittedAt: "2025-06-20",
//     status: "pending",
//     hasMedia: true,
//   },
// ];

// type UserType = "brand" | "creator";

// export default function CampaignDetailPage({
//   params,
// }: {
//   params: { id: string };
// }) {
//   const router = useRouter();
//   const [activeTab, setActiveTab] = useState("overview");

//   // Determine if user is a brand or creator - would come from auth context
//   const userType: UserType = "brand"; // brand or creator

//   const handleEditCampaign = () => {
//     router.push(`/campaigns/${params.id}/edit`);
//   };

//   const handleApplyCampaign = () => {
//     router.push(`/campaigns/${params.id}/apply`);
//   };

//   const handleCreateContent = () => {
//     router.push(`/campaigns/${params.id}/create`);
//   };

//   const handleShareCampaign = () => {
//     // In a real app, show share modal/copy link
//     const shareUrl = `${window.location.origin}/campaigns/${params.id}`;
//     navigator.clipboard.writeText(shareUrl);
//     alert("Campaign URL copied to clipboard!");
//   };

//   // Get badge variants based on status
//   const getStatusVariant = (status: string) => {
//     switch (status) {
//       case "active":
//         return "bg-blue-500/10 text-blue-500 border-blue-500/20";
//       case "published":
//         return "bg-green-500/10 text-green-500 border-green-500/20";
//       case "pending":
//         return "bg-amber-500/10 text-amber-500 border-amber-500/20";
//       case "paused":
//         return "bg-slate-500/10 text-slate-400 border-slate-500/20";
//       case "completed":
//         return "bg-purple-500/10 text-purple-500 border-purple-500/20";
//       case "draft":
//       case "rejected":
//         return "bg-red-500/10 text-red-500 border-red-500/20";
//       default:
//         return "bg-neutral-500/10 text-neutral-500 border-neutral-500/20";
//     }
//   };

//   return (
//     <div className="min-h-screen bg-black text-white">
//       <div className="container mx-auto py-6 px-4 md:px-6">
//         <Button
//           variant="ghost"
//           className="mb-6 text-neutral-400 hover:text-white hover:bg-neutral-900"
//           onClick={() => router.back()}
//         >
//           <ArrowLeft className="mr-2 h-4 w-4" />
//           {userType === "brand" ? "Back to Dashboard" : "Back to Campaigns"}
//         </Button>

//         <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
//           <div className="flex items-center gap-3">
//             {campaignDetails.brandLogo ? (
//               <div className="h-14 w-14 rounded-full border border-neutral-800 overflow-hidden bg-neutral-900 flex items-center justify-center">
//                 <img
//                   src={campaignDetails.brandLogo}
//                   alt={campaignDetails.brandName}
//                   className="h-full w-full object-cover"
//                 />
//               </div>
//             ) : (
//               <div className="h-14 w-14 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
//                 <span className="font-semibold text-blue-500">
//                   {campaignDetails.brandName.charAt(0)}
//                 </span>
//               </div>
//             )}

//             <div>
//               <div className="flex items-center gap-2">
//                 <h1 className="text-2xl font-bold text-white">
//                   {campaignDetails.name}
//                 </h1>
//                 <div
//                   className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusVariant(campaignDetails.status)}`}
//                 >
//                   {campaignDetails.status.charAt(0).toUpperCase() +
//                     campaignDetails.status.slice(1)}
//                 </div>
//               </div>
//               <div className="flex items-center gap-1 text-neutral-400 mt-1">
//                 <span>{campaignDetails.brandName}</span>
//                 {campaignDetails.brandVerified && (
//                   <div className="h-4 w-4 bg-blue-500 rounded-full flex items-center justify-center text-white">
//                     <Check className="h-3 w-3" />
//                   </div>
//                 )}
//                 <span className="mx-1">•</span>
//                 <span>
//                   Created{" "}
//                   {new Date(campaignDetails.createdAt).toLocaleDateString()}
//                 </span>
//               </div>
//             </div>
//           </div>

//           <div className="flex flex-wrap gap-2">
//             {userType === "brand" ? (
//               <>
//                 <Button
//                   variant="outline"
//                   className="bg-transparent border border-neutral-800 text-neutral-300 hover:bg-neutral-900 hover:text-white"
//                   onClick={handleShareCampaign}
//                 >
//                   <Share2 className="mr-2 h-4 w-4" />
//                   Share
//                 </Button>
//                 <Button
//                   className="bg-blue-500 hover:bg-blue-600 text-white"
//                   onClick={handleEditCampaign}
//                 >
//                   <Edit className="mr-2 h-4 w-4" />
//                   Edit Campaign
//                 </Button>
//               </>
//             ) : campaignDetails.type === "open" ? (
//               <Button
//                 className="bg-blue-500 hover:bg-blue-600 text-white"
//                 onClick={handleCreateContent}
//               >
//                 <FileText className="mr-2 h-4 w-4" />
//                 Create Content
//               </Button>
//             ) : (
//               <Button
//                 className="bg-blue-500 hover:bg-blue-600 text-white"
//                 onClick={handleApplyCampaign}
//               >
//                 <Check className="mr-2 h-4 w-4" />
//                 Apply Now
//               </Button>
//             )}
//           </div>
//         </div>

//         {/* Main content tabs */}
//         <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
//           <div className="border-b border-neutral-800 mb-6">
//             <TabsList className="bg-transparent h-12 p-0">
//               <TabsTrigger
//                 value="overview"
//                 className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-neutral-400 data-[state=active]:shadow-none bg-transparent"
//               >
//                 Overview
//               </TabsTrigger>
//               <TabsTrigger
//                 value="content"
//                 className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-neutral-400 data-[state=active]:shadow-none bg-transparent"
//               >
//                 Content
//               </TabsTrigger>
//               <TabsTrigger
//                 value="creators"
//                 className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-neutral-400 data-[state=active]:shadow-none bg-transparent"
//               >
//                 Creators
//               </TabsTrigger>
//               {userType === "brand" && (
//                 <TabsTrigger
//                   value="analytics"
//                   className="h-12 px-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-500 text-neutral-400 data-[state=active]:shadow-none bg-transparent"
//                 >
//                   Analytics
//                 </TabsTrigger>
//               )}
//             </TabsList>
//           </div>

//           {/* Overview Tab */}
//           <TabsContent value="overview">
//             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
//               {/* Left column - Campaign details */}
//               <div className="md:col-span-2 space-y-6">
//                 <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
//                   <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
//                     <CardTitle className="text-lg text-white">
//                       Campaign Details
//                     </CardTitle>
//                   </CardHeader>
//                   <CardContent className="space-y-6 p-6">
//                     <div>
//                       <h3 className="text-lg font-medium mb-3 text-white flex items-center">
//                         <Info className="h-4 w-4 mr-2 text-blue-500" />
//                         Description
//                       </h3>
//                       <p className="text-neutral-300">
//                         {campaignDetails.description}
//                       </p>
//                     </div>

//                     <Separator className="bg-neutral-800" />

//                     <div>
//                       <h3 className="text-lg font-medium mb-3 text-white flex items-center">
//                         <FileText className="h-4 w-4 mr-2 text-blue-500" />
//                         Content Guidelines
//                       </h3>
//                       <p className="mb-4 text-neutral-300">
//                         {campaignDetails.guidelines}
//                       </p>

//                       <div className="bg-neutral-950 rounded-lg border border-neutral-800 p-4">
//                         <h4 className="font-medium text-white mb-2">
//                           Requirements:
//                         </h4>
//                         <ul className="space-y-2">
//                           {campaignDetails.requirements.map((req, index) => (
//                             <li
//                               key={index}
//                               className="flex items-center text-neutral-300"
//                             >
//                               <Check className="h-4 w-4 mr-2 text-blue-500" />
//                               {req}
//                             </li>
//                           ))}
//                         </ul>
//                       </div>
//                     </div>

//                     <Separator className="bg-neutral-800" />

//                     <div>
//                       <h3 className="text-lg font-medium mb-3 text-white flex items-center">
//                         <Star className="h-4 w-4 mr-2 text-blue-500" />
//                         Content Examples
//                       </h3>
//                       <div className="space-y-4">
//                         {campaignDetails.contentExamples.map((example) => (
//                           <div
//                             key={example.id}
//                             className="p-4 rounded-lg border border-neutral-800 bg-neutral-950"
//                           >
//                             <p className="text-neutral-300">
//                               {example.content}
//                             </p>
//                             {example.hasMedia && (
//                               <div className="mt-3 grid grid-cols-2 gap-2">
//                                 <div className="aspect-video bg-neutral-800 rounded-md flex items-center justify-center">
//                                   <p className="text-sm text-neutral-500">
//                                     Example Image
//                                   </p>
//                                 </div>
//                               </div>
//                             )}
//                           </div>
//                         ))}
//                       </div>
//                     </div>

//                     <Separator className="bg-neutral-800" />

//                     <div>
//                       <h3 className="text-lg font-medium mb-3 text-white flex items-center">
//                         <AlertCircle className="h-4 w-4 mr-2 text-blue-500" />
//                         Terms & Conditions
//                       </h3>
//                       <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//                         <div className="bg-neutral-950 p-4 rounded-lg border border-neutral-800">
//                           <h4 className="font-medium text-white mb-1 flex items-center">
//                             <Clock className="h-4 w-4 mr-2 text-blue-500" />
//                             Exclusivity Period
//                           </h4>
//                           <p className="text-neutral-300">
//                             {campaignDetails.terms.exclusivity
//                               ? `${campaignDetails.terms.exclusivityDays} days`
//                               : "None"}
//                           </p>
//                         </div>
//                         <div className="bg-neutral-950 p-4 rounded-lg border border-neutral-800">
//                           <h4 className="font-medium text-white mb-1 flex items-center">
//                             <Check className="h-4 w-4 mr-2 text-blue-500" />
//                             Content Approval
//                           </h4>
//                           <p className="text-neutral-300">
//                             {campaignDetails.terms.contentApproval
//                               ? `Required (up to ${campaignDetails.terms.revisions} revisions)`
//                               : "Not required"}
//                           </p>
//                         </div>
//                         <div className="bg-neutral-950 p-4 rounded-lg border border-neutral-800">
//                           <h4 className="font-medium text-white mb-1 flex items-center">
//                             <Users className="h-4 w-4 mr-2 text-blue-500" />
//                             Campaign Type
//                           </h4>
//                           <p className="text-neutral-300">
//                             {campaignDetails.type === "open"
//                               ? "Open (no approval needed to join)"
//                               : "Approval-based (application required)"}
//                           </p>
//                         </div>
//                         <div className="bg-neutral-950 p-4 rounded-lg border border-neutral-800">
//                           <h4 className="font-medium text-white mb-1 flex items-center">
//                             <Calendar className="h-4 w-4 mr-2 text-blue-500" />
//                             Deadline
//                           </h4>
//                           <p className="text-neutral-300">
//                             {new Date(
//                               campaignDetails.deadline
//                             ).toLocaleDateString()}
//                           </p>
//                         </div>
//                       </div>
//                     </div>
//                   </CardContent>
//                 </Card>
//               </div>

//               {/* Right column - Payment and stats */}
//               <div className="space-y-6">
//                 <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
//                   <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
//                     <CardTitle className="text-lg text-white flex items-center">
//                       <Coins className="h-4 w-4 mr-2 text-blue-500" />
//                       Payment Details
//                     </CardTitle>
//                   </CardHeader>
//                   <CardContent className="space-y-4 p-6">
//                     <div className="space-y-3">
//                       <div className="flex justify-between items-center">
//                         <span className="text-neutral-300">Base payment:</span>
//                         <span className="font-medium text-white">
//                           ${campaignDetails.payments.baseFee}
//                         </span>
//                       </div>
//                       <div className="flex justify-between items-center">
//                         <span className="text-neutral-300">
//                           Performance bonus:
//                         </span>
//                         <span className="font-medium text-white">
//                           ${campaignDetails.payments.bonusFee}
//                         </span>
//                       </div>
//                       <div className="flex justify-between items-center border-t border-neutral-800 pt-3 mt-3">
//                         <span className="font-medium text-white">
//                           Maximum per post:
//                         </span>
//                         <span className="font-bold text-blue-500">
//                           $
//                           {campaignDetails.payments.baseFee +
//                             campaignDetails.payments.bonusFee}
//                         </span>
//                       </div>
//                     </div>

//                     <div className="bg-neutral-950 p-4 rounded-lg border border-neutral-800">
//                       <div className="flex items-start gap-2">
//                         <Info className="h-5 w-5 mt-0.5 text-blue-500" />
//                         <div>
//                           <p className="font-medium text-white">
//                             Bonus Requirements:
//                           </p>
//                           <p className="text-neutral-300">
//                             Achieve {campaignDetails.payments.bonusThreshold}+{" "}
//                             {campaignDetails.payments.bonusMetric} to unlock
//                             your bonus payment
//                           </p>
//                         </div>
//                       </div>
//                     </div>
//                   </CardContent>
//                 </Card>

//                 {userType === "brand" && (
//                   <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
//                     <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
//                       <CardTitle className="text-lg text-white flex items-center">
//                         <BarChart3 className="h-4 w-4 mr-2 text-blue-500" />
//                         Campaign Budget
//                       </CardTitle>
//                     </CardHeader>
//                     <CardContent className="space-y-4 p-6">
//                       <div className="space-y-3">
//                         <div className="flex justify-between items-center">
//                           <span className="text-neutral-300">
//                             Total budget:
//                           </span>
//                           <span className="font-medium text-white">
//                             ${campaignDetails.budget.total}
//                           </span>
//                         </div>
//                         <div className="flex justify-between items-center">
//                           <span className="text-neutral-300">Spent:</span>
//                           <span className="font-medium text-amber-500">
//                             ${campaignDetails.budget.spent}
//                           </span>
//                         </div>
//                         <div className="flex justify-between items-center border-t border-neutral-800 pt-3 mt-3">
//                           <span className="font-medium text-white">
//                             Remaining:
//                           </span>
//                           <span className="font-bold text-green-500">
//                             ${campaignDetails.budget.remaining}
//                           </span>
//                         </div>
//                       </div>

//                       <div className="mt-4">
//                         <div className="flex justify-between text-xs mb-1">
//                           <span className="text-neutral-400">
//                             {Math.round(
//                               (campaignDetails.budget.spent /
//                                 campaignDetails.budget.total) *
//                                 100
//                             )}
//                             %
//                           </span>
//                           <span className="text-neutral-400">
//                             ${campaignDetails.budget.spent} of $
//                             {campaignDetails.budget.total}
//                           </span>
//                         </div>
//                         <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden">
//                           <div
//                             className="h-full bg-blue-500"
//                             style={{
//                               width: `${(campaignDetails.budget.spent / campaignDetails.budget.total) * 100}%`,
//                             }}
//                           ></div>
//                         </div>
//                       </div>
//                     </CardContent>
//                   </Card>
//                 )}

//                 <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
//                   <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
//                     <CardTitle className="text-lg text-white flex items-center">
//                       <TrendingUp className="h-4 w-4 mr-2 text-blue-500" />
//                       Campaign Stats
//                     </CardTitle>
//                   </CardHeader>
//                   <CardContent className="p-6">
//                     <div className="grid grid-cols-2 gap-4">
//                       <div className="text-center p-4 rounded-lg border border-neutral-800 bg-neutral-950">
//                         <div className="flex flex-col items-center">
//                           <Users className="h-5 w-5 text-blue-500 mb-2" />
//                           <p className="text-2xl font-bold text-white">
//                             {campaignDetails.stats.approvedCreators}
//                           </p>
//                           <p className="text-xs text-neutral-400 mt-1">
//                             Creators
//                           </p>
//                         </div>
//                       </div>
//                       <div className="text-center p-4 rounded-lg border border-neutral-800 bg-neutral-950">
//                         <div className="flex flex-col items-center">
//                           <FileText className="h-5 w-5 text-blue-500 mb-2" />
//                           <p className="text-2xl font-bold text-white">
//                             {campaignDetails.stats.publishedContent}
//                           </p>
//                           <p className="text-xs text-neutral-400 mt-1">Posts</p>
//                         </div>
//                       </div>
//                       <div className="text-center p-4 rounded-lg border border-neutral-800 bg-neutral-950">
//                         <div className="flex flex-col items-center">
//                           <MessageSquare className="h-5 w-5 text-blue-500 mb-2" />
//                           <p className="text-2xl font-bold text-white">
//                             {campaignDetails.stats.averageEngagement}
//                           </p>
//                           <p className="text-xs text-neutral-400 mt-1">
//                             Avg. Engagement
//                           </p>
//                         </div>
//                       </div>
//                       <div className="text-center p-4 rounded-lg border border-neutral-800 bg-neutral-950">
//                         <div className="flex flex-col items-center">
//                           <ExternalLink className="h-5 w-5 text-blue-500 mb-2" />
//                           <p className="text-2xl font-bold text-white">
//                             {campaignDetails.stats.clicks}
//                           </p>
//                           <p className="text-xs text-neutral-400 mt-1">
//                             Link Clicks
//                           </p>
//                         </div>
//                       </div>
//                     </div>
//                   </CardContent>
//                 </Card>
//               </div>
//             </div>
//           </TabsContent>

//           {/* Content Tab */}
//           <TabsContent value="content">
//             <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
//               <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
//                 <CardTitle className="text-lg text-white">
//                   Campaign Content
//                 </CardTitle>
//               </CardHeader>
//               <CardContent className="p-6">
//                 {contentSubmissions.length === 0 ? (
//                   <div className="text-center py-12 bg-neutral-950 rounded-lg border border-neutral-800">
//                     <p className="text-neutral-400 mb-4">
//                       No content has been published yet
//                     </p>
//                     {userType === ("creator" as UserType) && (
//                       <Button
//                         className="bg-blue-500 hover:bg-blue-600 text-white"
//                         onClick={
//                           campaignDetails.type === "open"
//                             ? handleCreateContent
//                             : handleApplyCampaign
//                         }
//                       >
//                         {campaignDetails.type === "open"
//                           ? "Create Content"
//                           : "Apply to Campaign"}
//                       </Button>
//                     )}
//                   </div>
//                 ) : (
//                   <div className="space-y-6">
//                     {contentSubmissions.map((submission) => (
//                       <div
//                         key={submission.id}
//                         className="rounded-xl overflow-hidden border border-neutral-800 bg-neutral-950"
//                       >
//                         <div className="bg-neutral-950 p-4 flex justify-between items-start border-b border-neutral-800">
//                           <div className="flex items-center gap-3">
//                             <div className="h-10 w-10 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
//                               <span className="font-semibold text-blue-500">
//                                 {submission.creatorName.charAt(0)}
//                               </span>
//                             </div>

//                             <div>
//                               <div className="flex items-center gap-1">
//                                 <h3 className="font-semibold text-white">
//                                   {submission.creatorName}
//                                 </h3>
//                                 <span className="text-sm text-neutral-400">
//                                   {submission.creatorHandle}
//                                 </span>
//                               </div>
//                               <p className="text-sm text-neutral-400">
//                                 {submission.status === "published"
//                                   ? "Published:"
//                                   : "Submitted:"}{" "}
//                                 {new Date(
//                                   submission.publishedAt ||
//                                     submission.submittedAt
//                                 ).toLocaleDateString()}
//                               </p>
//                             </div>
//                           </div>

//                           <div
//                             className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusVariant(submission.status)}`}
//                           >
//                             {submission.status.charAt(0).toUpperCase() +
//                               submission.status.slice(1)}
//                           </div>
//                         </div>

//                         <div className="p-4">
//                           <p className="text-white mb-4">
//                             {submission.content}
//                           </p>

//                           {submission.hasMedia && (
//                             <div className="rounded-xl overflow-hidden bg-neutral-800 h-60 mb-4 flex items-center justify-center">
//                               <p className="text-sm text-neutral-500">
//                                 Media Preview
//                               </p>
//                             </div>
//                           )}

//                           {submission.status === "published" &&
//                             submission.stats && (
//                               <div className="grid grid-cols-4 gap-4 mt-6 p-4 rounded-lg bg-neutral-900 border border-neutral-800">
//                                 <div className="text-center">
//                                   <div className="flex items-center justify-center mb-2">
//                                     <Heart className="h-5 w-5 text-red-500" />
//                                   </div>
//                                   <p className="text-xl font-bold text-white">
//                                     {submission.stats.likes}
//                                   </p>
//                                   <p className="text-xs text-neutral-400 mt-1">
//                                     Likes
//                                   </p>
//                                 </div>
//                                 <div className="text-center">
//                                   <div className="flex items-center justify-center mb-2">
//                                     <Repeat className="h-5 w-5 text-green-500" />
//                                   </div>
//                                   <p className="text-xl font-bold text-white">
//                                     {submission.stats.retweets}
//                                   </p>
//                                   <p className="text-xs text-neutral-400 mt-1">
//                                     Retweets
//                                   </p>
//                                 </div>
//                                 <div className="text-center">
//                                   <div className="flex items-center justify-center mb-2">
//                                     <MessageCircle className="h-5 w-5 text-blue-500" />
//                                   </div>
//                                   <p className="text-xl font-bold text-white">
//                                     {submission.stats.replies}
//                                   </p>
//                                   <p className="text-xs text-neutral-400 mt-1">
//                                     Replies
//                                   </p>
//                                 </div>
//                                 <div className="text-center">
//                                   <div className="flex items-center justify-center mb-2">
//                                     <TrendingUp className="h-5 w-5 text-purple-500" />
//                                   </div>
//                                   <p className="text-xl font-bold text-white">
//                                     {submission.stats.engagement}
//                                   </p>
//                                   <p className="text-xs text-neutral-400 mt-1">
//                                     Total
//                                   </p>
//                                 </div>
//                               </div>
//                             )}

//                           {submission.status === "published" &&
//                             submission.payments && (
//                               <div className="mt-6 p-4 rounded-lg bg-neutral-900 border border-neutral-800">
//                                 <div className="flex justify-between items-center mb-3">
//                                   <h4 className="font-medium text-white flex items-center">
//                                     <Coins className="h-4 w-4 mr-2 text-blue-500" />
//                                     Payment Status
//                                   </h4>
//                                   <div className="text-right">
//                                     <p className="font-medium text-white">
//                                       ${submission.payments.totalPaid} paid
//                                     </p>
//                                     <p className="text-sm text-neutral-400 mt-1">
//                                       {submission.payments.bonusPaid
//                                         ? "All payments completed"
//                                         : `Base payment received, bonus ${submission.payments.bonusProgress}% complete`}
//                                     </p>
//                                   </div>
//                                 </div>

//                                 {!submission.payments.bonusPaid && (
//                                   <div>
//                                     <div className="flex justify-between text-xs mb-1">
//                                       <span className="text-neutral-400">
//                                         Progress to bonus
//                                       </span>
//                                       <span className="text-neutral-400">
//                                         {submission.payments.bonusProgress}%
//                                       </span>
//                                     </div>
//                                     <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden">
//                                       <div
//                                         className="h-full bg-blue-500"
//                                         style={{
//                                           width: `${submission.payments.bonusProgress}%`,
//                                         }}
//                                       ></div>
//                                     </div>
//                                   </div>
//                                 )}
//                               </div>
//                             )}

//                           <div className="flex justify-end mt-4">
//                             {submission.status === "published" &&
//                               submission.tweetUrl && (
//                                 <Button
//                                   variant="outline"
//                                   size="sm"
//                                   className="bg-transparent border border-neutral-800 text-neutral-300 hover:bg-neutral-900 hover:text-white"
//                                   onClick={() =>
//                                     window.open(submission.tweetUrl, "_blank")
//                                   }
//                                 >
//                                   <ExternalLink className="mr-2 h-4 w-4" />
//                                   View on Twitter
//                                 </Button>
//                               )}

//                             {submission.status === "pending" &&
//                               userType === "brand" && (
//                                 <div className="flex gap-2">
//                                   <Button
//                                     variant="outline"
//                                     size="sm"
//                                     className="bg-transparent border border-neutral-800 text-neutral-300 hover:bg-neutral-900 hover:text-white"
//                                   >
//                                     Request Changes
//                                   </Button>
//                                   <Button
//                                     size="sm"
//                                     className="bg-blue-500 hover:bg-blue-600 text-white"
//                                   >
//                                     Approve Content
//                                   </Button>
//                                 </div>
//                               )}
//                           </div>
//                         </div>
//                       </div>
//                     ))}
//                   </div>
//                 )}
//               </CardContent>
//             </Card>
//           </TabsContent>

//           {/* Creators Tab */}
//           <TabsContent value="creators">
//             <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
//               <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
//                 <CardTitle className="text-lg text-white">
//                   Campaign Creators
//                 </CardTitle>
//               </CardHeader>
//               <CardContent className="p-6">
//                 {campaignCreators.length === 0 ? (
//                   <div className="text-center py-12 bg-neutral-950 rounded-lg border border-neutral-800">
//                     <p className="text-neutral-400 mb-4">
//                       No creators have joined yet
//                     </p>
//                     {userType === ("creator" as UserType) && (
//                       <Button
//                         className="bg-blue-500 hover:bg-blue-600 text-white"
//                         onClick={handleApplyCampaign}
//                       >
//                         Apply to Campaign
//                       </Button>
//                     )}
//                   </div>
//                 ) : (
//                   <div className="space-y-4">
//                     {campaignCreators.map((creator) => (
//                       <div
//                         key={creator.id}
//                         className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 hover:bg-neutral-900 transition-colors"
//                       >
//                         <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
//                           <div className="flex items-start gap-3">
//                             <div className="h-12 w-12 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
//                               <span className="font-semibold text-blue-500">
//                                 {creator.name.charAt(0)}
//                               </span>
//                             </div>

//                             <div>
//                               <div className="flex items-center gap-1">
//                                 <h3 className="font-semibold text-white">
//                                   {creator.name}
//                                 </h3>
//                                 <span className="text-sm text-neutral-400">
//                                   {creator.handle}
//                                 </span>
//                               </div>
//                               <p className="text-sm text-neutral-400 mt-1">
//                                 {creator.followers.toLocaleString()} followers
//                               </p>
//                             </div>
//                           </div>

//                           <div className="flex items-center gap-4 md:gap-8">
//                             <div className="text-center">
//                               <p className="text-lg font-bold text-white">
//                                 {creator.contentCount}
//                               </p>
//                               <p className="text-xs text-neutral-400 mt-1">
//                                 Posts
//                               </p>
//                             </div>
//                             <div className="text-center">
//                               <p className="text-lg font-bold text-white">
//                                 {creator.totalEngagement}
//                               </p>
//                               <p className="text-xs text-neutral-400 mt-1">
//                                 Engagement
//                               </p>
//                             </div>
//                             {userType === "brand" && (
//                               <div className="text-center">
//                                 <p className="text-lg font-bold text-white">
//                                   ${creator.earnings}
//                                 </p>
//                                 <p className="text-xs text-neutral-400 mt-1">
//                                   Paid
//                                 </p>
//                               </div>
//                             )}
//                             <div
//                               className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusVariant(creator.status)}`}
//                             >
//                               {creator.status.charAt(0).toUpperCase() +
//                                 creator.status.slice(1)}
//                             </div>
//                           </div>
//                         </div>
//                       </div>
//                     ))}
//                   </div>
//                 )}
//               </CardContent>
//             </Card>
//           </TabsContent>

//           {/* Analytics Tab - Brand only */}
//           {userType === "brand" && (
//             <TabsContent value="analytics">
//               <Card className="bg-neutral-900 border-neutral-800 rounded-xl shadow-md overflow-hidden">
//                 <CardHeader className="border-b border-neutral-800 bg-neutral-950/50 pb-4">
//                   <CardTitle className="text-lg text-white">
//                     Campaign Analytics
//                   </CardTitle>
//                 </CardHeader>
//                 <CardContent className="p-6">
//                   <div className="border border-neutral-800 rounded-xl p-4 h-64 flex items-center justify-center mb-6 bg-neutral-950">
//                     <p className="text-neutral-400">
//                       Campaign performance charts would be displayed here
//                     </p>
//                   </div>

//                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
//                     <div>
//                       <h3 className="font-medium text-lg mb-4 text-white flex items-center">
//                         <MessageSquare className="h-4 w-4 mr-2 text-blue-500" />
//                         Engagement Breakdown
//                       </h3>
//                       <div className="border border-neutral-800 rounded-xl p-4 h-48 flex items-center justify-center bg-neutral-950">
//                         <p className="text-neutral-400">
//                           Engagement distribution chart
//                         </p>
//                       </div>
//                     </div>

//                     <div>
//                       <h3 className="font-medium text-lg mb-4 text-white flex items-center">
//                         <Coins className="h-4 w-4 mr-2 text-blue-500" />
//                         ROI Analysis
//                       </h3>
//                       <div className="border border-neutral-800 rounded-xl p-4 h-48 flex items-center justify-center bg-neutral-950">
//                         <p className="text-neutral-400">
//                           Cost per engagement metrics
//                         </p>
//                       </div>
//                     </div>
//                   </div>

//                   <div className="border border-neutral-800 rounded-xl p-5 bg-neutral-950">
//                     <div className="flex items-start">
//                       <TrendingUp className="h-5 w-5 mr-3 mt-0.5 text-blue-500" />
//                       <div>
//                         <h4 className="font-medium text-white">
//                           Campaign Insights
//                         </h4>
//                         <p className="text-neutral-300 mt-2">
//                           This campaign is performing 15% better than average in
//                           terms of engagement. Content with outdoor settings is
//                           generating the most interactions. Consider extending
//                           the campaign deadline to maximize results.
//                         </p>
//                       </div>
//                     </div>
//                   </div>
//                 </CardContent>
//               </Card>
//             </TabsContent>
//           )}
//         </Tabs>
//       </div>
//     </div>
//   );
// }
