// components/editor/Main.tsx
"use client";
import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useLayoutEffect,
  forwardRef,
  useImperativeHandle,
} from "react";
import { Content, ContentPost, TaggedUser } from "@/types/drafts";
import MediaUpload from "./media/MediaUpload";
import MediaPreview from "./media/MediaPreview";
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
  MoreVertical,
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
import TwitterInputBox from "./TwitterInputBox";
import LinkedInInputBox from "./LinkedInInputBox";
import TiktokInputBox from "./TiktokInputBox";
import SubmissionModal from "@/app/content/editor/SubmissionModal";
import VerificationBadge, { BadgeVariant } from "./VerificationBadge";
import { useTeam } from "./context/TeamContext";
import { WritingPromptBase } from "../WritingPrompt/WritingPromptBase";
import { SyncStatus } from "../ui/SyncStatus";
import { createHash } from "crypto";
import toast from "react-hot-toast";
import { format } from "date-fns";
import PublishConfirmationModal from "./PublishConfirmationModal";
import ConnectTwitterModal from "@/components/auth/ConnectTwitterModal";
import SharedDraftModal from "./SharedDraftModal";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { createPortal } from "react-dom";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "../ui/tooltip";

const DEFAULT_TEXTAREA_HEIGHT = "60px";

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
const generateContentHash = (content: Content, platform: string): string => {
  const postsArr =
    (content.posts as Record<string, ContentPost[]>)[platform] ?? [];
  const hashInput = {
    id: content.id,
    status: content.status,
    scheduledFor: content.scheduledFor,
    teamId: content.teamId,
    posts: postsArr.map((post: ContentPost) => ({
      id: post.id,
      content: post.content.trim(),
      mediaIds: post.media?.mediaIds || [],
      taggedUsers: post.media?.taggedUsers || {},
      descriptions: post.media?.descriptions || {},
      position: post.position,
    })),
  };
  return createHash("md5").update(JSON.stringify(hashInput)).digest("hex");
};

// ================== Platform Constants ==================
// These can be extended for other platforms in the future
const STANDARD_LIMIT = 280; // Twitter default
const EXTENDED_LIMIT = 25000; // Twitter Blue

// Accept any string or null for draftType
interface UnifiedPostComposerProps {
  draftId: string | null;
  draftType: string | null;
}

