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
import { cn } from "@/utils/ts-merge";
import { Content } from "@/types/drafts";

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

const AIAnalyzerModal: React.FC<AIAnalyzerModalProps> = ({
  isOpen,
  onClose,
  content,
}) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  // Simulate AI analysis
  const analyzeContent = async (content: Content): Promise<AnalysisResult> => {
    // Simulate API call delay
    await new Promise((resolve) =>
      setTimeout(resolve, 2000 + Math.random() * 1000)
    );

    const allText = content.posts.map((post) => post.content).join(" ");
    const wordCount = allText
      .trim()
      .split(/\s+/)
      .filter((word) => word.length > 0).length;
    const charCount = allText.length;
    const hasMedia = content.posts.some(
      (post) => post.media?.mediaIds?.length > 0
    );
    const isThread = content.posts.length > 1;

    // Calculate scores based on content analysis
    const vocabularyScore = Math.min(
      95,
      60 +
        (wordCount > 10 ? 20 : 0) +
        (allText.match(/[a-zA-Z]{6,}/g)?.length || 0) * 2
    );
    const clarityScore = Math.min(
      90,
      70 + (allText.includes("?") ? 10 : 0) + (allText.includes("!") ? 5 : 0)
    );
    const styleScore = Math.min(
      85,
      65 + (hasMedia ? 15 : 0) + (isThread ? 5 : 0)
    );
    const brandScore = Math.min(
      80,
      60 + (allText.match(/@\w+/g)?.length || 0) * 5
    );
    const structureScore = Math.min(
      88,
      70 + (isThread ? 10 : 0) + (wordCount > 20 ? 8 : 0)
    );
    const punctuationScore = Math.min(
      92,
      80 + (allText.match(/[.!?]/g)?.length || 0) * 3
    );
    const cohesivenessScore = isThread
      ? Math.min(85, 65 + (content.posts.length <= 5 ? 20 : 10))
      : 85;
    const engagementScore = Math.min(
      90,
      60 +
        (allText.includes("?") ? 15 : 0) +
        (hasMedia ? 10 : 0) +
        (allText.match(/#\w+/g)?.length || 0) * 5
    );
    const toneScore = Math.min(
      87,
      70 + (allText.match(/[!?]/g)?.length || 0) * 5
    );

    const scores: AnalysisScore[] = [
      {
        score: vocabularyScore,
        category: "Vocabulary",
        description: "Word choice and variety",
        feedback:
          vocabularyScore > 80
            ? "Excellent word variety and sophistication"
            : "Consider using more varied and engaging vocabulary",
        suggestions:
          vocabularyScore < 80
            ? [
                "Use more descriptive adjectives",
                "Vary sentence structure",
                "Include industry-specific terms",
              ]
            : ["Maintain current vocabulary level"],
        icon: <Target className="w-4 h-4" />,
      },
      {
        score: clarityScore,
        category: "Clarity",
        description: "Message clarity and understanding",
        feedback:
          clarityScore > 75
            ? "Message is clear and easy to understand"
            : "Message could be clearer",
        suggestions:
          clarityScore < 75
            ? [
                "Simplify complex sentences",
                "Use active voice",
                "Define technical terms",
              ]
            : ["Excellent clarity maintained"],
        icon: <Eye className="w-4 h-4" />,
      },
      {
        score: styleScore,
        category: "Style",
        description: "Writing style and presentation",
        feedback:
          styleScore > 80
            ? "Great stylistic approach"
            : "Style could be enhanced",
        suggestions:
          styleScore < 80
            ? [
                "Add visual elements",
                "Use consistent tone",
                "Consider formatting",
              ]
            : ["Strong stylistic choices"],
        icon: <Sparkles className="w-4 h-4" />,
      },
      {
        score: brandScore,
        category: "Brand Voice",
        description: "Consistency with brand identity",
        feedback:
          brandScore > 75
            ? "Good brand voice consistency"
            : "Brand voice needs strengthening",
        suggestions:
          brandScore < 75
            ? [
                "Include brand-specific language",
                "Maintain consistent tone",
                "Add brand hashtags",
              ]
            : ["Brand voice is well-established"],
        icon: <CheckCircle className="w-4 h-4" />,
      },
      {
        score: structureScore,
        category: "Structure",
        description: "Content organization and flow",
        feedback:
          structureScore > 80
            ? "Well-structured content"
            : "Structure needs improvement",
        suggestions:
          structureScore < 80
            ? [
                "Improve logical flow",
                "Use bullet points",
                "Create clear sections",
              ]
            : ["Excellent structure maintained"],
        icon: <TrendingUp className="w-4 h-4" />,
      },
      {
        score: punctuationScore,
        category: "Punctuation",
        description: "Grammar and punctuation accuracy",
        feedback:
          punctuationScore > 85
            ? "Excellent punctuation usage"
            : "Some punctuation improvements needed",
        suggestions:
          punctuationScore < 85
            ? [
                "Check comma usage",
                "Verify sentence endings",
                "Review apostrophes",
              ]
            : ["Punctuation is spot-on"],
        icon: <AlertCircle className="w-4 h-4" />,
      },
      {
        score: cohesivenessScore,
        category: "Cohesiveness",
        description: "Thread flow and connection",
        feedback: isThread
          ? cohesivenessScore > 80
            ? "Thread flows well together"
            : "Thread connection could be stronger"
          : "Single tweet - cohesiveness N/A",
        suggestions: isThread
          ? cohesivenessScore < 80
            ? [
                "Add transition words",
                "Link ideas between tweets",
                "Maintain consistent theme",
              ]
            : ["Thread flows excellently"]
          : ["Consider expanding into a thread"],
        icon: <MessageCircle className="w-4 h-4" />,
      },
      {
        score: engagementScore,
        category: "Engagement",
        description: "Potential for audience interaction",
        feedback:
          engagementScore > 80
            ? "High engagement potential"
            : "Could increase engagement potential",
        suggestions:
          engagementScore < 80
            ? [
                "Add questions",
                "Include call-to-action",
                "Use relevant hashtags",
              ]
            : ["Great engagement hooks"],
        icon: <MessageCircle className="w-4 h-4" />,
      },
      {
        score: toneScore,
        category: "Tone",
        description: "Emotional tone and approach",
        feedback:
          toneScore > 80
            ? "Appropriate and engaging tone"
            : "Tone could be more engaging",
        suggestions:
          toneScore < 80
            ? [
                "Match audience expectations",
                "Use emotive language",
                "Consider humor/personality",
              ]
            : ["Tone is well-calibrated"],
        icon: <Info className="w-4 h-4" />,
      },
    ];

    const overallScore = Math.round(
      scores.reduce((sum, score) => sum + score.score, 0) / scores.length
    );

    return {
      overallScore,
      totalWords: wordCount,
      totalCharacters: charCount,
      estimatedReach: `${Math.floor(overallScore * 10 + Math.random() * 500)}-${Math.floor(overallScore * 15 + Math.random() * 1000)}`,
      scores,
      keyStrengths: scores.filter((s) => s.score > 85).map((s) => s.category),
      priorityImprovements: scores
        .filter((s) => s.score < 75)
        .map((s) => s.category),
    };
  };

  useEffect(() => {
    if (isOpen && !analysis) {
      setIsAnalyzing(true);
      analyzeContent(content).then((result) => {
        setAnalysis(result);
        setIsAnalyzing(false);
      });
    }
  }, [isOpen, content, analysis]);

  const handleClose = () => {
    setAnalysis(null);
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
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-hidden rounded-xl border border-neutral-800 bg-black shadow-lg">
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-white">
            <Sparkles className="mr-2 h-5 w-5 text-purple-400" />
            AI Content Analyzer
          </DialogTitle>
          <DialogDescription className="text-neutral-400">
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
                <p className="text-white font-medium">Analyzing Content...</p>
                <p className="text-sm text-neutral-400">
                  This may take a few moments
                </p>
              </div>
              <div className="w-full max-w-xs bg-neutral-900 rounded-full h-1 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full animate-pulse"></div>
              </div>
            </div>
          ) : analysis ? (
            <div className="space-y-6">
              {/* Overall Score */}
              <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-blue-900/20 to-purple-900/20 p-6 border border-blue-800/30">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-purple-500/5"></div>
                <div className="relative text-center space-y-3">
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 text-white text-2xl font-bold">
                    {analysis.overallScore}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xl font-semibold text-white">
                      Overall Score
                    </h3>
                    <p className="text-sm text-neutral-300">
                      {analysis.overallScore >= 85
                        ? "Excellent content!"
                        : analysis.overallScore >= 70
                          ? "Good content with room for improvement"
                          : "Needs significant improvement"}
                    </p>
                  </div>
                  <div className="flex justify-center space-x-6 text-sm text-neutral-400">
                    <span>{analysis.totalWords} words</span>
                    <span>{analysis.totalCharacters} characters</span>
                    <span>Est. reach: {analysis.estimatedReach}</span>
                  </div>
                </div>
              </div>

              {/* Key Insights */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analysis.keyStrengths.length > 0 && (
                  <div className="bg-green-900/20 border border-green-800/30 rounded-lg p-4">
                    <h4 className="text-green-400 font-medium mb-2 flex items-center">
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Key Strengths
                    </h4>
                    <ul className="text-sm text-green-300 space-y-1">
                      {analysis.keyStrengths.map((strength, index) => (
                        <li key={index}>• {strength}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {analysis.priorityImprovements.length > 0 && (
                  <div className="bg-yellow-900/20 border border-yellow-800/30 rounded-lg p-4">
                    <h4 className="text-yellow-400 font-medium mb-2 flex items-center">
                      <AlertCircle className="w-4 h-4 mr-2" />
                      Priority Improvements
                    </h4>
                    <ul className="text-sm text-yellow-300 space-y-1">
                      {analysis.priorityImprovements.map(
                        (improvement, index) => (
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
                  <h4 className="text-white font-medium">Score Breakdown</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {analysis.scores.slice(0, 6).map((score, index) => (
                      <div
                        key={index}
                        className="bg-neutral-900 border border-neutral-800 rounded-lg p-3"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-neutral-300 flex items-center">
                            {score.icon}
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
                        <div className="w-full bg-neutral-800 rounded-full h-1.5">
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
                    <h4 className="text-white font-medium">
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
                    {analysis.scores.map((score, index) => (
                      <div
                        key={index}
                        className="bg-neutral-900 border border-neutral-800 rounded-lg p-4"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center">
                            {score.icon}
                            <div className="ml-3">
                              <h5 className="font-medium text-white">
                                {score.category}
                              </h5>
                              <p className="text-xs text-neutral-400">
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
                        <p className="text-sm text-neutral-300 mb-3">
                          {score.feedback}
                        </p>
                        <div className="space-y-1">
                          <p className="text-xs text-neutral-400 font-medium">
                            Suggestions:
                          </p>
                          <ul className="text-xs text-neutral-400 space-y-1">
                            {score.suggestions.map(
                              (suggestion, suggestionIndex) => (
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
            </div>
          ) : null}
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={handleClose}
            className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black sm:w-auto"
          >
            Close
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AIAnalyzerModal;
