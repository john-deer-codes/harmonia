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
  Loader2,
  TrendingUp,
  Clock,
  DollarSign,
  Sparkles,
  AlertCircle,
  Info,
  Target,
  Zap,
  UserCheck,
  Award,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useCampaign,
  useApplyToCampaign,
  Campaign,
  calculateTotalEarnings,
} from "@/hooks/helm/campaign-management-data-access";
import { useTransactionToast } from "@/components/ui/ui-layout";
import toast from "react-hot-toast";
import { draftStorage, UserDetails } from "@/utils/draftStorage";
import { ca } from "date-fns/locale";
import { useUserAccount } from "@/components/editor/context/account";
import React from "react";

// Simplified form interface
interface ApplicationFormData {
  pitch: string;
  mediaLinks: string[];
  recentPostPerformance: string;
  acceptTerms: boolean;
  followRequirements: boolean;
}

// Simplified errors interface
interface FormErrors {
  pitch?: string;
  mediaLinks?: string;
  recentPostPerformance?: string;
  acceptTerms?: string;
  followRequirements?: string;
}

function calculateMaxPerformanceBonus(campaign: Campaign | null): number {
  if (!campaign || !campaign.engagementMetrics) return 0;
  return campaign.engagementMetrics.reduce((sum, metric) => {
    // maxTotalPayout is in micro-units
    const maxBonus = (metric.maxTotalPayout || 0) / 1_000_000;
    return sum + maxBonus;
  }, 0);
}

