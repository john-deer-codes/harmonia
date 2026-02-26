"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sparkles,
  X,
  Loader2,
  TrendingUp,
  Eye,
  MessageCircle,
  Target,
  CheckCircle,
  AlertCircle,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Content } from "@/types/drafts";
import { useUserAccount } from "./context/account";
import { createHash } from "crypto";

interface AnalysisScore {
  score: number;
  category: string;
  description: string;
  feedback: string;
  suggestions: string[];
  icon: React.ReactNode;
}

interface AnalysisResult {
  overallScore: number;
  totalWords: number;
  totalCharacters: number;
  estimatedReach: string;
  scores: AnalysisScore[];
  keyStrengths: string[];
  priorityImprovements: string[];
}

interface AIAnalyzerModalProps {
  isOpen: boolean;
  onClose: () => void;
  content: Content;
}

interface CachedAnalysis {
  hash: string;
  analysis: AnalysisResult;
  timestamp: number;
}

// Create content hash for comparison - only posts and id matter for analysis
const createContentHash = (content: Content): string => {
  const hashInput = {
    id: content.id,
    posts: content.posts,
  };
  return createHash("sha256").update(JSON.stringify(hashInput)).digest("hex");
};

// Cache management functions
const CACHE_KEY = "ai_analyzer_cache";

const getCachedAnalysis = (contentId: string): CachedAnalysis | null => {
  try {
    const cache = localStorage.getItem(CACHE_KEY);
    if (!cache) return null;
    const parsedCache = JSON.parse(cache);
    return parsedCache[contentId] || null;
  } catch {
    return null;
  }
};

const setCachedAnalysis = (contentId: string, hash: string, analysis: AnalysisResult): void => {
  try {
    const cache = localStorage.getItem(CACHE_KEY);
    const parsedCache = cache ? JSON.parse(cache) : {};
    parsedCache[contentId] = {
      hash,
      analysis,
      timestamp: Date.now(),
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(parsedCache));
  } catch {
    // Silently fail if localStorage is unavailable
  }
};

