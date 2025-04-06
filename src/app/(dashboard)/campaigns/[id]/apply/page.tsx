// File: app/campaigns/[id]/apply/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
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
import { Separator } from "@/components/ui/separator";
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
} from "lucide-react";
import { cn } from "@/utils/ts-merge";
import { useCampaign } from "@/hooks/helm/useCampaign";
import { useHelm } from "@/hooks/helm/useHelm";

export default function CampaignApplication({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  const { connected, publicKey } = useWallet();
  const { fetchCampaign } = useCampaign();
  const { program, handleTransaction } = useHelm();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState(1); // For multi-step application
  const [formData, setFormData] = useState({
    pitch: "",
    previousExperience: "",
    followRequirements: true,
    acceptTerms: false,
  });
  const [campaign, setCampaign] = useState<any>(null);
  const [campaignDetails, setCampaignDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCampaignData = async () => {
      if (!params.id) return;

      try {
        setLoading(true);

        // First, fetch on-chain campaign data
        const campaignId = params.id;
        const onChainCampaign = await fetchCampaign(campaignId);

        if (!onChainCampaign) {
          throw new Error("Campaign not found on the blockchain");
        }

        setCampaign(onChainCampaign);

        // Then, fetch extended campaign details from the database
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

    if (connected) {
      fetchCampaignData();
    } else {
      setError("Please connect your wallet to apply for campaigns");
    }
  }, [params.id, fetchCampaign, connected]);

  // This function would be replaced with an actual API call to your backend
  const fetchCampaignDetailsFromDB = async (
    campaignId: string,
    configHash: string
  ) => {
    // MOCK DATA - Replace with actual API call
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        // This is mock data that would normally come from your database
        const mockCampaignDetails = {
          id: campaignId,
          name: "Crypto Education Series",
          description:
            "Create educational content about our new DeFi platform.",
          guidelines:
            "Focus on beginner-friendly explanations. Include screenshots of our platform. Use hashtags #LearnDeFi #BlockchainInc.",
          brandName: "BlockChain Inc",
          brandLogo: "/brands/blockchain-inc.png",
          brandVerified: true,
          requirements: [
            "Minimum 10,000 followers",
            "Previous crypto content experience",
            "Ability to simplify complex topics",
          ],
          baseFee: 500,
          bonusFee: 250,
          bonusMetric: "clicks",
          bonusThreshold: 100,
          deadline: "2025-07-30",
          applicants: 23,
          slots: 5,
          configHash: configHash,
        };

        setCampaignDetails(mockCampaignDetails);
        resolve();
      }, 1000);
    });
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (name: string, checked: boolean) => {
    setFormData((prev) => ({ ...prev, [name]: checked }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!connected || !publicKey) {
      alert("Please connect your wallet to apply for this campaign");
      return;
    }

    if (!campaign) {
      alert("Campaign data is not available");
      return;
    }

    setIsSubmitting(true);

    try {
      // This would be replaced with actual blockchain transaction
      // Here we would use the hooks to submit the application on-chain

      // MOCK IMPLEMENTATION - Replace with actual blockchain transaction
      const simulateBlockchainSubmit = async () => {
        // This is where you would call your blockchain hooks
        // Example (pseudo-code):
        // await applyCampaignOnChain(campaign.campaignId, publicKey, formData);

        // For now, just simulate a delay
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return true;
      };

      const txResult = await simulateBlockchainSubmit();

      if (txResult) {
        // After blockchain transaction, update the database with additional details
        await submitApplicationToDB(params.id);

        // Redirect to dashboard after successful submission
        router.push("/dashboard?tab=applications");
      } else {
        throw new Error("Transaction failed");
      }
    } catch (error) {
      console.error("Error submitting application:", error);
      alert("Failed to submit application. Please try again.");
      setIsSubmitting(false);
    }
  };

  // This function would submit additional application details to your database
  const submitApplicationToDB = async (campaignId: string) => {
    // MOCK IMPLEMENTATION - Replace with actual API call
    return new Promise<void>((resolve) => {
      // This would be an API call to store additional application data
      // that doesn't need to be on the blockchain
      setTimeout(() => {
        console.log("Application submitted to database", {
          campaignId,
          wallet: publicKey?.toString(),
          ...formData,
          submittedAt: new Date().toISOString(),
        });
        resolve();
      }, 500);
    });
  };

  const nextStep = () => setStep((prev) => prev + 1);
  const prevStep = () => setStep((prev) => prev - 1);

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
              {error || "Failed to load campaign"}
            </h3>
            <p className="text-neutral-400 mb-6">
              {!connected
                ? "Connect your wallet to apply for campaigns"
                : "Unable to load campaign details. Please try again later."}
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Campaign summary sidebar */}
          <div>
            <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-md">
              <CardHeader className="border-b border-neutral-800 bg-neutral-950 pb-4">
                <div className="flex items-center gap-3">
                  {campaignDetails.brandLogo && (
                    <div className="h-12 w-12 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-lg">
                      {campaignDetails.brandName.charAt(0)}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-1">
                      <CardTitle className="text-white">
                        {campaignDetails.brandName}
                      </CardTitle>
                      {campaignDetails.brandVerified && (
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
                    {campaignDetails.name}
                  </h3>
                  <p className="text-neutral-300 mt-1 text-sm">
                    {campaignDetails.description}
                  </p>
                </div>

                <div className="p-4 space-y-1 bg-gradient-to-r from-blue-950/30 to-neutral-900 border-b border-neutral-800">
                  <div className="flex items-center gap-2 text-blue-400">
                    <DollarSign className="h-4 w-4" />
                    <h4 className="font-medium">Payment</h4>
                  </div>
                  <div className="ml-6 grid grid-cols-2 gap-2 text-sm">
                    <div className="text-neutral-400">Base payment:</div>
                    <div className="font-medium text-white">
                      ${campaignDetails.baseFee}
                    </div>
                    <div className="text-neutral-400">Performance bonus:</div>
                    <div className="font-medium text-white">
                      Up to ${campaignDetails.bonusFee} (
                      {campaignDetails.bonusMetric})
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-1 border-b border-neutral-800">
                  <div className="flex items-center gap-2 text-blue-400">
                    <Users className="h-4 w-4" />
                    <h4 className="font-medium">Requirements</h4>
                  </div>
                  <ul className="ml-6 text-sm space-y-2 mt-2">
                    {campaignDetails.requirements.map(
                      (req: string, index: number) => (
                        <li key={index} className="flex items-start gap-2">
                          <div className="h-5 w-5 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <Check className="h-3 w-3 text-blue-400" />
                          </div>
                          <span className="text-neutral-300">{req}</span>
                        </li>
                      )
                    )}
                  </ul>
                </div>

                <div className="p-4 space-y-1 border-b border-neutral-800">
                  <div className="flex items-center gap-2 text-blue-400">
                    <HelpCircle className="h-4 w-4" />
                    <h4 className="font-medium">Guidelines</h4>
                  </div>
                  <p className="ml-6 text-sm text-neutral-300 mt-1">
                    {campaignDetails.guidelines}
                  </p>
                </div>

                <div className="p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-neutral-400">
                      Campaign status
                    </span>
                    <span className="text-xs px-2 py-1 rounded-full bg-blue-500/20 text-blue-400">
                      Active
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-sm text-neutral-400">
                      Applications
                    </span>
                    <span className="text-sm text-white">
                      {campaignDetails.applicants} / {campaignDetails.slots}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-sm text-neutral-400">Deadline</span>
                    <span className="text-sm text-white flex items-center gap-1">
                      <Clock className="h-3 w-3 text-neutral-400" />
                      {new Date(campaignDetails.deadline).toLocaleDateString()}
                    </span>
                  </div>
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
                  Submit your application to join this campaign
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
                      "h-1 flex-1",
                      step >= 2 ? "bg-blue-500" : "bg-neutral-700"
                    )}
                  />
                </div>
              </CardHeader>

              <form onSubmit={handleSubmit}>
                <CardContent className="p-6 space-y-6">
                  {step === 1 ? (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="pitch" className="text-white">
                          Why are you a good fit for this campaign?
                        </Label>
                        <Textarea
                          id="pitch"
                          name="pitch"
                          placeholder="Explain why you'd be a great creator for this campaign..."
                          rows={4}
                          value={formData.pitch}
                          onChange={handleChange}
                          required
                          className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label
                          htmlFor="previousExperience"
                          className="text-white"
                        >
                          Relevant experience with similar content
                        </Label>
                        <Textarea
                          id="previousExperience"
                          name="previousExperience"
                          placeholder="Share links to similar content you've created..."
                          rows={4}
                          value={formData.previousExperience}
                          onChange={handleChange}
                          required
                          className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="space-y-6 border rounded-xl p-5 bg-neutral-800/30 border-neutral-700">
                      <div className="flex items-start space-x-3">
                        <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Checkbox
                            id="followRequirements"
                            checked={formData.followRequirements}
                            onCheckedChange={(checked) =>
                              handleCheckboxChange(
                                "followRequirements",
                                checked === true
                              )
                            }
                            className="h-3.5 w-3.5 data-[state=checked]:bg-blue-500 border-neutral-600"
                          />
                        </div>
                        <div className="grid gap-1.5 leading-none">
                          <label
                            htmlFor="followRequirements"
                            className="text-sm font-medium text-white leading-none"
                          >
                            I understand and will follow all campaign
                            requirements
                          </label>
                          <p className="text-sm text-neutral-400">
                            Including content guidelines and deadlines
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start space-x-3">
                        <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Checkbox
                            id="acceptTerms"
                            checked={formData.acceptTerms}
                            onCheckedChange={(checked) =>
                              handleCheckboxChange(
                                "acceptTerms",
                                checked === true
                              )
                            }
                            required
                            className="h-3.5 w-3.5 data-[state=checked]:bg-blue-500 border-neutral-600"
                          />
                        </div>
                        <div className="grid gap-1.5 leading-none">
                          <label
                            htmlFor="acceptTerms"
                            className="text-sm font-medium text-white leading-none"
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
                              className="h-auto p-0 ml-1 text-blue-400"
                            >
                              View terms{" "}
                              <ExternalLink className="h-3 w-3 ml-1" />
                            </Button>
                          </div>
                        </div>
                      </div>

                      <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 flex items-start">
                        <TrendingUp className="h-5 w-5 mr-3 mt-0.5 text-blue-400 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-white">
                            What happens next?
                          </p>
                          <p className="text-sm mt-1 text-neutral-300">
                            The brand will review your application and you'll be
                            notified within 48 hours. If approved, you can start
                            creating content right away!
                          </p>
                        </div>
                      </div>
                    </div>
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
                        disabled={isSubmitting || !formData.acceptTerms}
                        className="bg-blue-500 hover:bg-blue-600 text-white rounded-full disabled:opacity-50"
                      >
                        {isSubmitting ? (
                          <div className="flex items-center">
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Submitting...
                          </div>
                        ) : (
                          "Submit Application"
                        )}
                      </Button>
                    </>
                  )}
                </CardFooter>
              </form>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

// // File: app/campaigns/[id]/apply/page.tsx
// "use client";

// import { useState } from "react";
// import { useRouter } from "next/navigation";
// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import { Textarea } from "@/components/ui/textarea";
// import { Checkbox } from "@/components/ui/checkbox";
// import { Label } from "@/components/ui/label";
// import {
//   Card,
//   CardContent,
//   CardDescription,
//   CardFooter,
//   CardHeader,
//   CardTitle,
// } from "@/components/ui/card";
// import { Separator } from "@/components/ui/separator";
// import {
//   ArrowLeft,
//   Check,
//   ExternalLink,
//   HelpCircle,
//   Loader2,
//   TrendingUp,
//   Users,
//   Clock,
//   DollarSign,
//   Sparkles,
// } from "lucide-react";
// import { cn } from "@/utils/ts-merge";

// // This would come from an API call based on the campaign ID
// const campaignDetails = {
//   id: "2",
//   name: "Crypto Education Series",
//   description: "Create educational content about our new DeFi platform.",
//   guidelines:
//     "Focus on beginner-friendly explanations. Include screenshots of our platform. Use hashtags #LearnDeFi #BlockchainInc.",
//   brandName: "BlockChain Inc",
//   brandLogo: "/brands/blockchain-inc.png",
//   brandVerified: true,
//   requirements: [
//     "Minimum 10,000 followers",
//     "Previous crypto content experience",
//     "Ability to simplify complex topics",
//   ],
//   baseFee: 500,
//   bonusFee: 250,
//   bonusMetric: "clicks",
//   bonusThreshold: 100,
//   deadline: "2025-07-30",
//   applicants: 23,
//   slots: 5,
// };

// export default function CampaignApplication({
//   params,
// }: {
//   params: { id: string };
// }) {
//   const router = useRouter();
//   const [isSubmitting, setIsSubmitting] = useState(false);
//   const [step, setStep] = useState(1); // For multi-step application
//   const [formData, setFormData] = useState({
//     pitch: "",
//     previousExperience: "",
//     followRequirements: true,
//     acceptTerms: false,
//   });

//   const handleChange = (
//     e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
//   ) => {
//     const { name, value } = e.target;
//     setFormData((prev) => ({ ...prev, [name]: value }));
//   };

//   const handleCheckboxChange = (name: string, checked: boolean) => {
//     setFormData((prev) => ({ ...prev, [name]: checked }));
//   };

//   const handleSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     setIsSubmitting(true);

//     try {
//       // This would be an API call to submit the application
//       // await fetch(`/api/campaigns/${params.id}/apply`, {
//       //   method: 'POST',
//       //   body: JSON.stringify(formData),
//       //   headers: { 'Content-Type': 'application/json' }
//       // });

//       // Simulate API delay
//       await new Promise((resolve) => setTimeout(resolve, 1000));

//       // After successful submission, redirect to dashboard
//       router.push("/dashboard?tab=applications");
//     } catch (error) {
//       console.error("Error submitting application:", error);
//       setIsSubmitting(false);
//     }
//   };

//   const nextStep = () => setStep((prev) => prev + 1);
//   const prevStep = () => setStep((prev) => prev - 1);

//   return (
//     <div className="min-h-screen bg-black text-white">
//       <div className="container mx-auto py-8 max-w-5xl px-4">
//         <Button
//           variant="ghost"
//           className="mb-6 text-neutral-300 hover:text-white hover:bg-neutral-800"
//           onClick={() => router.back()}
//         >
//           <ArrowLeft className="mr-2 h-4 w-4" />
//           Back to campaigns
//         </Button>

//         <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
//           {/* Campaign summary sidebar */}
//           <div>
//             <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-md">
//               <CardHeader className="border-b border-neutral-800 bg-neutral-950 pb-4">
//                 <div className="flex items-center gap-3">
//                   {campaignDetails.brandLogo && (
//                     <div className="h-12 w-12 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-lg">
//                       {campaignDetails.brandName.charAt(0)}
//                     </div>
//                   )}
//                   <div>
//                     <div className="flex items-center gap-1">
//                       <CardTitle className="text-white">
//                         {campaignDetails.brandName}
//                       </CardTitle>
//                       {campaignDetails.brandVerified && (
//                         <Sparkles className="h-4 w-4 text-blue-400" />
//                       )}
//                     </div>
//                     <CardDescription className="text-neutral-400">
//                       Verified Brand
//                     </CardDescription>
//                   </div>
//                 </div>
//               </CardHeader>

//               <CardContent className="p-0">
//                 <div className="p-4 bg-blue-500/10 border-b border-neutral-800">
//                   <h3 className="font-semibold text-lg text-white">
//                     {campaignDetails.name}
//                   </h3>
//                   <p className="text-neutral-300 mt-1 text-sm">
//                     {campaignDetails.description}
//                   </p>
//                 </div>

//                 <div className="p-4 space-y-1 bg-gradient-to-r from-blue-950/30 to-neutral-900 border-b border-neutral-800">
//                   <div className="flex items-center gap-2 text-blue-400">
//                     <DollarSign className="h-4 w-4" />
//                     <h4 className="font-medium">Payment</h4>
//                   </div>
//                   <div className="ml-6 grid grid-cols-2 gap-2 text-sm">
//                     <div className="text-neutral-400">Base payment:</div>
//                     <div className="font-medium text-white">
//                       ${campaignDetails.baseFee}
//                     </div>
//                     <div className="text-neutral-400">Performance bonus:</div>
//                     <div className="font-medium text-white">
//                       Up to ${campaignDetails.bonusFee} (
//                       {campaignDetails.bonusMetric})
//                     </div>
//                   </div>
//                 </div>

//                 <div className="p-4 space-y-1 border-b border-neutral-800">
//                   <div className="flex items-center gap-2 text-blue-400">
//                     <Users className="h-4 w-4" />
//                     <h4 className="font-medium">Requirements</h4>
//                   </div>
//                   <ul className="ml-6 text-sm space-y-2 mt-2">
//                     {campaignDetails.requirements.map((req, index) => (
//                       <li key={index} className="flex items-start gap-2">
//                         <div className="h-5 w-5 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
//                           <Check className="h-3 w-3 text-blue-400" />
//                         </div>
//                         <span className="text-neutral-300">{req}</span>
//                       </li>
//                     ))}
//                   </ul>
//                 </div>

//                 <div className="p-4 space-y-1 border-b border-neutral-800">
//                   <div className="flex items-center gap-2 text-blue-400">
//                     <HelpCircle className="h-4 w-4" />
//                     <h4 className="font-medium">Guidelines</h4>
//                   </div>
//                   <p className="ml-6 text-sm text-neutral-300 mt-1">
//                     {campaignDetails.guidelines}
//                   </p>
//                 </div>

//                 <div className="p-4 space-y-3">
//                   <div className="flex justify-between items-center">
//                     <span className="text-sm text-neutral-400">
//                       Campaign status
//                     </span>
//                     <span className="text-xs px-2 py-1 rounded-full bg-blue-500/20 text-blue-400">
//                       Active
//                     </span>
//                   </div>

//                   <div className="flex justify-between items-center">
//                     <span className="text-sm text-neutral-400">
//                       Applications
//                     </span>
//                     <span className="text-sm text-white">
//                       {campaignDetails.applicants} / {campaignDetails.slots}
//                     </span>
//                   </div>

//                   <div className="flex justify-between items-center">
//                     <span className="text-sm text-neutral-400">Deadline</span>
//                     <span className="text-sm text-white flex items-center gap-1">
//                       <Clock className="h-3 w-3 text-neutral-400" />
//                       {new Date(campaignDetails.deadline).toLocaleDateString()}
//                     </span>
//                   </div>
//                 </div>
//               </CardContent>
//             </Card>
//           </div>

//           {/* Application form */}
//           <div className="md:col-span-2">
//             <Card className="bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-md">
//               <CardHeader className="border-b border-neutral-800 bg-gradient-to-r from-blue-950/30 to-neutral-900">
//                 <CardTitle className="text-xl font-semibold text-white">
//                   Apply to this Campaign
//                 </CardTitle>
//                 <CardDescription className="text-neutral-400">
//                   Submit your application to join this campaign
//                 </CardDescription>

//                 {/* Step indicator */}
//                 <div className="w-full mt-4 flex items-center">
//                   <div
//                     className={cn(
//                       "h-1 flex-1 rounded-l-full",
//                       step >= 1 ? "bg-blue-500" : "bg-neutral-700"
//                     )}
//                   />
//                   <div
//                     className={cn(
//                       "h-1 flex-1",
//                       step >= 2 ? "bg-blue-500" : "bg-neutral-700"
//                     )}
//                   />
//                 </div>
//               </CardHeader>

//               <form onSubmit={handleSubmit}>
//                 <CardContent className="p-6 space-y-6">
//                   {step === 1 ? (
//                     <>
//                       <div className="space-y-2">
//                         <Label htmlFor="pitch" className="text-white">
//                           Why are you a good fit for this campaign?
//                         </Label>
//                         <Textarea
//                           id="pitch"
//                           name="pitch"
//                           placeholder="Explain why you'd be a great creator for this campaign..."
//                           rows={4}
//                           value={formData.pitch}
//                           onChange={handleChange}
//                           required
//                           className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500"
//                         />
//                       </div>

//                       <div className="space-y-2">
//                         <Label
//                           htmlFor="previousExperience"
//                           className="text-white"
//                         >
//                           Relevant experience with similar content
//                         </Label>
//                         <Textarea
//                           id="previousExperience"
//                           name="previousExperience"
//                           placeholder="Share links to similar content you've created..."
//                           rows={4}
//                           value={formData.previousExperience}
//                           onChange={handleChange}
//                           required
//                           className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 rounded-xl focus:border-blue-500 focus:ring-blue-500"
//                         />
//                       </div>
//                     </>
//                   ) : (
//                     <div className="space-y-6 border rounded-xl p-5 bg-neutral-800/30 border-neutral-700">
//                       <div className="flex items-start space-x-3">
//                         <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
//                           <Checkbox
//                             id="followRequirements"
//                             checked={formData.followRequirements}
//                             onCheckedChange={(checked) =>
//                               handleCheckboxChange(
//                                 "followRequirements",
//                                 checked === true
//                               )
//                             }
//                             className="h-3.5 w-3.5 data-[state=checked]:bg-blue-500 border-neutral-600"
//                           />
//                         </div>
//                         <div className="grid gap-1.5 leading-none">
//                           <label
//                             htmlFor="followRequirements"
//                             className="text-sm font-medium text-white leading-none"
//                           >
//                             I understand and will follow all campaign
//                             requirements
//                           </label>
//                           <p className="text-sm text-neutral-400">
//                             Including content guidelines and deadlines
//                           </p>
//                         </div>
//                       </div>

//                       <div className="flex items-start space-x-3">
//                         <div className="h-6 w-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
//                           <Checkbox
//                             id="acceptTerms"
//                             checked={formData.acceptTerms}
//                             onCheckedChange={(checked) =>
//                               handleCheckboxChange(
//                                 "acceptTerms",
//                                 checked === true
//                               )
//                             }
//                             required
//                             className="h-3.5 w-3.5 data-[state=checked]:bg-blue-500 border-neutral-600"
//                           />
//                         </div>
//                         <div className="grid gap-1.5 leading-none">
//                           <label
//                             htmlFor="acceptTerms"
//                             className="text-sm font-medium text-white leading-none"
//                           >
//                             I accept the campaign terms and conditions
//                           </label>
//                           <div className="flex items-center text-sm text-neutral-400">
//                             <span>
//                               Including payment terms and content rights
//                             </span>
//                             <Button
//                               variant="link"
//                               size="sm"
//                               className="h-auto p-0 ml-1 text-blue-400"
//                             >
//                               View terms{" "}
//                               <ExternalLink className="h-3 w-3 ml-1" />
//                             </Button>
//                           </div>
//                         </div>
//                       </div>

//                       <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 flex items-start">
//                         <TrendingUp className="h-5 w-5 mr-3 mt-0.5 text-blue-400 flex-shrink-0" />
//                         <div>
//                           <p className="text-sm font-medium text-white">
//                             What happens next?
//                           </p>
//                           <p className="text-sm mt-1 text-neutral-300">
//                             The brand will review your application and you'll be
//                             notified within 48 hours. If approved, you can start
//                             creating content right away!
//                           </p>
//                         </div>
//                       </div>
//                     </div>
//                   )}
//                 </CardContent>

//                 <CardFooter className="flex justify-between border-t border-neutral-800 p-6 bg-neutral-950">
//                   {step === 1 ? (
//                     <>
//                       <Button
//                         type="button"
//                         variant="outline"
//                         onClick={() => router.back()}
//                         className="border-neutral-700 bg-transparent text-neutral-300 hover:bg-neutral-800 hover:text-white"
//                       >
//                         Cancel
//                       </Button>
//                       <Button
//                         type="button"
//                         onClick={nextStep}
//                         className="bg-blue-500 hover:bg-blue-600 text-white rounded-full"
//                       >
//                         Continue
//                       </Button>
//                     </>
//                   ) : (
//                     <>
//                       <Button
//                         type="button"
//                         variant="outline"
//                         onClick={prevStep}
//                         className="border-neutral-700 bg-transparent text-neutral-300 hover:bg-neutral-800 hover:text-white"
//                       >
//                         Back
//                       </Button>
//                       <Button
//                         type="submit"
//                         disabled={isSubmitting || !formData.acceptTerms}
//                         className="bg-blue-500 hover:bg-blue-600 text-white rounded-full disabled:opacity-50"
//                       >
//                         {isSubmitting ? (
//                           <div className="flex items-center">
//                             <Loader2 className="mr-2 h-4 w-4 animate-spin" />
//                             Submitting...
//                           </div>
//                         ) : (
//                           "Submit Application"
//                         )}
//                       </Button>
//                     </>
//                   )}
//                 </CardFooter>
//               </form>
//             </Card>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }
