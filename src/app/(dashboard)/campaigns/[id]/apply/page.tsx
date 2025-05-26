// File: app/campaigns/[id]/apply/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  HelpCircle,
  Loader2,
  TrendingUp,
  Users,
  Clock,
  DollarSign,
  Sparkles,
  AlertCircle,
  Info,
  Target,
  Zap,
  UserCheck,
  Award,
  Tag,
  FileText,
  MapPin,
} from "lucide-react";
import { cn } from "@/utils/ts-merge";
import {
  useCampaign,
  useApplyToCampaign,
  Campaign,
} from "@/hooks/helm/campaign-management-data-access";
import { useTransactionToast } from "@/components/ui/ui-layout";
import toast from "react-hot-toast";

// Form validation interface
interface ApplicationFormData {
  pitch: string;
  mediaLinks: string[];
  engagementStats: {
    followerCount?: number;
    averageEngagement?: number;
    recentPostPerformance?: string;
    audienceDemo?: string;
  };
  acceptTerms: boolean;
  followRequirements: boolean;
  portfolio: {
    link1: string;
    link2: string;
    link3: string;
  };
}

// Form validation errors
interface FormErrors {
  pitch?: string;
  mediaLinks?: string;
  acceptTerms?: string;
  followRequirements?: string;
  portfolio?: string;
  engagementStats?: string;
}

