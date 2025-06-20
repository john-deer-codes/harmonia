// components/editor/PublishConfirmationModal.tsx
"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Send,
  AlertTriangle,
  X,
  MessageSquare,
  MessageCircle,
  Clock,
  Users,
  Globe,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/utils/ts-merge";
import { Tweet } from "@/types/drafts";

interface PublishConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  tweets: Tweet[];
  isThread: boolean;
  isLoading?: boolean;
  hasExtendedCharacters?: boolean;
}

export default function PublishConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  tweets,
  isThread,
  isLoading = false,
  hasExtendedCharacters = false,
}: PublishConfirmationModalProps) {
  const now = new Date();
  const totalCharacters = tweets.reduce(
    (sum, tweet) => sum + tweet.content.length,
    0
  );
  const totalMedia = tweets.reduce(
    (sum, tweet) => sum + (tweet.media?.mediaIds?.length || 0),
    0
  );
  const hasContent = tweets.some(
    (tweet) => tweet.content.trim() || (tweet.media?.mediaIds?.length || 0) > 0
  );

  // Get content preview (first tweet or thread summary)
  const getContentPreview = () => {
    if (!hasContent) return "Empty content";

    if (isThread) {
      const firstTweet = tweets[0]?.content.trim();
      if (firstTweet.length > 100) {
        return `${firstTweet.substring(0, 100)}...`;
      }
      return firstTweet || "Thread with media";
    } else {
      const content = tweets[0]?.content.trim();
      if (content && content.length > 100) {
        return `${content.substring(0, 100)}...`;
      }
      return content || "Post with media";
    }
  };

  // Validation warnings
  const getWarnings = () => {
    const warnings = [];

    if (!hasContent) {
      warnings.push("Your post appears to be empty");
    }

    // Character limits based on subscription
    const standardLimit = 280;
    const extendedLimit = 25000;
    const effectiveLimit = hasExtendedCharacters
      ? extendedLimit
      : standardLimit;
    const warningThreshold = hasExtendedCharacters ? extendedLimit - 100 : 250; // Warn when close to limit

    // Check for tweets exceeding the limit
    const overLimitTweets = tweets.filter(
      (tweet) => tweet.content.length > effectiveLimit
    );
    if (overLimitTweets.length > 0) {
      warnings.push(
        `${overLimitTweets.length} tweet${overLimitTweets.length > 1 ? "s" : ""} exceed${overLimitTweets.length === 1 ? "s" : ""} ${effectiveLimit} character limit`
      );
    }

    // Check for tweets close to the limit (but not over)
    const nearLimitTweets = tweets.filter(
      (tweet) =>
        tweet.content.length > warningThreshold &&
        tweet.content.length <= effectiveLimit
    );
    if (nearLimitTweets.length > 0 && overLimitTweets.length === 0) {
      warnings.push(
        `${nearLimitTweets.length} tweet${nearLimitTweets.length > 1 ? "s" : ""} close to ${effectiveLimit} character limit`
      );
    }

    return warnings;
  };

  const warnings = getWarnings();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className="sm:max-w-lg rounded-xl border border-neutral-800 bg-gradient-to-b from-neutral-900 to-neutral-950 shadow-2xl p-0 overflow-hidden h-[80vh] max-h-[600px] fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 flex flex-col"
        style={{ boxShadow: "0 8px 32px 0 rgba(0,0,0,0.35)" }}
      >
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-neutral-800 flex-shrink-0">
          <DialogTitle className="flex items-center text-xl font-semibold text-white">
            <Send className="mr-2 h-5 w-5 text-blue-400" />
            Publish {isThread ? "Thread" : "Post"}
          </DialogTitle>
          <DialogDescription className="text-neutral-400 mt-1">
            Review your {isThread ? "thread" : "post"} before publishing to X
            (Twitter)
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-6 flex-1 overflow-y-auto">
          {/* Content Preview */}
          <div className="bg-neutral-900 border border-neutral-700 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3 mb-3">
              {isThread ? (
                <MessageSquare className="w-5 h-5 text-blue-400 mt-0.5 flex-shrink-0" />
              ) : (
                <MessageCircle className="w-5 h-5 text-blue-400 mt-0.5 flex-shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-white font-medium mb-1">
                  {isThread
                    ? `Thread (${tweets.length} tweets)`
                    : "Single Tweet"}
                </p>
                <p className="text-neutral-300 text-sm leading-relaxed">
                  {getContentPreview()}
                </p>
              </div>
            </div>

            {/* Stats */}
            <div className="flex flex-wrap gap-4 text-xs text-neutral-400 pt-3 border-t border-neutral-800">
              <div className="flex items-center gap-1">
                <MessageCircle className="w-3 h-3" />
                <span>{totalCharacters} characters</span>
              </div>
              {totalMedia > 0 && (
                <div className="flex items-center gap-1">
                  <span className="w-3 h-3 bg-neutral-600 rounded-sm"></span>
                  <span>
                    {totalMedia} media file{totalMedia > 1 ? "s" : ""}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>{format(now, "MMM d, h:mm a")}</span>
              </div>
            </div>
          </div>

          {/* Warnings */}
          {warnings.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <h4 className="text-amber-300 font-medium mb-2">
                    Review Required
                  </h4>
                  <ul className="space-y-1">
                    {warnings.map((warning, index) => (
                      <li key={index} className="text-amber-200 text-sm">
                        • {warning}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Publishing Info */}
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Globe className="w-5 h-5 text-blue-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h4 className="text-blue-300 font-medium mb-2">
                  Publishing Details
                </h4>
                <ul className="space-y-1 text-blue-200 text-sm">
                  <li>• Will be published immediately to X (Twitter)</li>
                  <li>• Your followers will see this in their timeline</li>
                  <li>
                    • You can delete after publishing, but retweets may remain
                  </li>
                  {isThread && (
                    <li>• Thread tweets will be posted in sequence</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="px-6 py-4 border-t border-neutral-800 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end flex-shrink-0">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black sm:w-auto shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X className="w-4 h-4 mr-2" />
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading || !hasContent}
            className={cn(
              "inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black sm:w-auto shadow-md hover:shadow-lg",
              "bg-blue-500 text-white hover:bg-blue-600",
              (isLoading || !hasContent) &&
                "opacity-50 cursor-not-allowed hover:bg-blue-500"
            )}
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 mr-2 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Publishing...
              </>
            ) : (
              <>
                <Send className="w-4 h-4 mr-2" />
                Publish {isThread ? "Thread" : "Post"}
              </>
            )}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
