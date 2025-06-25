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
import { Content, ContentPost } from "@/types/drafts";

interface PublishConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  content: Content;
  isLoading?: boolean;
  hasExtendedCharacters?: boolean;
}

export default function PublishConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  content,
  isLoading = false,
  hasExtendedCharacters = false,
}: PublishConfirmationModalProps) {
  const now = new Date();
  const isThread = content.posts.length > 1;

  // Calculate total characters and media files
  const totalCharacters = content.posts.reduce(
    (sum, post) => sum + post.content.length,
    0
  );

  const totalMedia = content.posts.reduce(
    (sum, post) => sum + (post.media?.mediaIds?.length || 0),
    0
  );

  const getContentPreview = () => {
    const firstPost = content.posts[0];
    if (!firstPost) return "No content";

    const preview = firstPost.content;
    if (preview.length > 100) {
      return preview.slice(0, 100) + "...";
    }
    return preview;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-black border border-neutral-800 text-white max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            Ready to Publish?
          </DialogTitle>
          <DialogDescription className="text-neutral-400">
            Review your content before publishing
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
                    ? `Thread (${content.posts.length} posts)`
                    : "Single Post"}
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
          {!hasExtendedCharacters && (
            <div className="bg-yellow-900/20 border border-yellow-900/50 rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-yellow-500 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-yellow-500 font-medium mb-1">
                    Character Limit Warning
                  </p>
                  <p className="text-yellow-500/80 text-sm">
                    You are using a free account which has a 280 character limit
                    per post. Upgrade to remove this limit.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Visibility */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Globe className="w-5 h-5 text-neutral-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-white font-medium mb-1">Public</p>
                <p className="text-neutral-400 text-sm">
                  Everyone can see this content
                </p>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="bg-neutral-950 px-6 py-4 rounded-b-lg">
          <div className="flex justify-between items-center w-full">
            <button
              onClick={onClose}
              className="px-4 py-2 text-neutral-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={isLoading}
              className={cn(
                "px-4 py-2 bg-blue-500 text-white rounded-lg flex items-center gap-2 transition-all",
                isLoading
                  ? "opacity-50 cursor-not-allowed"
                  : "hover:bg-blue-600"
              )}
            >
              <Send className="w-4 h-4" />
              <span>Publish Now</span>
            </button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