export default function PlayGround({
  draftId,
  draftType,
}: UnifiedPostComposerProps) {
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
    showEditor,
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
  const [threadContent, setThreadContent] = useState<Content>({
    id: "",
    socialAccountId: "",
    posts: {}, // <-- Do not default to only current platform
    status: "draft",
    teamId: selectedTeamId || undefined,
    scheduledFor: undefined,
    requiresApproval: false,
    tags: [],
    checklist: [],
    slotId: undefined,
    campaignId: undefined,
    metadata: {},
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const [mediaUploadStatus, setMediaUploadStatus] = useState<MediaUploadStatus>(
    {}
  );
  const [currentlyEditedPost, setCurrentlyEditedPost] = useState(0);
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
  const [showShareModal, setShowShareModal] = useState(false);
  const [requestedShareDraftId, setRequestedShareDraftId] = useState<
    string | null
  >(null);

  const textareaRefs = useRef<HTMLTextAreaElement[]>([]);

  const closeBasePromptModal = () => setShowBasePrompt(false);

  // Add state for current platform (draftType)
  const [currentPlatform, setCurrentPlatform] = useState<string>(
    draftType || "twitter"
  );

  // Sync currentPlatform with draftType prop
  useEffect(() => {
    setCurrentPlatform(draftType || "twitter");
  }, [draftType]);

  // Handler to copy Twitter content to LinkedIn
  const copyTwitterToLinkedIn = () => {
    const twitterPosts = (threadContent.posts as any).twitter || [];
    const linkedinPosts = twitterPosts.map(
      (post: ContentPost, idx: number) => ({
        ...post,
        id: `linkedin-${post.id}`,
        // Optionally, adjust formatting for LinkedIn here
      })
    );
    setThreadContent((prev) => ({
      ...prev,
      posts: {
        ...prev.posts,
        linkedin: linkedinPosts,
      },
    }));
    setCurrentPlatform("linkedin");
  };

  // ================== Hash-based Change Detection ==================

  const updateContentHash = useCallback(
    (newThreadContent: Content) => {
      const newHash = generateContentHash(
        newThreadContent,
        draftType || "twitter"
      );
      setContentState((prev) => ({
        ...prev,
        currentHash: newHash,
      }));
      return newHash;
    },
    [draftType]
  );

  const hasContentChanged = useCallback((): boolean => {
    return contentState.currentHash !== contentState.lastSavedHash;
  }, [contentState.currentHash, contentState.lastSavedHash]);

  const markContentAsSaved = useCallback(
    (threadContent: Content) => {
      const hash = generateContentHash(threadContent, draftType || "twitter");
      setContentState((prev) => ({
        ...prev,
        lastSavedHash: hash,
        currentHash: hash,
      }));
    },
    [draftType]
  );

  // ================== Validation Functions ==================

  const validatePostsLength = useCallback((): boolean => {
    const subscriptionType = getCurrentSubscriptionType();
    const hasExtendedCharacters = subscriptionType !== "None";
    const MAX_CHARS = hasExtendedCharacters ? EXTENDED_LIMIT : STANDARD_LIMIT;
    const posts: ContentPost[] =
      (threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? [];
    return !posts.some((post: ContentPost) => post.content.length > MAX_CHARS);
  }, [threadContent.posts, getCurrentSubscriptionType, draftType]);

  const validatePosts = useCallback((): boolean => {
    const subscriptionType = getCurrentSubscriptionType();
    const hasExtendedCharacters = subscriptionType !== "None";
    const MAX_CHARS = hasExtendedCharacters ? EXTENDED_LIMIT : STANDARD_LIMIT;
    const posts: ContentPost[] =
      (threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? [];
    const invalidPosts = posts.filter(
      (post: ContentPost) => post.content.length > MAX_CHARS
    );
    if (invalidPosts.length > 0) {
      const position =
        posts.findIndex(
          (post: ContentPost) => post.content.length > MAX_CHARS
        ) + 1;
      const message =
        posts.length > 1
          ? `Post ${position} exceeds ${MAX_CHARS} characters`
          : `Post exceeds ${MAX_CHARS} characters`;
      toast.error(message);
      return false;
    }
    return true;
  }, [threadContent.posts, getCurrentSubscriptionType, draftType]);

  const isValidToPublish = validatePostsLength();

  // Check if user has Twitter account connected
  const hasTwitterConnected =
    socialAccounts?.some((account) => account.provider === "twitter") || false;

  // Check if user can publish/schedule (must be team admin and have Twitter connected)
  const canUserPublish = selectedTeamId ? isTeamAdmin(selectedTeamId) : true;
  const isValidAndAuthorized =
    isValidToPublish && canUserPublish && hasTwitterConnected;

  // ================== Publishing Actions ==================

  const handleConnectAccount = useCallback(() => {
    setShowConnectTwitterModal(true);
  }, []);

  const handlePublish = useCallback(async () => {
    if (!validatePosts()) return;
    setShowPublishConfirmation(true);
  }, [validatePosts]);

  const handleSaveAsDraft = useCallback(async () => {
    try {
      setSaveState((prev) => ({ ...prev, isProcessing: true }));
      const draftContent: Content = {
        ...threadContent,
        status: "draft",
        teamId: selectedTeamId || threadContent.teamId,
        updatedAt: new Date(),
      };
      await saveDraft(draftContent, true);
      markContentAsSaved(draftContent);
      refreshSidebar();
      const posts: ContentPost[] =
        (threadContent.posts as Record<string, ContentPost[]>)[
          draftType || "twitter"
        ] ?? [];
      toast.success(
        posts.length > 1 ? "Thread saved as draft" : "Post saved as draft"
      );
      setTimeout(() => {
        hideEditor();
      }, 500);
    } catch (error) {
      console.error("Error saving draft:", error);
      toast.error("Failed to save draft. Please try again.");
    } finally {
      setSaveState((prev) => ({ ...prev, isProcessing: false }));
    }
  }, [
    threadContent,
    selectedTeamId,
    saveDraft,
    markContentAsSaved,
    refreshSidebar,
    hideEditor,
    draftType,
  ]);

  // ================== Initialization & Loading Effects ==================

  // Reset editor content when editor is hidden or draft ID changes
  useEffect(() => {
    console.log("🔍 Editor visibility/draft change:", {
      isVisible: editorState.isVisible,
      selectedDraftId: editorState.selectedDraftId,
      currentDraftId: draftId,
    });

    // Reset content when editor is hidden
    if (!editorState.isVisible) {
      console.log("🔍 Editor hidden, resetting content state");
      setThreadContent({
        id: "",
        socialAccountId: "",
        posts: {}, // <-- Do not default to only current platform
        status: "draft",
        teamId: selectedTeamId || undefined,
        scheduledFor: undefined,
        requiresApproval: false,
        tags: [],
        checklist: [],
        slotId: undefined,
        campaignId: undefined,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      setContentState({
        hasUserMadeChanges: false,
        isInitialized: false,
        lastSavedHash: null,
        currentHash: null,
        isLoading: false,
      });
      setCurrentlyEditedPost(0);
      setMediaUploadStatus({});
      isInitializingRef.current = false;
      return;
    }

    // Reset when switching to a different draft
    if (
      editorState.selectedDraftId &&
      editorState.selectedDraftId !== draftId
    ) {
      console.log("🔍 Draft ID changed, resetting for new draft:", {
        from: draftId,
        to: editorState.selectedDraftId,
      });
      setContentState((prev) => ({
        ...prev,
        hasUserMadeChanges: false,
        isInitialized: false,
        isLoading: true,
      }));
      setCurrentlyEditedPost(0);
      setMediaUploadStatus({});
      isInitializingRef.current = false;
    }
  }, [
    editorState.isVisible,
    editorState.selectedDraftId,
    draftId,
    selectedTeamId,
    draftType,
  ]);

  // Initialize draft content
  useEffect(() => {
    const initializeDraft = async () => {
      if (isInitializingRef.current || !draftId || !editorState.isVisible)
        return;
      isInitializingRef.current = true;

      console.log("�� Initializing draft:", {
        draftId,
        editorVisible: editorState.isVisible,
        selectedDraftId: editorState.selectedDraftId,
      });

      try {
        setIsLoading(true);
        const loadedDraft = await loadDraft();

        if (loadedDraft) {
          console.log(
            "[DEBUG] Loaded draft in Main.tsx (init):",
            loadedDraft.posts
          );
          // Defensive: ensure posts is always an object with a platform key
          if (!loadedDraft.posts || typeof loadedDraft.posts !== "object") {
            loadedDraft.posts = { [draftType || "twitter"]: [] };
          }

          setThreadContent((prev) => ({
            ...prev,
            ...loadedDraft,
            posts: { ...prev.posts, ...loadedDraft.posts },
          }));
          updateContentHash(loadedDraft);
          markContentAsSaved(loadedDraft);
          setContentState((prev) => ({
            ...prev,
            isInitialized: true,
            isLoading: false,
          }));
        } else {
          // No draft found, create a new one for this draftId
          console.log(
            "🔍 No draft found, creating default content for:",
            draftId
          );

          // Get current social account ID
          const currentSocialAccount = getCurrentSocialAccount?.();
          const socialAccountId = currentSocialAccount?.id;

          if (!socialAccountId) {
            console.error(
              "Cannot create default content: No social account available"
            );
            toast.error(
              "Please connect a social account before creating content"
            );
            setIsLoading(false);
            return;
          }

          const defaultContent: Content = {
            id: draftId,
            socialAccountId,
            posts: {
              [draftType || "twitter"]: [
                {
                  id: `post-${uuidv4()}`,
                  content: "",
                  media: { mediaIds: [] },
                  position: 0,
                },
              ],
            },
            status: "draft",
            teamId: selectedTeamId || undefined,
            scheduledFor: undefined,
            requiresApproval: false,
            tags: [],
            checklist: [],
            slotId: undefined,
            campaignId: undefined,
            metadata: {},
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          console.log("🔍 Created default content:", defaultContent.id);
          setThreadContent(defaultContent);
          updateContentHash(defaultContent);
          markContentAsSaved(defaultContent);
          setContentState((prev) => ({
            ...prev,
            isInitialized: true,
            isLoading: false,
          }));

          // Save the default content
          try {
            await saveDraft(defaultContent, true);
            console.log("🔍 Saved default content to storage");
          } catch (error) {
            console.error("Error saving default content:", error);
          }
        }
      } catch (error) {
        console.error("Error initializing draft:", error);
        toast.error("Failed to load draft");
      } finally {
        setIsLoading(false);
        isInitializingRef.current = false;
      }
    };

    initializeDraft();
  }, [
    draftId,
    editorState.isVisible,
    editorState.selectedDraftId,
    loadDraft,
    updateContentHash,
    markContentAsSaved,
    selectedTeamId,
    saveDraft,
    getCurrentSocialAccount,
    draftType,
  ]);

  // Adjust textarea heights when content changes
  useEffect(() => {
    adjustAllTextareas();
  }, [threadContent.posts, draftType]);

  // Show Twitter connect modal if needed
  useEffect(() => {
    const shouldShowReminder = !localStorage.getItem(
      "twitter-connect-reminder-disabled"
    );
    if (
      shouldShowReminder &&
      !hasTwitterConnected &&
      !showConnectTwitterModal
    ) {
      const timeoutId = setTimeout(() => {
        setShowConnectTwitterModal(true);
      }, 5000);
      return () => clearTimeout(timeoutId);
    }
  }, [hasTwitterConnected, showConnectTwitterModal]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle shortcuts when editor is active
      if (!editorState.isVisible) return;

      // Don't trigger shortcuts when typing in textareas
      if (
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLInputElement
      ) {
        return;
      }

      if (event.metaKey || event.ctrlKey) {
        switch (event.key.toLowerCase()) {
          case "s":
            event.preventDefault();
            // Cmd/Ctrl + S = Save as draft (standard save shortcut)
            if (event.shiftKey) {
              // Cmd/Ctrl + Shift + S = Schedule
              setShowScheduler(true);
            } else {
              handleSaveAsDraft();
            }
            break;
          case "p":
            event.preventDefault();
            // Cmd/Ctrl + Shift + P = Publish (for consistency with other secondary actions)
            if (event.shiftKey && isValidAndAuthorized) {
              handlePublish();
            }
            break;
          case "enter":
            event.preventDefault();
            // Cmd/Ctrl + Shift + Enter = Publish (alternative shortcut)
            if (event.shiftKey && isValidAndAuthorized) {
              handlePublish();
            }
            break;
        }
      }

      // Handle Escape key
      if (event.key === "Escape") {
        if (showPreview) {
          setShowPreview(false);
        } else if (showScheduler) {
          setShowScheduler(false);
        } else if (showPublishConfirmation) {
          setShowPublishConfirmation(false);
        } else if (showConnectTwitterModal) {
          setShowConnectTwitterModal(false);
        } else if (showShareModal) {
          setShowShareModal(false);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    editorState.isVisible,
    showPreview,
    showScheduler,
    showPublishConfirmation,
    showConnectTwitterModal,
    showShareModal,
    isValidAndAuthorized,
    handlePublish,
    handleSaveAsDraft,
  ]);

  // Handle window beforeunload
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (contentState.hasUserMadeChanges && hasContentChanged()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [contentState.hasUserMadeChanges, hasContentChanged]);

  // Handle share modal trigger from sidebar
  useEffect(() => {
    const handleOpenShareModal = (event: CustomEvent) => {
      const { draftId } = event.detail || {};
      // Store the requested draft id. We will show the modal once the editor
      // has actually loaded this draft.
      if (typeof draftId === "string") {
        setRequestedShareDraftId(draftId);
      }
    };

    window.addEventListener(
      "openShareModal",
      handleOpenShareModal as EventListener
    );

    return () =>
      window.removeEventListener(
        "openShareModal",
        handleOpenShareModal as EventListener
      );
  }, []);

  // Open the Share modal once the requested draft is the one currently loaded
  useEffect(() => {
    if (requestedShareDraftId && requestedShareDraftId === threadContent.id) {
      setShowShareModal(true);
      setRequestedShareDraftId(null);
    }
  }, [requestedShareDraftId, threadContent.id]);

  // Auto-save functionality
  const autoSave = useCallback(async () => {
    // Don't save empty content
    const hasNonEmptyContent = (
      (threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []
    ).some(
      (post) =>
        post.content.trim() ||
        (post.media?.mediaIds && post.media.mediaIds.length > 0)
    );

    // Don't auto-save if manual save is in progress or no changes made
    if (
      !hasNonEmptyContent ||
      !contentState.hasUserMadeChanges ||
      saveState.isProcessing
    ) {
      console.log("🔍 Auto-save skipped:", {
        hasNonEmptyContent,
        hasUserMadeChanges: contentState.hasUserMadeChanges,
        isProcessing: saveState.isProcessing,
      });
      return;
    }

    try {
      const threadTeamId = selectedTeamId || threadContent.teamId || undefined;

      const threadToSave: Content = {
        ...threadContent,
        teamId: threadTeamId,
      };

      console.log("🔍 Auto-saving content:", {
        contentId: threadToSave.id,
        teamId: threadTeamId,
        // postsCount: threadToSave.posts.length, // Removed, not valid for ContentProvider
      });

      await saveDraft(threadToSave, false);

      markContentAsSaved(threadToSave);

      // Trigger sidebar refresh after auto-save
      refreshSidebar();

      console.log("🔍 Auto-save completed and sidebar refreshed");
    } catch (error) {
      console.error("Auto-save failed:", error);
    }
  }, [
    threadContent,
    selectedTeamId,
    contentState.hasUserMadeChanges,
    saveDraft,
    markContentAsSaved,
    refreshSidebar,
    draftType,
  ]);

  // Auto-save effect
  useEffect(() => {
    if (
      !isLoading &&
      contentState.isInitialized &&
      (
        (threadContent.posts as Record<string, ContentPost[]>)[
          draftType || "twitter"
        ] ?? []
      ).length > 0 &&
      autoSave !== undefined
    ) {
      const timeoutId = setTimeout(autoSave, 2000);
      return () => clearTimeout(timeoutId);
    }
  }, [
    autoSave,
    isLoading,
    contentState.isInitialized,
    threadContent.posts,
    draftType,
  ]);

  // ================== Helper Functions ==================

  const ensureUniqueIds = (postsArray: ContentPost[]): ContentPost[] => {
    const seenIds = new Set<string>();
    return postsArray.map((post, index) => {
      if (!post.id || seenIds.has(post.id)) {
        const newId = `post-${uuidv4()}-${index}`;
        seenIds.add(newId);
        return { ...post, id: newId };
      }
      seenIds.add(post.id);
      return post;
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

  const handlePostChange = async (index: number, newContent: string) => {
    console.log("🔍 handlePostChange called:", {
      index,
      newContent: newContent.substring(0, 20),
    });

    if (activeTab !== "drafts") return;

    if (threadContent.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    const newPosts = [
      ...(((threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];
    newPosts[index] = {
      ...newPosts[index],
      content: newContent,
    };

    const textarea = textareaRefs.current[index];
    if (textarea) {
      adjustTextareaHeight(textarea);
    }

    const newThreadContent: Content = {
      ...threadContent,
      posts: {
        ...threadContent.posts,
        [draftType || "twitter"]: ensureUniqueIds(newPosts),
      },
    };

    setThreadContent((prev) => ({
      ...prev,
      posts: {
        ...prev.posts,
        [draftType || "twitter"]: newPosts,
      },
    }));

    // Update hash and mark as user-changed ONLY if not loading
    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: prev.isLoading ? false : true,
    }));

    // Calculate total character count across all posts and emit event
    const totalCharacterCount = (
      (newThreadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []
    ).reduce(
      (total: number, post: ContentPost) => total + post.content.length,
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

  const handleDeletePost = async (index: number) => {
    if (activeTab !== "drafts") return;
    if (threadContent.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }
    try {
      const newPosts = [
        ...(((threadContent.posts as Record<string, ContentPost[]>)[
          draftType || "twitter"
        ] ?? []) as ContentPost[]),
      ];
      const postToDelete = newPosts[index];
      const mediaToDelete = postToDelete.media?.mediaIds || [];

      if (newPosts.length === 1) {
        // Last post - reset to empty but keep as thread
        const resetPost: ContentPost = {
          ...newPosts[0],
          content: "",
          media: { mediaIds: [] },
          position: 0,
        };

        // Clean up media
        await Promise.allSettled(
          mediaToDelete.map((mediaId: string) => removeMediaFile(mediaId))
        );

        const newThreadContent: Content = {
          ...threadContent,
          posts: {
            ...threadContent.posts,
            [draftType || "twitter"]: [resetPost],
          },
        };

        setThreadContent((prev) => ({
          ...prev,
          posts: {
            ...prev.posts,
            [draftType || "twitter"]: [resetPost],
          },
        }));

        updateContentHash(newThreadContent);
        setContentState((prev) => ({
          ...prev,
          hasUserMadeChanges: true,
        }));
      } else {
        // Remove the post at the given index
        newPosts.splice(index, 1);

        // Clean up media
        await Promise.allSettled(
          mediaToDelete.map((mediaId: string) => removeMediaFile(mediaId))
        );

        // Reindex positions after deletion
        const updatedPosts = newPosts.map((post, newIndex) => ({
          ...post,
          position: newIndex,
        }));

        const newThreadContent: Content = {
          ...threadContent,
          posts: {
            ...threadContent.posts,
            [draftType || "twitter"]: ensureUniqueIds(updatedPosts),
          },
        };

        setThreadContent((prev) => ({
          ...prev,
          posts: {
            ...prev.posts,
            [draftType || "twitter"]: updatedPosts,
          },
        }));

        updateContentHash(newThreadContent);
        setContentState((prev) => ({
          ...prev,
          hasUserMadeChanges: true,
        }));
      }
    } catch (error) {
      console.error("Error deleting post:", error);
      toast.error("Failed to delete post");
    }
  };

  const addPostToThread = async (index: number) => {
    if (activeTab !== "drafts") return;
    if (threadContent.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be modified."
      );
      return;
    }
    const posts = [
      ...(((threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];
    const newPost: ContentPost = {
      id: `post-${uuidv4()}`,
      content: "",
      media: { mediaIds: [] },
      position: index + 1,
    };
    posts.splice(index + 1, 0, newPost);
    const newThreadContent: Content = {
      ...threadContent,
      posts: {
        ...threadContent.posts,
        [draftType || "twitter"]: ensureUniqueIds(posts),
      },
    };
    setThreadContent((prev) => ({
      ...prev,
      posts: {
        ...prev.posts,
        [draftType || "twitter"]: posts,
      },
    }));
    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: true,
    }));
    setTimeout(() => {
      setCurrentlyEditedPost(index + 1);
      const textarea = textareaRefs.current[index + 1];
      if (textarea) {
        textarea.focus();
        adjustTextareaHeight(textarea);
      }
    }, 0);
  };

  // Continue with media management functions...
  const handleMediaUpload = async (postIndex: number, files: File[]) => {
    if (threadContent.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    // Get the correct socialAccountId for upload
    const socialAccountId =
      threadContent.socialAccountId || getCurrentSocialAccount?.()?.id || "";
    if (!socialAccountId) {
      toast.error("No social account selected for media upload.");
      return;
    }

    const newPosts = [
      ...(((threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];
    const post = newPosts[postIndex];
    const currentMedia = post.media?.mediaIds || [];
    const totalFiles = currentMedia.length + files.length;

    if (totalFiles > 4) {
      toast.error("Maximum 4 media files per post");
      return;
    }

    // Create temporary IDs for optimistic updates
    const tempMediaIds = files.map(() => `temp-${uuidv4()}`);
    const optimisticMediaIds = [...currentMedia, ...tempMediaIds];

    newPosts[postIndex] = {
      ...newPosts[postIndex],
      media: {
        mediaIds: optimisticMediaIds,
        taggedUsers: post.media?.taggedUsers || {},
        descriptions: post.media?.descriptions || {},
      },
    };

    // Mark uploads as uploading
    const newUploadStatus = { ...mediaUploadStatus };
    tempMediaIds.forEach((id) => {
      newUploadStatus[id] = "uploading";
    });
    setMediaUploadStatus(newUploadStatus);

    // Update UI optimistically
    const newThreadContent: Content = {
      ...threadContent,
      posts: { ...threadContent.posts, [draftType || "twitter"]: newPosts },
    };

    setThreadContent((prev) => ({
      ...prev,
      posts: {
        ...prev.posts,
        [draftType || "twitter"]: newPosts,
      },
    }));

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
            formData.append("socialAccountId", socialAccountId);

            const response = await fetch("/api/content/media/upload", {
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

      const finalPosts = [
        ...(((threadContent.posts as Record<string, ContentPost[]>)[
          draftType || "twitter"
        ] ?? []) as ContentPost[]),
      ];
      const finalMediaIds = optimisticMediaIds.map((id) => {
        const match = mediaIds.find((item) => item.tempId === id);
        return match && match.realId && !match.error ? match.realId : id;
      });

      finalPosts[postIndex] = {
        ...finalPosts[postIndex],
        media: {
          mediaIds: finalMediaIds,
          taggedUsers: post.media?.taggedUsers || {},
          descriptions: post.media?.descriptions || {},
        },
      };

      if (errorIds.length > 0) {
        toast.error(
          `${errorIds.length} out of ${files.length} media uploads failed.`
        );
      }

      const newThreadContent: Content = {
        ...threadContent,
        posts: {
          ...threadContent.posts,
          [draftType || "twitter"]: finalPosts,
        },
      };

      setThreadContent((prev) => ({
        ...prev,
        posts: {
          ...prev.posts,
          [draftType || "twitter"]: finalPosts,
        },
      }));

      updateContentHash(newThreadContent);
    } catch (error) {
      console.error("Error handling uploads:", error);
      toast.error("Some media files failed to upload");
    }
  };

  // ================== Media Management (Continued) ==================

  const handleRemoveMedia = async (postIndex: number, mediaIndex: number) => {
    if (threadContent.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    const newPosts = [
      ...(((threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];
    const post = newPosts[postIndex];

    if (!post.media || !post.media.mediaIds?.length) return;

    const mediaIdToRemove = post.media.mediaIds[mediaIndex];

    if (mediaIdToRemove.startsWith("temp-")) {
      // Remove temp ID (failed upload)
      const updatedMediaIds = post.media.mediaIds.filter(
        (_, i) => i !== mediaIndex
      );

      newPosts[postIndex] = {
        ...newPosts[postIndex],
        media: {
          ...post.media,
          mediaIds: updatedMediaIds,
        },
      };

      const newThreadContent: Content = {
        ...threadContent,
        posts: { ...threadContent.posts, [draftType || "twitter"]: newPosts },
      };

      setThreadContent((prev) => ({
        ...prev,
        posts: {
          ...prev.posts,
          [draftType || "twitter"]: newPosts,
        },
      }));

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
        const socialAccountId =
          threadContent.socialAccountId ||
          getCurrentSocialAccount?.()?.id ||
          "";
        if (!socialAccountId) {
          toast.error("No social account selected for media removal.");
          return;
        }
        const response = await fetch(
          `/api/content/media/upload?id=${mediaIdToRemove}&socialAccountId=${encodeURIComponent(socialAccountId)}`,
          {
            method: "DELETE",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to delete media from server");
        }

        // Remove from IndexedDB
        await removeMediaFile(mediaIdToRemove);

        // Update post
        const updatedMediaIds = post.media.mediaIds.filter(
          (_, i) => i !== mediaIndex
        );

        const { [mediaIdToRemove]: _, ...remainingTaggedUsers } =
          post.media.taggedUsers || {};
        const { [mediaIdToRemove]: __, ...remainingDescriptions } =
          post.media.descriptions || {};

        newPosts[postIndex] = {
          ...newPosts[postIndex],
          media: {
            mediaIds: updatedMediaIds,
            taggedUsers: remainingTaggedUsers,
            descriptions: remainingDescriptions,
          },
        };

        const newThreadContent: Content = {
          ...threadContent,
          posts: { ...threadContent.posts, [draftType || "twitter"]: newPosts },
        };

        setThreadContent((prev) => ({
          ...prev,
          posts: {
            ...prev.posts,
            [draftType || "twitter"]: newPosts,
          },
        }));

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

  const handleRetryUpload = async (postIndex: number, mediaIndex: number) => {
    const mediaId = (
      ((threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]
    )[postIndex].media?.mediaIds?.[mediaIndex];
    if (!mediaId || !mediaId.startsWith("temp-")) return;

    // Get the correct socialAccountId for upload
    const socialAccountId =
      threadContent.socialAccountId || getCurrentSocialAccount?.()?.id || "";
    if (!socialAccountId) {
      toast.error("No social account selected for media upload.");
      return;
    }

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
        formData.append("socialAccountId", socialAccountId);

        const response = await fetch("/api/content/media/upload", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          throw new Error("Failed to upload media");
        }

        const data = await response.json();
        await storeMediaFile(data.id, files[0]);

        // Update with real ID
        const newPosts = [
          ...(((threadContent.posts as Record<string, ContentPost[]>)[
            draftType || "twitter"
          ] ?? []) as ContentPost[]),
        ];
        const currentMediaIds = newPosts[postIndex].media?.mediaIds || [];
        const newMediaIds = [...currentMediaIds];
        newMediaIds[mediaIndex] = data.id;

        newPosts[postIndex] = {
          ...newPosts[postIndex],
          media: {
            ...newPosts[postIndex].media!,
            mediaIds: newMediaIds,
          },
        };

        setMediaUploadStatus((prev) => {
          const newStatus = { ...prev };
          delete newStatus[mediaId];
          return newStatus;
        });

        const newThreadContent: Content = {
          ...threadContent,
          posts: {
            ...threadContent.posts,
            [draftType || "twitter"]: newPosts,
          },
        };

        setThreadContent((prev) => ({
          ...prev,
          posts: {
            ...prev.posts,
            [draftType || "twitter"]: newPosts,
          },
        }));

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
    if (threadContent.status === "pending_approval") {
      return;
    }

    const newPosts = [
      ...(((threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];

    // Update current post with content before cursor
    newPosts[index] = {
      ...newPosts[index],
      content: beforeCursor,
    };

    // Create new post with content after cursor
    const newPostId = `post-${uuidv4()}`;
    const newPost: ContentPost = {
      id: newPostId,
      content: afterCursor,
      media: { mediaIds: [] },
      position: index + 1,
    };

    newPosts.splice(index + 1, 0, newPost);

    // Update positions for all posts after the split
    for (let i = index + 1; i < newPosts.length; i++) {
      newPosts[i] = {
        ...newPosts[i],
        position: i,
      };
    }

    const newThreadContent: Content = {
      ...threadContent,
      posts: { ...threadContent.posts, [draftType || "twitter"]: newPosts },
    };

    setThreadContent((prev) => ({
      ...prev,
      posts: {
        ...prev.posts,
        [draftType || "twitter"]: newPosts,
      },
    }));

    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: true,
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
        const contentLength = (
          ((threadContent.posts as Record<string, ContentPost[]>)[
            draftType || "twitter"
          ] ?? []) as ContentPost[]
        )[index - 1].content.length;
        prevTextarea.setSelectionRange(contentLength, contentLength);
        setCurrentlyEditedPost(index - 1);
      }
    }
  };

  const handleNavigateDown = (index: number) => {
    if (
      index <
      (
        ((threadContent.posts as Record<string, ContentPost[]>)[
          draftType || "twitter"
        ] ?? []) as ContentPost[]
      ).length -
        1
    ) {
      const nextTextarea = textareaRefs.current[index + 1];
      if (nextTextarea) {
        nextTextarea.focus();
        nextTextarea.setSelectionRange(0, 0);
        setCurrentlyEditedPost(index + 1);
      }
    }
  };

  const handleMergeWithPrevious = async (index: number) => {
    if (index === 0 || threadContent.status === "pending_approval") {
      return;
    }

    const newPosts = [
      ...(((threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];
    const previousContent = newPosts[index - 1].content;
    const currentContent = newPosts[index].content;

    // Merge content
    newPosts[index - 1] = {
      ...newPosts[index - 1],
      content: previousContent + currentContent,
    };

    // Remove current post
    newPosts.splice(index, 1);

    // Update positions
    for (let i = index - 1; i < newPosts.length; i++) {
      newPosts[i] = {
        ...newPosts[i],
        position: i,
      };
    }

    const newThreadContent: Content = {
      ...threadContent,
      posts: { ...threadContent.posts, [draftType || "twitter"]: newPosts },
    };

    setThreadContent((prev) => ({
      ...prev,
      posts: {
        ...prev.posts,
        [draftType || "twitter"]: newPosts,
      },
    }));

    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: true,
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
        setCurrentlyEditedPost(index - 1);
      }
    }, 0);
  };

  // ================== Media Metadata Management ==================

  const handleUpdateTaggedUsers = async (
    mediaId: string,
    users: TaggedUser[]
  ) => {
    const newPosts = [
      ...(((threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];
    const postIndex = currentlyEditedPost;

    newPosts[postIndex] = {
      ...newPosts[postIndex],
      media: {
        mediaIds: newPosts[postIndex].media?.mediaIds || [],
        taggedUsers: {
          ...(newPosts[postIndex].media?.taggedUsers || {}),
          [mediaId]: users,
        },
        descriptions: newPosts[postIndex].media?.descriptions || {},
      },
    };

    const newThreadContent: Content = {
      ...threadContent,
      posts: { ...threadContent.posts, [draftType || "twitter"]: newPosts },
    };

    setThreadContent((prev) => ({
      ...prev,
      posts: {
        ...prev.posts,
        [draftType || "twitter"]: newPosts,
      },
    }));

    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: true,
    }));
  };

  const handleUpdateDescriptions = async (descriptions: {
    [mediaId: string]: string;
  }) => {
    const newPosts = [
      ...(((threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];
    const postIndex = currentlyEditedPost;

    newPosts[postIndex] = {
      ...newPosts[postIndex],
      media: {
        mediaIds: newPosts[postIndex].media?.mediaIds || [],
        taggedUsers: newPosts[postIndex].media?.taggedUsers || {},
        descriptions: {
          ...(newPosts[postIndex].media?.descriptions || {}),
          ...descriptions,
        },
      },
    };

    const newThreadContent: Content = {
      ...threadContent,
      posts: { ...threadContent.posts, [draftType || "twitter"]: newPosts },
    };

    setThreadContent((prev) => ({
      ...prev,
      posts: {
        ...prev.posts,
        [draftType || "twitter"]: newPosts,
      },
    }));

    updateContentHash(newThreadContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: true,
    }));
  };

  // ================== Publishing Actions ==================

  const handleSchedulePost = async (
    scheduledDate: Date,
    metadata?: {
      staggerSettings?: any;
      autoRTSettings?: any;
      crossPostingSettings?: any;
    }
  ) => {
    if (!validatePosts()) return;

    try {
      // Get current social account
      const currentSocialAccount = getCurrentSocialAccount?.();
      if (!currentSocialAccount) {
        throw new Error(
          "No social account selected. Please connect a social account."
        );
      }

      // Prepare the content for scheduling
      const contentToSchedule: Content = {
        ...threadContent,
        scheduledFor: scheduledDate,
        status: "scheduled",
        metadata: {
          ...threadContent.metadata,
          ...metadata, // Include any metadata from scheduler (stagger settings, etc.)
        },
      };

      // Call the new Twitter schedule API
      const scheduleResponse = await fetch("/api/schedule/twitter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contentToSchedule),
      });

      if (!scheduleResponse.ok) {
        const errorData = await scheduleResponse.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to schedule post");
      }

      const result = await scheduleResponse.json();
      console.log("Successfully scheduled:", result);

      // Update local content with scheduled status
      const scheduledThread: Content = {
        ...contentToSchedule,
        status: "scheduled",
        scheduledFor: scheduledDate,
      };

      // Save to local storage
      await saveDraft(scheduledThread, true);
      markContentAsSaved(scheduledThread);

      // Show success message
      const postType =
        (
          (threadContent.posts as Record<string, ContentPost[]>)[
            draftType || "twitter"
          ] ?? []
        ).length > 1
          ? "thread"
          : "post";
      toast.success(
        `${postType} scheduled successfully for ${format(scheduledDate, "MMM d, h:mm a")}`
      );

      // Close scheduler and navigate
      setShowScheduler(false);
      hideEditor();
      setActiveTab("scheduled");
      refreshSidebar();
    } catch (error) {
      console.error("Error scheduling post:", error);

      // Show specific error message
      let errorMessage = "Failed to schedule post. Please try again.";
      if (error instanceof Error) {
        if (error.message.includes("permission")) {
          errorMessage =
            "You don't have permission to schedule content for this team.";
        } else if (error.message.includes("social account")) {
          errorMessage = "Please connect a Twitter account to schedule posts.";
        } else if (error.message.includes("authentication")) {
          errorMessage = "Please log in again to schedule posts.";
        } else {
          errorMessage = error.message;
        }
      }

      toast.error(errorMessage);
    }
  };

  const handleConfirmPublish = async () => {
    setShowPublishConfirmation(false);
    setPublishingStatus("publishing");
    setPublishingError(null);

    try {
      // Prepare the content in the new unified format
      const contentToPublish: Content = {
        ...threadContent,
        teamId: selectedTeamId || threadContent.teamId,
        // Ensure we have a valid social account ID
        socialAccountId:
          threadContent.socialAccountId ||
          getCurrentSocialAccount?.()?.id ||
          "",
      };

      // Prepare media content for each post
      const mediaContent: { [postId: string]: string[] } = {};

      const publishPosts: ContentPost[] =
        (contentToPublish.posts as Record<string, ContentPost[]>)[
          draftType || "twitter"
        ] ?? [];
      for (const post of publishPosts) {
        if (post.media?.mediaIds && post.media.mediaIds.length > 0) {
          try {
            const mediaData = await Promise.all(
              post.media.mediaIds.map(async (mediaId: string) => {
                const mediaFile = await getMediaFile(mediaId);
                return mediaFile || "";
              })
            );
            // Filter out empty strings (failed loads)
            const validMediaData = mediaData.filter((data) => data.length > 0);
            if (validMediaData.length > 0) {
              mediaContent[post.id] = validMediaData;
            }
          } catch (error) {
            console.error("Error loading media for post:", post.id, error);
            // Continue without media for this post
          }
        }
      }

      // Post to Twitter API with the new content structure
      const response = await fetch("/api/publish/twitter/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: contentToPublish,
          mediaContent:
            Object.keys(mediaContent).length > 0 ? mediaContent : undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || "Failed to post to Twitter/X. Please try again."
        );
      }

      const result = await response.json();
      console.log("Published successfully:", result);

      // Update local storage with published status
      const publishedThread: Content = {
        ...contentToPublish,
        status: "published",
      };

      await saveDraft(publishedThread, true);

      markContentAsSaved(publishedThread);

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

  const handleRepurpose = async () => {
    const newThreadId = `thread-${uuidv4()}`;
    const threadTeamId = threadContent.teamId || selectedTeamId || undefined;
    const repurposePosts: ContentPost[] =
      (threadContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? [];
    const repurposedPosts = repurposePosts.map(
      (post: ContentPost, index: number) => ({
        ...post,
        position: index,
      })
    );
    const repurposedThread: Content = {
      id: newThreadId,
      socialAccountId: "",
      posts: { [draftType || "twitter"]: repurposedPosts },
      status: "draft",
      teamId: threadTeamId,
      scheduledFor: undefined,
      requiresApproval: false,
      tags: [],
      checklist: [],
      slotId: undefined,
      campaignId: undefined,
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await saveDraft(repurposedThread, true);
    hideEditor();
    setActiveTab("drafts");
    refreshSidebar();
  };

  // ================== Render Helpers ==================

  // DEBUG: Log threadContent and posts before rendering
  const postsRaw = (threadContent.posts as Record<string, ContentPost[]>)[
    draftType || "twitter"
  ];
  const posts: ContentPost[] = Array.isArray(postsRaw) ? postsRaw : [];
  console.log(
    "[Editor] Rendering posts:",
    posts,
    "threadContent.posts:",
    threadContent.posts,
    "draftType:",
    draftType
  );

  const postsWithUniqueIds = posts.map((post: ContentPost, index: number) => ({
    ...post,
    id: post.id || `${uuidv4()}-${index}`,
  }));
  const isContentEmpty = posts.every(
    (post: ContentPost) =>
      !post.content.trim() &&
      (!post.media?.mediaIds || post.media.mediaIds.length === 0)
  );
  const isMultiPost = posts.length > 1;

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
      <Image
        src={profileImageUrl}
        alt={displayName}
        width={48}
        height={48}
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

  const [contextMenu, setContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    postIndex: number;
    buttonEl?: HTMLButtonElement | null;
    type: string;
  } | null>(null);
  const sparklesButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Hide context menu on outside click or Escape
  useEffect(() => {
    if (!contextMenu?.visible) return;
    const handleClick = (e: MouseEvent) => {
      // If click is outside the menu and sparkles button, close
      const menu = document.getElementById("editor-context-menu");
      const sparklesBtn = sparklesButtonRefs.current[contextMenu.postIndex];
      if (
        menu &&
        !menu.contains(e.target as Node) &&
        (!sparklesBtn || !sparklesBtn.contains(e.target as Node))
      ) {
        setContextMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [contextMenu]);

  // Update context menu position on scroll/resize
  useEffect(() => {
    if (!contextMenu?.visible || !contextMenu.buttonEl) return;
    const updatePosition = () => {
      const rect = contextMenu.buttonEl!.getBoundingClientRect();
      setContextMenu((prev) =>
        prev && prev.visible
          ? {
              ...prev,
              x: rect.left + window.scrollX,
              y: rect.bottom + window.scrollY,
            }
          : prev
      );
    };
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [contextMenu]);

  // MenuOption component
  const MenuOption = ({
    icon,
    label,
    onClick,
    danger = false,
  }: {
    icon: React.ReactNode;
    label: string;
    onClick?: () => void;
    danger?: boolean;
  }) => (
    <button
      className={cn(
        "flex items-center gap-2 w-full px-4 py-2 hover:bg-gray-800 text-left text-sm transition-colors",
        danger ? "text-red-400 hover:bg-red-900/30" : ""
      )}
      onClick={onClick}
      tabIndex={0}
      type="button"
    >
      <span className="text-lg w-5 flex-shrink-0">{icon}</span>
      <span>{label}</span>
    </button>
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
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => {
                    console.log("🔍 Close button clicked, hiding editor");
                    hideEditor();
                  }}
                  className="p-2 hover:bg-gray-800 rounded-full transition-colors duration-200"
                  aria-label="Close editor"
                >
                  <X
                    size={20}
                    className="text-gray-400 hover:text-red-500 transition-colors duration-200"
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Close draft</TooltipContent>
            </Tooltip>
          </TooltipProvider>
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
                  // Add a blue outline border for visibility
                  "outline outline-1 outline-blue-400",
                  (!isValidAndAuthorized || threadContent.requiresApproval) &&
                    "opacity-50 cursor-not-allowed hover:bg-transparent"
                )}
                onClick={() =>
                  isValidAndAuthorized &&
                  !threadContent.requiresApproval &&
                  setShowScheduler(true)
                }
                disabled={
                  !isValidAndAuthorized || threadContent.requiresApproval
                }
                title={
                  threadContent.requiresApproval
                    ? "This draft requires approval and cannot be scheduled."
                    : !isValidToPublish
                      ? "Post content exceeds character limit"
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
                  (!isValidAndAuthorized || threadContent.requiresApproval) &&
                    "opacity-50 cursor-not-allowed hover:bg-blue-500"
                )}
                disabled={
                  !isValidAndAuthorized || threadContent.requiresApproval
                }
                title={
                  threadContent.requiresApproval
                    ? "This draft requires approval and cannot be published."
                    : !isValidToPublish
                      ? "Post content exceeds character limit"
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

              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      className="transition-all duration-200 p-1.5 sm:p-2 rounded-full"
                      onClick={toggleComments}
                      aria-label="Toggle comments"
                    >
                      <MessageCircle
                        size={16}
                        className="sm:w-[18px] sm:h-[18px]"
                      />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Comments</TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      className="transition-all duration-200 p-1.5 sm:p-2 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white"
                      onClick={() => setShowShareModal(true)}
                      aria-label="Share draft"
                    >
                      <svg
                        className="w-4 h-4 sm:w-[18px] sm:h-[18px]"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
                      </svg>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Share draft</TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      className="transition-all duration-200 p-1.5 sm:p-2 hover:bg-gray-800 rounded-full"
                      onClick={toggleMetadataTab}
                      aria-label="Show metadata"
                    >
                      <Info size={16} className="sm:w-[18px] sm:h-[18px]" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Show metadata</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </>
          )}

          {activeTab === "scheduled" && (
            <button
              onClick={() => setShowPublishConfirmation(true)}
              className={cn(
                "px-3 sm:px-4 py-1.5 bg-blue-500 text-white rounded-full",
                "hover:bg-blue-600 flex items-center gap-1 sm:gap-2 text-sm sm:text-base",
                (!isValidAndAuthorized || threadContent.requiresApproval) &&
                  "opacity-50 cursor-not-allowed hover:bg-blue-500"
              )}
              disabled={!isValidAndAuthorized || threadContent.requiresApproval}
              title={
                threadContent.requiresApproval
                  ? "This draft requires approval and cannot be published."
                  : !isValidToPublish
                    ? "Post content exceeds character limit"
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

      {/* Post Content */}
      <div className="bg-gray-900 rounded-lg">
        {postsWithUniqueIds.map((post, index) => (
          <div
            key={post.id}
            className={`relative p-2 sm:p-4 ${
              threadContent.status === "pending_approval" ? "opacity-80" : ""
            }`}
          >
            {/* Thread line - only show if more than one post */}
            {isMultiPost &&
              index <
                (
                  ((threadContent.posts as Record<string, ContentPost[]>)[
                    draftType || "twitter"
                  ] ?? []) as ContentPost[]
                ).length -
                  1 && (
                <div
                  className="absolute left-8 sm:left-10 w-0.5 bg-gray-800"
                  style={{
                    top: "4rem",
                    bottom: "-1rem",
                  }}
                />
              )}

            <div className="flex gap-2 sm:gap-3">
              {/* Only render avatar in left column if not LinkedIn */}
              {currentPlatform !== "linkedIn" && (
                <div className="flex-shrink-0">{getTeamAwareAvatar()}</div>
              )}

              <div className="flex-1 min-w-0">
                {/* User info header - shows team creator's info when team is selected */}
                <div className="flex items-start sm:items-center justify-between">
                  {/* Switch author section based on platform */}
                  {currentPlatform === "linkedIn" ? (
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        {/* Avatar is only rendered here for LinkedIn */}
                        <div className="flex-shrink-0">
                          {getTeamAwareAvatar()}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-base text-black dark:text-white">
                            {displayName}
                          </span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {displayName}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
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
                  )}
                  {/* 3-dot menu button REMOVED from here */}
                </div>

                {/* Submission status */}
                {threadContent.status === "pending_approval" && (
                  <div className="mt-1 px-2 py-0.5 bg-yellow-900/30 text-yellow-500 text-xs rounded-full inline-block">
                    Pending Approval
                  </div>
                )}

                {/* Mention input: Render correct input box based on currentPlatform */}
                {currentPlatform === "twitter" && (
                  <TwitterInputBox
                    value={post.content}
                    onFocus={() => setCurrentlyEditedPost(index)}
                    onChange={(value) => {
                      if (activeTab === "drafts") {
                        handlePostChange(index, value);
                      }
                    }}
                    placeholder={
                      index === 0 ? "What's happening?" : "Add to thread..."
                    }
                    className={`text-white text-sm sm:text-base min-h-[60px] mt-2 w-full ${
                      threadContent.status === "pending_approval"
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
                )}
                {currentPlatform === "linkedIn" &&
                  (console.log(
                    "[DEBUG] Rendering LinkedInInputBox for post",
                    post
                  ),
                  (
                    <LinkedInInputBox
                      value={post.content}
                      onFocus={() => setCurrentlyEditedPost(index)}
                      onChange={(value) => {
                        if (activeTab === "drafts") {
                          handlePostChange(index, value);
                        }
                      }}
                      placeholder={
                        index === 0
                          ? "Write a LinkedIn post..."
                          : "Add to thread..."
                      }
                      className={`text-white text-sm sm:text-base min-h-[60px] mt-2 w-full ${
                        threadContent.status === "pending_approval"
                          ? "cursor-not-allowed"
                          : ""
                      }`}
                      readOnly={activeTab !== "drafts"}
                      ref={(el) => {
                        setTextAreaRef(el, index);
                        if (el) {
                          adjustTextareaHeight(el);
                        }
                      }}
                    />
                  ))}
                {currentPlatform === "tiktok" && (
                  <TiktokInputBox
                    value={post.content}
                    onFocus={() => setCurrentlyEditedPost(index)}
                    onChange={(value) => {
                      if (activeTab === "drafts") {
                        handlePostChange(index, value);
                      }
                    }}
                    placeholder={
                      index === 0
                        ? "Write a TikTok caption..."
                        : "Add to thread..."
                    }
                    className={`text-white text-sm sm:text-base min-h-[60px] mt-2 w-full ${
                      threadContent.status === "pending_approval"
                        ? "cursor-not-allowed"
                        : ""
                    }`}
                    readOnly={activeTab !== "drafts"}
                    ref={(el) => {
                      setTextAreaRef(el, index);
                      if (el) {
                        adjustTextareaHeight(el);
                      }
                    }}
                  />
                )}

                {/* Media Preview */}
                {post.media?.mediaIds &&
                  Array.isArray(post.media.mediaIds) &&
                  post.media.mediaIds.length > 0 && (
                    <div className="mt-2 w-full">
                      <MediaPreview
                        mediaIds={post.media.mediaIds}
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
                        taggedUsers={post.media.taggedUsers || {}}
                        descriptions={post.media.descriptions || {}}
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
                      currentlyEditedPost === index
                        ? "flex justify-end items-center gap-1 sm:gap-3"
                        : "hidden"
                    }
                  >
                    <ThreadPosition
                      position={index + 1}
                      totalTweets={
                        (
                          (
                            threadContent.posts as Record<string, ContentPost[]>
                          )[draftType || "twitter"] ?? []
                        ).length
                      }
                    />
                    <CharacterCount
                      content={post.content}
                      isVerified={teamAwareVerifiedType !== null}
                    />
                    <MediaUpload
                      onUpload={(files) => handleMediaUpload(index, files)}
                      maxFiles={4 - (post.media?.mediaIds?.length || 0)}
                      disabled={activeTab !== "drafts"}
                    />

                    {activeTab === "drafts" && (
                      <div
                        className={
                          currentlyEditedPost === index ? "" : "hidden"
                        }
                      >
                        <AddTweetButton
                          onClick={() => addPostToThread(index)}
                        />
                      </div>
                    )}
                    {/* Sparkles AI button and menu (restored) */}
                    <button
                      ref={(el) => {
                        sparklesButtonRefs.current[index] = el;
                      }}
                      onClick={(e) => {
                        const rect = (
                          e.currentTarget as HTMLElement
                        ).getBoundingClientRect();
                        setContextMenu({
                          visible: true,
                          x: rect.left + window.scrollX,
                          y: rect.bottom + window.scrollY,
                          postIndex: index,
                          buttonEl: e.currentTarget as HTMLButtonElement,
                          type: "ai", // distinguish menu type
                        });
                      }}
                      type="button"
                    >
                      <Sparkles className="w-4 h-4 text-purple-400" />
                    </button>
                    {/* 3-dot menu button MOVED TO END OF ROW */}
                    {(posts.length > 1 || index === 0) &&
                      activeTab === "drafts" && (
                        <button
                          onClick={(e) => {
                            const rect = (
                              e.currentTarget as HTMLElement
                            ).getBoundingClientRect();
                            setContextMenu({
                              visible: true,
                              x: rect.left + window.scrollX,
                              y: rect.bottom + window.scrollY,
                              postIndex: index,
                              buttonEl: e.currentTarget as HTMLButtonElement,
                              type: "post", // distinguish menu type
                            });
                          }}
                          className="p-1.5 sm:p-2 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white"
                          aria-label="Show post options"
                          type="button"
                        >
                          <MoreVertical className="w-4 h-4 sm:w-5 sm:h-5" />
                        </button>
                      )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom controls */}
      <div className="flex flex-col sm:flex-row justify-between items-center mt-6 gap-3 sm:gap-0">
        {/* Remove Preview and Save as Draft buttons here */}
        {/* (No buttons here now) */}
      </div>

      {/* Writing Prompt for empty drafts */}
      {isContentEmpty && activeTab === "drafts" && showBasePrompt && (
        <div className="mt-6">
          <WritingPromptBase onCloseClick={() => setShowBasePrompt(false)} />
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

      {/* Scheduler Modal */}
      <SchedulePickerModal
        isOpen={showScheduler}
        onClose={() => setShowScheduler(false)}
        onSchedule={handleSchedulePost}
        teamId={selectedTeamId || currentTeamId || undefined}
        socialAccountId={
          threadContent.socialAccountId || getCurrentSocialAccount?.()?.id
        }
        currentDraft={threadContent}
        saveContent={saveDraft}
      />

      {/* Publish Confirmation Modal */}
      <PublishConfirmationModal
        isOpen={showPublishConfirmation}
        onClose={() => setShowPublishConfirmation(false)}
        onConfirm={handleConfirmPublish}
        content={threadContent}
        isLoading={publishingStatus === "publishing"}
        hasExtendedCharacters={getCurrentSubscriptionType() !== "None"}
        platform={draftType || "twitter"}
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
        isThread={isMultiPost}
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
        characterCount={posts.reduce(
          (total: number, post: ContentPost) => total + post.content.length,
          0
        )}
      />

      {/* Share Draft Modal */}
      <SharedDraftModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        draftId={threadContent.id}
      />

      {/* Context Menu */}
      {contextMenu?.visible &&
        typeof window !== "undefined" &&
        createPortal(
          <div
            id="editor-context-menu"
            style={{
              position: "absolute",
              top: contextMenu.y,
              left: contextMenu.x,
              zIndex: 1000,
              minWidth: 210,
              background: "#23272f",
              borderRadius: 10,
              boxShadow: "0 4px 16px rgba(0,0,0,0.32)",
              padding: "4px 0",
              color: "#fff",
              fontSize: "14px",
              border: "1px solid #23272f",
              maxHeight: 180,
              overflowY: "auto",
            }}
            className="shadow-lg"
            tabIndex={-1}
          >
            {contextMenu.type === "ai" ? (
              <>
                <MenuOption icon={<span>✔️</span>} label="Fix grammar" />
                <MenuOption icon={<span>🖊️</span>} label="Improve writing" />
                <MenuOption icon={<span>🔥</span>} label="Make it punchier" />
                <MenuOption icon={<span>↔️</span>} label="Condense" />
                <MenuOption
                  icon={<span>🔀</span>}
                  label="Rephrase / Mix it up"
                />
                <MenuOption icon={<span>💡</span>} label="Expand & Elaborate" />
                <MenuOption
                  icon={<span>📏</span>}
                  label="Improve structure & spacing"
                />
                <MenuOption
                  icon={<span>😊</span>}
                  label="Rewrite in a positive tone"
                />
                <MenuOption
                  icon={<span>🧵</span>}
                  label="Rewrite as thread start"
                />
                <MenuOption icon={<span>😀</span>} label="Add emoji" />
                <MenuOption
                  icon={<span>📢</span>}
                  label="Rewrite as announcement"
                />
              </>
            ) : (
              <>
                <MenuOption
                  icon={<span>✔️</span>}
                  label="Add poll"
                  onClick={() => {
                    // TODO: Add poll logic here
                    setContextMenu(null);
                  }}
                />
                <MenuOption
                  icon={<Trash2 className="w-4 h-4" />}
                  label="Delete post"
                  danger
                  onClick={() => {
                    handleDeletePost(contextMenu.postIndex);
                    setContextMenu(null);
                  }}
                />
              </>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
