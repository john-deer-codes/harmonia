// components/editor/PublishConfirmationModal.tsx
"use client";

import React, { useState, useEffect } from "react";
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
  Settings,
  ChevronUp,
  ChevronDown,
  Edit3,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Content, ContentPost } from "@/types/drafts";
import AutoRTModal from "./AutoRtSettings";
import CrossPostingModal from "./CrossPostingModal";
import StaggeredPostingModal from "./StaggeredPostingModal";
import {
  platformIcons,
  platformColors,
  TWITTER_CHARACTER_STANDARD_LIMIT,
  LINKEDIN_CHARACTER_STANDARD_LIMIT,
  TIKTOK_CHARACTER_STANDARD_LIMIT,
} from "@/types/drafts";
import type { PlatformKey } from "@/types/drafts";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { useEditor } from "./context/Editor";

interface PublishConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  platform: string;
  isLoading?: boolean;
  teamId?: string; // Add team context
  saveContent?: (content: any, immediate?: boolean) => Promise<void>; // Add save function
}

export default function PublishConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  platform,
  isLoading = false,
  teamId,
  saveContent,
}: PublishConfirmationModalProps) {
  const { editorState } = useEditor();
  const { getContent } = useDraftStorage();

  // Get real-time content from storage
  const [realTimeContent, setRealTimeContent] = useState<Content | null>(null);

  // Fetch latest content when modal opens or draft changes
  useEffect(() => {
    if (isOpen && editorState.selectedDraftId) {
      const fetchLatestContent = async () => {
        try {
          const latestContent = await getContent(editorState.selectedDraftId!);
          if (latestContent) {
            setRealTimeContent(latestContent);
          }
        } catch (error) {
          console.error("Failed to fetch latest content:", error);
        }
      };

      fetchLatestContent();
    }
  }, [isOpen, editorState.selectedDraftId, getContent]);

  // Use real-time content
  const currentContent = realTimeContent;

  const now = new Date();
  const posts: ContentPost[] =
    (currentContent?.posts as Record<string, ContentPost[]>)?.[platform] ?? [];
  const isThread = posts.length > 1;

  // Local state to track the current draft (for cache invalidation)
  const [localDraft, setLocalDraft] = useState(currentContent);

  // Update local draft when content changes
  useEffect(() => {
    setLocalDraft(currentContent);
  }, [currentContent]);

  // Callback to update local draft state when sub-modals save changes
  const handleDraftUpdate = (updatedDraft: any) => {
    setLocalDraft(updatedDraft);
  };

  // Collapsible sections state
  const [advancedExpanded, setAdvancedExpanded] = useState(false);

  // Modal state
  const [showAutoRTModal, setShowAutoRTModal] = useState(false);
  const [showStaggeredPostingModal, setShowStaggeredPostingModal] =
    useState(false);
  const [showCrossPostingModal, setShowCrossPostingModal] = useState(false);

  // Advanced settings toggle states (local UI state)
  const [staggeredPosting, setStaggeredPosting] = useState(false);
  const [autoRT, setAutoRT] = useState(false);
  const [crossPosting, setCrossPosting] = useState(false);

  // On modal open or draft change, re-initialize toggles from draft metadata
  useEffect(() => {
    if (isOpen && localDraft) {
      setStaggeredPosting(
        !!localDraft.metadata?.staggerSettings?.enabled &&
          !isStaggeredPostingDisabled
      );
      setAutoRT(!!localDraft.metadata?.autoRTSettings?.enabled);
      setCrossPosting(!!localDraft.metadata?.crossPostingSettings?.enabled);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, localDraft]);

  // Check if staggered posting should be disabled (only 1 post)
  const isStaggeredPostingDisabled = localDraft
    ? getPostsArray(localDraft.posts).length <= 1
    : true;
  const postCount = localDraft ? getPostsArray(localDraft.posts).length : 0;

  // Handle Auto-RT enable/disable
  const handleAutoRTEnable = () => {
    // Auto-RT is already saved by the modal, just update UI state
    // (no-op, UI will re-derive from localDraft)
  };

  const handleAutoRTCancel = () => {
    setShowAutoRTModal(false);
    // Don't enable if it wasn't already enabled
  };

  // Handle Auto-RT toggle with immediate save
  const handleAutoRTToggle = async (enabled: boolean) => {
    setAutoRT(enabled);
    if (localDraft && saveContent) {
      const updatedDraft = {
        ...localDraft,
        metadata: {
          ...localDraft.metadata,
          autoRTSettings: enabled
            ? {
                enabled: true,
                retweets: [],
              }
            : undefined,
        },
      };
      await saveContent(updatedDraft, false);
      handleDraftUpdate(updatedDraft);
    }
  };

  // Handle Staggered Posting toggle with immediate save
  const handleStaggeredPostingToggle = async (enabled: boolean) => {
    if (isStaggeredPostingDisabled) return;
    setStaggeredPosting(enabled);
    if (localDraft && saveContent) {
      const updatedDraft = {
        ...localDraft,
        metadata: {
          ...localDraft.metadata,
          staggerSettings: enabled
            ? {
                enabled: true,
                intervalType: "minutes",
                intervalValue: 5,
                randomizeOffset: true,
                maxOffset: 30,
              }
            : undefined,
        },
      };
      await saveContent(updatedDraft, false);
      handleDraftUpdate(updatedDraft);
    }
  };

  // Handle Cross Posting toggle with immediate save
  const handleCrossPostingToggle = async (enabled: boolean) => {
    setCrossPosting(enabled);
    if (localDraft && saveContent) {
      const updatedDraft = {
        ...localDraft,
        metadata: {
          ...localDraft.metadata,
          crossPostingSettings: enabled
            ? {
                enabled: true,
                platforms: [],
              }
            : undefined,
        },
      };
      await saveContent(updatedDraft, false);
      handleDraftUpdate(updatedDraft);
    }
  };

  // Calculate total characters and media files
  const totalCharacters = posts.reduce(
    (sum: number, post: ContentPost) => sum + post.content.length,
    0
  );

  const totalMedia = posts.reduce(
    (sum: number, post: ContentPost) =>
      sum + (post.media?.mediaIds?.length || 0),
    0
  );

  const getContentPreview = () => {
    const firstPost = posts[0];
    if (!firstPost) return "No content";

    const preview = firstPost.content;
    if (preview.length > 100) {
      return preview.slice(0, 100) + "...";
    }
    return preview;
  };

  // Helper to get all platforms with non-empty posts
  const getPlatformsWithContent = () => {
    if (!localDraft?.posts)
      return [] as { platform: PlatformKey; posts: ContentPost[] }[];

    return Object.entries(localDraft.posts)
      .filter(([platform, posts]) => {
        // Check if posts array exists and has content
        if (!Array.isArray(posts) || posts.length === 0) return false;

        // Check if any post has content (text or media)
        return posts.some((post: ContentPost) => {
          const hasText = post.content && post.content.trim().length > 0;
          const hasMedia =
            post.media?.mediaIds && post.media.mediaIds.length > 0;
          return hasText || hasMedia;
        });
      })
      .map(([platform, posts]) => ({
        platform: platform as PlatformKey,
        posts: posts as ContentPost[],
      }));
  };

  // Helper to get platform character limits
  const getPlatformCharLimit = (platform: string) => {
    switch (platform) {
      case "twitter":
        return TWITTER_CHARACTER_STANDARD_LIMIT;
      case "linkedIn":
        return LINKEDIN_CHARACTER_STANDARD_LIMIT;
      case "tiktok":
        return TIKTOK_CHARACTER_STANDARD_LIMIT;
      default:
        return 10000;
    }
  };

  // Helper to get platform display name
  const getPlatformDisplayName = (platform: string) => {
    switch (platform) {
      case "twitter":
        return "Twitter";
      case "linkedIn":
        return "LinkedIn";
      case "tiktok":
        return "TikTok";
      case "instagram":
        return "Instagram";
      case "facebook":
        return "Facebook";
      case "youtube":
        return "YouTube";
      case "bluesky":
        return "Bluesky";
      case "mastodon":
        return "Mastodon";
      case "threads":
        return "Threads";
      default:
        return platform.charAt(0).toUpperCase() + platform.slice(1);
    }
  };

  // Helper to get platform icon
  const getPlatformIcon = (platform: string) => {
    const Icon =
      (platformIcons as Record<string, any>)[platform] || platformIcons.default;
    return <Icon className="w-4 h-4 mr-1 inline-block align-text-bottom" />;
  };

  // Helper to get platform color
  const getPlatformColor = (platform: string) => {
    return (
      (platformColors as Record<string, string>)[platform] ||
      platformColors.default
    );
  };

  // Helper to get preview for a platform
  const getPlatformContentPreview = (posts: ContentPost[]) => {
    if (!posts.length) return "No content";
    const preview = posts[0].content;
    return preview.length > 100 ? preview.slice(0, 100) + "..." : preview;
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

        <div className="px-1 flex-1 overflow-y-auto">
          {/* Content Preview */}
          <div className="bg-neutral-900 border border-neutral-700 rounded-lg p-4 mb-6">
            <div className="flex flex-row gap-4 overflow-x-auto pb-2 hide-scrollbar">
              {getPlatformsWithContent().map(({ platform, posts }) => {
                const totalCharacters = posts.reduce(
                  (sum, post) => sum + post.content.length,
                  0
                );
                const totalMedia = posts.reduce(
                  (sum, post) => sum + (post.media?.mediaIds?.length || 0),
                  0
                );
                const charLimit = getPlatformCharLimit(platform);
                const overLimit = totalCharacters > charLimit;
                return (
                  <div
                    key={platform}
                    className="min-w-[260px] max-w-xs bg-neutral-950 border border-neutral-800 rounded-lg p-4 flex-shrink-0"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`text-base font-semibold ${getPlatformColor(platform)}`}
                      >
                        {getPlatformIcon(platform)}
                        {getPlatformDisplayName(platform)}
                      </span>
                      <span className="text-xs px-2 py-1 rounded-full bg-neutral-800 text-neutral-300">
                        {posts.length > 1
                          ? `Thread (${posts.length})`
                          : "Single Post"}
                      </span>
                    </div>
                    <div className="text-neutral-300 text-sm leading-relaxed mb-1">
                      {getPlatformContentPreview(posts)}
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs text-neutral-400 pt-1">
                      <div className="flex items-center gap-1">
                        <MessageCircle className="w-3 h-3" />
                        <span>{totalCharacters} chars</span>
                        {overLimit && (
                          <span className="text-yellow-400">
                            ({totalCharacters - charLimit} over)
                          </span>
                        )}
                      </div>
                      {totalMedia > 0 && (
                        <div className="flex items-center gap-1">
                          <span className="w-3 h-3 bg-neutral-600 rounded-sm"></span>
                          <span>
                            {totalMedia} media file{totalMedia > 1 ? "s" : ""}
                          </span>
                        </div>
                      )}
                      {posts.length > 1 && (
                        <div className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          <span>{posts.length} posts</span>
                        </div>
                      )}
                    </div>
                    {overLimit && (
                      <div className="mt-2 p-2 bg-yellow-500/10 border border-yellow-500/20 rounded text-xs text-yellow-400">
                        ⚠️ Character limit exceeded for{" "}
                        {getPlatformDisplayName(platform)} ({charLimit} chars
                        max)
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Advanced Settings - Collapsible */}
          <div className="space-y-4 mb-4">
            <button
              onClick={() => setAdvancedExpanded(!advancedExpanded)}
              className="flex items-center justify-between w-full text-left group"
            >
              <label className="flex items-center text-sm font-medium text-white group-hover:text-blue-400 transition-colors">
                <Settings className="w-4 h-4 mr-2" />
                Advanced settings
              </label>
              <div className="flex items-center">
                {advancedExpanded ? (
                  <ChevronUp className="w-4 h-4 text-neutral-400 group-hover:text-blue-400 transition-colors" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-neutral-400 group-hover:text-blue-400 transition-colors" />
                )}
              </div>
            </button>

            {advancedExpanded && (
              <div className="space-y-4 transition-all duration-200 ease-in-out">
                <div className="max-h-80 overflow-y-auto rounded-lg border border-neutral-800 bg-neutral-900/30">
                  <div className="p-6 space-y-6">
                    {/* Staggered Posting */}
                    <div className="space-y-3">
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-2">
                          <div className="relative">
                            <input
                              type="checkbox"
                              id="staggered-posting"
                              className="sr-only"
                              checked={staggeredPosting}
                              disabled={isStaggeredPostingDisabled}
                              onChange={(e) => {
                                if (isStaggeredPostingDisabled) return;
                                handleStaggeredPostingToggle(e.target.checked);
                              }}
                            />
                            <div
                              className={`w-11 h-6 rounded-full shadow-inner transition-colors duration-200 ease-in-out border ${
                                isStaggeredPostingDisabled
                                  ? "bg-neutral-800 border-neutral-700 cursor-not-allowed opacity-50"
                                  : staggeredPosting
                                    ? "bg-blue-500 border-blue-400 cursor-pointer"
                                    : "bg-neutral-700 border-neutral-600 cursor-pointer"
                              }`}
                              onClick={() => {
                                if (isStaggeredPostingDisabled) return;
                                handleStaggeredPostingToggle(!staggeredPosting);
                              }}
                            >
                              <div
                                className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                  staggeredPosting &&
                                  !isStaggeredPostingDisabled
                                    ? "translate-x-6"
                                    : "translate-x-1"
                                } translate-y-1`}
                              ></div>
                            </div>
                          </div>
                          <label
                            htmlFor="staggered-posting"
                            className={`text-sm font-medium transition-colors ${
                              isStaggeredPostingDisabled
                                ? "text-neutral-500 cursor-not-allowed"
                                : "text-white cursor-pointer"
                            }`}
                          >
                            Staggered Posting
                          </label>
                          {staggeredPosting && !isStaggeredPostingDisabled && (
                            <button
                              className="inline-flex items-center justify-center w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 transition-colors"
                              onClick={() => {
                                setShowStaggeredPostingModal(true);
                              }}
                            >
                              <Edit3 className="w-3 h-3 text-neutral-400 hover:text-white" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Info message when disabled */}
                      {isStaggeredPostingDisabled ? (
                        <div className="flex items-start gap-2 pl-14">
                          <svg
                            className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <div className="space-y-1">
                            <p className="text-xs text-yellow-400 font-medium">
                              Staggered posting requires multiple posts
                            </p>
                            <p className="text-xs text-neutral-500">
                              You currently have {postCount} post
                              {postCount !== 1 ? "s" : ""}. Add more posts to
                              your thread to enable staggered posting.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-neutral-500 pl-14">
                          Space out multiple posts across different times
                        </p>
                      )}
                    </div>

                    {/* Cross Posting */}
                    <div className="space-y-3 pt-4 border-t border-neutral-800">
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-2">
                          <div className="relative">
                            <input
                              type="checkbox"
                              id="cross-posting"
                              className="sr-only"
                              checked={crossPosting}
                              onChange={(e) =>
                                handleCrossPostingToggle(e.target.checked)
                              }
                            />
                            <div
                              className={`w-11 h-6 rounded-full shadow-inner transition-colors duration-200 ease-in-out cursor-pointer border ${
                                crossPosting
                                  ? "bg-blue-500 border-blue-400"
                                  : "bg-neutral-700 border-neutral-600"
                              }`}
                              onClick={() =>
                                handleCrossPostingToggle(!crossPosting)
                              }
                            >
                              <div
                                className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                  crossPosting
                                    ? "translate-x-6"
                                    : "translate-x-1"
                                } translate-y-1`}
                              ></div>
                            </div>
                          </div>
                          <label
                            htmlFor="cross-posting"
                            className="text-sm font-medium text-white cursor-pointer"
                          >
                            Cross Posting
                          </label>
                          {crossPosting && (
                            <button
                              className="inline-flex items-center justify-center w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 transition-colors"
                              onClick={() => {
                                setShowCrossPostingModal(true);
                              }}
                            >
                              <Edit3 className="w-3 h-3 text-neutral-400 hover:text-white" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-neutral-500 pl-14">
                        Post to multiple platforms simultaneously
                      </p>
                    </div>

                    {/* Auto Features Row */}
                    <div className="pt-4 border-t border-neutral-800 pb-8">
                      <div className="grid grid-cols-3 gap-4">
                        {/* Auto-RT */}
                        <div className="space-y-2">
                          <div className="flex items-center space-x-2">
                            <div className="relative">
                              <input
                                type="checkbox"
                                id="auto-rt"
                                className="sr-only"
                                checked={autoRT}
                                onChange={(e) => {
                                  handleAutoRTToggle(e.target.checked);
                                }}
                              />
                              <div
                                className={`w-9 h-5 rounded-full shadow-inner transition-colors duration-200 ease-in-out cursor-pointer border ${
                                  autoRT
                                    ? "bg-blue-500 border-blue-400"
                                    : "bg-neutral-700 border-neutral-600"
                                }`}
                                onClick={() => handleAutoRTToggle(!autoRT)}
                              >
                                <div
                                  className={`w-3 h-3 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                    autoRT ? "translate-x-5" : "translate-x-1"
                                  } translate-y-1`}
                                ></div>
                              </div>
                            </div>
                            <label
                              htmlFor="auto-rt"
                              className="text-xs font-medium text-white cursor-pointer"
                            >
                              Auto-RT
                            </label>
                            {autoRT && (
                              <button
                                className="inline-flex items-center justify-center w-5 h-5 rounded bg-neutral-800 hover:bg-neutral-700 transition-colors"
                                onClick={() => setShowAutoRTModal(true)}
                              >
                                <Edit3 className="w-3 h-3 text-neutral-400 hover:text-white" />
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-neutral-500">
                            Auto retweet
                          </p>
                        </div>

                        {/* Auto-Plug - Disabled */}
                        <div className="space-y-2 opacity-50">
                          <div className="flex items-center space-x-2">
                            <div className="relative">
                              <input
                                type="checkbox"
                                id="auto-plug"
                                className="sr-only"
                                checked={false}
                                disabled
                              />
                              <div className="w-9 h-5 bg-neutral-700 border border-neutral-600 rounded-full shadow-inner cursor-not-allowed">
                                <div className="w-3 h-3 bg-white rounded-full shadow-md transform translate-x-1 translate-y-1"></div>
                              </div>
                            </div>
                            <label
                              htmlFor="auto-plug"
                              className="text-xs font-medium text-neutral-500 cursor-not-allowed"
                            >
                              Auto-Plug
                            </label>
                          </div>
                          <p className="text-xs text-neutral-600">
                            Coming soon
                          </p>
                        </div>

                        {/* Auto-DM - Disabled */}
                        <div className="space-y-2 opacity-50">
                          <div className="flex items-center space-x-2">
                            <div className="relative">
                              <input
                                type="checkbox"
                                id="auto-dm"
                                className="sr-only"
                                checked={false}
                                disabled
                              />
                              <div className="w-9 h-5 bg-neutral-700 border border-neutral-600 rounded-full shadow-inner cursor-not-allowed">
                                <div className="w-3 h-3 bg-white rounded-full shadow-md transform translate-x-1 translate-y-1"></div>
                              </div>
                            </div>
                            <label
                              htmlFor="auto-dm"
                              className="text-xs font-medium text-neutral-500 cursor-not-allowed"
                            >
                              Auto-DM
                            </label>
                          </div>
                          <p className="text-xs text-neutral-600">
                            Coming soon
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modals for advanced settings */}
        <AutoRTModal
          isOpen={showAutoRTModal}
          onClose={handleAutoRTCancel}
          onEnable={async () => {
            // Auto-RT settings are already saved by the modal itself
            // Just update the local state to reflect the change
            setAutoRT(true);
            setShowAutoRTModal(false);
          }}
          scheduledTime={undefined}
          currentDraft={localDraft}
          saveContent={saveContent}
          onDraftUpdate={handleDraftUpdate}
        />

        <StaggeredPostingModal
          isOpen={showStaggeredPostingModal}
          onClose={() => setShowStaggeredPostingModal(false)}
          onEnable={async (settings) => {
            // Ensure settings are enabled when saved from modal
            const enabledSettings = { ...settings, enabled: true };

            // Store settings in draft metadata
            setStaggeredPosting(true);
            if (localDraft && saveContent) {
              const updatedDraft = {
                ...localDraft,
                metadata: {
                  ...localDraft.metadata,
                  staggerSettings: enabledSettings,
                },
              };
              // Save without immediate sync for better performance
              await saveContent(updatedDraft, false);
              handleDraftUpdate(updatedDraft);
            }

            setShowStaggeredPostingModal(false);
          }}
          scheduledTime={undefined}
          currentSettings={localDraft?.metadata?.staggerSettings || null}
          currentDraft={localDraft}
          saveContent={saveContent}
          onDraftUpdate={handleDraftUpdate}
        />

        <CrossPostingModal
          isOpen={showCrossPostingModal}
          onClose={() => setShowCrossPostingModal(false)}
          onEnable={async () => {
            // Cross posting settings are saved by the modal itself
            // Just update the local state to reflect the change
            setCrossPosting(true);
            setShowCrossPostingModal(false);
          }}
          currentTeamId={teamId}
          crossPostingEnabled={crossPosting}
          currentDraft={localDraft}
          saveContent={saveContent}
          onDraftUpdate={handleDraftUpdate}
        />

        <DialogFooter className="bg-neutral-950 px-1 rounded-b-lg">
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

// Helper to get the first available posts array (default to twitter, then fallback)
function getPostsArray(posts: any): ContentPost[] {
  if (posts.twitter && posts.twitter.length > 0) return posts.twitter;
  if (posts.linkedIn && posts.linkedIn.length > 0) return posts.linkedIn;
  if (posts.tiktok && posts.tiktok.length > 0) return posts.tiktok;
  if (posts.youtube && posts.youtube.length > 0) return posts.youtube;
  if (posts.bluesky && posts.bluesky.length > 0) return posts.bluesky;
  if (posts.mastodon && posts.mastodon.length > 0) return posts.mastodon;
  if (posts.threads && posts.threads.length > 0) return posts.threads;
  if (posts.instagram && posts.instagram.length > 0) return posts.instagram;
  if (posts.facebook && posts.facebook.length > 0) return posts.facebook;
  // fallback: return empty array
  return [];
}
