// /components/verify/VerificationForm.tsx

"use client";

import { useState } from "react";
import {
  Search,
  X,
  Check,
  AlertCircle,
  Twitter,
  Globe,
  Clock,
  Calendar,
  Loader2,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface VerificationResult {
  verified: boolean;
  tweetId: string;
  publishedAt: string;
  tweetData?: {
    author: string;
    handle: string;
    content: string;
    publishDate: string;
  };
}

interface VerificationFormProps {
  // Optional custom styling
  className?: string;
}

const VerificationForm = ({ className }: VerificationFormProps = {}) => {
  const [url, setUrl] = useState("");
  const [isValidUrl, setIsValidUrl] = useState(true);
  const [status, setStatus] = useState<
    "idle" | "loading" | "verified" | "unverified"
  >("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerificationResult | null>(null);

  const validateUrl = (input: string) => {
    const twitterRegex =
      /^https?:\/\/((?:www\.)?twitter\.com|x\.com)\/\w+\/status\/\d+/;
    return twitterRegex.test(input);
  };

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target.value;
    setUrl(input);
    setIsValidUrl(input === "" || validateUrl(input));
    if (status !== "idle") setStatus("idle");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateUrl(url)) {
      setIsValidUrl(false);
      return;
    }

    setStatus("loading");
    setError(null);

    try {
      const response = await fetch("/api/verify-tweet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      if (!response.ok) throw new Error("Failed to verify tweet");

      const data = await response.json();
      setResult(data);
      setStatus(data.verified ? "verified" : "unverified");
    } catch (err) {
      setError("Failed to verify tweet. Please try again.");
      setStatus("idle");
    }
  };

  return (
    <div className={cn("flex flex-col items-center w-full p-8", className)}>
      {/* Banner */}
      <div className="w-full max-w-4xl mb-8 text-center">
        <h1 className="text-3xl font-bold text-foreground mb-3">
          Tweet Verification Portal
        </h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Verify if a tweet was published through our platform. Simply paste the
          tweet URL below to get started.
        </p>
      </div>

      <Card className="w-full max-w-2xl rounded-xl border border-border bg-card shadow-lg">
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2 text-xl font-semibold text-foreground">
            <Twitter className="w-5 h-5 text-blue-400" />
            Tweet Verification
          </CardTitle>
        </CardHeader>

        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <div className="relative">
                <Input
                  type="text"
                  placeholder="https://x.com/username/status/123456789"
                  value={url}
                  onChange={handleUrlChange}
                  className={cn(
                    "pl-10 pr-4 py-3 bg-card border-border text-foreground rounded-full focus:border-blue-500 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background",
                    !isValidUrl && "border-red-500 focus:border-red-500"
                  )}
                />
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              </div>
              {!isValidUrl && (
                <p className="text-red-400 text-sm flex items-center gap-2 pl-3">
                  <AlertCircle className="w-4 h-4" />
                  Please enter a valid Twitter URL
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-foreground transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background disabled:opacity-70"
              disabled={status === "loading" || !url || !isValidUrl}
            >
              {status === "loading" ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying Tweet
                </div>
              ) : (
                "Verify Tweet"
              )}
            </Button>

            {/* Results Display */}
            {(status === "verified" || status === "unverified") && result && (
              <div
                className={cn(
                  "mt-6 rounded-lg overflow-hidden border shadow-lg",
                  status === "verified"
                    ? "border-green-500/20 bg-card"
                    : "border-red-500/20 bg-card"
                )}
              >
                <div className="p-4 border-b border-border">
                  <div className="flex items-center gap-3">
                    {status === "verified" ? (
                      <div className="flex items-center gap-2">
                        <Check className="w-5 h-5 text-green-500" />
                        <span className="text-green-500 font-medium">
                          Verified Tweet
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <X className="w-5 h-5 text-red-500" />
                        <span className="text-red-500 font-medium">
                          Unverified Tweet
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {status === "verified" && result.tweetData && (
                  <div className="p-4 space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">
                            {result.tweetData.author}
                          </span>
                          <span className="text-muted-foreground">
                            @{result.tweetData.handle}
                          </span>
                        </div>
                        <p className="text-muted-foreground">
                          {result.tweetData.content}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        <span>Posted through our platform</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        <span>
                          {new Date(result.publishedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {status === "unverified" && (
                  <div className="p-4">
                    <p className="text-muted-foreground">
                      This tweet was not published through our platform. It
                      might have been:
                    </p>
                    <ul className="mt-2 space-y-2 text-muted-foreground">
                      <li className="flex items-center gap-2">
                        <Globe className="w-4 h-4" />
                        Posted directly on Twitter
                      </li>
                      <li className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4" />
                        Published using a different service
                      </li>
                    </ul>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="mt-4 p-4 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-red-500" />
                <span className="text-red-400">{error}</span>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default VerificationForm;
