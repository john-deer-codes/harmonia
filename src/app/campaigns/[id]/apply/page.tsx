// File: app/campaigns/[id]/apply/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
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
import { ArrowLeft, Check, ExternalLink, HelpCircle, X } from "lucide-react";

// This would come from an API call based on the campaign ID
const campaignDetails = {
  id: "2",
  name: "Crypto Education Series",
  description: "Create educational content about our new DeFi platform.",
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
};

export default function CampaignApplication({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    pitch: "",
    previousExperience: "",
    followRequirements: true,
    acceptTerms: false,
  });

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
    setIsSubmitting(true);

    try {
      // This would be an API call to submit the application
      // await fetch(`/api/campaigns/${params.id}/apply`, {
      //   method: 'POST',
      //   body: JSON.stringify(formData),
      //   headers: { 'Content-Type': 'application/json' }
      // });

      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // After successful submission, redirect to dashboard
      router.push("/dashboard?tab=applications");
    } catch (error) {
      console.error("Error submitting application:", error);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto py-8 max-w-4xl">
      <Button variant="ghost" className="mb-6" onClick={() => router.back()}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to campaigns
      </Button>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Campaign summary sidebar */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Campaign Overview</CardTitle>
              <CardDescription>Key details and requirements</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {campaignDetails.brandLogo && (
                    <img
                      src={campaignDetails.brandLogo}
                      alt={campaignDetails.brandName}
                      className="h-8 w-8 rounded-full"
                    />
                  )}
                  <h3 className="font-semibold">{campaignDetails.name}</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  {campaignDetails.description}
                </p>
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-2">Payment</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>Base payment:</div>
                  <div className="font-medium">${campaignDetails.baseFee}</div>
                  <div>Performance bonus:</div>
                  <div className="font-medium">
                    Up to ${campaignDetails.bonusFee} (
                    {campaignDetails.bonusMetric})
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-2">Requirements</h4>
                <ul className="text-sm space-y-1">
                  {campaignDetails.requirements.map((req, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-green-500 mt-0.5" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-2">Content Guidelines</h4>
                <p className="text-sm text-muted-foreground">
                  {campaignDetails.guidelines}
                </p>
              </div>

              <div className="mt-4 text-sm text-muted-foreground">
                <p>{campaignDetails.applicants} creators have applied</p>
                <p>
                  {campaignDetails.slots - campaignDetails.applicants} slots
                  remaining
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Application form */}
        <div className="md:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Apply to this Campaign</CardTitle>
              <CardDescription>
                Submit your application to join this campaign
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="pitch">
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
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="previousExperience">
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
                  />
                </div>

                <div className="space-y-4 border rounded-lg p-4 bg-muted/20">
                  <div className="flex items-start space-x-2">
                    <Checkbox
                      id="followRequirements"
                      checked={formData.followRequirements}
                      onCheckedChange={(checked) =>
                        handleCheckboxChange(
                          "followRequirements",
                          checked === true
                        )
                      }
                    />
                    <div className="grid gap-1.5 leading-none">
                      <label
                        htmlFor="followRequirements"
                        className="text-sm font-medium leading-none"
                      >
                        I understand and will follow all campaign requirements
                      </label>
                      <p className="text-sm text-muted-foreground">
                        Including content guidelines and deadlines
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-2">
                    <Checkbox
                      id="acceptTerms"
                      checked={formData.acceptTerms}
                      onCheckedChange={(checked) =>
                        handleCheckboxChange("acceptTerms", checked === true)
                      }
                      required
                    />
                    <div className="grid gap-1.5 leading-none">
                      <label
                        htmlFor="acceptTerms"
                        className="text-sm font-medium leading-none"
                      >
                        I accept the campaign terms and conditions
                      </label>
                      <p className="text-sm text-muted-foreground">
                        Including payment terms and content rights
                        <Button
                          variant="link"
                          size="sm"
                          className="h-auto p-0 ml-1"
                        >
                          View terms <ExternalLink className="h-3 w-3 ml-1" />
                        </Button>
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>

              <CardFooter className="flex justify-between border-t p-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.back()}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || !formData.acceptTerms}
                >
                  {isSubmitting ? "Submitting..." : "Submit Application"}
                </Button>
              </CardFooter>
            </form>
          </Card>

          <div className="mt-4 flex items-start p-4 rounded-lg border bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800">
            <HelpCircle className="h-5 w-5 mr-2 mt-0.5 text-amber-500" />
            <div>
              <p className="text-sm font-medium">What happens next?</p>
              <p className="text-sm mt-1">
                The brand will review your application and you'll be notified
                within 48 hours. If approved, you can start creating content
                right away!
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
