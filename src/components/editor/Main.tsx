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
import SchedulePickerModal from "../purgatory/SchedulePicker";
import { cn } from "@/utils/ts-merge";
import PublishingModal from "./PublishingModal";
import MentionInput from "./MentionInput";
import SubmissionModal from "@/app/content/compose/twitter/SubmissionModal";
import VerificationBadge, { BadgeVariant } from "./VerificationBadge";
import { useTeam } from "./context/TeamContext";
import { WritingPromptBase } from "../WritingPrompt/WritingPromptBase";
import { SyncStatus } from "../ui/SyncStatus";
import crypto from "crypto";
import toast from "react-hot-toast";
import PublishConfirmationModal from "./PublishConfirmationModal";

const DEFAULT_TEXTAREA_HEIGHT = "60px";

interface PageContent {
  threadId?: string;
  isThread: boolean;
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
const generateContentHash = (pageContent: PageContent): string => {
  const hashInput = {
    isThread: pageContent.isThread,
    threadId: pageContent.threadId,
    tweets: pageContent.tweets.map((tweet) => ({
      id: tweet.id,
      content: tweet.content.trim(),
      mediaIds: tweet.media?.mediaIds || [],
      taggedUsers: tweet.media?.taggedUsers || {},
      descriptions: tweet.media?.descriptions || {},
      tags: tweet.tags || [],
      status: tweet.status,
      scheduledFor: tweet.scheduledFor,
      teamId: tweet.teamId,
      position: tweet.position,
      threadId: tweet.threadId,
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
  } = useEditor();

  const { selectedTeamId, isTeamAdmin } = useTeam();

  // Use our new storage hook
  const { syncStatus, triggerSync, forceSyncItem } = useDraftStorage();

  // Component state
  const [isLoading, setIsLoading] = useState(true);
  const [showScheduler, setShowScheduler] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showBasePrompt, setShowBasePrompt] = useState(true);
  const [pageContent, setPageContent] = useState<PageContent>({
    isThread: false,
    tweets: [],
    threadId: undefined,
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

  const textareaRefs = useRef<HTMLTextAreaElement[]>([]);

  const closeBasePromptModal = () => setShowBasePrompt(false);

  // ================== Hash-based Change Detection ==================

  const updateContentHash = useCallback((newPageContent: PageContent) => {
    const newHash = generateContentHash(newPageContent);
    setContentState((prev) => ({
      ...prev,
      currentHash: newHash,
    }));
    return newHash;
  }, []);

  const hasContentChanged = useCallback((): boolean => {
    return contentState.currentHash !== contentState.lastSavedHash;
  }, [contentState.currentHash, contentState.lastSavedHash]);

  const markContentAsSaved = useCallback((pageContent: PageContent) => {
    const hash = generateContentHash(pageContent);
    setContentState((prev) => ({
      ...prev,
      lastSavedHash: hash,
      currentHash: hash,
    }));
  }, []);

  // ================== Validation Functions ==================

  const validateTweets = (): boolean => {
    const MAX_CHARS = 280;
    const invalidTweets = pageContent.tweets.filter(
      (tweet) => tweet.content.length > MAX_CHARS
    );

    if (invalidTweets.length > 0) {
      const position =
        pageContent.tweets.findIndex(
          (tweet) => tweet.content.length > MAX_CHARS
        ) + 1;
      const message =
        pageContent.tweets.length > 1
          ? `Tweet ${position} exceeds ${MAX_CHARS} characters`
          : `Tweet exceeds ${MAX_CHARS} characters`;

      toast.error(message);
      return false;
    }
    return true;
  };

  const validateTweetsLength = (): boolean => {
    const MAX_CHARS = 280;
    return !pageContent.tweets.some(
      (tweet) => tweet.content.length > MAX_CHARS
    );
  };

  const isValidToPublish = validateTweetsLength();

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

    if (pageContent.tweets[index].status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    const newTweets = [...pageContent.tweets];
    newTweets[index] = {
      ...newTweets[index],
      content: newContent,
      teamId: selectedTeamId || newTweets[index].teamId,
    };

    const textarea = textareaRefs.current[index];
    if (textarea) {
      adjustTextareaHeight(textarea);
    }

    const newPageContent: PageContent = {
      isThread: pageContent.isThread,
      threadId: pageContent.threadId,
      tweets: ensureUniqueIds(newTweets),
    };

    setPageContent(newPageContent);

    // Update hash and mark as user-changed ONLY if not loading
    updateContentHash(newPageContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: prev.isLoading ? false : true,
    }));

    console.log("🔍 hasUserMadeChanges set to TRUE");
  };

  const handleDeleteTweet = async (index: number) => {
    try {
      const newTweets = [...pageContent.tweets];
      const tweetToDelete = newTweets[index];
      const mediaToDelete = tweetToDelete.media?.mediaIds || [];

      if (pageContent.tweets.length === 1) {
        // Last tweet - reset to empty
        const resetTweet = {
          ...newTweets[0],
          content: "",
          media: { mediaIds: [] },
          createdAt: new Date(),
          status: "draft" as const,
          threadId: undefined,
          position: undefined,
        };

        if (pageContent.threadId) {
          // Delete the entire thread
          await deleteDraft(pageContent.threadId, "thread");
          const newPageContent: PageContent = {
            isThread: false,
            threadId: undefined,
            tweets: [resetTweet],
          };
          setPageContent(newPageContent);
          updateContentHash(newPageContent);
        } else {
          // Clean up media and save reset tweet
          await Promise.allSettled(
            mediaToDelete.map((mediaId) => removeMediaFile(mediaId))
          );

          const newPageContent: PageContent = {
            isThread: false,
            threadId: undefined,
            tweets: [resetTweet],
          };

          setPageContent(newPageContent);
          updateContentHash(newPageContent);
          setContentState((prev) => ({
            ...prev,
            hasUserMadeChanges: prev.isLoading ? false : true,
          }));
        }
      } else if (
        pageContent.tweets.length === 2 &&
        pageContent.isThread &&
        pageContent.threadId
      ) {
        // Convert thread back to single tweet
        newTweets.splice(index, 1);
        const remainingTweet = {
          ...newTweets[0],
          threadId: undefined,
          position: undefined,
        };

        // Clean up media
        await Promise.allSettled(
          mediaToDelete.map((mediaId) => removeMediaFile(mediaId))
        );

        // Delete the thread and save remaining tweet as standalone
        await deleteDraft(pageContent.threadId, "thread");

        const newPageContent: PageContent = {
          isThread: false,
          threadId: undefined,
          tweets: [remainingTweet],
        };

        setPageContent(newPageContent);
        updateContentHash(newPageContent);
        setContentState((prev) => ({
          ...prev,
          hasUserMadeChanges: prev.isLoading ? false : true,
        }));
      } else if (pageContent.isThread && pageContent.threadId) {
        // Remove tweet from thread and reindex
        newTweets.splice(index, 1);
        const updatedTweets = newTweets.map((tweet, i) => ({
          ...tweet,
          position: i,
        }));

        // Clean up media
        await Promise.allSettled(
          mediaToDelete.map((mediaId) => removeMediaFile(mediaId))
        );

        const newPageContent: PageContent = {
          isThread: pageContent.isThread,
          threadId: pageContent.threadId,
          tweets: updatedTweets,
        };

        setPageContent(newPageContent);
        updateContentHash(newPageContent);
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

    if (pageContent.isThread && pageContent.threadId) {
      const threads = await loadDraft();
      if (
        threads &&
        "tweets" in threads &&
        threads.status === "pending_approval"
      ) {
        toast.error(
          "This thread has been submitted for approval and cannot be modified."
        );
        return;
      }
    }

    try {
      if (!pageContent.isThread) {
        // Convert to thread
        const newThreadId = `thread-${uuidv4()}`;
        const threadTeamId = selectedTeamId || pageContent.tweets[0].teamId;

        const updatedFirstTweet = {
          ...pageContent.tweets[0],
          threadId: newThreadId,
          position: 0,
          teamId: threadTeamId,
        };

        const newTweet = {
          id: `tweet-${uuidv4()}`,
          content: "",
          media: { mediaIds: [] },
          tags: [],
          createdAt: new Date(),
          status: "draft" as const,
          threadId: newThreadId,
          position: 1,
          teamId: threadTeamId,
        };

        const newPageContent: PageContent = {
          isThread: true,
          threadId: newThreadId,
          tweets: [updatedFirstTweet, newTweet],
        };

        setPageContent(newPageContent);
        updateContentHash(newPageContent);
        setContentState((prev) => ({
          ...prev,
          hasUserMadeChanges: prev.isLoading ? false : true,
        }));
      } else {
        // Add to existing thread
        const threadTeamId =
          selectedTeamId ||
          pageContent.tweets.find((t) => t.teamId)?.teamId ||
          undefined;

        const newTweet = {
          id: `tweet-${uuidv4()}`,
          content: "",
          media: { mediaIds: [] },
          createdAt: new Date(),
          status: "draft" as const,
          threadId: pageContent.threadId,
          position: index + 1,
          teamId: threadTeamId,
        };

        const newTweets = [...pageContent.tweets];
        newTweets.splice(index + 1, 0, newTweet);

        const reindexedTweets = newTweets.map((tweet, idx) => ({
          ...tweet,
          position: idx,
          teamId: threadTeamId,
        }));

        const newPageContent: PageContent = {
          isThread: true,
          threadId: pageContent.threadId,
          tweets: reindexedTweets,
        };

        setPageContent(newPageContent);
        updateContentHash(newPageContent);
        setContentState((prev) => ({
          ...prev,
          hasUserMadeChanges: prev.isLoading ? false : true,
        }));
      }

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

  // ================== Media Management ==================

  const handleMediaUpload = async (tweetIndex: number, files: File[]) => {
    if (pageContent.tweets[tweetIndex].status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    const newTweets = [...pageContent.tweets];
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
    const newPageContent: PageContent = {
      isThread: pageContent.isThread,
      threadId: pageContent.threadId,
      tweets: newTweets,
    };

    setPageContent(newPageContent);
    updateContentHash(newPageContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: prev.isLoading ? false : true,
    }));

    // ... rest of the upload logic stays the same
    try {
      // Upload files and update with real IDs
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

      const finalTweets = [...pageContent.tweets];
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

      const finalPageContent: PageContent = {
        isThread: pageContent.isThread,
        threadId: pageContent.threadId,
        tweets: finalTweets,
      };

      setPageContent(finalPageContent);
      updateContentHash(finalPageContent);
      // Note: no need to set hasUserMadeChanges again here since we already did it above
    } catch (error) {
      console.error("Error handling uploads:", error);
      toast.error("Some media files failed to upload");
    }
  };

  const handleRemoveMedia = async (tweetIndex: number, mediaIndex: number) => {
    if (pageContent.tweets[tweetIndex].status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    const newTweets = [...pageContent.tweets];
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

      const newPageContent: PageContent = {
        isThread: pageContent.isThread,
        threadId: pageContent.threadId,
        tweets: newTweets,
      };

      setPageContent(newPageContent);
      updateContentHash(newPageContent);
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

        const newPageContent: PageContent = {
          isThread: pageContent.isThread,
          threadId: pageContent.threadId,
          tweets: newTweets,
        };

        setPageContent(newPageContent);
        updateContentHash(newPageContent);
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
    const mediaId = pageContent.tweets[tweetIndex].media?.mediaIds[mediaIndex];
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
        const newTweets = [...pageContent.tweets];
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

        const newPageContent: PageContent = {
          ...pageContent,
          tweets: newTweets,
        };

        setPageContent(newPageContent);
        updateContentHash(newPageContent);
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
    if (pageContent.tweets[index].status === "pending_approval") {
      return;
    }

    const newTweets = [...pageContent.tweets];

    // Update current tweet with content before cursor
    newTweets[index] = {
      ...newTweets[index],
      content: beforeCursor,
      teamId: selectedTeamId || newTweets[index].teamId,
    };

    // Create new tweet with content after cursor
    const newTweetId = `tweet-${uuidv4()}`;
    const newTweet: Tweet = {
      id: newTweetId,
      content: afterCursor,
      media: { mediaIds: [] },
      createdAt: new Date(),
      status: "draft" as DraftStatus,
      threadId: pageContent.threadId,
      position: index + 1,
      teamId: selectedTeamId || undefined,
    };

    newTweets.splice(index + 1, 0, newTweet);

    // Update positions
    for (let i = index + 1; i < newTweets.length; i++) {
      newTweets[i] = {
        ...newTweets[i],
        position: i,
      };
    }

    let newPageContent: PageContent;

    // Handle thread state
    if (pageContent.isThread && pageContent.threadId) {
      const threadTeamId =
        selectedTeamId ||
        pageContent.tweets.find((t) => t.teamId)?.teamId ||
        undefined;

      const updatedTweets = newTweets.map((tweet) => ({
        ...tweet,
        teamId: threadTeamId,
      }));

      newPageContent = {
        isThread: true,
        threadId: pageContent.threadId,
        tweets: updatedTweets,
      };
    } else {
      // Convert to thread
      const newThreadId = `thread-${uuidv4()}`;

      for (let i = 0; i < newTweets.length; i++) {
        newTweets[i] = {
          ...newTweets[i],
          threadId: newThreadId,
          position: i,
          teamId: selectedTeamId || undefined,
        };
      }

      newPageContent = {
        isThread: true,
        threadId: newThreadId,
        tweets: newTweets,
      };
    }

    setPageContent(newPageContent);
    updateContentHash(newPageContent);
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
        const contentLength = pageContent.tweets[index - 1].content.length;
        prevTextarea.setSelectionRange(contentLength, contentLength);
        setCurrentlyEditedTweet(index - 1);
      }
    }
  };

  const handleNavigateDown = (index: number) => {
    if (index < pageContent.tweets.length - 1) {
      const nextTextarea = textareaRefs.current[index + 1];
      if (nextTextarea) {
        nextTextarea.focus();
        nextTextarea.setSelectionRange(0, 0);
        setCurrentlyEditedTweet(index + 1);
      }
    }
  };

  const handleMergeWithPrevious = async (index: number) => {
    if (
      index === 0 ||
      pageContent.tweets[index].status === "pending_approval" ||
      pageContent.tweets[index - 1].status === "pending_approval"
    ) {
      return;
    }

    const newTweets = [...pageContent.tweets];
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

    let newPageContent: PageContent;

    if (newTweets.length === 1 && pageContent.isThread) {
      // Convert back to single tweet
      const singleTweet: Tweet = {
        ...newTweets[0],
        threadId: undefined,
        position: undefined,
      };

      newPageContent = {
        isThread: false,
        threadId: undefined,
        tweets: [singleTweet],
      };
    } else if (pageContent.isThread && pageContent.threadId) {
      newPageContent = {
        isThread: true,
        threadId: pageContent.threadId,
        tweets: newTweets,
      };
    } else {
      newPageContent = pageContent;
    }

    setPageContent(newPageContent);
    updateContentHash(newPageContent);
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
    const newTweets = [...pageContent.tweets];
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

    const newPageContent: PageContent = {
      ...pageContent,
      tweets: newTweets,
    };

    setPageContent(newPageContent);
    updateContentHash(newPageContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: prev.isLoading ? false : true,
    }));
  };

  const handleUpdateDescriptions = async (descriptions: {
    [mediaId: string]: string;
  }) => {
    const newTweets = [...pageContent.tweets];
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

    const newPageContent: PageContent = {
      ...pageContent,
      tweets: newTweets,
    };

    setPageContent(newPageContent);
    updateContentHash(newPageContent);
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

      if (pageContent.isThread && pageContent.threadId) {
        // Schedule thread
        const threadData = {
          id: pageContent.threadId,
          tweetIds: pageContent.tweets.map((t) => t.id),
          scheduledFor: scheduledDate,
          status: "scheduled" as const,
          createdAt: pageContent.tweets[0].createdAt,
          userId,
          teamId: selectedTeamId,
        };

        const tweetsData = pageContent.tweets.map((tweet) => ({
          ...tweet,
          scheduledFor: scheduledDate,
          status: "scheduled" as const,
          userId,
          teamId: selectedTeamId || tweet.teamId,
        }));

        // Save to storage
        await saveDraft(
          {
            thread: {
              ...threadData,
              status: "scheduled",
              scheduledFor: scheduledDate,
              teamId: selectedTeamId ?? undefined,
            },
            tweets: tweetsData,
          },
          true
        );

        // Mark as saved
        const savedPageContent: PageContent = {
          isThread: true,
          threadId: pageContent.threadId,
          tweets: tweetsData,
        };
        markContentAsSaved(savedPageContent);

        // Save to backend
        const scheduleResponse = await fetch("/api/scheduler/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "thread",
            teamId: selectedTeamId,
            thread: threadData,
            tweets: tweetsData,
          }),
        });

        if (!scheduleResponse.ok) {
          // Revert local state on failure
          await saveDraft(
            {
              thread: {
                ...threadData,
                status: "draft",
                scheduledFor: undefined,
                teamId: selectedTeamId ?? undefined,
              },
              tweets: pageContent.tweets.map((t) => ({
                ...t,
                status: "draft" as const,
                scheduledFor: undefined,
              })),
            },
            true
          );
          throw new Error("Failed to schedule thread");
        }
      } else {
        // Schedule single tweet
        const tweetData: Tweet = {
          ...pageContent.tweets[0],
          scheduledFor: scheduledDate,
          status: "scheduled",
          createdAt: new Date(),
          teamId: selectedTeamId || pageContent.tweets[0].teamId,
        };

        await saveDraft(tweetData, true);
        markContentAsSaved(pageContent);

        const scheduleResponse = await fetch("/api/scheduler/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "tweet",
            tweet: tweetData,
            teamId: selectedTeamId,
          }),
        });

        if (!scheduleResponse.ok) {
          // Revert on failure
          await saveDraft(
            {
              ...pageContent.tweets[0],
              status: "draft" as const,
              scheduledFor: undefined,
            },
            true
          );
          throw new Error("Failed to schedule tweet");
        }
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

    // Show confirmation modal instead of publishing directly
    setShowPublishConfirmation(true);
  };

  const handleConfirmPublish = async () => {
    setShowPublishConfirmation(false);
    setPublishingStatus("publishing");
    setPublishingError(null);

    try {
      // Get media data for each tweet
      const tweetsWithMedia = await Promise.all(
        pageContent.tweets.map(async (tweet) => {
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

      // Post to Twitter API
      const response = await fetch("/api/twitter/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          pageContent.isThread ? tweetsWithMedia : tweetsWithMedia[0]
        ),
      });

      if (!response.ok) {
        throw new Error(
          "Failed to post to Twitter/X. Please log out and log in again. Your tweets are saved"
        );
      }

      // Update local storage
      if (pageContent.isThread && pageContent.threadId) {
        const publishedData = {
          thread: {
            id: pageContent.threadId,
            tweetIds: pageContent.tweets.map((t) => t.id),
            createdAt: new Date(),
            status: "published" as DraftStatus,
          },
          tweets: pageContent.tweets.map((t) => ({
            ...t,
            status: "published" as const,
          })),
        };

        await saveDraft(publishedData, true);
        markContentAsSaved(pageContent);
      } else {
        const publishedTweet = {
          ...pageContent.tweets[0],
          status: "published" as const,
        };

        await saveDraft(publishedTweet, true);
        markContentAsSaved(pageContent);
      }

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

  // const handlePublish = async () => {
  //   if (!validateTweets()) return;

  //   setPublishingStatus("publishing");
  //   setPublishingError(null);

  //   try {
  //     // Get media data for each tweet
  //     const tweetsWithMedia = await Promise.all(
  //       pageContent.tweets.map(async (tweet) => {
  //         let mediaContent: string[] = [];
  //         if (tweet.media?.mediaIds && tweet.media?.mediaIds.length > 0) {
  //           mediaContent = await Promise.all(
  //             tweet.media?.mediaIds.map(async (mediaId) => {
  //               const mediaData = await getMediaFile(mediaId);
  //               return mediaData || "";
  //             })
  //           );
  //         }
  //         return {
  //           content: tweet.content,
  //           mediaContent,
  //           media: tweet.media,
  //         };
  //       })
  //     );

  //     // Post to Twitter API
  //     const response = await fetch("/api/twitter/post", {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify(
  //         pageContent.isThread ? tweetsWithMedia : tweetsWithMedia[0]
  //       ),
  //     });

  //     if (!response.ok) {
  //       throw new Error(
  //         "Failed to post to Twitter/X. Please log out and log in again. Your tweets are saved"
  //       );
  //     }

  //     // Update local storage
  //     if (pageContent.isThread && pageContent.threadId) {
  //       const publishedData = {
  //         thread: {
  //           id: pageContent.threadId,
  //           tweetIds: pageContent.tweets.map((t) => t.id),
  //           createdAt: new Date(),
  //           status: "published" as DraftStatus,
  //         },
  //         tweets: pageContent.tweets.map((t) => ({
  //           ...t,
  //           status: "published" as const,
  //         })),
  //       };

  //       await saveDraft(publishedData, true);
  //       markContentAsSaved(pageContent);
  //     } else {
  //       const publishedTweet = {
  //         ...pageContent.tweets[0],
  //         status: "published" as const,
  //       };

  //       await saveDraft(publishedTweet, true);
  //       markContentAsSaved(pageContent);
  //     }

  //     setPublishingStatus("success");
  //     setTimeout(() => {
  //       setPublishingStatus(null);
  //       hideEditor();
  //       setActiveTab("published");
  //       refreshSidebar();
  //     }, 2000);
  //   } catch (error) {
  //     console.error("Error publishing:", error);
  //     setPublishingError(
  //       error instanceof Error
  //         ? error.message
  //         : "Failed to publish. Please try again."
  //     );
  //     setPublishingStatus("error");
  //   }
  // };

  const handleSaveAsDraft = async () => {
    if (pageContent.isThread && pageContent.threadId) {
      const draftData = {
        thread: {
          id: pageContent.threadId,
          tweetIds: pageContent.tweets.map((t) => t.id),
          createdAt: new Date(),
          status: "draft" as DraftStatus,
          teamId: selectedTeamId || undefined,
        },
        tweets: pageContent.tweets.map((tweet) => ({
          ...tweet,
          teamId: selectedTeamId || tweet.teamId,
        })),
      };

      await saveDraft(draftData, true);
      markContentAsSaved(pageContent);
    } else {
      const draftTweet = {
        ...pageContent.tweets[0],
        teamId: selectedTeamId || pageContent.tweets[0].teamId,
      };

      await saveDraft(draftTweet, true);
      markContentAsSaved(pageContent);
    }

    hideEditor();
    setActiveTab("drafts");
    refreshSidebar();
  };

  const handleRepurpose = async () => {
    const repurposeTweet = (tweet: Tweet): Tweet => {
      return {
        ...tweet,
        scheduledFor: undefined,
        id: `tweet-${uuidv4()}`,
        createdAt: new Date(),
        status: "draft",
      };
    };

    const repurposeThread = (
      thread: Thread,
      tweets: Tweet[]
    ): [Thread, Tweet[]] => {
      const newThreadId = `thread-${uuidv4()}`;
      const threadTeamId =
        thread.teamId || tweets.find((t) => t.teamId)?.teamId || undefined;

      const newThread: Thread = {
        id: newThreadId,
        tweetIds: [],
        createdAt: new Date(),
        status: "draft",
        teamId: threadTeamId,
      };

      const newTweets = tweets.map((tweet, index) => ({
        ...tweet,
        isSubmitted: false,
        scheduledFor: undefined,
        id: `tweet-${uuidv4()}`,
        createdAt: new Date(),
        status: "draft" as const,
        threadId: newThreadId,
        teamId: threadTeamId,
      }));

      newThread.tweetIds = newTweets.map((t) => t.id);
      return [newThread, newTweets];
    };

    if (pageContent.isThread && pageContent.threadId) {
      const [newThread, newTweets] = repurposeThread(
        {
          id: pageContent.threadId,
          tweetIds: pageContent.tweets.map((t) => t.id),
          createdAt: new Date(),
          status: "draft",
        },
        pageContent.tweets
      );
      await saveDraft({ thread: newThread, tweets: newTweets }, true);
    } else {
      const newTweet = repurposeTweet(pageContent.tweets[0]);
      await saveDraft(newTweet, true);
    }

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
      contentState.isLoading // Add this check
    ) {
      console.log("🔍 performAutoSave: Conditions not met, returning early");

      return;
    }

    console.log(
      "🔍 performAutoSave: Actually saving now - this should NOT happen on load"
    );

    // Don't save empty content
    const hasNonEmptyContent = pageContent.tweets.some(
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
      if (pageContent.isThread && pageContent.threadId) {
        const threadTeamId =
          selectedTeamId ||
          pageContent.tweets.find((t) => t.teamId)?.teamId ||
          undefined;

        const updatedTweets = pageContent.tweets.map((tweet) => ({
          ...tweet,
          teamId: threadTeamId,
        }));

        const thread: Thread = {
          id: pageContent.threadId,
          tweetIds: updatedTweets.map((t) => t.id),
          createdAt: pageContent.tweets[0].createdAt,
          status: pageContent.tweets[0].status,
          scheduledFor: pageContent.tweets[0].scheduledFor,
          teamId: threadTeamId,
        };

        await saveDraft({ thread, tweets: updatedTweets }, false);
        markContentAsSaved(pageContent);
      } else {
        const tweetToSave = {
          ...pageContent.tweets[0],
          teamId: selectedTeamId || pageContent.tweets[0].teamId,
        };

        await saveDraft(tweetToSave, false);
        markContentAsSaved(pageContent);
      }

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
  ]);

  // ================== Paste Handling ==================

  const handleMediaUploadCallback = useCallback(
    (tweetIndex: number, files: File[]) => {
      if (pageContent.tweets[tweetIndex].status === "pending_approval") {
        toast.error(
          "This content has been submitted for approval and cannot be edited."
        );
        return;
      }

      handleMediaUpload(tweetIndex, files);
    },
    [pageContent.tweets]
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
              "🔍 Setting initial page content, lastSaved:",
              content.lastSaved
            );

            let initialPageContent: PageContent;

            if ("tweets" in content && Array.isArray(content.tweets)) {
              initialPageContent = {
                isThread: true,
                threadId: content.id,
                tweets: content.tweets,
                // tweets: content.tweets.map((tweet) => ({
                //   ...tweet,
                //   status: content.status,
                //   scheduledFor: content.scheduledFor,
                // })),
              };
            } else {
              initialPageContent = {
                isThread: false,
                threadId: undefined,
                tweets: [content as Tweet],
              };
            }

            isInitializingRef.current = true;

            setPageContent(initialPageContent);

            // Initialize content state with loaded content - NO USER CHANGES
            const initialHash = generateContentHash(initialPageContent);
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
          // Create new empty tweet but don't save it yet
          const newTweet: Tweet = {
            id: `tweet-${uuidv4()}`,
            content: "",
            media: { mediaIds: [] },
            tags: [],
            createdAt: new Date(),
            status: "draft",
            teamId: selectedTeamId || undefined,
          };

          const initialPageContent: PageContent = {
            isThread: false,
            threadId: undefined,
            tweets: [newTweet],
          };

          setPageContent(initialPageContent);

          // Initialize content state for new content (don't mark as saved since it's empty)
          const initialHash = generateContentHash(initialPageContent);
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

    if (
      !isLoading &&
      contentState.isInitialized &&
      hasContentChanged() &&
      !isInitializingRef.current
    ) {
      console.log("🔍 AUTO-SAVE TRIGGERED! This should NOT happen on load");

      const timeoutId = setTimeout(performAutoSave, 2000); // 2 second debounce
      return () => clearTimeout(timeoutId);
    } else {
      console.log("🔍 Auto-save conditions not met - good!");
    }
  }, [
    isLoading,
    contentState.isInitialized,
    performAutoSave,
    // hasContentChanged,
  ]);

  // Adjust textarea heights
  useEffect(() => {
    adjustAllTextareas();
  }, [pageContent.tweets]);

  // Keyboard shortcuts for editor switching
  useEffect(() => {
    const handleSwitchDraft = (e: CustomEvent) => {
      const direction = e.detail as "prev" | "next";
      if (!pageContent.tweets.length) return;

      const currentIndex = currentlyEditedTweet;
      let newIndex;

      if (direction === "prev") {
        newIndex =
          currentIndex > 0 ? currentIndex - 1 : pageContent.tweets.length - 1;
      } else {
        newIndex =
          currentIndex < pageContent.tweets.length - 1 ? currentIndex + 1 : 0;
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
  }, [currentlyEditedTweet, pageContent.tweets.length]);

  // Publishing and scheduling shortcuts
  useEffect(() => {
    const handlePublishShortcut = async () => {
      if (isValidToPublish) {
        setShowPublishConfirmation(true);
      }
    };

    const handleScheduleShortcut = () => {
      if (isValidToPublish) {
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
  }, [isValidToPublish]);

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
            if (currentlyEditedTweet < pageContent.tweets.length - 1) {
              setCurrentlyEditedTweet((prev) => prev + 1);
              textareaRefs.current[currentlyEditedTweet + 1]?.focus();
            }
            break;
        }
      }
    };

    window.addEventListener("keydown", handleDraftSwitch);
    return () => window.removeEventListener("keydown", handleDraftSwitch);
  }, [currentlyEditedTweet, pageContent.tweets.length]);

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

      if (pageContent.tweets[textareaIndex].status === "pending_approval") {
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
            pageContent.tweets[textareaIndex].media?.mediaIds || [];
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
  }, [activeTab, pageContent.tweets, handleMediaUploadCallback]);

  // Cleanup on unmount
  useEffect(() => {
    return () =>
      setPageContent((prev) => ({
        isThread: prev.isThread,
        threadId: prev.threadId,
        tweets: [],
      }));
  }, []);

  // ================== Render Helpers ==================

  const tweetsWithUniqueIds = pageContent.tweets.map((tweet, index) => ({
    ...tweet,
    id: tweet.id || `${uuidv4()}-${index}`,
  }));

  const isContentEmpty = pageContent.tweets.every(
    (tweet) =>
      !tweet.content.trim() &&
      (!tweet.media?.mediaIds || tweet.media.mediaIds.length === 0)
  );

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
                className="hidden sm:flex"
              />

              <button
                className={cn(
                  "px-3 sm:px-4 py-1.5 rounded-full flex items-center gap-1 sm:gap-2",
                  "text-gray-400 hover:bg-gray-800 text-sm sm:text-base",
                  !isValidToPublish &&
                    "opacity-50 cursor-not-allowed hover:bg-transparent"
                )}
                onClick={() => isValidToPublish && setShowScheduler(true)}
                disabled={!isValidToPublish}
                title={
                  !isValidToPublish
                    ? "Tweet content exceeds character limit"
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
                  !isValidToPublish &&
                    "opacity-50 cursor-not-allowed hover:bg-blue-500"
                )}
                disabled={!isValidToPublish}
                title={
                  !isValidToPublish
                    ? "Tweet content exceeds character limit"
                    : undefined
                }
              >
                <Send size={16} className="sm:w-[18px] sm:h-[18px]" />
                <span>Publish</span>
              </button>

              <button
                className="transition-all duration-200 p-1.5 sm:p-2 hover:bg-gray-800 rounded-full"
                onClick={toggleMetadataTab}
                aria-label="Show metadata"
              >
                <Info
                  size={16}
                  className="hidden md:inline sm:w-[18px] sm:h-[18px]"
                />
              </button>
            </>
          )}

          {activeTab === "scheduled" && (
            <button
              onClick={() => setShowPublishConfirmation(true)} // Show confirmation
              className={cn(
                "px-3 sm:px-4 py-1.5 bg-blue-500 text-white rounded-full",
                "hover:bg-blue-600 flex items-center gap-1 sm:gap-2 text-sm sm:text-base",
                !isValidToPublish &&
                  "opacity-50 cursor-not-allowed hover:bg-blue-500"
              )}
              disabled={!isValidToPublish}
              title={
                !isValidToPublish
                  ? "Tweet content exceeds character limit"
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
              tweet.status === "pending_approval" ? "opacity-80" : ""
            }`}
          >
            {/* Thread line */}
            {index < pageContent.tweets.length - 1 && (
              <div
                className="absolute left-8 sm:left-10 w-0.5 bg-gray-800"
                style={{
                  top: "4rem",
                  bottom: "-1rem",
                }}
              />
            )}

            <div className="flex gap-2 sm:gap-3">
              {/* Avatar */}
              <div className="flex-shrink-0">{getAvatar()}</div>

              <div className="flex-1 min-w-0">
                {/* User info header */}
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
                        {userName}
                      </span>
                      <VerificationBadge
                        variant={verifiedType as BadgeVariant}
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
                      {userTwitterHandle}
                    </span>
                  </div>

                  {/* Delete button */}
                  {(pageContent.tweets.length === 1 || index > 0) &&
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
                {tweet.status === "pending_approval" && (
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
                    tweet.status === "pending_approval"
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
                />

                {/* Media Preview */}
                {tweet.media && tweet.media.mediaIds.length > 0 && (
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
                      totalTweets={pageContent.tweets.length}
                    />
                    <CharacterCount content={tweet.content} />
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
            <span>
              Save {pageContent.isThread ? "Thread" : "Tweet"} as draft
            </span>
          </button>
        ) : activeTab === "scheduled" ? (
          <button
            onClick={async () => {
              const updatedTweets = pageContent.tweets.map((tweet) => ({
                ...tweet,
                status: "draft" as const,
                scheduledFor: undefined,
              }));

              if (pageContent.isThread && pageContent.threadId) {
                const thread: Thread = {
                  id: pageContent.threadId,
                  tweetIds: updatedTweets.map((t) => t.id),
                  createdAt: new Date(),
                  status: "draft",
                };
                await saveDraft({ thread, tweets: updatedTweets }, true);
              } else {
                await saveDraft(updatedTweets[0], true);
              }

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
              <span>Repurpose {pageContent.isThread ? "Thread" : "Tweet"}</span>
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
          className="text-xs"
        />
      </div>

      {/* ================== Modals ================== */}

      {/* Thread Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full max-h-[90vh] overflow-hidden">
            <ThreadPreview
              tweets={pageContent.tweets}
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
        tweets={pageContent.tweets}
        isThread={pageContent.isThread}
        isLoading={publishingStatus === "publishing"}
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
        isThread={pageContent.isThread}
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
    </div>
  );
}
