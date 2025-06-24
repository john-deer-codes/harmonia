// components/editor/Main.tsx
"use client";
import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Tweet,
  Thread,
  UnifiedTweetComposerProps,
  DraftStatus,
  TaggedUser,
} from "@/types/drafts";
import MediaUpload from "./media/MediaUpload";
import MediaPreview from "./media/MediaPreview";
import ThreadPreview from "./ThreadPreview";
import { useEditor } from "./context/Editor";
import {
  PenSquare,
  Eye,
  Save,
  Clock,
  Send,
  X,
  Info,
  Trash2,
  Sparkles,
  MessageCircle,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { useUserAccount } from "./context/account";
import CharacterCount, { AddTweetButton, ThreadPosition } from "./extras";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import {
  getMediaFile,
  removeMediaFile,
  storeMediaFile,
} from "../../lib/storage/indexedDB";
import SchedulePickerModal from "./SchedulePicker";
import { cn } from "@/utils/ts-merge";
import PublishingModal from "./PublishingModal";
import MentionInput from "./MentionInput";
import SubmissionModal from "@/app/content/editor/twitter/SubmissionModal";
import VerificationBadge, { BadgeVariant } from "./VerificationBadge";
import { useTeam } from "./context/TeamContext";
import { WritingPromptBase } from "../WritingPrompt/WritingPromptBase";
import { SyncStatus } from "../ui/SyncStatus";
import crypto from "crypto";
import toast from "react-hot-toast";
import PublishConfirmationModal from "./PublishConfirmationModal";
import { TeamSocialAccountDebug } from "../debug/TeamSocialAccountDebug";
import ConnectTwitterModal from "@/components/auth/ConnectTwitterModal";
import { useSearchParams } from "next/navigation";

const DEFAULT_TEXTAREA_HEIGHT = "60px";

interface ThreadContent {
  thread: Thread;
  tweets: Tweet[];
}

interface MediaUploadStatus {
  [key: string]: "uploading" | "success" | "error";
}

interface ContentState {
  hasUserMadeChanges: boolean;
  isInitialized: boolean;
  lastSavedHash: string | null;
  currentHash: string | null;
  isLoading: boolean;
}

// Hash generation utility
const generateContentHash = (threadContent: ThreadContent): string => {
  const hashInput = {
    thread: {
      id: threadContent.thread.id,
      status: threadContent.thread.status,
      scheduledFor: threadContent.thread.scheduledFor,
      teamId: threadContent.thread.teamId,
      tweetIds: threadContent.thread.tweetIds,
    },
    tweets: threadContent.tweets.map((tweet) => ({
      id: tweet.id,
      content: tweet.content.trim(),
      mediaIds: tweet.media?.mediaIds || [],
      taggedUsers: tweet.media?.taggedUsers || {},
      descriptions: tweet.media?.descriptions || {},
      threadId: tweet.threadId,
      position: tweet.position,
    })),
  };

  return crypto
    .createHash("md5")
    .update(JSON.stringify(hashInput))
    .digest("hex");
};

export default function PlayGround({
  draftId,
  draftType,
}: UnifiedTweetComposerProps) {
  const {
    name: userName,
    id: userId,
    handle: userTwitterHandle,
    isLoading: isUserAccountDetailsLoading,
    getAvatar,
    verifiedType,
    socialAccounts,
    currentTeamId,
    getCurrentSocialAccount,
    getCurrentTeam,
    socialAccountTeamMemberships,
  } = useUserAccount();

  const {
    hideEditor,
    loadDraft,
    refreshSidebar,
    activeTab,
    setActiveTab,
    loadScheduledItem,
    editorState,
    toggleMetadataTab,
    isSubmitModalOpen,
    setSubmitModalOpen,
    saveDraft,
    deleteDraft,
    isCommentsVisible,
    toggleComments,
  } = useEditor();

  const {
    selectedTeamId,
    isTeamAdmin,
    getTeamAvatar,
    getTeamHandle,
    getTeamName,
    getCurrentSubscriptionType,
    getCurrentVerificationType,
  } = useTeam();

  // Use our new storage hook
  const { syncStatus, triggerSync, forceSyncItem } = useDraftStorage();

  // URL search params to detect Twitter connection success
  const searchParams = useSearchParams();

  // Component state
  const [isLoading, setIsLoading] = useState(true);
  const [hasAutoSavedAfterTwitterConnect, setHasAutoSavedAfterTwitterConnect] =
    useState(false);
  const [showScheduler, setShowScheduler] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showBasePrompt, setShowBasePrompt] = useState(true);
  const [threadContent, setThreadContent] = useState<ThreadContent>({
    thread: {
      id: "",
      userId: "",
      tweetIds: [],
      createdAt: new Date(),
      status: "draft",
    },
    tweets: [],
  });
  const [mediaUploadStatus, setMediaUploadStatus] = useState<MediaUploadStatus>(
    {}
  );
  const [currentlyEditedTweet, setCurrentlyEditedTweet] = useState<number>(0);
  const isInitializingRef = useRef(false);

  // Enhanced content state tracking
  const [contentState, setContentState] = useState<ContentState>({
    hasUserMadeChanges: false,
    isInitialized: false,
    lastSavedHash: null,
    currentHash: null,
    isLoading: true,
  });

  const [publishingStatus, setPublishingStatus] = useState<
    "publishing" | "success" | "error" | null
  >(null);
  const [showPublishConfirmation, setShowPublishConfirmation] = useState(false);

  const [publishingError, setPublishingError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState({
    lastSaveAttempt: null as Date | null,
    lastSuccessfulSave: null as Date | null,
    pendingOperations: 0,
    errorCount: 0,
    isProcessing: false,
  });
  const [showConnectTwitterModal, setShowConnectTwitterModal] = useState(false);

  const textareaRefs = useRef<HTMLTextAreaElement[]>([]);

  const closeBasePromptModal = () => setShowBasePrompt(false);

  // ================== Hash-based Change Detection ==================

  const updateContentHash = useCallback((newThreadContent: ThreadContent) => {
    const newHash = generateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      currentHash: newHash,
    }));
    return newHash;
  }, []);

  const hasContentChanged = useCallback((): boolean => {
    return contentState.currentHash !== contentState.lastSavedHash;
  }, [contentState.currentHash, contentState.lastSavedHash]);

  const markContentAsSaved = useCallback((threadContent: ThreadContent) => {
    const hash = generateContentHash(threadContent);
    setContentState((prev) => ({
      ...prev,
      lastSavedHash: hash,
      currentHash: hash,
    }));
  }, []);

  // ================== Validation Functions ==================

  const validateTweets = (): boolean => {
    const STANDARD_LIMIT = 280;
    const EXTENDED_LIMIT = 25000;
    const subscriptionType = getCurrentSubscriptionType();
    const hasExtendedCharacters = subscriptionType !== "None";
    const MAX_CHARS = hasExtendedCharacters ? EXTENDED_LIMIT : STANDARD_LIMIT;

    const invalidTweets = threadContent.tweets.filter(
      (tweet) => tweet.content.length > MAX_CHARS
    );

    if (invalidTweets.length > 0) {
      const position =
        threadContent.tweets.findIndex(
          (tweet) => tweet.content.length > MAX_CHARS
        ) + 1;
      const message =
        threadContent.tweets.length > 1
          ? `Tweet ${position} exceeds ${MAX_CHARS} characters`
          : `Tweet exceeds ${MAX_CHARS} characters`;

      toast.error(message);
      return false;
    }
    return true;
  };

  const validateTweetsLength = (): boolean => {
    const STANDARD_LIMIT = 280;
    const EXTENDED_LIMIT = 25000;
    const subscriptionType = getCurrentSubscriptionType();
    const hasExtendedCharacters = subscriptionType !== "None";
    const MAX_CHARS = hasExtendedCharacters ? EXTENDED_LIMIT : STANDARD_LIMIT;

    return !threadContent.tweets.some(
      (tweet) => tweet.content.length > MAX_CHARS
    );
  };

  const isValidToPublish = validateTweetsLength();

  // Check if user has Twitter account connected
  const hasTwitterConnected =
    socialAccounts?.some((account) => account.provider === "twitter") || false;

  // Check if user can publish/schedule (must be team admin and have Twitter connected)
  const canUserPublish = selectedTeamId ? isTeamAdmin(selectedTeamId) : true;
  const isValidAndAuthorized =
    isValidToPublish && canUserPublish && hasTwitterConnected;

  // Handler for connecting Twitter account
  const handleConnectAccount = () => {
    setShowConnectTwitterModal(true);
  };

  // ================== Helper Functions ==================

  const ensureUniqueIds = (tweetsArray: Tweet[]): Tweet[] => {
    const seenIds = new Set<string>();
    return tweetsArray.map((tweet, index) => {
      if (!tweet.id || seenIds.has(tweet.id)) {
        const newId = `tweet-${uuidv4()}-${index}`;
        seenIds.add(newId);
        return { ...tweet, id: newId };
      }
      seenIds.add(tweet.id);
      return tweet;
    });
  };

  const adjustTextareaHeight = (element: HTMLTextAreaElement) => {
    if (!element) return;
    element.style.height = "auto";
    if (!element.value.trim()) {
      element.style.height = DEFAULT_TEXTAREA_HEIGHT;
    } else {
      element.style.height = `${element.scrollHeight}px`;
    }
  };

  const adjustAllTextareas = () => {
    textareaRefs.current.forEach((textarea) => {
      if (textarea) {
        adjustTextareaHeight(textarea);
      }
    });
  };

  const setTextAreaRef = (el: HTMLTextAreaElement | null, index: number) => {
    if (el) {
      textareaRefs.current[index] = el;
    }
  };

  // ================== Content Management ==================

  const handleTweetChange = async (index: number, newContent: string) => {
    console.log("🔍 handleTweetChange called:", {
      index,
      newContent: newContent.substring(0, 20),
    });

    if (activeTab !== "drafts") return;

    if (threadContent.thread.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    const newTweets = [...threadContent.tweets];
    newTweets[index] = {
      ...newTweets[index],
      content: newContent,
    };

    const textarea = textareaRefs.current[index];
    if (textarea) {
      adjustTextareaHeight(textarea);
    }

    const newThreadContent: ThreadContent = {
      thread: {
        ...threadContent.thread,
        teamId: selectedTeamId || threadContent.thread.teamId,
      },
      tweets: ensureUniqueIds(newTweets),
    };

    setThreadContent(newThreadContent);

    // Update hash and mark as user-changed ONLY if not loading
    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: prev.isLoading ? false : true,
    }));

    // Calculate total character count across all tweets and emit event
    const totalCharacterCount = newThreadContent.tweets.reduce(
      (total, tweet) => {
        return total + tweet.content.length;
      },
      0
    );

    // Emit character count change event for parent components
    const characterCountEvent = new CustomEvent("editorContentChange", {
      detail: { characterCount: totalCharacterCount },
    });
    window.dispatchEvent(characterCountEvent);

    console.log(
      "🔍 hasUserMadeChanges set to TRUE, total chars:",
      totalCharacterCount
    );
  };

  const handleDeleteTweet = async (index: number) => {
    try {
      const newTweets = [...threadContent.tweets];
      const tweetToDelete = newTweets[index];
      const mediaToDelete = tweetToDelete.media?.mediaIds || [];

      if (threadContent.tweets.length === 1) {
        // Last tweet - reset to empty but keep as thread
        const resetTweet = {
          ...newTweets[0],
          content: "",
          media: { mediaIds: [] },
          createdAt: new Date(),
          status: "draft" as const,
          position: 0,
        };

        // Clean up media
        await Promise.allSettled(
          mediaToDelete.map((mediaId) => removeMediaFile(mediaId))
        );

        const newThreadContent: ThreadContent = {
          thread: {
            ...threadContent.thread,
            tweetIds: [resetTweet.id],
          },
          tweets: [resetTweet],
        };

        setThreadContent(newThreadContent);
        updateContentHash(newThreadContent);
        setContentState((prev) => ({
          ...prev,
          hasUserMadeChanges: prev.isLoading ? false : true,
        }));
      } else {
        // Remove tweet from thread and reindex positions
        newTweets.splice(index, 1);
        const updatedTweets = newTweets.map((tweet, i) => ({
          ...tweet,
          position: i,
        }));

        // Clean up media
        await Promise.allSettled(
          mediaToDelete.map((mediaId) => removeMediaFile(mediaId))
        );

        const newThreadContent: ThreadContent = {
          thread: {
            ...threadContent.thread,
            tweetIds: updatedTweets.map((t) => t.id),
          },
          tweets: updatedTweets,
        };

        setThreadContent(newThreadContent);
        updateContentHash(newThreadContent);
        setContentState((prev) => ({
          ...prev,
          hasUserMadeChanges: prev.isLoading ? false : true,
        }));
      }
    } catch (error) {
      console.error("Error deleting tweet:", error);
      toast.error("Failed to delete tweet. Please try again.");
    }
  };

  const addTweetToThread = async (index: number) => {
    if (activeTab !== "drafts") return;

    if (threadContent.thread.status === "pending_approval") {
      toast.error(
        "This thread has been submitted for approval and cannot be modified."
      );
      return;
    }

    try {
      const threadTeamId = selectedTeamId || threadContent.thread.teamId;

      const newTweet = {
        id: `tweet-${uuidv4()}`,
        content: "",
        media: { mediaIds: [] },
        tags: [],
        createdAt: new Date(),
        status: "draft" as const,
        threadId: threadContent.thread.id,
        position: index + 1,
      };

      const newTweets = [...threadContent.tweets];
      newTweets.splice(index + 1, 0, newTweet);

      // Reindex positions
      const reindexedTweets = newTweets.map((tweet, idx) => ({
        ...tweet,
        position: idx,
      }));

      const newThreadContent: ThreadContent = {
        thread: {
          ...threadContent.thread,
          teamId: threadTeamId,
          tweetIds: reindexedTweets.map((t) => t.id),
        },
        tweets: reindexedTweets,
      };

      setThreadContent(newThreadContent);
      updateContentHash(newThreadContent);
      setContentState((prev) => ({
        ...prev,
        hasUserMadeChanges: prev.isLoading ? false : true,
      }));

      // Focus the new textarea
      setTimeout(() => {
        const nextTextarea = textareaRefs.current[index + 1];
        if (nextTextarea) {
          nextTextarea.focus();
        }
      }, 0);
    } catch (error) {
      console.error("Error adding tweet to thread:", error);
      toast.error("Failed to add tweet to thread. Please try again.");
    }
  };

  // Continue with media management functions...
  const handleMediaUpload = async (tweetIndex: number, files: File[]) => {
    if (threadContent.thread.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    const newTweets = [...threadContent.tweets];
    const tweet = newTweets[tweetIndex];
    const currentMedia = tweet.media?.mediaIds || [];
    const totalFiles = currentMedia.length + files.length;

    if (totalFiles > 4) {
      toast.error("Maximum 4 media files per tweet");
      return;
    }

    // Create temporary IDs for optimistic updates
    const tempMediaIds = files.map(() => `temp-${uuidv4()}`);
    const optimisticMediaIds = [...currentMedia, ...tempMediaIds];

    newTweets[tweetIndex] = {
      ...newTweets[tweetIndex],
      media: {
        mediaIds: optimisticMediaIds,
        taggedUsers: tweet.media?.taggedUsers || {},
        descriptions: tweet.media?.descriptions || {},
      },
    };

    // Mark uploads as uploading
    const newUploadStatus = { ...mediaUploadStatus };
    tempMediaIds.forEach((id) => {
      newUploadStatus[id] = "uploading";
    });
    setMediaUploadStatus(newUploadStatus);

    // Update UI optimistically
    const newThreadContent: ThreadContent = {
      thread: {
        ...threadContent.thread,
        tweetIds: newTweets.map((t) => t.id),
      },
      tweets: newTweets,
    };

    setThreadContent(newThreadContent);
    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: prev.isLoading ? false : true,
    }));

    // Upload files and update with real IDs
    try {
      const mediaIds = await Promise.all(
        files.map(async (file, index) => {
          const tempId = tempMediaIds[index];
          try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await fetch("/api/media/upload", {
              method: "POST",
              body: formData,
            });

            if (!response.ok) {
              throw new Error("Failed to upload media");
            }

            const data = await response.json();
            await storeMediaFile(data.id, file);

            setMediaUploadStatus((prev) => ({
              ...prev,
              [tempId]: "success",
            }));

            return { tempId, realId: data.id };
          } catch (error) {
            console.error("Error uploading media:", error);
            setMediaUploadStatus((prev) => ({
              ...prev,
              [tempId]: "error",
            }));
            return { tempId, error: true };
          }
        })
      );

      // Update with real IDs
      const realMediaIds = currentMedia.slice();
      const errorIds = [];

      mediaIds.forEach(({ tempId, realId, error }) => {
        if (!error && realId) {
          realMediaIds.push(realId);
        } else {
          errorIds.push(tempId);
        }
      });

      const finalTweets = [...threadContent.tweets];
      const finalMediaIds = optimisticMediaIds.map((id) => {
        const match = mediaIds.find((item) => item.tempId === id);
        return match && match.realId && !match.error ? match.realId : id;
      });

      finalTweets[tweetIndex] = {
        ...finalTweets[tweetIndex],
        media: {
          mediaIds: finalMediaIds,
          taggedUsers: tweet.media?.taggedUsers || {},
          descriptions: tweet.media?.descriptions || {},
        },
      };

      if (errorIds.length > 0) {
        toast.error(
          `${errorIds.length} out of ${files.length} media uploads failed.`
        );
      }

      const finalThreadContent: ThreadContent = {
        thread: {
          ...threadContent.thread,
          tweetIds: finalTweets.map((t) => t.id),
        },
        tweets: finalTweets,
      };

      setThreadContent(finalThreadContent);
      updateContentHash(finalThreadContent);
    } catch (error) {
      console.error("Error handling uploads:", error);
      toast.error("Some media files failed to upload");
    }
  };

  // ================== Media Management (Continued) ==================

  const handleRemoveMedia = async (tweetIndex: number, mediaIndex: number) => {
    if (threadContent.thread.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    const newTweets = [...threadContent.tweets];
    const tweet = newTweets[tweetIndex];

    if (!tweet.media || !tweet.media.mediaIds.length) return;

    const mediaIdToRemove = tweet.media.mediaIds[mediaIndex];

    if (mediaIdToRemove.startsWith("temp-")) {
      // Remove temp ID (failed upload)
      const updatedMediaIds = tweet.media.mediaIds.filter(
        (_, i) => i !== mediaIndex
      );

      newTweets[tweetIndex] = {
        ...newTweets[tweetIndex],
        media: {
          ...tweet.media,
          mediaIds: updatedMediaIds,
        },
      };

      const newThreadContent: ThreadContent = {
        thread: {
          ...threadContent.thread,
          tweetIds: newTweets.map((t) => t.id),
        },
        tweets: newTweets,
      };

      setThreadContent(newThreadContent);
      updateContentHash(newThreadContent);
      setContentState((prev) => ({
        ...prev,
        hasUserMadeChanges: prev.isLoading ? false : true,
      }));

      setMediaUploadStatus((prev) => {
        const newStatus = { ...prev };
        delete newStatus[mediaIdToRemove];
        return newStatus;
      });

      return;
    }

    if (mediaIdToRemove) {
      try {
        // Remove from backend
        const response = await fetch(
          `/api/media/upload?id=${mediaIdToRemove}`,
          {
            method: "DELETE",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to delete media from server");
        }

        // Remove from IndexedDB
        await removeMediaFile(mediaIdToRemove);

        // Update tweet
        const updatedMediaIds = tweet.media.mediaIds.filter(
          (_, i) => i !== mediaIndex
        );

        const { [mediaIdToRemove]: _, ...remainingTaggedUsers } =
          tweet.media.taggedUsers || {};
        const { [mediaIdToRemove]: __, ...remainingDescriptions } =
          tweet.media.descriptions || {};

        newTweets[tweetIndex] = {
          ...newTweets[tweetIndex],
          media: {
            mediaIds: updatedMediaIds,
            taggedUsers: remainingTaggedUsers,
            descriptions: remainingDescriptions,
          },
        };

        const newThreadContent: ThreadContent = {
          thread: {
            ...threadContent.thread,
            tweetIds: newTweets.map((t) => t.id),
          },
          tweets: newTweets,
        };

        setThreadContent(newThreadContent);
        updateContentHash(newThreadContent);
        setContentState((prev) => ({
          ...prev,
          hasUserMadeChanges: prev.isLoading ? false : true,
        }));
      } catch (error) {
        console.error("Error removing media:", error);
        toast.error("Failed to remove media");
      }
    }
  };

  const handleRetryUpload = async (tweetIndex: number, mediaIndex: number) => {
    const mediaId =
      threadContent.tweets[tweetIndex].media?.mediaIds[mediaIndex];
    if (!mediaId || !mediaId.startsWith("temp-")) return;

    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/*,video/*";

    fileInput.onchange = async (e) => {
      const files = Array.from((e.target as HTMLInputElement).files || []);
      if (files.length !== 1) return;

      setMediaUploadStatus((prev) => ({
        ...prev,
        [mediaId]: "uploading",
      }));

      try {
        const formData = new FormData();
        formData.append("file", files[0]);

        const response = await fetch("/api/media/upload", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          throw new Error("Failed to upload media");
        }

        const data = await response.json();
        await storeMediaFile(data.id, files[0]);

        // Update with real ID
        const newTweets = [...threadContent.tweets];
        const newMediaIds = [...newTweets[tweetIndex].media!.mediaIds];
        newMediaIds[mediaIndex] = data.id;

        newTweets[tweetIndex] = {
          ...newTweets[tweetIndex],
          media: {
            ...newTweets[tweetIndex].media!,
            mediaIds: newMediaIds,
          },
        };

        setMediaUploadStatus((prev) => {
          const newStatus = { ...prev };
          delete newStatus[mediaId];
          return newStatus;
        });

        const newThreadContent: ThreadContent = {
          thread: {
            ...threadContent.thread,
            tweetIds: newTweets.map((t) => t.id),
          },
          tweets: newTweets,
        };

        setThreadContent(newThreadContent);
        updateContentHash(newThreadContent);
        setContentState((prev) => ({
          ...prev,
          hasUserMadeChanges: prev.isLoading ? false : true,
        }));
      } catch (error) {
        console.error("Error retrying upload:", error);
        setMediaUploadStatus((prev) => ({
          ...prev,
          [mediaId]: "error",
        }));
        toast.error("Failed to upload media. Please try again.");
      }
    };

    fileInput.click();
  };

  // ================== Advanced Content Editing ==================

  const handleSplitContent = async (
    index: number,
    beforeCursor: string,
    afterCursor: string
  ) => {
    if (threadContent.thread.status === "pending_approval") {
      return;
    }

    const newTweets = [...threadContent.tweets];

    // Update current tweet with content before cursor
    newTweets[index] = {
      ...newTweets[index],
      content: beforeCursor,
    };

    // Create new tweet with content after cursor
    const newTweetId = `tweet-${uuidv4()}`;
    const newTweet: Tweet = {
      id: newTweetId,
      content: afterCursor,
      media: { mediaIds: [] },
      createdAt: new Date(),
      threadId: threadContent.thread.id,
      position: index + 1,
    };

    newTweets.splice(index + 1, 0, newTweet);

    // Update positions for all tweets after the split
    for (let i = index + 1; i < newTweets.length; i++) {
      newTweets[i] = {
        ...newTweets[i],
        position: i,
      };
    }

    const newThreadContent: ThreadContent = {
      thread: {
        ...threadContent.thread,
        teamId: selectedTeamId || threadContent.thread.teamId,
        tweetIds: newTweets.map((t) => t.id),
      },
      tweets: newTweets,
    };

    setThreadContent(newThreadContent);
    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: prev.isLoading ? false : true,
    }));

    // Focus new textarea
    setTimeout(() => {
      const nextTextarea = textareaRefs.current[index + 1];
      if (nextTextarea) {
        nextTextarea.focus();
        nextTextarea.setSelectionRange(0, 0);
      }
    }, 0);
  };

  const handleNavigateUp = (index: number) => {
    if (index > 0) {
      const prevTextarea = textareaRefs.current[index - 1];
      if (prevTextarea) {
        prevTextarea.focus();
        const contentLength = threadContent.tweets[index - 1].content.length;
        prevTextarea.setSelectionRange(contentLength, contentLength);
        setCurrentlyEditedTweet(index - 1);
      }
    }
  };

  const handleNavigateDown = (index: number) => {
    if (index < threadContent.tweets.length - 1) {
      const nextTextarea = textareaRefs.current[index + 1];
      if (nextTextarea) {
        nextTextarea.focus();
        nextTextarea.setSelectionRange(0, 0);
        setCurrentlyEditedTweet(index + 1);
      }
    }
  };

  const handleMergeWithPrevious = async (index: number) => {
    if (index === 0 || threadContent.thread.status === "pending_approval") {
      return;
    }

    const newTweets = [...threadContent.tweets];
    const previousContent = newTweets[index - 1].content;
    const currentContent = newTweets[index].content;

    // Merge content
    newTweets[index - 1] = {
      ...newTweets[index - 1],
      content: previousContent + currentContent,
    };

    // Remove current tweet
    newTweets.splice(index, 1);

    // Update positions
    for (let i = index - 1; i < newTweets.length; i++) {
      newTweets[i] = {
        ...newTweets[i],
        position: i,
      };
    }

    const newThreadContent: ThreadContent = {
      thread: {
        ...threadContent.thread,
        tweetIds: newTweets.map((t) => t.id),
      },
      tweets: newTweets,
    };

    setThreadContent(newThreadContent);
    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: prev.isLoading ? false : true,
    }));

    // Focus previous textarea at merge point
    setTimeout(() => {
      const prevTextarea = textareaRefs.current[index - 1];
      if (prevTextarea) {
        prevTextarea.focus();
        prevTextarea.setSelectionRange(
          previousContent.length,
          previousContent.length
        );
        setCurrentlyEditedTweet(index - 1);
      }
    }, 0);
  };

  // ================== Media Metadata Management ==================

  const handleUpdateTaggedUsers = async (
    mediaId: string,
    users: TaggedUser[]
  ) => {
    const newTweets = [...threadContent.tweets];
    const tweetIndex = currentlyEditedTweet;

    newTweets[tweetIndex] = {
      ...newTweets[tweetIndex],
      media: {
        mediaIds: newTweets[tweetIndex].media?.mediaIds || [],
        taggedUsers: {
          ...(newTweets[tweetIndex].media?.taggedUsers || {}),
          [mediaId]: users,
        },
        descriptions: newTweets[tweetIndex].media?.descriptions || {},
      },
    };

    const newThreadContent: ThreadContent = {
      thread: {
        ...threadContent.thread,
        tweetIds: newTweets.map((t) => t.id),
      },
      tweets: newTweets,
    };

    setThreadContent(newThreadContent);
    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: prev.isLoading ? false : true,
    }));
  };

  const handleUpdateDescriptions = async (descriptions: {
    [mediaId: string]: string;
  }) => {
    const newTweets = [...threadContent.tweets];
    const tweetIndex = currentlyEditedTweet;

    newTweets[tweetIndex] = {
      ...newTweets[tweetIndex],
      media: {
        mediaIds: newTweets[tweetIndex].media?.mediaIds || [],
        taggedUsers: newTweets[tweetIndex].media?.taggedUsers || {},
        descriptions: {
          ...(newTweets[tweetIndex].media?.descriptions || {}),
          ...descriptions,
        },
      },
    };

    const newThreadContent: ThreadContent = {
      thread: {
        ...threadContent.thread,
        tweetIds: newTweets.map((t) => t.id),
      },
      tweets: newTweets,
    };

    setThreadContent(newThreadContent);
    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: prev.isLoading ? false : true,
    }));
  };

  // ================== Publishing Actions ==================

  const handleSchedulePost = async (scheduledDate: Date) => {
    if (!validateTweets()) return;

    try {
      const response = await fetch("/api/auth/twitter/user");
      if (!response.ok) {
        throw new Error("Failed to get user data");
      }
      const userData = await response.json();
      const userId = userData.id;

      // Update thread and tweets with scheduled status
      const scheduledThread: Thread = {
        ...threadContent.thread,
        scheduledFor: scheduledDate,
        status: "scheduled",
        teamId: selectedTeamId || threadContent.thread.teamId,
      };

      const scheduledTweets = threadContent.tweets.map((tweet) => ({
        ...tweet,
        scheduledFor: scheduledDate,
        status: "scheduled" as const,
      }));

      // Save to storage
      await saveDraft(
        {
          thread: scheduledThread,
          tweets: scheduledTweets,
        },
        true
      );

      // Mark as saved
      const savedThreadContent: ThreadContent = {
        thread: scheduledThread,
        tweets: scheduledTweets,
      };
      markContentAsSaved(savedThreadContent);

      // Save to backend
      const scheduleResponse = await fetch("/api/scheduler/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "thread",
          teamId: selectedTeamId,
          thread: scheduledThread,
          tweets: scheduledTweets,
        }),
      });

      if (!scheduleResponse.ok) {
        // Revert local state on failure
        await saveDraft(
          {
            thread: {
              ...scheduledThread,
              status: "draft",
              scheduledFor: undefined,
            },
            tweets: threadContent.tweets.map((t) => ({
              ...t,
              status: "draft" as const,
              scheduledFor: undefined,
            })),
          },
          true
        );
        throw new Error("Failed to schedule thread");
      }

      setShowScheduler(false);
      hideEditor();
      setActiveTab("scheduled");
      refreshSidebar();
    } catch (error) {
      console.error("Error scheduling post:", error);
      toast.error("Failed to schedule post. Please try again.");
    }
  };

  const handlePublish = async () => {
    if (!validateTweets()) return;
    setShowPublishConfirmation(true);
  };

  const handleConfirmPublish = async () => {
    setShowPublishConfirmation(false);
    setPublishingStatus("publishing");
    setPublishingError(null);

    try {
      // Get media data for each tweet
      const tweetsWithMedia = await Promise.all(
        threadContent.tweets.map(async (tweet) => {
          let mediaContent: string[] = [];
          if (tweet.media?.mediaIds && tweet.media?.mediaIds.length > 0) {
            mediaContent = await Promise.all(
              tweet.media?.mediaIds.map(async (mediaId) => {
                const mediaData = await getMediaFile(mediaId);
                return mediaData || "";
              })
            );
          }
          return {
            content: tweet.content,
            mediaContent,
            media: tweet.media,
          };
        })
      );

      // Post to Twitter API - always send as array since everything is a thread
      const response = await fetch("/api/twitter/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tweetsWithMedia),
      });

      if (!response.ok) {
        throw new Error(
          "Failed to post to Twitter/X. Please log out and log in again. Your tweets are saved"
        );
      }

      // Update local storage
      const publishedThread: Thread = {
        ...threadContent.thread,
        status: "published",
      };

      const publishedTweets = threadContent.tweets.map((t) => ({
        ...t,
        status: "published" as const,
      }));

      await saveDraft(
        {
          thread: publishedThread,
          tweets: publishedTweets,
        },
        true
      );

      markContentAsSaved({
        thread: publishedThread,
        tweets: publishedTweets,
      });

      setPublishingStatus("success");
      setTimeout(() => {
        setPublishingStatus(null);
        hideEditor();
        setActiveTab("published");
        refreshSidebar();
      }, 2000);
    } catch (error) {
      console.error("Error publishing:", error);
      setPublishingError(
        error instanceof Error
          ? error.message
          : "Failed to publish. Please try again."
      );
      setPublishingStatus("error");
    }
  };

  const handleSaveAsDraft = async () => {
    const draftThread: Thread = {
      ...threadContent.thread,
      status: "draft",
      teamId: selectedTeamId || threadContent.thread.teamId,
    };

    const draftTweets = threadContent.tweets.map((tweet) => ({
      ...tweet,
    }));

    await saveDraft(
      {
        thread: draftThread,
        tweets: draftTweets,
      },
      true
    );

    markContentAsSaved({
      thread: draftThread,
      tweets: draftTweets,
    });

    hideEditor();
    setActiveTab("drafts");
    refreshSidebar();
  };

  const handleRepurpose = async () => {
    const newThreadId = `thread-${uuidv4()}`;
    const threadTeamId =
      threadContent.thread.teamId || selectedTeamId || undefined;

    const repurposedThread: Thread = {
      id: newThreadId,
      userId: userId,
      tweetIds: [],
      createdAt: new Date(),
      status: "draft",
      teamId: threadTeamId,
    };

    const repurposedTweets = threadContent.tweets.map((tweet, index) => ({
      ...tweet,
      scheduledFor: undefined,
      id: `tweet-${uuidv4()}`,
      createdAt: new Date(),
      status: "draft" as const,
      threadId: newThreadId,
      position: index,
    }));

    repurposedThread.tweetIds = repurposedTweets.map((t) => t.id);

    await saveDraft(
      {
        thread: repurposedThread,
        tweets: repurposedTweets,
      },
      true
    );

    hideEditor();
    setActiveTab("drafts");
    refreshSidebar();
  };

  // ================== Auto-save and Content Management ==================

  const performAutoSave = useCallback(async () => {
    console.log("🔍 performAutoSave called", {
      hasUserMadeChanges: contentState.hasUserMadeChanges,
      isInitialized: contentState.isInitialized,
      hasContentChanged: hasContentChanged(),
      currentHash: contentState.currentHash?.substring(0, 8),
      lastSavedHash: contentState.lastSavedHash?.substring(0, 8),
    });

    // Only auto-save if user has made changes, content actually changed, AND not loading
    if (
      !contentState.hasUserMadeChanges ||
      !contentState.isInitialized ||
      !hasContentChanged() ||
      contentState.isLoading
    ) {
      console.log("🔍 performAutoSave: Conditions not met, returning early");
      return;
    }

    console.log(
      "🔍 performAutoSave: Actually saving now - this should NOT happen on load"
    );

    // Don't save empty content
    const hasNonEmptyContent = threadContent.tweets.some(
      (tweet) =>
        tweet.content.trim() ||
        (tweet.media?.mediaIds && tweet.media.mediaIds.length > 0)
    );

    if (!hasNonEmptyContent) {
      return;
    }

    setSaveState((prev) => ({
      ...prev,
      isProcessing: true,
      pendingOperations: prev.pendingOperations + 1,
      lastSaveAttempt: new Date(),
    }));

    try {
      const threadTeamId =
        selectedTeamId || threadContent.thread.teamId || undefined;

      const threadToSave: Thread = {
        ...threadContent.thread,
        teamId: threadTeamId,
        tweetIds: threadContent.tweets.map((t) => t.id),
      };

      const tweetsToSave = threadContent.tweets.map((tweet) => ({
        ...tweet,
      }));

      await saveDraft(
        {
          thread: threadToSave,
          tweets: tweetsToSave,
        },
        false
      );

      markContentAsSaved({
        thread: threadToSave,
        tweets: tweetsToSave,
      });

      setSaveState((prev) => ({
        ...prev,
        isProcessing: false,
        pendingOperations: Math.max(0, prev.pendingOperations - 1),
        lastSuccessfulSave: new Date(),
        errorCount: 0,
      }));
    } catch (error) {
      setSaveState((prev) => ({
        ...prev,
        isProcessing: false,
        errorCount: prev.errorCount + 1,
        pendingOperations: Math.max(0, prev.pendingOperations - 1),
      }));
      console.error("Error saving draft:", error);
    }
  }, [
    selectedTeamId,
    contentState,
    hasContentChanged,
    saveDraft,
    markContentAsSaved,
    threadContent,
  ]);

  // ================== Paste Handling ==================

  const handleMediaUploadCallback = useCallback(
    (tweetIndex: number, files: File[]) => {
      if (threadContent.thread.status === "pending_approval") {
        toast.error(
          "This content has been submitted for approval and cannot be edited."
        );
        return;
      }

      handleMediaUpload(tweetIndex, files);
    },
    [threadContent.tweets]
  );

  // ================== Effects ==================

  // Initialize editor with content
  useEffect(() => {
    const initializeEditor = async () => {
      console.log("🔍 INITIALIZATION STARTED");

      try {
        setIsLoading(true);

        // Set loading state to prevent auto-save triggers
        setContentState((prev) => ({
          ...prev,
          isLoading: true,
        }));

        if (draftId) {
          const isScheduled =
            editorState.selectedItemStatus === "scheduled" ||
            editorState.selectedItemStatus === "published";
          const content = isScheduled
            ? await loadScheduledItem()
            : await loadDraft();

          await new Promise((resolve) => setTimeout(resolve, 0));

          if (content) {
            console.log(
              "🔍 Setting initial thread content, lastSaved:",
              content.lastSaved
            );

            let initialThreadContent: ThreadContent;

            // Since everything is now a thread, we always expect thread + tweets structure
            if ("tweets" in content && Array.isArray(content.tweets)) {
              // This is already a thread with tweets
              initialThreadContent = {
                thread: {
                  id: content.id,
                  userId: userId,
                  tweetIds: content.tweetIds,
                  createdAt: content.createdAt,
                  status: content.status,
                  scheduledFor: content.scheduledFor,
                  teamId: content.teamId,
                  tags: content.tags,
                  checklist: content.checklist,
                  slotId: content.slotId,
                  campaignId: content.campaignId,
                },
                tweets: content.tweets,
              };
            } else {
              // Legacy single tweet - convert to thread structure
              const tweet = content.tweets[0];
              const threadId = `thread-${uuidv4()}`;

              initialThreadContent = {
                thread: {
                  id: threadId,
                  userId: userId,
                  tweetIds: [tweet.id],
                  createdAt: tweet.createdAt,
                  status: "draft",
                  teamId: selectedTeamId || undefined,
                },
                tweets: [
                  {
                    ...tweet,
                    threadId,
                    position: 0,
                  },
                ],
              };
            }

            isInitializingRef.current = true;

            setThreadContent(initialThreadContent);

            // Initialize content state with loaded content - NO USER CHANGES
            const initialHash = generateContentHash(initialThreadContent);
            console.log(
              "🔍 Initial hash generated:",
              initialHash.substring(0, 8)
            );

            setContentState({
              hasUserMadeChanges: false, // Keep this false for loaded content
              isInitialized: true,
              lastSavedHash: initialHash,
              currentHash: initialHash,
              isLoading: false, // Done loading
            });

            console.log("🔍 Content state set - no user changes");

            setTimeout(() => {
              isInitializingRef.current = false;
            }, 100);
          }
        } else if (activeTab === "drafts" && !editorState.selectedDraftId) {
          // Create new empty thread with single tweet
          const newThreadId = `thread-${uuidv4()}`;
          const newTweet: Tweet = {
            id: `tweet-${uuidv4()}`,
            content: "",
            media: { mediaIds: [] },
            createdAt: new Date(),
            threadId: newThreadId,
            position: 0,
          };

          const initialThreadContent: ThreadContent = {
            thread: {
              id: newThreadId,
              userId: userId,
              tweetIds: [newTweet.id],
              createdAt: new Date(),
              status: "draft",
              teamId: selectedTeamId || undefined,
            },
            tweets: [newTweet],
          };

          setThreadContent(initialThreadContent);

          // Initialize content state for new content (don't mark as saved since it's empty)
          const initialHash = generateContentHash(initialThreadContent);
          setContentState({
            hasUserMadeChanges: false, // New content, no changes yet
            isInitialized: true,
            lastSavedHash: null, // No saved state yet
            currentHash: initialHash,
            isLoading: false,
          });
        }
      } catch (error) {
        console.error("Error initializing editor:", error);
      } finally {
        setIsLoading(false);
        console.log("🔍 INITIALIZATION FINISHED");

        // Ensure loading state is cleared
        setContentState((prev) => ({
          ...prev,
          isLoading: false,
        }));
      }
    };

    initializeEditor();
  }, [
    draftId,
    draftType,
    loadDraft,
    activeTab,
    loadScheduledItem,
    editorState.selectedDraftId,
    editorState.selectedItemStatus,
    selectedTeamId,
  ]);

  // Auto-save effect with hash-based change detection
  useEffect(() => {
    console.log("🔍 Auto-save effect triggered", {
      isLoading,
      isInitialized: contentState.isInitialized,
      hasUserMadeChanges: contentState.hasUserMadeChanges,
      hasContentChanged: hasContentChanged(),
      currentHash: contentState.currentHash?.substring(0, 8),
      lastSavedHash: contentState.lastSavedHash?.substring(0, 8),
    });

    // Only trigger auto-save if:
    // - Not loading
    // - Content is initialized
    // - User has made changes
    // - Content hash is different
    // - Not during initialization
    if (
      !isLoading &&
      contentState.isInitialized &&
      contentState.hasUserMadeChanges &&
      hasContentChanged() &&
      !isInitializingRef.current
    ) {
      console.log("🔍 AUTO-SAVE TRIGGERED! This should NOT happen on load");

      // Debounce auto-save to 5 seconds
      const timeoutId = setTimeout(performAutoSave, 5000); // 5 second debounce
      return () => clearTimeout(timeoutId);
    } else {
      console.log("🔍 Auto-save conditions not met - good!");
    }
  }, [
    isLoading,
    contentState.isInitialized,
    contentState.hasUserMadeChanges,
    hasContentChanged,
    performAutoSave,
  ]);

  // Adjust textarea heights
  useEffect(() => {
    adjustAllTextareas();
  }, [threadContent.tweets]);

  // Keyboard shortcuts for editor switching
  useEffect(() => {
    const handleSwitchDraft = (e: CustomEvent) => {
      const direction = e.detail as "prev" | "next";
      if (!threadContent.tweets.length) return;

      const currentIndex = currentlyEditedTweet;
      let newIndex;

      if (direction === "prev") {
        newIndex =
          currentIndex > 0 ? currentIndex - 1 : threadContent.tweets.length - 1;
      } else {
        newIndex =
          currentIndex < threadContent.tweets.length - 1 ? currentIndex + 1 : 0;
      }

      setCurrentlyEditedTweet(newIndex);
      textareaRefs.current[newIndex]?.focus();
    };

    window.addEventListener("switchDraft", handleSwitchDraft as EventListener);

    return () => {
      window.removeEventListener(
        "switchDraft",
        handleSwitchDraft as EventListener
      );
    };
  }, [currentlyEditedTweet, threadContent.tweets.length]);

  // Publishing and scheduling shortcuts
  useEffect(() => {
    const handlePublishShortcut = async () => {
      if (isValidAndAuthorized) {
        setShowPublishConfirmation(true);
      }
    };

    const handleScheduleShortcut = () => {
      if (isValidAndAuthorized) {
        setShowScheduler(true);
      }
    };

    const handleKeyDown = async (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey) {
        switch (e.key) {
          case "s":
            e.preventDefault();
            handleScheduleShortcut();
            break;
          case "p":
            e.preventDefault();
            await handlePublishShortcut();
            break;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("publishDraft", handlePublishShortcut);
    window.addEventListener("scheduleDraft", handleScheduleShortcut);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("publishDraft", handlePublishShortcut);
      window.removeEventListener("scheduleDraft", handleScheduleShortcut);
    };
  }, [isValidAndAuthorized]);

  // Draft switching with keyboard
  useEffect(() => {
    const handleDraftSwitch = (e: KeyboardEvent) => {
      if (e.metaKey && e.altKey) {
        switch (e.key) {
          case "ArrowUp":
            e.preventDefault();
            if (currentlyEditedTweet > 0) {
              setCurrentlyEditedTweet((prev) => prev - 1);
              textareaRefs.current[currentlyEditedTweet - 1]?.focus();
            }
            break;
          case "ArrowDown":
            e.preventDefault();
            if (currentlyEditedTweet < threadContent.tweets.length - 1) {
              setCurrentlyEditedTweet((prev) => prev + 1);
              textareaRefs.current[currentlyEditedTweet + 1]?.focus();
            }
            break;
        }
      }
    };

    window.addEventListener("keydown", handleDraftSwitch);
    return () => window.removeEventListener("keydown", handleDraftSwitch);
  }, [currentlyEditedTweet, threadContent.tweets.length]);

  // Paste handling for images
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const activeElement = document.activeElement;
      const textareaIndex = textareaRefs.current.findIndex(
        (ref) => ref === activeElement
      );

      if (textareaIndex === -1 || activeTab !== "drafts") {
        return;
      }

      if (threadContent.thread.status === "pending_approval") {
        return;
      }

      if (e.clipboardData && e.clipboardData.items) {
        const items = e.clipboardData.items;
        const imageFiles: File[] = [];

        for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf("image") !== -1) {
            const file = items[i].getAsFile();
            if (file) {
              imageFiles.push(file);
            }
          }
        }

        if (imageFiles.length > 0) {
          e.preventDefault();

          const currentMedia =
            threadContent.tweets[textareaIndex].media?.mediaIds || [];
          const totalFiles = currentMedia.length + imageFiles.length;

          if (totalFiles > 4) {
            toast.error("Maximum 4 media files per tweet");
            return;
          }

          handleMediaUploadCallback(textareaIndex, imageFiles);
        }
      }
    };

    document.addEventListener("paste", handlePaste);
    return () => {
      document.removeEventListener("paste", handlePaste);
    };
  }, [activeTab, threadContent.tweets, handleMediaUploadCallback]);

  // Cleanup on unmount
  useEffect(() => {
    return () =>
      setThreadContent((prev) => ({
        thread: prev.thread,
        tweets: [],
      }));
  }, []);

  // Auto-save draft after successful Twitter connection
  useEffect(() => {
    const isTwitterConnected = searchParams.get("twitter_connected") === "true";

    if (
      isTwitterConnected &&
      !hasAutoSavedAfterTwitterConnect &&
      hasTwitterConnected &&
      !isLoading &&
      contentState.isInitialized
    ) {
      // Check if there's actual content to save
      const hasContent = threadContent.tweets.some(
        (tweet) =>
          tweet.content.trim() ||
          (tweet.media?.mediaIds && tweet.media.mediaIds.length > 0)
      );

      if (hasContent) {
        console.log("🎉 Auto-saving draft after Twitter connection!");

        // Auto-save the current draft
        handleSaveAsDraft()
          .then(() => {
            toast.success(
              "🎉 Welcome! Your draft has been automatically saved.",
              {
                duration: 4000,
                icon: "✨",
              }
            );

            // Mark as auto-saved to prevent repeated saves
            setHasAutoSavedAfterTwitterConnect(true);

            // Clean up URL parameter
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.delete("twitter_connected");
            window.history.replaceState({}, "", newUrl.toString());
          })
          .catch((error) => {
            console.error(
              "Failed to auto-save after Twitter connection:",
              error
            );
            toast.error(
              "Connected to Twitter successfully, but failed to save your draft. Please save manually."
            );
          });
      } else {
        // Just show welcome message and clean up URL if no content to save
        toast.success("🎉 Twitter connected successfully!", {
          duration: 3000,
          icon: "✨",
        });

        setHasAutoSavedAfterTwitterConnect(true);

        // Clean up URL parameter
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.delete("twitter_connected");
        window.history.replaceState({}, "", newUrl.toString());
      }
    }
  }, [
    searchParams,
    hasAutoSavedAfterTwitterConnect,
    hasTwitterConnected,
    isLoading,
    contentState.isInitialized,
    threadContent.tweets,
    handleSaveAsDraft,
  ]);

  // ================== Render Helpers ==================

  const tweetsWithUniqueIds = threadContent.tweets.map((tweet, index) => ({
    ...tweet,
    id: tweet.id || `${uuidv4()}-${index}`,
  }));

  const isContentEmpty = threadContent.tweets.every(
    (tweet) =>
      !tweet.content.trim() &&
      (!tweet.media?.mediaIds || tweet.media.mediaIds.length === 0)
  );

  const isThread = threadContent.tweets.length > 1;

  // Helper to get team owner's social account from socialAccountTeamMemberships
  const getTeamOwnerSocialAccount = () => {
    if (
      !currentTeamId ||
      !socialAccountTeamMemberships ||
      currentTeamId === userId
    ) {
      return getCurrentSocialAccount?.(); // Personal team or no team selected
    }

    // Find the team in socialAccountTeamMemberships to get the owner's social account
    for (const membership of socialAccountTeamMemberships) {
      const team = membership.teams.find((t) => t.id === currentTeamId);
      if (team && team.ownerSocialAccount) {
        return team.ownerSocialAccount;
      }
    }

    return getCurrentSocialAccount?.(); // Fallback to current social account
  };

  const teamOwnerSocialAccount = getTeamOwnerSocialAccount();

  // Get team-aware display info - using team owner's details when team is selected
  const displayName =
    teamOwnerSocialAccount?.displayName ||
    teamOwnerSocialAccount?.username ||
    userName;
  const handle = teamOwnerSocialAccount?.username
    ? `@${teamOwnerSocialAccount.username}`
    : userTwitterHandle;
  const profileImageUrl = teamOwnerSocialAccount?.profileImageUrl;

  // Create team-aware avatar function
  const getTeamAwareAvatar = () => {
    if (isUserAccountDetailsLoading) {
      return (
        <div className="w-12 h-12 rounded-full bg-gray-800 flex items-center justify-center animate-pulse">
          <div className="w-6 h-6 bg-gray-600 rounded-full" />
        </div>
      );
    }

    if (!profileImageUrl) {
      return (
        <div className="w-12 h-12 rounded-full bg-gray-800/50 border-2 border-gray-700 flex items-center justify-center">
          <span className="text-xs text-gray-600">
            {displayName ? displayName.charAt(0).toUpperCase() : "?"}
          </span>
        </div>
      );
    }

    return (
      <img
        src={profileImageUrl}
        alt={displayName}
        className="w-12 h-12 rounded-full border-2 border-gray-700 hover:border-blue-500 transition-colors duration-200 object-cover"
      />
    );
  };

  // Get verification status from the team owner's social account
  const getVerificationStatus = () => {
    if (!teamOwnerSocialAccount?.metadata?.verified) {
      return { isVerified: false, verifiedType: null };
    }
    return {
      isVerified: true,
      verifiedType:
        teamOwnerSocialAccount.metadata.verifiedType ||
        teamOwnerSocialAccount.metadata.verified_type ||
        "blue",
    };
  };

  const { isVerified, verifiedType: teamAwareVerifiedType } =
    getVerificationStatus();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-400">Loading...</div>
      </div>
    );
  }

  // ================== Render ==================

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Header Controls */}
      <div className="flex sm:flex-row justify-between items-center mb-4 gap-2 sm:gap-0">
        <div className="flex items-center gap-2">
          <button
            onClick={hideEditor}
            className="p-2 hover:bg-gray-800 rounded-full"
          >
            <X size={20} className="text-gray-400 hover:text-red-500" />
          </button>
        </div>

        {/* Controls based on active tab */}
        <div className="flex flex-wrap justify-end items-center gap-2 sm:gap-3 w-full sm:w-auto">
          {activeTab === "drafts" && (
            <>
              {/* Sync Status */}
              <SyncStatus
                {...syncStatus}
                onRetrySync={triggerSync}
                onConnectAccount={handleConnectAccount}
                hasTwitterAccounts={hasTwitterConnected}
                className="hidden sm:flex"
              />

              <button
                className={cn(
                  "px-3 sm:px-4 py-1.5 rounded-full flex items-center gap-1 sm:gap-2",
                  "text-gray-400 hover:bg-gray-800 text-sm sm:text-base",
                  !isValidAndAuthorized &&
                    "opacity-50 cursor-not-allowed hover:bg-transparent"
                )}
                onClick={() => isValidAndAuthorized && setShowScheduler(true)}
                disabled={!isValidAndAuthorized}
                title={
                  !isValidToPublish
                    ? "Tweet content exceeds character limit"
                    : !hasTwitterConnected
                      ? "Connect your Twitter account to schedule posts"
                      : !canUserPublish
                        ? "Only team admins can schedule posts"
                        : undefined
                }
              >
                <Clock size={16} className="sm:w-[18px] sm:h-[18px]" />
                <span>Schedule</span>
              </button>

              <button
                onClick={handlePublish}
                className={cn(
                  "px-3 sm:px-4 py-1.5 bg-blue-500 text-white rounded-full",
                  "hover:bg-blue-600 flex items-center gap-1 sm:gap-2 text-sm sm:text-base",
                  !isValidAndAuthorized &&
                    "opacity-50 cursor-not-allowed hover:bg-blue-500"
                )}
                disabled={!isValidAndAuthorized}
                title={
                  !isValidToPublish
                    ? "Tweet content exceeds character limit"
                    : !hasTwitterConnected
                      ? "Connect your Twitter account to publish posts"
                      : !canUserPublish
                        ? "Only team admins can publish posts"
                        : undefined
                }
              >
                <Send size={16} className="sm:w-[18px] sm:h-[18px]" />
                <span>Publish</span>
              </button>

              <button
                className={cn(
                  "transition-all duration-200 p-1.5 sm:p-2 rounded-full",
                  isCommentsVisible
                    ? "bg-blue-500 text-white hover:bg-blue-600"
                    : "text-gray-400 hover:bg-gray-800 hover:text-white"
                )}
                onClick={toggleComments}
                aria-label="Toggle comments"
              >
                <MessageCircle size={16} className="sm:w-[18px] sm:h-[18px]" />
              </button>

              <button
                className="transition-all duration-200 p-1.5 sm:p-2 hover:bg-gray-800 rounded-full"
                onClick={toggleMetadataTab}
                aria-label="Show metadata"
              >
                <Info size={16} className="sm:w-[18px] sm:h-[18px]" />
              </button>
            </>
          )}

          {activeTab === "scheduled" && (
            <button
              onClick={() => setShowPublishConfirmation(true)}
              className={cn(
                "px-3 sm:px-4 py-1.5 bg-blue-500 text-white rounded-full",
                "hover:bg-blue-600 flex items-center gap-1 sm:gap-2 text-sm sm:text-base",
                !isValidAndAuthorized &&
                  "opacity-50 cursor-not-allowed hover:bg-blue-500"
              )}
              disabled={!isValidAndAuthorized}
              title={
                !isValidToPublish
                  ? "Tweet content exceeds character limit"
                  : !hasTwitterConnected
                    ? "Connect your Twitter account to publish posts"
                    : !canUserPublish
                      ? "Only team admins can publish posts"
                      : undefined
              }
            >
              <Send size={16} className="sm:w-[18px] sm:h-[18px]" />
              <span>Publish</span>
            </button>
          )}
        </div>
      </div>

      {/* Tweet Content */}
      <div className="bg-gray-900 rounded-lg">
        {tweetsWithUniqueIds.map((tweet, index) => (
          <div
            key={tweet.id}
            className={`relative p-2 sm:p-4 ${
              threadContent.thread.status === "pending_approval"
                ? "opacity-80"
                : ""
            }`}
          >
            {/* Thread line - only show if more than one tweet */}
            {isThread && index < threadContent.tweets.length - 1 && (
              <div
                className="absolute left-8 sm:left-10 w-0.5 bg-gray-800"
                style={{
                  top: "4rem",
                  bottom: "-1rem",
                }}
              />
            )}

            <div className="flex gap-2 sm:gap-3">
              {/* Avatar - shows team creator's avatar when team is selected */}
              <div className="flex-shrink-0">{getTeamAwareAvatar()}</div>

              <div className="flex-1 min-w-0">
                {/* User info header - shows team creator's info when team is selected */}
                <div className="flex items-start sm:items-center justify-between">
                  <div className="flex flex-col sm:flex-row sm:items-center text-gray-400">
                    <div className="flex items-center">
                      <span
                        className={cn(
                          "font-bold text-sm sm:text-base",
                          isUserAccountDetailsLoading
                            ? "text-gray-600 animate-pulse"
                            : "text-white"
                        )}
                      >
                        {displayName}
                      </span>
                      <VerificationBadge
                        variant={teamAwareVerifiedType as BadgeVariant}
                      />
                    </div>

                    <span
                      className={cn(
                        "text-xs sm:text-sm sm:ml-2",
                        isUserAccountDetailsLoading
                          ? "text-gray-700 animate-pulse"
                          : "text-gray-400"
                      )}
                    >
                      {handle}
                    </span>
                  </div>

                  {/* Delete button - show for all tweets in multi-tweet threads, or if single tweet and can be reset */}
                  {(threadContent.tweets.length > 1 || index === 0) &&
                    activeTab === "drafts" && (
                      <button
                        onClick={() => handleDeleteTweet(index)}
                        className="p-1.5 sm:p-2 hover:bg-gray-800 rounded-full text-gray-400 hover:text-red-500"
                        aria-label="Delete tweet"
                      >
                        <Trash2 className="w-4 h-4 sm:w-5 sm:h-5" />
                      </button>
                    )}
                </div>

                {/* Submission status */}
                {threadContent.thread.status === "pending_approval" && (
                  <div className="mt-1 px-2 py-0.5 bg-yellow-900/30 text-yellow-500 text-xs rounded-full inline-block">
                    Pending Approval
                  </div>
                )}

                {/* Mention input */}
                <MentionInput
                  value={tweet.content}
                  onFocus={() => setCurrentlyEditedTweet(index)}
                  onChange={(value) => {
                    if (activeTab === "drafts") {
                      handleTweetChange(index, value);
                    }
                  }}
                  placeholder={
                    index === 0 ? "What's happening?" : "Add to thread..."
                  }
                  className={`text-white text-sm sm:text-base min-h-[60px] mt-2 w-full ${
                    threadContent.thread.status === "pending_approval"
                      ? "cursor-not-allowed"
                      : ""
                  }`}
                  onSplitContent={(beforeCursor, afterCursor) =>
                    activeTab === "drafts" &&
                    handleSplitContent(index, beforeCursor, afterCursor)
                  }
                  onNavigateUp={() => handleNavigateUp(index)}
                  onNavigateDown={() => handleNavigateDown(index)}
                  onMergeWithPrevious={() =>
                    activeTab === "drafts" && handleMergeWithPrevious(index)
                  }
                  readOnly={activeTab !== "drafts"}
                  ref={(el) => {
                    setTextAreaRef(el, index);
                    if (el) {
                      adjustTextareaHeight(el);
                    }
                  }}
                  isVerified={teamAwareVerifiedType !== null}
                />

                {/* Media Preview */}
                {tweet.media && tweet.media.mediaIds?.length > 0 && (
                  <div className="mt-2 w-full">
                    <MediaPreview
                      mediaIds={tweet.media.mediaIds}
                      onRemove={(mediaIndex) => {
                        activeTab === "scheduled"
                          ? undefined
                          : handleRemoveMedia(index, mediaIndex);
                      }}
                      getMediaUrl={getMediaFile}
                      isDraft={activeTab === "drafts"}
                      onUpdateTaggedUsers={(mediaId, users) => {
                        if (activeTab !== "drafts") return;
                        handleUpdateTaggedUsers(mediaId, users);
                      }}
                      onUpdateDescriptions={(descriptions) => {
                        if (activeTab !== "drafts") return;
                        handleUpdateDescriptions(descriptions);
                      }}
                      taggedUsers={tweet.media.taggedUsers || {}}
                      descriptions={tweet.media.descriptions || {}}
                      uploadStatus={mediaUploadStatus}
                      onRetryUpload={(mediaIndex) =>
                        handleRetryUpload(index, mediaIndex)
                      }
                    />
                  </div>
                )}

                {/* Extra Options */}
                <div className="mt-3 sm:mt-4 flex items-center justify-end">
                  <div
                    className={
                      currentlyEditedTweet === index
                        ? "flex justify-end items-center gap-1 sm:gap-3"
                        : "hidden"
                    }
                  >
                    <ThreadPosition
                      position={index + 1}
                      totalTweets={threadContent.tweets.length}
                    />
                    <CharacterCount
                      content={tweet.content}
                      isVerified={teamAwareVerifiedType !== null}
                    />
                    <MediaUpload
                      onUpload={(files) => handleMediaUpload(index, files)}
                      maxFiles={4 - (tweet.media?.mediaIds?.length || 0)}
                      disabled={activeTab !== "drafts"}
                    />

                    {activeTab === "drafts" && (
                      <div
                        className={
                          currentlyEditedTweet === index ? "" : "hidden"
                        }
                      >
                        <AddTweetButton
                          onClick={() => addTweetToThread(index)}
                        />
                      </div>
                    )}
                    <button>
                      <Sparkles className="w-4 h-4 text-purple-400" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom controls */}
      <div className="flex flex-col sm:flex-row justify-between items-center mt-6 gap-3 sm:gap-0">
        <button
          onClick={() => setShowPreview(true)}
          className="flex btn-outline items-center justify-center gap-1 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 text-blue-400 
    hover:bg-gray-800 rounded-full text-sm sm:text-base w-full sm:w-auto"
        >
          <Eye size={16} className="sm:w-[18px] sm:h-[18px]" />
          <span>Preview</span>
        </button>

        {activeTab === "drafts" ? (
          <button
            onClick={handleSaveAsDraft}
            className="flex btn-outline items-center justify-center gap-1 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 text-blue-400 
hover:bg-gray-800 rounded-full text-sm sm:text-base w-full sm:w-auto"
          >
            <Save size={16} className="sm:w-[18px] sm:h-[18px]" />
            <span>Save {isThread ? "Thread" : "Tweet"} as draft</span>
          </button>
        ) : activeTab === "scheduled" ? (
          <button
            onClick={async () => {
              const draftThread: Thread = {
                ...threadContent.thread,
                status: "draft",
                scheduledFor: undefined,
              };

              const draftTweets = threadContent.tweets.map((tweet) => ({
                ...tweet,
                status: "draft" as const,
                scheduledFor: undefined,
              }));

              await saveDraft(
                {
                  thread: draftThread,
                  tweets: draftTweets,
                },
                true
              );

              hideEditor();
              setActiveTab("drafts");
              refreshSidebar();
            }}
            className="flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 
        bg-blue-500 rounded-full hover:bg-blue-600 text-white text-sm sm:text-base w-full sm:w-auto"
          >
            <PenSquare size={16} className="sm:w-[18px] sm:h-[18px]" />
            <span>Switch to Draft</span>
          </button>
        ) : (
          activeTab === "published" && (
            <button
              onClick={handleRepurpose}
              className="flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 
        bg-blue-500 rounded-full hover:bg-blue-600 text-white text-sm sm:text-base w-full sm:w-auto"
            >
              <PenSquare size={16} className="sm:w-[18px] sm:h-[18px]" />
              <span>Repurpose {isThread ? "Thread" : "Tweet"}</span>
            </button>
          )
        )}
      </div>

      {/* Writing Prompt for empty drafts */}
      {isContentEmpty && activeTab === "drafts" && showBasePrompt && (
        <div className="mt-6">
          <WritingPromptBase onCloseClick={closeBasePromptModal} />
        </div>
      )}

      {/* Mobile sync status */}
      <div className="sm:hidden mt-4 flex justify-center">
        <SyncStatus
          {...syncStatus}
          onRetrySync={triggerSync}
          onConnectAccount={handleConnectAccount}
          hasTwitterAccounts={hasTwitterConnected}
          className="text-xs"
        />
      </div>

      {/* Debug Component - Remove in production */}
      {/* {process.env.NODE_ENV === "development" && <TeamSocialAccountDebug />} */}

      {/* ================== Modals ================== */}

      {/* Thread Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full max-h-[90vh] overflow-hidden">
            <ThreadPreview
              tweets={threadContent.tweets}
              status={threadContent.thread.status}
              onClose={() => setShowPreview(false)}
              getMediaUrl={getMediaFile}
            />
          </div>
        </div>
      )}

      {/* Scheduler Modal */}
      <SchedulePickerModal
        isOpen={showScheduler}
        onClose={() => setShowScheduler(false)}
        onSchedule={handleSchedulePost}
      />

      {/* Publish Confirmation Modal */}
      <PublishConfirmationModal
        isOpen={showPublishConfirmation}
        onClose={() => setShowPublishConfirmation(false)}
        onConfirm={handleConfirmPublish}
        tweets={threadContent.tweets}
        isThread={isThread}
        isLoading={publishingStatus === "publishing"}
        hasExtendedCharacters={getCurrentSubscriptionType() !== "None"}
      />

      {/* Publishing Modal */}
      <PublishingModal
        isOpen={publishingStatus !== null}
        onClose={() => {
          setPublishingStatus(null);
          setPublishingError(null);
        }}
        status={publishingStatus || "publishing"}
        error={publishingError || undefined}
        isThread={isThread}
      />

      {/* Submission Modal */}
      <SubmissionModal
        isOpen={isSubmitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        onProceed={() => {
          setSubmitModalOpen(false);
          hideEditor();
          refreshSidebar();
        }}
      />

      {/* Connect Twitter Modal */}
      <ConnectTwitterModal
        isOpen={showConnectTwitterModal}
        onClose={() => setShowConnectTwitterModal(false)}
        onDontRemindAgain={() => {
          localStorage.setItem("twitter-connect-reminder-disabled", "true");
          setShowConnectTwitterModal(false);
        }}
        characterCount={threadContent.tweets.reduce(
          (total, tweet) => total + tweet.content.length,
          0
        )}
      />
    </div>
  );
}