export default function CampaignApplication({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: campaignId } = React.use(params);
  const router = useRouter();
  const { connected } = useWallet();
  const transactionToast = useTransactionToast();
  const userAccount = useUserAccount();

  // Hooks for data fetching and mutations
  const {
    data: campaign,
    isLoading: isCampaignLoading,
    error: campaignError,
  } = useCampaign({
    campaignId,
  });

  const { mutateAsync: applyToCampaign, isPending: isSubmitting } =
    useApplyToCampaign();

  // Component state
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<ApplicationFormData>({
    pitch: "",
    mediaLinks: ["", "", ""], // 3 portfolio links
    recentPostPerformance: "",
    acceptTerms: false,
    followRequirements: false,
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [userProfile, setUserProfile] = useState<UserDetails | null>(null);

  // Load user profile from localStorage
  useEffect(() => {
    if (!connected) return;

    const fetchUserProfile = async () => {
      const userId = await draftStorage.getCurrentUserId();

      if (!userId) return;

      const userDetails = await draftStorage.getUserDetails();

      if (!userDetails) return;

      try {
        // const userDetails = JSON.parse(userDetailsStr);
        setUserProfile(userDetails);
      } catch (e) {
        console.error("Error parsing user details:", e);
      }
    };

    fetchUserProfile();
  }, [connected]);

  // Check if user meets campaign requirements
  const meetsCampaignRequirements = () => {
    if (!campaign || !userProfile) return false;

    // Check minimum followers
    if (
      campaign.minFollowers > 0 &&
      (!userProfile.followerCount ||
        userProfile.followerCount < campaign.minFollowers)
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
    const types: Record<
      string,
      {
        label: string;
        description: string;
        color: string;
        icon: any;
      }
    > = {
      open: {
        label: "Open Campaign",
        description: "Anyone eligible can join and create content immediately",
        color: "bg-green-500/10 text-green-500 border-green-500/20",
        icon: Zap,
      },
      approval: {
        label: "Approval Required",
        description: "Creators must apply and be approved before joining",
        color: "bg-blue-500/10 text-blue-500 border-blue-500/20",
        icon: UserCheck,
      },
      bounty: {
        label: "Bounty Campaign",
        description: "Contest-style campaign with ranked prizes",
        color: "bg-purple-500/10 text-purple-500 border-purple-500/20",
        icon: Award,
      },
    };

    return (
      types[type] || {
        label: "Campaign",
        description: "Standard campaign",
        color: "bg-neutral-500/10 text-neutral-500 border-neutral-500/20",
        icon: Target,
      }
    );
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

      // Validate at least one portfolio link
      const validLinks = formData.mediaLinks.filter(
        (link) => link.trim() && /^https?:\/\/.+/.test(link)
      );

      if (validLinks.length === 0) {
        newErrors.mediaLinks =
          "Please provide at least one valid portfolio link";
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

    // Clear errors for this field - only if it exists in FormErrors
    if (field in errors && errors[field as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // Handle media link changes
  const handleMediaLinkChange = (index: number, value: string) => {
    const newMediaLinks = [...formData.mediaLinks];
    newMediaLinks[index] = value;
    setFormData((prev) => ({ ...prev, mediaLinks: newMediaLinks }));

    if (errors.mediaLinks) {
      setErrors((prev) => ({ ...prev, mediaLinks: undefined }));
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
    const currentSocialAccount =
      userAccount.getCurrentSocialAccount &&
      userAccount.getCurrentSocialAccount();
    if (
      !currentSocialAccount ||
      !currentSocialAccount.id ||
      !currentSocialAccount.provider
    ) {
      toast.error(
        "No active social account selected. Please select a social account."
      );
      return;
    }
    try {
      // Filter out empty links
      const validMediaLinks = formData.mediaLinks.filter((link) => link.trim());
      // Submit application
      await applyToCampaign({
        campaignId,
        pitch: formData.pitch,
        mediaLinks: validMediaLinks,
        engagementStats: {
          recentPostPerformance: formData.recentPostPerformance,
        },
        teamId: userAccount.currentTeamId,
        socialAccountId: currentSocialAccount.id,
        provider: currentSocialAccount.provider,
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

  // Add helpers
  const now = Date.now();
  const appStart = campaign?.applicationStartDate
    ? new Date(campaign.applicationStartDate).getTime()
    : 0;
  const appEnd = campaign?.applicationEndDate
    ? new Date(campaign.applicationEndDate).getTime()
    : 0;
  const isBeforeApplication = now < appStart;
  const isAfterApplication = now > appEnd;
  const isWithinApplication = now >= appStart && now <= appEnd;

  // Loading state
  if (isCampaignLoading) {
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
  if (campaignError || !campaign) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="container mx-auto py-8 max-w-5xl px-4">
          <Button
            variant="ghost"
            className="mb-6 text-muted-foreground hover:text-foreground hover:bg-accent"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to campaigns
          </Button>

          <div className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
            <h3 className="text-xl font-medium text-foreground mb-2">
              {campaignError instanceof Error
                ? campaignError.message
                : "Failed to load campaign"}
            </h3>
            <p className="text-muted-foreground mb-6">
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
  if (campaign.ownerId === userProfile?.id) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="container mx-auto py-8 max-w-5xl px-4">
          <Button
            variant="ghost"
            className="mb-6 text-muted-foreground hover:text-foreground hover:bg-accent"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to campaign
          </Button>

          <div className="flex flex-col items-center justify-center py-12">
            <Info className="h-16 w-16 text-blue-500 mb-4" />
            <h3 className="text-xl font-medium text-foreground mb-2">
              You own this campaign
            </h3>
            <p className="text-muted-foreground mb-6">
              Campaign owners cannot apply to their own campaigns.
            </p>
            <Button
              onClick={() => router.push(`/campaigns/${campaignId}`)}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Manage Campaign
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Check if campaign is not accepting applications
  if (campaign.status !== "accepting_apps") {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="container mx-auto py-8 max-w-5xl px-4">
          <Button
            variant="ghost"
            className="mb-6 text-muted-foreground hover:text-foreground hover:bg-accent"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to campaign
          </Button>

          <div className="flex flex-col items-center justify-center py-12">
            <Clock className="h-16 w-16 text-amber-500 mb-4" />
            <h3 className="text-xl font-medium text-foreground mb-2">
              Campaign{" "}
              {campaign.status
                .replace(/_/g, " ")
                .replace(/\b\w/g, (l) => l.toUpperCase())}
            </h3>
            <p className="text-muted-foreground mb-6">
              This campaign is not currently accepting applications.
              <br />
              {campaign.applicationStartDate && campaign.applicationEndDate && (
                <>
                  Application window:{" "}
                  <b>
                    {new Date(campaign.applicationStartDate).toLocaleString()}
                  </b>{" "}
                  to{" "}
                  <b>
                    {new Date(campaign.applicationEndDate).toLocaleString()}
                  </b>
                  .
                </>
              )}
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

  if (isBeforeApplication) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="flex flex-col items-center">
          <Clock className="h-16 w-16 text-blue-400 mb-4" />
          <h3 className="text-xl font-medium text-foreground mb-2">
            Applications Not Open Yet
          </h3>
          <p className="text-muted-foreground mb-6">
            Applications for this campaign open on{" "}
            {new Date(appStart).toLocaleString()}.
          </p>
          <Button
            onClick={() => router.push("/campaigns")}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            Browse Campaigns
          </Button>
        </div>
      </div>
    );
  }
  if (isAfterApplication) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="flex flex-col items-center">
          <Clock className="h-16 w-16 text-amber-400 mb-4" />
          <h3 className="text-xl font-medium text-foreground mb-2">
            Application Period Ended
          </h3>
          <p className="text-muted-foreground mb-6">
            Applications for this campaign closed on{" "}
            {new Date(appEnd).toLocaleString()}.
          </p>
          <Button
            onClick={() => router.push("/campaigns")}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            Browse Campaigns
          </Button>
        </div>
      </div>
    );
  }

  const campaignTypeInfo = getCampaignTypeInfo(campaign.campaignType);
  const TypeIcon = campaignTypeInfo.icon;
  const requirementsMet = meetsCampaignRequirements();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto py-8 max-w-5xl px-4">
        <Button
          variant="ghost"
          className="mb-6 text-muted-foreground hover:text-foreground hover:bg-accent"
          onClick={() => router.back()}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to campaign
        </Button>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Campaign summary sidebar */}
          <div>
            <Card className="bg-card border border-border rounded-xl overflow-hidden shadow-md">
              <CardHeader className="border-b border-border bg-background pb-4">
                <div className="flex items-center gap-3">
                  {campaign.brandLogo ? (
                    <div className="h-12 w-12 rounded-full border border-border overflow-hidden bg-card flex items-center justify-center">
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
                      <CardTitle className="text-foreground">
                        {campaign.brandName}
                      </CardTitle>
                      {campaign.brandVerified && (
                        <Sparkles className="h-4 w-4 text-blue-400" />
                      )}
                    </div>
                    <CardDescription className="text-muted-foreground">
                      Verified Brand
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <div className="p-4 bg-blue-500/10 border-b border-border">
                  <h3 className="font-semibold text-lg text-foreground">
                    {campaign.name}
                  </h3>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {campaign.description}
                  </p>
                </div>

                {/* Campaign Type */}
                <div className="p-4 border-b border-border">
                  <Badge className={campaignTypeInfo.color}>
                    <TypeIcon className="h-3 w-3 mr-1" />
                    {campaignTypeInfo.label}
                  </Badge>
                  <p className="text-muted-foreground text-sm mt-2">
                    {campaignTypeInfo.description}
                  </p>
                </div>

                {/* Payment Information */}
                <div className="p-4 space-y-1 bg-gradient-to-r from-blue-950/30 to-card border-b border-border">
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
                          <span className="text-muted-foreground">
                            {prize.label}:
                          </span>
                          <span className="font-medium text-foreground">
                            ${(prize.amount / 1_000_000).toFixed(2)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between text-sm border-t border-border pt-2 mt-2">
                        <span className="text-muted-foreground">Total Pool:</span>
                        <span className="font-medium text-blue-400">
                          ${calculateTotalEarnings(campaign).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="ml-6 space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Base payment:</span>
                        <span className="font-medium text-foreground">
                          ${campaign.baseFee}
                        </span>
                      </div>
                      {campaign.enablePerformanceBonus && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Max bonus:</span>
                          <span className="font-medium text-foreground">
                            {`+$${calculateMaxPerformanceBonus(campaign).toFixed(2)}`}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-border pt-1 mt-2">
                        <span className="text-muted-foreground">Maximum:</span>
                        <span className="font-medium text-blue-400">
                          ${calculateTotalEarnings(campaign).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Requirements Check */}
                <div className="p-4 space-y-1 border-b border-border">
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
                            (userProfile?.followerCount ??
                              0 >= campaign.minFollowers)
                              ? "bg-green-500/20 text-green-400"
                              : "bg-red-500/20 text-red-400"
                          )}
                        >
                          {(userProfile?.followerCount ??
                          0 >= campaign.minFollowers) ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            "!"
                          )}
                        </div>
                        <span className="text-muted-foreground text-sm">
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
                        <span className="text-muted-foreground text-sm">
                          Verified account required
                        </span>
                      </div>
                    )}

                    {!requirementsMet && (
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
                    <span className="text-sm text-muted-foreground">
                      Campaign status
                    </span>
                    <Badge className="bg-green-500/20 text-green-400 text-xs">
                      Active
                    </Badge>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">
                      Applications
                    </span>
                    <span className="text-sm text-foreground">
                      {campaign.applicationCount || 0}
                      {campaign.maxCreators && ` / ${campaign.maxCreators}`}
                    </span>
                  </div>

                  <div className="p-4 border-t border-border mt-2">
                    <div className="flex items-center gap-2 mb-2">
                      <Clock className="h-4 w-4 text-blue-400" />
                      <span className="font-semibold text-foreground">
                        Application Period
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 ml-6">
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground text-sm">From:</span>
                        <span className="text-foreground text-sm font-medium">
                          {new Date(appStart).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground text-sm">To:</span>
                        <span className="text-foreground text-sm font-medium">
                          {new Date(appEnd).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        {isWithinApplication ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-green-500/20 text-green-400 text-xs font-semibold">
                            Open
                          </span>
                        ) : isBeforeApplication ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 text-xs font-semibold">
                            Upcoming
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-500/20 text-red-400 text-xs font-semibold">
                            Closed
                          </span>
                        )}
                        {isWithinApplication && (
                          <span className="text-amber-400 text-xs ml-2">
                            {Math.max(
                              0,
                              Math.ceil((appEnd - now) / (1000 * 60 * 60 * 24))
                            )}{" "}
                            days left
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {campaign.daysRemaining !== undefined && (
                    <div className="flex flex-col mt-4 pt-3 border-t border-border">
                      <span className="text-xs text-muted-foreground mb-1">
                        Campaign Ends In
                      </span>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-amber-400" />
                        <span className="text-amber-400 font-semibold text-sm">
                          {campaign.daysRemaining} days
                        </span>
                      </div>
                      <span className="text-xs text-neutral-500 mt-1">
                        (After this date, no new content or payments will be
                        processed.)
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Application form */}
          <div className="md:col-span-2">
            <Card className="bg-card border border-border rounded-xl overflow-hidden shadow-md">
              <CardHeader className="border-b border-border bg-gradient-to-r from-blue-950/30 to-card">
                <CardTitle className="text-xl font-semibold text-foreground">
                  Apply to this Campaign
                </CardTitle>
                <CardDescription className="text-muted-foreground">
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
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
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
                        <Label htmlFor="pitch" className="text-foreground">
                          Why are you a good fit for this campaign? *
                        </Label>
                        <Textarea
                          id="pitch"
                          placeholder="Explain why you'd be a great creator for this campaign. Include your experience with similar content, your audience, and how you plan to approach this project..."
                          rows={5}
                          value={formData.pitch}
                          onChange={(
                            e: React.ChangeEvent<HTMLTextAreaElement>
                          ) => handleInputChange("pitch", e.target.value)}
                          className={cn(
                            "bg-muted border-border text-foreground placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500",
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
                        <Label className="text-foreground">Portfolio Links *</Label>
                        <p className="text-muted-foreground text-sm">
                          Share links to your best content similar to this
                          campaign
                        </p>

                        <div className="space-y-3">
                          {formData.mediaLinks.map((link, index) => (
                            <div key={index}>
                              <Input
                                placeholder={`Portfolio link ${index + 1} ${index === 0 ? "(required)" : "(optional)"}`}
                                value={link}
                                onChange={(
                                  e: React.ChangeEvent<HTMLInputElement>
                                ) =>
                                  handleMediaLinkChange(index, e.target.value)
                                }
                                className={cn(
                                  "bg-muted border-border text-foreground placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500",
                                  errors.mediaLinks &&
                                    "border-red-500 focus:border-red-500"
                                )}
                              />
                            </div>
                          ))}
                        </div>

                        {errors.mediaLinks && (
                          <p className="text-red-400 text-sm">
                            {errors.mediaLinks}
                          </p>
                        )}
                      </div>

                      {/* Recent Performance */}
                      <div className="space-y-2">
                        <Label
                          htmlFor="recentPerformance"
                          className="text-foreground"
                        >
                          Recent Post Performance (Optional)
                        </Label>
                        <Textarea
                          id="recentPerformance"
                          placeholder="Describe your recent post performance, best-performing content types, etc."
                          rows={3}
                          value={formData.recentPostPerformance}
                          onChange={(
                            e: React.ChangeEvent<HTMLTextAreaElement>
                          ) =>
                            handleInputChange(
                              "recentPostPerformance",
                              e.target.value
                            )
                          }
                          className="bg-muted border-border text-foreground placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500"
                        />
                      </div>

                      {/* Campaign Guidelines Preview */}
                      {campaign.contentGuidelines && (
                        <div className="bg-background border border-border rounded-xl p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <FileText className="h-4 w-4 text-blue-400" />
                            <h4 className="font-medium text-foreground">
                              Campaign Guidelines
                            </h4>
                          </div>
                          <p className="text-muted-foreground text-sm leading-relaxed">
                            {campaign.contentGuidelines}
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      {/* Review Section */}
                      <div className="space-y-6">
                        <div className="bg-background border border-border rounded-xl p-4">
                          <h4 className="font-medium text-foreground mb-3 flex items-center">
                            <Target className="h-4 w-4 mr-2 text-blue-400" />
                            Application Summary
                          </h4>

                          <div className="space-y-3 text-sm">
                            <div>
                              <span className="text-muted-foreground">
                                Campaign:
                              </span>
                              <span className="text-foreground ml-2">
                                {campaign.name}
                              </span>
                            </div>

                            <div>
                              <span className="text-muted-foreground">
                                Your pitch:
                              </span>
                              <p className="text-foreground mt-1 bg-card p-3 rounded-lg">
                                {formData.pitch.substring(0, 200)}
                                {formData.pitch.length > 200 && "..."}
                              </p>
                            </div>

                            <div>
                              <span className="text-muted-foreground">
                                Portfolio links:
                              </span>
                              <div className="mt-1 space-y-1">
                                {formData.mediaLinks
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

                            {formData.recentPostPerformance && (
                              <div>
                                <span className="text-muted-foreground">
                                  Recent performance:
                                </span>
                                <p className="text-foreground mt-1 bg-card p-3 rounded-lg">
                                  {formData.recentPostPerformance}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Terms and Conditions */}
                        <div className="space-y-4 border rounded-xl p-5 bg-muted/30 border-border">
                          <div className="flex items-start space-x-3">
                            <Checkbox
                              id="followRequirements"
                              checked={formData.followRequirements}
                              onCheckedChange={(checked) =>
                                handleInputChange(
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
                                className="text-sm font-medium text-foreground leading-none cursor-pointer"
                              >
                                I understand and will follow all campaign
                                requirements
                              </label>
                              <p className="text-sm text-muted-foreground">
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
                                handleInputChange(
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
                                className="text-sm font-medium text-foreground leading-none cursor-pointer"
                              >
                                I accept the campaign terms and conditions
                              </label>
                              <div className="flex items-center text-sm text-muted-foreground">
                                <span>
                                  Including payment terms and content rights
                                </span>
                                <Button
                                  variant="link"
                                  size="sm"
                                  className="h-auto p-0 ml-1 text-blue-400 hover:text-blue-300"
                                  onClick={() => {
                                    // In a real implementation, this would open a terms modal
                                    toast(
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
                            <p className="text-sm font-medium text-foreground">
                              What happens next?
                            </p>
                            <div className="text-sm mt-2 text-muted-foreground space-y-1">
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
                        {!requirementsMet && (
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
                                    (!userProfile?.followerCount ||
                                      userProfile.followerCount <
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

                <CardFooter className="flex justify-between border-t border-border p-6 bg-background">
                  {step === 1 ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => router.back()}
                        className="border-border bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        onClick={nextStep}
                        className="bg-blue-500 hover:bg-blue-600 text-white rounded-full"
                        disabled={
                          !formData.pitch.trim() ||
                          !formData.mediaLinks.some((link) => link.trim())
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
                        className="border-border bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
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
                          "rounded-full text-foreground",
                          requirementsMet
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
                            {requirementsMet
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
              <Card className="bg-card border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg text-foreground flex items-center">
                    <Clock className="h-4 w-4 mr-2 text-blue-400" />
                    Campaign Timeline
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="h-2 w-2 rounded-full bg-green-500"></div>
                      <div className="text-sm">
                        <span className="text-foreground font-medium">
                          {new Date(campaign.startDate).getTime() > Date.now()
                            ? "Campaign Starts:"
                            : "Campaign Started:"}
                        </span>
                        <span className="text-muted-foreground ml-2">
                          {new Date(campaign.startDate).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="h-2 w-2 rounded-full bg-blue-500"></div>
                      <div className="text-sm">
                        <span className="text-foreground font-medium">
                          Application Period:
                        </span>
                        <span className="text-muted-foreground ml-2">
                          {new Date(appStart).toLocaleDateString()} -{" "}
                          {new Date(appEnd).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    {campaign.campaignType === "approval" && (
                      <div className="flex items-center gap-3">
                        <div className="h-2 w-2 rounded-full bg-amber-500"></div>
                        <div className="text-sm">
                          <span className="text-foreground font-medium">
                            Review Period:
                          </span>
                          <span className="text-muted-foreground ml-2">
                            Up to 48 hours after application
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Success Tips */}
              <Card className="bg-card border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg text-foreground flex items-center">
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
                          <h4 className="font-medium text-foreground text-sm">
                            Strong Portfolio
                          </h4>
                          <p className="text-xs text-muted-foreground">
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
                          <h4 className="font-medium text-foreground text-sm">
                            Authentic Voice
                          </h4>
                          <p className="text-xs text-muted-foreground">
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
                          <h4 className="font-medium text-foreground text-sm">
                            Clear Understanding
                          </h4>
                          <p className="text-xs text-muted-foreground">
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
                          <h4 className="font-medium text-foreground text-sm">
                            Professional Approach
                          </h4>
                          <p className="text-xs text-muted-foreground">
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