const AIAnalyzerModal: React.FC<AIAnalyzerModalProps> = ({
  isOpen,
  onClose,
  content,
}) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const user = useUserAccount();

  // Helper to extract user details for the API
  const getUserDetailsForAI = () => {
    return {
      name: user.getCurrentDisplayName?.() || user.name || "User",
      handle: user.getCurrentHandle?.() || user.handle || "@user",
      bio: user.contentPreferences?.bio || user.bio || "",
      followerCount: user.followerCount || 0,
      verified: user.verified || false,
      verifiedType: user.verifiedType || null,
      subscriptionType: user.subscriptionType || null,
      engagementRate: user.engagementRate || null,
      // Add more fields as needed
    };
  };

  // Enhanced analysis function with caching
  const analyzeContent = async (content: Content) => {
    const currentHash = createContentHash(content);
    const cached = getCachedAnalysis(content.id);
    
    // Check if we have a cached analysis with matching hash
    if (cached && cached.hash === currentHash) {
      setAnalysis(cached.analysis);
      setError(null);
      return;
    }
    
    // Need to fetch new analysis
    setIsAnalyzing(true);
    setError(null);
    setAnalysis(null);
    try {
      const res = await fetch("/api/ai/tweet-analyzer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user: getUserDetailsForAI(),
          content,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to analyze content");
      }
      const data = await res.json();
      setAnalysis(data);
      
      // Cache the new analysis
      setCachedAnalysis(content.id, currentHash, data);
    } catch (e: any) {
      setError(e.message || "Unknown error");
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    if (isOpen && !isAnalyzing) {
      analyzeContent(content);
    }
    if (!isOpen) {
      setAnalysis(null);
      setShowDetails(false);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, content]);

  const handleClose = () => {
    setShowDetails(false);
    onClose();
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return "text-green-400";
    if (score >= 70) return "text-yellow-400";
    return "text-red-400";
  };

  const getScoreBackground = (score: number) => {
    if (score >= 85) return "bg-green-400/20";
    if (score >= 70) return "bg-yellow-400/20";
    return "bg-red-400/20";
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-hidden rounded-xl border border-border bg-background shadow-lg">
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-foreground">
            <Sparkles className="mr-2 h-5 w-5 text-purple-400" />
            AI Content Analyzer
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {isAnalyzing
              ? "Analyzing your content for engagement, clarity, and optimization..."
              : "AI-powered analysis of your tweet content with actionable insights."}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto">
          {isAnalyzing ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <div className="relative">
                <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
                <div
                  className="absolute inset-0 w-8 h-8 rounded-full border-2 border-purple-400/20 border-t-purple-400 animate-spin"
                  style={{
                    animationDirection: "reverse",
                    animationDuration: "1.5s",
                  }}
                ></div>
              </div>
              <div className="text-center space-y-2">
                <p className="text-foreground font-medium">Analyzing Content...</p>
                <p className="text-sm text-muted-foreground">
                  This may take a few moments
                </p>
              </div>
              <div className="w-full max-w-xs bg-card rounded-full h-1 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full animate-pulse"></div>
              </div>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <AlertCircle className="w-8 h-8 text-red-400" />
              <p className="text-red-400 font-medium">{error}</p>
              <button
                onClick={() => analyzeContent(content)}
                className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-400 rounded-lg text-sm"
              >
                Retry
              </button>
            </div>
          ) : analysis ? (
            <div className="space-y-6">
              {/* Overall Score */}
              <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-blue-900/20 to-purple-900/20 p-6 border border-blue-800/30">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-purple-500/5"></div>
                <div className="relative text-center space-y-3">
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 text-foreground text-2xl font-bold">
                    {analysis.overallScore}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xl font-semibold text-foreground">
                      Overall Score
                    </h3>
                    <p className="text-sm text-foreground">
                      {analysis.overallScore >= 85
                        ? "Excellent content!"
                        : analysis.overallScore >= 70
                          ? "Good content with room for improvement"
                          : "Needs significant improvement"}
                    </p>
                  </div>
                  <div className="flex justify-center space-x-6 text-sm text-muted-foreground">
                    <span>{analysis.totalWords} words</span>
                    <span>{analysis.totalCharacters} characters</span>
                    <span>Est. reach: {analysis.estimatedReach}</span>
                  </div>
                </div>
              </div>

              {/* Key Insights */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analysis.keyStrengths?.length > 0 && (
                  <div className="bg-green-900/20 border border-green-800/30 rounded-lg p-4">
                    <h4 className="text-green-400 font-medium mb-2 flex items-center">
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Key Strengths
                    </h4>
                    <ul className="text-sm text-green-300 space-y-1">
                      {analysis.keyStrengths.map(
                        (strength: string, index: number) => (
                          <li key={index}>• {strength}</li>
                        )
                      )}
                    </ul>
                  </div>
                )}

                {analysis.priorityImprovements?.length > 0 && (
                  <div className="bg-yellow-900/20 border border-yellow-800/30 rounded-lg p-4">
                    <h4 className="text-yellow-400 font-medium mb-2 flex items-center">
                      <AlertCircle className="w-4 h-4 mr-2" />
                      Priority Improvements
                    </h4>
                    <ul className="text-sm text-yellow-300 space-y-1">
                      {analysis.priorityImprovements.map(
                        (improvement: string, index: number) => (
                          <li key={index}>• {improvement}</li>
                        )
                      )}
                    </ul>
                  </div>
                )}
              </div>

              {/* Score Breakdown */}
              {!showDetails ? (
                <div className="space-y-3">
                  <h4 className="text-foreground font-medium">Score Breakdown</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {analysis.scores
                      ?.slice(0, 6)
                      .map((score: any, index: number) => (
                        <div
                          key={index}
                          className="bg-card border border-border rounded-lg p-3"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm text-foreground flex items-center">
                              <span className="ml-2">{score.category}</span>
                            </span>
                            <span
                              className={cn(
                                "text-sm font-medium",
                                getScoreColor(score.score)
                              )}
                            >
                              {score.score}/100
                            </span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-1.5">
                            <div
                              className={cn(
                                "h-1.5 rounded-full",
                                getScoreBackground(score.score)
                              )}
                              style={{ width: `${score.score}%` }}
                            ></div>
                          </div>
                        </div>
                      ))}
                  </div>
                  <button
                    onClick={() => setShowDetails(true)}
                    className="w-full mt-4 px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-400 rounded-lg transition-colors text-sm"
                  >
                    See Detailed Analysis
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-foreground font-medium">
                      Detailed Analysis
                    </h4>
                    <button
                      onClick={() => setShowDetails(false)}
                      className="text-blue-400 hover:text-blue-300 text-sm"
                    >
                      Show Summary
                    </button>
                  </div>
                  <div className="space-y-4">
                    {analysis.scores?.map((score: any, index: number) => (
                      <div
                        key={index}
                        className="bg-card border border-border rounded-lg p-4"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center">
                            <div className="ml-3">
                              <h5 className="font-medium text-foreground">
                                {score.category}
                              </h5>
                              <p className="text-xs text-muted-foreground">
                                {score.description}
                              </p>
                            </div>
                          </div>
                          <span
                            className={cn(
                              "text-lg font-bold",
                              getScoreColor(score.score)
                            )}
                          >
                            {score.score}
                          </span>
                        </div>
                        <p className="text-sm text-foreground mb-3">
                          {score.feedback}
                        </p>
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground font-medium">
                            Suggestions:
                          </p>
                          <ul className="text-xs text-muted-foreground space-y-1">
                            {score.suggestions?.map(
                              (suggestion: string, suggestionIndex: number) => (
                                <li
                                  key={suggestionIndex}
                                  className="flex items-start"
                                >
                                  <span className="text-blue-400 mr-2">•</span>
                                  {suggestion}
                                </li>
                              )
                            )}
                          </ul>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Amplification & Rhythm Sections */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analysis.amplification && (
                  <div className="bg-blue-900/20 border border-blue-800/30 rounded-lg p-4">
                    <h4 className="text-blue-400 font-medium mb-2 flex items-center">
                      <MessageCircle className="w-4 h-4 mr-2" />
                      Amplification
                    </h4>
                    <ul className="text-sm text-blue-300 space-y-1">
                      <li>
                        <strong>Tagged:</strong>{" "}
                        {analysis.amplification.tagged?.join(", ") || "None"}
                      </li>
                      <li>
                        <strong>Amplifiers:</strong>{" "}
                        {analysis.amplification.amplifiers?.join(", ") ||
                          "None"}
                      </li>
                      <li>
                        <strong>Contextual:</strong>{" "}
                        {analysis.amplification.contextual ? "Yes" : "No"}
                      </li>
                      <li>
                        <strong>Excessive Tagging:</strong>{" "}
                        {analysis.amplification.excessiveTagging ? "Yes" : "No"}
                      </li>
                      <li>
                        <strong>Notes:</strong> {analysis.amplification.notes}
                      </li>
                    </ul>
                  </div>
                )}
                {analysis.rhythm && (
                  <div className="bg-purple-900/20 border border-purple-800/30 rounded-lg p-4">
                    <h4 className="text-purple-400 font-medium mb-2 flex items-center">
                      <Sparkles className="w-4 h-4 mr-2" />
                      Rhythm
                    </h4>
                    <ul className="text-sm text-purple-300 space-y-1">
                      <li>
                        <strong>Sentence Variety:</strong>{" "}
                        {analysis.rhythm.sentenceVariety}
                      </li>
                      <li>
                        <strong>Flow:</strong> {analysis.rhythm.flow}
                      </li>
                      <li>
                        <strong>Provost Style:</strong>{" "}
                        {analysis.rhythm.provostStyle ? "Yes" : "No"}
                      </li>
                      <li>
                        <strong>Notes:</strong> {analysis.rhythm.notes}
                      </li>
                    </ul>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={handleClose}
            className="inline-flex w-full items-center justify-center rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-card focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background sm:w-auto"
          >
            Close
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AIAnalyzerModal;