export default function CampaignApplication({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  const { connected, publicKey } = useWallet();
  const transactionToast = useTransactionToast();

  // Hooks for data fetching and mutations
  const {
    data: campaign,
    isLoading: isCampaignLoading,
    error: campaignError,
  } = useCampaign({
    campaignId: params.id,
  });

  const { mutateAsync: applyToCampaign, isPending: isSubmitting } =
    useApplyToCampaign();

  // Component state
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<ApplicationFormData>({
    pitch: "",
    mediaLinks: [],
    engagementStats: {},
    acceptTerms: false,
    followRequirements: false,
    portfolio: {
      link1: "",
      link2: "",
      link3: "",
    },
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [userProfile, setUserProfile] = useState<any>(null);

  // Load user profile from localStorage
  useEffect(() => {
    const loadUserProfile = () => {
      const userId = localStorage.getItem("helm_app_current_user_id");
      if (userId) {
        const userDetailsStr = localStorage.getItem(
          `helm_app_${userId}_user_details`
        );
        if (userDetailsStr) {
          try {
            const userDetails = JSON.parse(userDetailsStr);
            setUserProfile(userDetails);

            // Pre-fill engagement stats if available
            setFormData((prev) => ({
              ...prev,
              engagementStats: {
                followerCount: userDetails.followers_count || 0,
                averageEngagement: userDetails.average_engagement || 0,
                audienceDemo: userDetails.audience_type || "",
              },
            }));
          } catch (e) {
            console.error("Error parsing user details:", e);
          }
        }
      }
    };

    if (connected) {
      loadUserProfile();
    }
  }, [connected]);

  // // Redirect if not connected
  // useEffect(() => {
  //   if (!connected) {
  //     toast.error("Please connect your wallet to apply for campaigns");
  //     router.push(`/campaigns/${params.id}`);
  //   }
  // }, [connected, params.id, router]);

  // Check if user meets campaign requirements
  const meetsCampaignRequirements = () => {
    if (!campaign || !userProfile) return false;

    // Check minimum followers
    if (
      campaign.minFollowers > 0 &&
      (!userProfile.followers_count ||
        userProfile.followers_count < campaign.minFollowers)
    ) {
      return false;
    }

    // Check verification requirement
    if (campaign.verifiedOnly && !userProfile.verified) {
      return false;
    }

    return true;
  };

  // Get campaign type info for display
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

  // Calculate total potential earnings
  const calculateTotalEarnings = () => {
    if (!campaign) return 0;

    if (campaign.campaignType === "bounty") {
      return (
        (campaign.prizes?.reduce((sum, prize) => sum + prize.amount, 0) || 0) /
        1_000_000
      );
    } else {
      const basePayment = campaign.baseFee || 0;
      const maxBonus = campaign.enablePerformanceBonus
        ? campaign.engagementMetrics?.reduce(
            (sum, metric) => sum + (metric.value * metric.threshold || 0),
            0
          ) / 1_000_000 || 0
        : 0;
      return basePayment + maxBonus;
    }
  };

  // Form validation
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (step === 1) {
      if (!formData.pitch.trim()) {
        newErrors.pitch =
          "Please explain why you're a good fit for this campaign";
      } else if (formData.pitch.length < 50) {
        newErrors.pitch =
          "Please provide a more detailed explanation (minimum 50 characters)";
      }

      // Validate portfolio links
      const portfolioLinks = Object.values(formData.portfolio).filter((link) =>
        link.trim()
      );
      if (portfolioLinks.length === 0) {
        newErrors.portfolio = "Please provide at least one portfolio link";
      } else {
        // Validate URL format
        const urlPattern = /^https?:\/\/.+/;
        const invalidLinks = portfolioLinks.filter(
          (link) => !urlPattern.test(link)
        );
        if (invalidLinks.length > 0) {
          newErrors.portfolio =
            "Please provide valid URLs (starting with http:// or https://)";
        }
      }
    }

    if (step === 2) {
      if (!formData.acceptTerms) {
        newErrors.acceptTerms =
          "You must accept the campaign terms and conditions";
      }

      if (!formData.followRequirements) {
        newErrors.followRequirements =
          "You must confirm you will follow campaign requirements";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form input changes
  const handleInputChange = (field: keyof ApplicationFormData, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));

    // Clear errors for this field
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // Handle portfolio link changes
  const handlePortfolioChange = (
    linkKey: keyof ApplicationFormData["portfolio"],
    value: string
  ) => {
    setFormData((prev) => ({
      ...prev,
      portfolio: { ...prev.portfolio, [linkKey]: value },
    }));

    if (errors.portfolio) {
      setErrors((prev) => ({ ...prev, portfolio: undefined }));
    }
  };

  // Handle engagement stats changes
  const handleEngagementStatsChange = (field: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      engagementStats: { ...prev.engagementStats, [field]: value },
    }));
  };

  // Handle checkbox changes
  const handleCheckboxChange = (
    field: keyof ApplicationFormData,
    checked: boolean
  ) => {
    setFormData((prev) => ({ ...prev, [field]: checked }));

    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // Navigate between steps
  const nextStep = () => {
    if (validateForm()) {
      setStep((prev) => prev + 1);
    }
  };

  const prevStep = () => setStep((prev) => prev - 1);

  // Submit application
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm() || !campaign || !userProfile) {
      return;
    }

    try {
      // Prepare media links array
      const mediaLinks = Object.values(formData.portfolio)
        .filter((link) => link.trim())
        .concat(formData.mediaLinks.filter((link) => link.trim()));

      // Submit application
      await applyToCampaign({
        campaignId: params.id,
        pitch: formData.pitch,
        mediaLinks,
        engagementStats: formData.engagementStats,
      });

      toast.success("Application submitted successfully!");
      router.push("/dashboard?tab=applications");
    } catch (error) {
      console.error("Error submitting application:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to submit application. Please try again."
      );
    }
  };

  // Loading state
  if (isCampaignLoading) {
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
  if (campaignError || !campaign) {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="container mx-auto py-8 max-w-5xl px-4">
          <Button
            variant="ghost"
            className="mb-6 text-neutral-300 hover:text-white hover:bg-neutral-800"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to campaigns
          </Button>

          <div className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
            <h3 className="text-xl font-medium text-white mb-2">
              {campaignError instanceof Error
                ? campaignError.message
                : "Failed to load campaign"}
            </h3>
            <p className="text-neutral-400 mb-6">
              Unable to load campaign details. Please try again later.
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

  // Check if user is the campaign owner
  if (campaign.ownerId === userProfile?.user_id) {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="container mx-auto py-8 max-w-5xl px-4">
          <Button
            variant="ghost"
            className="mb-6 text-neutral-300 hover:text-white hover:bg-neutral-800"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to campaign
          </Button>

          <div className="flex flex-col items-center justify-center py-12">
            <Info className="h-16 w-16 text-blue-500 mb-4" />
            <h3 className="text-xl font-medium text-white mb-2">
              You own this campaign
            </h3>
            <p className="text-neutral-400 mb-6">
              Campaign owners cannot apply to their own campaigns.
            </p>
            <Button
              onClick={() => router.push(`/campaigns/${params.id}`)}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Manage Campaign
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Check if campaign is not active
  if (campaign.status !== "active") {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="container mx-auto py-8 max-w-5xl px-4">
          <Button
            variant="ghost"
            className="mb-6 text-neutral-300 hover:text-white hover:bg-neutral-800"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to campaign
          </Button>

          <div className="flex flex-col items-center justify-center py-12">
            <Clock className="h-16 w-16 text-amber-500 mb-4" />
            <h3 className="text-xl font-medium text-white mb-2">
              Campaign {campaign.status}
            </h3>
            <p className="text-neutral-400 mb-6">
              This campaign is not currently accepting applications.
            </p>
            <Button
              onClick={() => router.push("/campaigns")}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Browse Active Campaigns
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const campaignTypeInfo = getCampaignTypeInfo(campaign.campaignType);
  const TypeIcon = campaignTypeInfo.icon;

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto py-8 max-w-5xl px-4">
        <Button
          variant="ghost"
          className="mb-6 text-neutral-300 hover:text-white hover:bg-neutral-800"
          onClick={() => router.back()}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to campaign
        </Button>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Campaign summary sidebar */}
          <div>
            <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-md">
              <CardHeader className="border-b border-neutral-800 bg-neutral-950 pb-4">
                <div className="flex items-center gap-3">
                  {campaign.brandLogo ? (
                    <div className="h-12 w-12 rounded-full border border-neutral-800 overflow-hidden bg-neutral-900 flex items-center justify-center">
                      <img
                        src={campaign.brandLogo}
                        alt={campaign.brandName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="h-12 w-12 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-lg">
                      {campaign.brandName?.charAt(0) || "B"}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-1">
                      <CardTitle className="text-white">
                        {campaign.brandName}
                      </CardTitle>
                      {campaign.brandVerified && (
                        <Sparkles className="h-4 w-4 text-blue-400" />
                      )}
                    </div>
                    <CardDescription className="text-neutral-400">
                      Verified Brand
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <div className="p-4 bg-blue-500/10 border-b border-neutral-800">
                  <h3 className="font-semibold text-lg text-white">
                    {campaign.name}
                  </h3>
                  <p className="text-neutral-300 mt-1 text-sm">
                    {campaign.description}
                  </p>
                </div>

                {/* Campaign Type */}
                <div className="p-4 border-b border-neutral-800">
                  <Badge className={campaignTypeInfo.color}>
                    <TypeIcon className="h-3 w-3 mr-1" />
                    {campaignTypeInfo.label}
                  </Badge>
                  <p className="text-neutral-400 text-sm mt-2">
                    {campaignTypeInfo.description}
                  </p>
                </div>

                {/* Payment Information */}
                <div className="p-4 space-y-1 bg-gradient-to-r from-blue-950/30 to-neutral-900 border-b border-neutral-800">
                  <div className="flex items-center gap-2 text-blue-400">
                    <DollarSign className="h-4 w-4" />
                    <h4 className="font-medium">
                      {campaign.campaignType === "bounty"
                        ? "Prize Pool"
                        : "Payment"}
                    </h4>
                  </div>

                  {campaign.campaignType === "bounty" ? (
                    <div className="ml-6 space-y-2">
                      {campaign.prizes?.map((prize, index) => (
                        <div
                          key={index}
                          className="flex justify-between text-sm"
                        >
                          <span className="text-neutral-400">
                            {prize.label}:
                          </span>
                          <span className="font-medium text-white">
                            ${prize.amount}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between text-sm border-t border-neutral-700 pt-2 mt-2">
                        <span className="text-neutral-400">Total Pool:</span>
                        <span className="font-medium text-blue-400">
                          ${calculateTotalEarnings()}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="ml-6 space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Base payment:</span>
                        <span className="font-medium text-white">
                          ${campaign.baseFee}
                        </span>
                      </div>
                      {campaign.enablePerformanceBonus && (
                        <div className="flex justify-between">
                          <span className="text-neutral-400">Max bonus:</span>
                          <span className="font-medium text-white">
                            +$
                            {campaign.engagementMetrics?.reduce(
                              (sum, metric) =>
                                sum +
                                (metric.value * metric.threshold || 0) /
                                  1_000_000,
                              0
                            ) || 0}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-neutral-700 pt-1 mt-2">
                        <span className="text-neutral-400">Maximum:</span>
                        <span className="font-medium text-blue-400">
                          ${calculateTotalEarnings()}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Requirements Check */}
                <div className="p-4 space-y-1 border-b border-neutral-800">
                  <div className="flex items-center gap-2 text-blue-400">
                    <UserCheck className="h-4 w-4" />
                    <h4 className="font-medium">Eligibility</h4>
                  </div>

                  <div className="ml-6 space-y-2 mt-2">
                    {campaign.minFollowers > 0 && (
                      <div className="flex items-center gap-2">
                        <div
                          className={cn(
                            "h-4 w-4 rounded-full flex items-center justify-center text-xs",
                            userProfile?.followers_count >=
                              campaign.minFollowers
                              ? "bg-green-500/20 text-green-400"
                              : "bg-red-500/20 text-red-400"
                          )}
                        >
                          {userProfile?.followers_count >=
                          campaign.minFollowers ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            "!"
                          )}
                        </div>
                        <span className="text-neutral-300 text-sm">
                          {campaign.minFollowers.toLocaleString()}+ followers
                        </span>
                      </div>
                    )}

                    {campaign.verifiedOnly && (
                      <div className="flex items-center gap-2">
                        <div
                          className={cn(
                            "h-4 w-4 rounded-full flex items-center justify-center text-xs",
                            userProfile?.verified
                              ? "bg-green-500/20 text-green-400"
                              : "bg-red-500/20 text-red-400"
                          )}
                        >
                          {userProfile?.verified ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            "!"
                          )}
                        </div>
                        <span className="text-neutral-300 text-sm">
                          Verified account required
                        </span>
                      </div>
                    )}

                    {!meetsCampaignRequirements() && (
                      <div className="bg-red-950/30 border border-red-800/50 rounded-lg p-3 mt-3">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 text-red-400 mt-0.5 flex-shrink-0" />
                          <div className="text-sm">
                            <p className="text-red-400 font-medium">
                              Requirements Not Met
                            </p>
                            <p className="text-red-300 mt-1">
                              You don't meet all the requirements for this
                              campaign.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Campaign Stats */}
                <div className="p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-neutral-400">
                      Campaign status
                    </span>
                    <Badge className="bg-green-500/20 text-green-400 text-xs">
                      Active
                    </Badge>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-sm text-neutral-400">
                      Applications
                    </span>
                    <span className="text-sm text-white">
                      {campaign.applicationCount || 0}
                      {campaign.maxCreators && ` / ${campaign.maxCreators}`}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-sm text-neutral-400">Deadline</span>
                    <span className="text-sm text-white flex items-center gap-1">
                      <Clock className="h-3 w-3 text-neutral-400" />
                      {new Date(
                        parseInt(campaign.endDate)
                      ).toLocaleDateString()}
                    </span>
                  </div>

                  {campaign.daysRemaining !== undefined && (
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-neutral-400">
                        Time left
                      </span>
                      <span className="text-sm text-amber-400">
                        {campaign.daysRemaining} days
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Application form */}
          <div className="md:col-span-2">
            <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-md">
              <CardHeader className="border-b border-neutral-800 bg-gradient-to-r from-blue-950/30 to-neutral-900">
                <CardTitle className="text-xl font-semibold text-white">
                  Apply to this Campaign
                </CardTitle>
                <CardDescription className="text-neutral-400">
                  {campaign.campaignType === "bounty"
                    ? "Submit your application to compete in this bounty campaign"
                    : "Submit your application to join this campaign"}
                </CardDescription>

                {/* Step indicator */}
                <div className="w-full mt-4 flex items-center">
                  <div
                    className={cn(
                      "h-1 flex-1 rounded-l-full",
                      step >= 1 ? "bg-blue-500" : "bg-neutral-700"
                    )}
                  />
                  <div
                    className={cn(
                      "h-1 flex-1 rounded-r-full",
                      step >= 2 ? "bg-blue-500" : "bg-neutral-700"
                    )}
                  />
                </div>
                <div className="flex justify-between text-xs text-neutral-400 mt-1">
                  <span>Application Details</span>
                  <span>Review & Submit</span>
                </div>
              </CardHeader>

              <form onSubmit={handleSubmit}>
                <CardContent className="p-6 space-y-6">
                  {step === 1 ? (
                    <>
                      {/* Pitch Section */}
                      <div className="space-y-2">
                        <Label htmlFor="pitch" className="text-white">
                          Why are you a good fit for this campaign? *
                        </Label>
                        <Textarea
                          id="pitch"
                          placeholder="Explain why you'd be a great creator for this campaign. Include your experience with similar content, your audience, and how you plan to approach this project..."
                          rows={5}
                          value={formData.pitch}
                          onChange={(e) =>
                            handleInputChange("pitch", e.target.value)
                          }
                          className={cn(
                            "bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500",
                            errors.pitch &&
                              "border-red-500 focus:border-red-500"
                          )}
                        />
                        {errors.pitch && (
                          <p className="text-red-400 text-sm">{errors.pitch}</p>
                        )}
                        <p className="text-neutral-500 text-xs">
                          {formData.pitch.length}/500 characters (minimum 50)
                        </p>
                      </div>

                      {/* Portfolio Links */}
                      <div className="space-y-2">
                        <Label className="text-white">Portfolio Links *</Label>
                        <p className="text-neutral-400 text-sm">
                          Share links to your best content similar to this
                          campaign
                        </p>

                        <div className="space-y-3">
                          {(["link1", "link2", "link3"] as const).map(
                            (linkKey, index) => (
                              <div key={linkKey}>
                                <Input
                                  placeholder={`Portfolio link ${index + 1} ${index === 0 ? "(required)" : "(optional)"}`}
                                  value={formData.portfolio[linkKey]}
                                  onChange={(e) =>
                                    handlePortfolioChange(
                                      linkKey,
                                      e.target.value
                                    )
                                  }
                                  className={cn(
                                    "bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500",
                                    errors.portfolio &&
                                      "border-red-500 focus:border-red-500"
                                  )}
                                />
                              </div>
                            )
                          )}
                        </div>

                        {errors.portfolio && (
                          <p className="text-red-400 text-sm">
                            {errors.portfolio}
                          </p>
                        )}
                      </div>

                      {/* Engagement Stats */}
                      <div className="space-y-4">
                        <Label className="text-white">
                          Your Stats (Optional)
                        </Label>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <Label
                              htmlFor="followerCount"
                              className="text-neutral-300 text-sm"
                            >
                              Follower Count
                            </Label>
                            <Input
                              id="followerCount"
                              type="number"
                              placeholder="e.g., 10000"
                              value={
                                formData.engagementStats.followerCount || ""
                              }
                              onChange={(e) =>
                                handleEngagementStatsChange(
                                  "followerCount",
                                  parseInt(e.target.value) || undefined
                                )
                              }
                              className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500"
                            />
                          </div>

                          <div>
                            <Label
                              htmlFor="averageEngagement"
                              className="text-neutral-300 text-sm"
                            >
                              Average Engagement Rate (%)
                            </Label>
                            <Input
                              id="averageEngagement"
                              type="number"
                              step="0.1"
                              placeholder="e.g., 4.5"
                              value={
                                formData.engagementStats.averageEngagement || ""
                              }
                              onChange={(e) =>
                                handleEngagementStatsChange(
                                  "averageEngagement",
                                  parseFloat(e.target.value) || undefined
                                )
                              }
                              className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500"
                            />
                          </div>
                        </div>

                        <div>
                          <Label
                            htmlFor="recentPerformance"
                            className="text-neutral-300 text-sm"
                          >
                            Recent Post Performance
                          </Label>
                          <Textarea
                            id="recentPerformance"
                            placeholder="Describe your recent post performance, best-performing content types, etc."
                            rows={3}
                            value={
                              formData.engagementStats.recentPostPerformance ||
                              ""
                            }
                            onChange={(e) =>
                              handleEngagementStatsChange(
                                "recentPostPerformance",
                                e.target.value
                              )
                            }
                            className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500"
                          />
                        </div>

                        <div>
                          <Label
                            htmlFor="audienceDemo"
                            className="text-neutral-300 text-sm"
                          >
                            Audience Demographics
                          </Label>
                          <Input
                            id="audienceDemo"
                            placeholder="e.g., 18-34, tech-savvy professionals, global audience"
                            value={formData.engagementStats.audienceDemo || ""}
                            onChange={(e) =>
                              handleEngagementStatsChange(
                                "audienceDemo",
                                e.target.value
                              )
                            }
                            className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500"
                          />
                        </div>
                      </div>

                      {/* Campaign Guidelines Preview */}
                      {campaign.contentGuidelines && (
                        <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <FileText className="h-4 w-4 text-blue-400" />
                            <h4 className="font-medium text-white">
                              Campaign Guidelines
                            </h4>
                          </div>
                          <p className="text-neutral-300 text-sm leading-relaxed">
                            {campaign.contentGuidelines}
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      {/* Review Section */}
                      <div className="space-y-6">
                        <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4">
                          <h4 className="font-medium text-white mb-3 flex items-center">
                            <Target className="h-4 w-4 mr-2 text-blue-400" />
                            Application Summary
                          </h4>

                          <div className="space-y-3 text-sm">
                            <div>
                              <span className="text-neutral-400">
                                Campaign:
                              </span>
                              <span className="text-white ml-2">
                                {campaign.name}
                              </span>
                            </div>

                            <div>
                              <span className="text-neutral-400">
                                Your pitch:
                              </span>
                              <p className="text-white mt-1 bg-neutral-900 p-3 rounded-lg">
                                {formData.pitch.substring(0, 200)}
                                {formData.pitch.length > 200 && "..."}
                              </p>
                            </div>

                            <div>
                              <span className="text-neutral-400">
                                Portfolio links:
                              </span>
                              <div className="mt-1 space-y-1">
                                {Object.values(formData.portfolio)
                                  .filter((link) => link.trim())
                                  .map((link, index) => (
                                    <div
                                      key={index}
                                      className="flex items-center gap-2"
                                    >
                                      <ExternalLink className="h-3 w-3 text-blue-400" />
                                      <a
                                        href={link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-blue-400 hover:text-blue-300 text-sm truncate"
                                      >
                                        {link}
                                      </a>
                                    </div>
                                  ))}
                              </div>
                            </div>

                            {(formData.engagementStats.followerCount ||
                              formData.engagementStats.averageEngagement) && (
                              <div>
                                <span className="text-neutral-400">
                                  Your stats:
                                </span>
                                <div className="mt-1 text-white">
                                  {formData.engagementStats.followerCount && (
                                    <span className="mr-4">
                                      {formData.engagementStats.followerCount.toLocaleString()}{" "}
                                      followers
                                    </span>
                                  )}
                                  {formData.engagementStats
                                    .averageEngagement && (
                                    <span>
                                      {
                                        formData.engagementStats
                                          .averageEngagement
                                      }
                                      % avg engagement
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Terms and Conditions */}
                        <div className="space-y-4 border rounded-xl p-5 bg-neutral-800/30 border-neutral-700">
                          <div className="flex items-start space-x-3">
                            <Checkbox
                              id="followRequirements"
                              checked={formData.followRequirements}
                              onCheckedChange={(checked) =>
                                handleCheckboxChange(
                                  "followRequirements",
                                  checked === true
                                )
                              }
                              className={cn(
                                "h-4 w-4 data-[state=checked]:bg-blue-500 border-neutral-600",
                                errors.followRequirements && "border-red-500"
                              )}
                            />
                            <div className="grid gap-1.5 leading-none">
                              <label
                                htmlFor="followRequirements"
                                className="text-sm font-medium text-white leading-none cursor-pointer"
                              >
                                I understand and will follow all campaign
                                requirements
                              </label>
                              <p className="text-sm text-neutral-400">
                                Including content guidelines, deadlines, and
                                approval processes
                              </p>
                              {errors.followRequirements && (
                                <p className="text-red-400 text-xs">
                                  {errors.followRequirements}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-start space-x-3">
                            <Checkbox
                              id="acceptTerms"
                              checked={formData.acceptTerms}
                              onCheckedChange={(checked) =>
                                handleCheckboxChange(
                                  "acceptTerms",
                                  checked === true
                                )
                              }
                              className={cn(
                                "h-4 w-4 data-[state=checked]:bg-blue-500 border-neutral-600",
                                errors.acceptTerms && "border-red-500"
                              )}
                            />
                            <div className="grid gap-1.5 leading-none">
                              <label
                                htmlFor="acceptTerms"
                                className="text-sm font-medium text-white leading-none cursor-pointer"
                              >
                                I accept the campaign terms and conditions
                              </label>
                              <div className="flex items-center text-sm text-neutral-400">
                                <span>
                                  Including payment terms and content rights
                                </span>
                                <Button
                                  variant="link"
                                  size="sm"
                                  className="h-auto p-0 ml-1 text-blue-400 hover:text-blue-300"
                                  onClick={() => {
                                    // In a real implementation, this would open a terms modal
                                    alert(
                                      "Terms and conditions would be displayed in a modal"
                                    );
                                  }}
                                  type="button"
                                >
                                  View terms
                                  <ExternalLink className="h-3 w-3 ml-1" />
                                </Button>
                              </div>
                              {errors.acceptTerms && (
                                <p className="text-red-400 text-xs">
                                  {errors.acceptTerms}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Campaign-specific terms */}
                          {campaign.exclusivity && (
                            <div className="bg-amber-950/20 border border-amber-800/30 rounded-lg p-3">
                              <div className="flex items-start gap-2">
                                <Info className="h-4 w-4 text-amber-400 mt-0.5 flex-shrink-0" />
                                <div className="text-sm">
                                  <p className="text-amber-400 font-medium">
                                    Exclusivity Period
                                  </p>
                                  <p className="text-amber-300 mt-1">
                                    This campaign requires a{" "}
                                    {campaign.exclusivityDays}-day exclusivity
                                    period where you cannot promote competing
                                    products or services.
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}

                          {campaign.contentApproval && (
                            <div className="bg-blue-950/20 border border-blue-800/30 rounded-lg p-3">
                              <div className="flex items-start gap-2">
                                <Info className="h-4 w-4 text-blue-400 mt-0.5 flex-shrink-0" />
                                <div className="text-sm">
                                  <p className="text-blue-400 font-medium">
                                    Content Approval Required
                                  </p>
                                  <p className="text-blue-300 mt-1">
                                    All content must be approved before
                                    publishing. Up to {campaign.maxRevisions}{" "}
                                    revision
                                    {campaign.maxRevisions !== 1
                                      ? "s"
                                      : ""}{" "}
                                    allowed.
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* What happens next */}
                        <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 flex items-start">
                          <TrendingUp className="h-5 w-5 mr-3 mt-0.5 text-blue-400 flex-shrink-0" />
                          <div>
                            <p className="text-sm font-medium text-white">
                              What happens next?
                            </p>
                            <div className="text-sm mt-2 text-neutral-300 space-y-1">
                              {campaign.campaignType === "approval" ? (
                                <>
                                  <p>
                                    • The brand will review your application
                                    within 48 hours
                                  </p>
                                  <p>
                                    • If approved, you'll receive collaboration
                                    details
                                  </p>
                                  <p>
                                    • You can then start creating and submitting
                                    content
                                  </p>
                                  <p>
                                    • Content will be reviewed before
                                    publication
                                  </p>
                                </>
                              ) : campaign.campaignType === "bounty" ? (
                                <>
                                  <p>
                                    • Your application enters the competition
                                    pool
                                  </p>
                                  <p>• Create and submit your best content</p>
                                  <p>
                                    • Winners will be selected based on
                                    performance metrics
                                  </p>
                                  <p>
                                    • Prizes will be distributed according to
                                    ranking
                                  </p>
                                </>
                              ) : (
                                <>
                                  <p>
                                    • You'll be automatically approved for this
                                    open campaign
                                  </p>
                                  <p>• Start creating content immediately</p>
                                  <p>
                                    • Submit content for review and publication
                                  </p>
                                  <p>• Get paid upon successful completion</p>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Requirements not met warning */}
                        {!meetsCampaignRequirements() && (
                          <div className="bg-red-950/30 border border-red-800/50 rounded-xl p-4">
                            <div className="flex items-start gap-3">
                              <AlertCircle className="h-5 w-5 text-red-400 mt-0.5 flex-shrink-0" />
                              <div>
                                <p className="text-sm font-medium text-red-400">
                                  Requirements Not Met
                                </p>
                                <p className="text-sm text-red-300 mt-1">
                                  You don't meet all the requirements for this
                                  campaign. Your application may be
                                  automatically rejected.
                                </p>
                                <div className="mt-2 text-xs text-red-200">
                                  {campaign.minFollowers > 0 &&
                                    (!userProfile?.followers_count ||
                                      userProfile.followers_count <
                                        campaign.minFollowers) && (
                                      <p>
                                        • Need{" "}
                                        {campaign.minFollowers.toLocaleString()}
                                        + followers
                                      </p>
                                    )}
                                  {campaign.verifiedOnly &&
                                    !userProfile?.verified && (
                                      <p>• Account verification required</p>
                                    )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </CardContent>

                <CardFooter className="flex justify-between border-t border-neutral-800 p-6 bg-neutral-950">
                  {step === 1 ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => router.back()}
                        className="border-neutral-700 bg-transparent text-neutral-300 hover:bg-neutral-800 hover:text-white"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        onClick={nextStep}
                        className="bg-blue-500 hover:bg-blue-600 text-white rounded-full"
                        disabled={
                          !formData.pitch.trim() ||
                          !Object.values(formData.portfolio).some((link) =>
                            link.trim()
                          )
                        }
                      >
                        Continue
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={prevStep}
                        className="border-neutral-700 bg-transparent text-neutral-300 hover:bg-neutral-800 hover:text-white"
                      >
                        Back
                      </Button>
                      <Button
                        type="submit"
                        disabled={
                          isSubmitting ||
                          !formData.acceptTerms ||
                          !formData.followRequirements
                        }
                        className={cn(
                          "rounded-full text-white",
                          meetsCampaignRequirements()
                            ? "bg-blue-500 hover:bg-blue-600"
                            : "bg-amber-600 hover:bg-amber-700"
                        )}
                      >
                        {isSubmitting ? (
                          <div className="flex items-center">
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Submitting...
                          </div>
                        ) : (
                          <>
                            {meetsCampaignRequirements()
                              ? "Submit Application"
                              : "Submit Anyway"}
                          </>
                        )}
                      </Button>
                    </>
                  )}
                </CardFooter>
              </form>
            </Card>

            {/* Additional Information Cards */}
            <div className="mt-6 space-y-4">
              {/* Campaign Timeline */}
              <Card className="bg-neutral-900 border-neutral-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg text-white flex items-center">
                    <Clock className="h-4 w-4 mr-2 text-blue-400" />
                    Campaign Timeline
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="h-2 w-2 rounded-full bg-green-500"></div>
                      <div className="text-sm">
                        <span className="text-white font-medium">
                          Campaign Started:
                        </span>
                        <span className="text-neutral-400 ml-2">
                          {new Date(
                            parseInt(campaign.startDate)
                          ).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="h-2 w-2 rounded-full bg-blue-500"></div>
                      <div className="text-sm">
                        <span className="text-white font-medium">
                          Application Deadline:
                        </span>
                        <span className="text-neutral-400 ml-2">
                          {new Date(
                            parseInt(campaign.endDate)
                          ).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    {campaign.campaignType === "approval" && (
                      <div className="flex items-center gap-3">
                        <div className="h-2 w-2 rounded-full bg-amber-500"></div>
                        <div className="text-sm">
                          <span className="text-white font-medium">
                            Review Period:
                          </span>
                          <span className="text-neutral-400 ml-2">
                            Up to 48 hours after application
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Success Tips */}
              <Card className="bg-neutral-900 border-neutral-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg text-white flex items-center">
                    <Target className="h-4 w-4 mr-2 text-blue-400" />
                    Tips for Success
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Check className="h-3 w-3 text-blue-400" />
                        </div>
                        <div>
                          <h4 className="font-medium text-white text-sm">
                            Strong Portfolio
                          </h4>
                          <p className="text-xs text-neutral-400">
                            Include your best relevant content that demonstrates
                            your ability
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Check className="h-3 w-3 text-blue-400" />
                        </div>
                        <div>
                          <h4 className="font-medium text-white text-sm">
                            Authentic Voice
                          </h4>
                          <p className="text-xs text-neutral-400">
                            Show how you'll incorporate the brand naturally into
                            your content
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
                          <h4 className="font-medium text-white text-sm">
                            Clear Understanding
                          </h4>
                          <p className="text-xs text-neutral-400">
                            Show you understand the campaign goals and brand
                            values
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Check className="h-3 w-3 text-blue-400" />
                        </div>
                        <div>
                          <h4 className="font-medium text-white text-sm">
                            Professional Approach
                          </h4>
                          <p className="text-xs text-neutral-400">
                            Be responsive and professional throughout the
                            process
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
