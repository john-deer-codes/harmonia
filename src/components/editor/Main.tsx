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
import {
  Content,
  ContentPost,
  TWITTER_CHARACTER_EXTENDED_LIMIT,
  TWITTER_CHARACTER_STANDARD_LIMIT,
  TIKTOK_CHARACTER_STANDARD_LIMIT,
  LINKEDIN_CHARACTER_STANDARD_LIMIT,
  TaggedUser,
  ContentMetadata,
  getPlatformMediaLimits,
  isValidTiktokMedia,
  TIKTOK_IMAGE_LIMIT,
  TIKTOK_VIDEO_LIMIT,
} from "@/types/drafts";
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
  RefreshCw, // <-- Add this import
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { useUserAccount } from "./context/account";
import CharacterCount, { AddTweetButton, ThreadPosition } from "./extras";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import {
  getMediaFile,
  removeMediaFile,
  storeMediaFile,
  getMediaType,
} from "../../lib/storage/mediaLocalStorage";
import { cn } from "@/lib/utils";
import PublishingModal from "./PublishingModal";
import TwitterInputBox from "./TwitterInputBox";
import LinkedInInputBox, {
  enforceLinkedInMediaRules,
} from "./LinkedInInputBox";
import TiktokInputBox from "./TiktokInputBox";
import SubmissionModal from "@/app/content/editor/SubmissionModal";
import VerificationBadge, { BadgeVariant } from "./VerificationBadge";
import { WritingPromptBase } from "../WritingPrompt/WritingPromptBase";
import { SyncStatus } from "../ui/SyncStatus";
import { createHash } from "crypto";
import toast from "react-hot-toast";
import { format } from "date-fns";
import ConnectTwitterModal from "@/components/auth/ConnectTwitterModal";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { createPortal } from "react-dom";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "../ui/tooltip";
import AIRewriteModal from "./AIRewriteModal";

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

const PLATFORM_CHARACTER_LIMITS: Record<
  string,
  { standard: number; extended?: number }
> = {
  twitter: {
    standard: TWITTER_CHARACTER_STANDARD_LIMIT,
    extended: TWITTER_CHARACTER_EXTENDED_LIMIT,
  },
  tiktok: { standard: TIKTOK_CHARACTER_STANDARD_LIMIT },
  linkedIn: { standard: LINKEDIN_CHARACTER_STANDARD_LIMIT },
  instagram: { standard: 2200 },
  facebook: { standard: 63206 },
  youtube: { standard: 5000 },
  bluesky: { standard: 300 },
  mastodon: { standard: 500 },
  threads: { standard: 500 },
};

// Accept any string or null for draftType
interface UnifiedPostComposerProps {
  draftId: string | null;
  draftType: string | null;
}

// Add a type guard for mediaCount
function hasMediaCount(obj: any): obj is { mediaCount: number } {
  return obj && typeof obj.mediaCount === "number";
}

// Add a type guard for TikTok media limits
function isTiktokMediaLimits(
  obj: any
): obj is { imageCount: number; videoCount: number } {
  return (
    obj &&
    typeof obj.imageCount === "number" &&
    typeof obj.videoCount === "number"
  );
}

// Add a helper to get media types for TikTok
async function getTiktokMediaTypes(
  mediaIds: string[]
): Promise<{ images: number; videos: number }> {
  let images = 0;
  let videos = 0;
  for (const id of mediaIds) {
    // getMediaFile returns base64, but we want the type, so fetch from IndexedDB directly
    // We'll need to expose a getMediaMetaById in indexedDB.ts for this
    // For now, fallback: if id starts with 'temp-', skip (not uploaded yet)
    if (id.startsWith("temp-")) continue;
    try {
      // @ts-ignore: getMediaMetaById is not yet exported
      const meta = await window.mediaStorage?.db?.mediaFiles.get(id);
      if (meta && typeof meta.type === "string") {
        if (meta.type.startsWith("image/")) images++;
        else if (meta.type.startsWith("video/")) videos++;
      }
    } catch {}
  }
  return { images, videos };
}

// Generic media enforcement for platforms with special rules
async function enforcePlatformMediaRules(
  platform: string,
  currentMedia: string[],
  newFiles: File[]
): Promise<{ valid: boolean; error?: string }> {
  if (platform === "linkedIn") {
    const valid = await enforceLinkedInMediaRules(currentMedia, newFiles);
    if (!valid) {
      return {
        valid: false,
        error: `LinkedIn allows either 1 video (no images) or up to 9 images (no videos) per post.`,
      };
    }
    return { valid: true };
  }
  if (platform === "tiktok") {
    // Fetch types for all current media
    const existingTypes: { type: string }[] = [];
    for (const id of currentMedia) {
      if (id.startsWith("temp-")) continue;
      const type = await getMediaType(id);
      if (type) existingTypes.push({ type });
    }
    const allTypes = [
      ...existingTypes,
      ...newFiles.map((f) => ({ type: f.type })),
    ];
    if (!isValidTiktokMedia(allTypes)) {
      return {
        valid: false,
        error: `TikTok allows either 1 video (no images) or up to 35 images (no videos) per post.`,
      };
    }
    const imagesCount = allTypes.filter((f) =>
      f.type.startsWith("image/")
    ).length;
    if (imagesCount > TIKTOK_IMAGE_LIMIT) {
      return {
        valid: false,
        error: `TikTok allows up to ${TIKTOK_IMAGE_LIMIT} images per post. You tried to add too many images.`,
      };
    }
    return { valid: true };
  }
  return { valid: true };
}

const PlayGround = forwardRef<
  {
    getCurrentContent: () => Content;
    updateContent: (newContent: Content) => void;
  },
  UnifiedPostComposerProps
>(({ draftId, draftType }, ref) => {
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
    refreshCounter,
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
    isTeamAdmin = () => false,
    getCurrentSubscriptionType = () => "None",
  } = useUserAccount();

  // Get the current team's social account provider to determine default platform
  const getCurrentTeamProvider = useCallback(() => {
    if (!selectedTeamId) return "twitter"; // fallback to twitter if no team selected

    if (socialAccountTeamMemberships) {
      for (const membership of socialAccountTeamMemberships) {
        const team = membership.teams.find((t) => t.id === selectedTeamId);
        if (team) {
          // Map provider to platform ID (handle case variations)
          const provider = membership.socialAccount.provider.toLowerCase();
          let result = "twitter"; // default fallback

          if (provider === "twitter") {
            result = "twitter";
          } else if (provider === "linkedin") {
            result = "linkedIn";
          } else if (provider === "tiktok") {
            result = "tiktok";
          }

          return result;
        }
      }
    }

    return "twitter"; // fallback to twitter if no social account found
  }, [selectedTeamId, socialAccountTeamMemberships]);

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
  const [editedContent, setEditedContent] = useState<Content>({
    id: "",
    socialAccountId: "",
    posts: {
      twitter: [],
      linkedIn: [],
      tiktok: [],
    }, // <-- Default all platforms to empty arrays
    status: "draft",
    teamId: selectedTeamId || undefined,
    scheduledFor: undefined,
    requiresApproval: false,
    tags: [],
    checklist: [],
    slotId: undefined,
    campaignId: undefined,
    metadata: {} as ContentMetadata,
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
  const [aiModalHeight, setAiModalHeight] = useState(0);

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

  const getPlatformCharacterLimit = useCallback(() => {
    const platform = draftType || currentPlatform || "twitter";
    const limits =
      PLATFORM_CHARACTER_LIMITS[platform] ||
      PLATFORM_CHARACTER_LIMITS["twitter"];
    // Only Twitter supports "extended" (Blue) limit
    if (platform === "twitter") {
      const subscriptionType = getCurrentSubscriptionType();
      const hasExtendedCharacters = subscriptionType !== "None";
      return hasExtendedCharacters && limits.extended
        ? limits.extended
        : limits.standard;
    }
    return limits.standard;
  }, [draftType, currentPlatform, getCurrentSubscriptionType]);

  const validatePostsLength = useCallback((): boolean => {
    const MAX_CHARS = getPlatformCharacterLimit();
    const posts: ContentPost[] =
      (editedContent.posts as Record<string, ContentPost[]>)[
        draftType || currentPlatform || "twitter"
      ] ?? [];
    return !posts.some((post: ContentPost) => post.content.length > MAX_CHARS);
  }, [
    editedContent.posts,
    draftType,
    currentPlatform,
    getPlatformCharacterLimit,
  ]);

  const validatePosts = useCallback((): boolean => {
    const MAX_CHARS = getPlatformCharacterLimit();
    const posts: ContentPost[] =
      (editedContent.posts as Record<string, ContentPost[]>)[
        draftType || currentPlatform || "twitter"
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
  }, [
    editedContent.posts,
    draftType,
    currentPlatform,
    getPlatformCharacterLimit,
  ]);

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
        ...editedContent,
        status: "draft",
        teamId: selectedTeamId || editedContent.teamId,
        updatedAt: new Date(),
      };
      await saveDraft(draftContent, true);
      markContentAsSaved(draftContent);
      refreshSidebar();
      const posts: ContentPost[] =
        (editedContent.posts as Record<string, ContentPost[]>)[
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
    editedContent,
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
    // console.log("🔍 Editor visibility/draft change:", {
    //   isVisible: editorState.isVisible,
    //   selectedDraftId: editorState.selectedDraftId,
    //   currentDraftId: draftId,
    // });

    // Reset content when editor is hidden
    if (!editorState.isVisible) {
      // console.log("🔍 Editor hidden, resetting content state");
      setEditedContent({
        id: "",
        socialAccountId: "",
        posts: {
          twitter: [],
          linkedIn: [],
          tiktok: [],
        }, // <-- Default all platforms to empty arrays
        status: "draft",
        teamId: selectedTeamId || undefined,
        scheduledFor: undefined,
        requiresApproval: false,
        tags: [],
        checklist: [],
        slotId: undefined,
        campaignId: undefined,
        metadata: {} as ContentMetadata,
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
      // console.log("🔍 Draft ID changed, resetting for new draft:", {
      //   from: draftId,
      //   to: editorState.selectedDraftId,
      // });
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

      // console.log("�� Initializing draft:", {
      //   draftId,
      //   editorVisible: editorState.isVisible,
      //   selectedDraftId: editorState.selectedDraftId,
      // });

      try {
        setIsLoading(true);
        const loadedDraft = await loadDraft();

        if (loadedDraft) {
          // console.log(
          //   "[DEBUG] Loaded draft in Main.tsx (init):",
          //   loadedDraft.posts
          // );
          // Defensive: ensure posts is always an object with a platform key
          if (!loadedDraft.posts || typeof loadedDraft.posts !== "object") {
            loadedDraft.posts = { twitter: [], linkedIn: [], tiktok: [] };
          } else {
            // Ensure all platforms are present
            loadedDraft.posts = {
              twitter: loadedDraft.posts.twitter || [],
              linkedIn: loadedDraft.posts.linkedIn || [],
              tiktok: loadedDraft.posts.tiktok || [],
            };
          }

          setEditedContent((prev) => ({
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
          // // No draft found, create a new one for this draftId
          // console.log(
          //   "🔍 No draft found, creating default content for:",
          //   draftId
          // );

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
              [draftType || getCurrentTeamProvider()]: [
                {
                  id: `post-${uuidv4()}`,
                  content: "",
                  media: { mediaIds: [] },
                  position: 0,
                },
              ],
              twitter:
                draftType === "twitter"
                  ? [
                      {
                        id: `post-${uuidv4()}`,
                        content: "",
                        media: { mediaIds: [] },
                        position: 0,
                      },
                    ]
                  : [],
              linkedIn:
                draftType === "linkedIn"
                  ? [
                      {
                        id: `post-${uuidv4()}`,
                        content: "",
                        media: { mediaIds: [] },
                        position: 0,
                      },
                    ]
                  : [],
              tiktok:
                draftType === "tiktok"
                  ? [
                      {
                        id: `post-${uuidv4()}`,
                        content: "",
                        media: { mediaIds: [] },
                        position: 0,
                      },
                    ]
                  : [],
            },
            status: "draft",
            teamId: selectedTeamId || undefined,
            scheduledFor: undefined,
            requiresApproval: false,
            tags: [],
            checklist: [],
            slotId: undefined,
            campaignId: undefined,
            metadata: {} as ContentMetadata,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          // console.log("🔍 Created default content:", defaultContent.id);
          setEditedContent(defaultContent);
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
            // console.log("🔍 Saved default content to storage");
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
    getCurrentTeamProvider,
  ]);

  // Adjust textarea heights when content changes
  useEffect(() => {
    adjustAllTextareas();
  }, [editedContent.posts, draftType]);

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

  // Handle content updates from external sources (like AI chat)
  useEffect(() => {
    const handleContentUpdate = async (event: Event) => {
      const customEvent = event as CustomEvent;
      const { draftId: updatedDraftId } = customEvent.detail;


      // Only update if it's for the currently open draft
      if (updatedDraftId === draftId) {
        try {
          const updatedContent = await loadDraft();
          if (updatedContent) {
            setEditedContent(updatedContent);
            updateContentHash(updatedContent);
            // Don't mark as user changes since this came from external source
          }
        } catch (error) {
          console.error(
            "Error refreshing content after external update:",
            error
          );
        }
      }
    };

    window.addEventListener("editorContentUpdated", handleContentUpdate);
    return () =>
      window.removeEventListener("editorContentUpdated", handleContentUpdate);
  }, [draftId, loadDraft, updateContentHash, currentPlatform]);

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
    const handleOpenShareModal = (event: Event) => {
      const customEvent = event as CustomEvent;
      const { draftId } = customEvent.detail || {};
      // Store the requested draft id. We will show the modal once the editor
      // has actually loaded this draft.
      if (typeof draftId === "string") {
        setRequestedShareDraftId(draftId);
      }
    };

    window.addEventListener("openShareModal", handleOpenShareModal);

    return () =>
      window.removeEventListener("openShareModal", handleOpenShareModal);
  }, []);

  // Open the Share modal once the requested draft is the one currently loaded
  useEffect(() => {
    if (requestedShareDraftId && requestedShareDraftId === editedContent.id) {
      setShowShareModal(true);
      setRequestedShareDraftId(null);
    }
  }, [requestedShareDraftId, editedContent.id]);

  // Auto-save functionality
  const autoSave = useCallback(async () => {
    // Don't auto-save if manual save is in progress or no changes made
    if (!contentState.hasUserMadeChanges || saveState.isProcessing) {
      // console.log("🔍 Auto-save skipped:", {
      //   hasUserMadeChanges: contentState.hasUserMadeChanges,
      //   isProcessing: saveState.isProcessing,
      // });
      return;
    }

    try {
      const threadTeamId = selectedTeamId || editedContent.teamId || undefined;

      const threadToSave: Content = {
        ...editedContent,
        teamId: threadTeamId,
      };

      // console.log("🔍 Auto-saving content:", {
      //   contentId: threadToSave.id,
      //   teamId: threadTeamId,
      //   // postsCount: threadToSave.posts.length, // Removed, not valid for ContentProvider
      // });

      await saveDraft(threadToSave, false);

      markContentAsSaved(threadToSave);

      // Trigger sidebar refresh after auto-save
      refreshSidebar();

      // console.log("🔍 Auto-save completed and sidebar refreshed");
    } catch (error) {
      console.error("Auto-save failed:", error);
    }
  }, [
    editedContent,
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
        (editedContent.posts as Record<string, ContentPost[]>)[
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
    editedContent.posts,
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

  const adjustTextareaHeight = (element: any) => {
    // Skip height adjustment for custom components like TwitterInputBox, TiktokInputBox
    // These components handle their own height internally
    if (!element || !element.tagName || element.tagName !== "TEXTAREA") {
      return;
    }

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

  // ================== Media Reference Counting ==================

  // Utility function to check if a media file is referenced in any platform posts
  const isMediaReferencedAcrossPlatforms = useCallback(
    (mediaId: string): boolean => {
      if (!editedContent.posts) return false;

      // Check all platforms for references to this media ID
      const platforms = Object.keys(editedContent.posts) as Array<
        keyof typeof editedContent.posts
      >;

      for (const platform of platforms) {
        const posts = editedContent.posts[platform];
        if (!Array.isArray(posts)) continue;

        for (const post of posts) {
          if (post.media?.mediaIds?.includes(mediaId)) {
            return true; // Found a reference
          }
        }
      }

      return false; // No references found
    },
    [editedContent.posts]
  );

  // Utility function to safely remove media references and delete if no longer referenced
  const safelyRemoveMediaReference = useCallback(
    async (mediaId: string) => {
      if (!mediaId || mediaId.startsWith("temp-")) return;

      try {
        // Check if this media is still referenced in other platforms
        const isStillReferenced = isMediaReferencedAcrossPlatforms(mediaId);

        if (!isStillReferenced) {
          // Only delete from storage if no references remain
          const socialAccountId =
            editedContent.socialAccountId ||
            getCurrentSocialAccount?.()?.id ||
            "";
          if (!socialAccountId) {
            console.error("No social account selected for media removal.");
            return;
          }

          // Remove from backend
          const response = await fetch(
            `/api/content/media/upload?id=${encodeURIComponent(mediaId)}&socialAccountId=${encodeURIComponent(socialAccountId)}`,
            {
              method: "DELETE",
            }
          );

          if (!response.ok) {
            throw new Error("Failed to delete media from server");
          }

          // Remove from IndexedDB
          await removeMediaFile(mediaId);

          console.log(
            `[Media] Deleted media file ${mediaId} - no references remaining`
          );
        } else {
          console.log(
            `[Media] Media file ${mediaId} still referenced elsewhere - not deleting`
          );
        }
      } catch (error) {
        console.error("Error in safelyRemoveMediaReference:", error);
        // Don't throw - this is a cleanup operation and shouldn't break the UI
      }
    },
    [
      editedContent.posts,
      editedContent.socialAccountId,
      getCurrentSocialAccount,
      removeMediaFile,
      isMediaReferencedAcrossPlatforms,
    ]
  );

  // ================== Content Management ==================

  const handlePostChange = async (index: number, newContent: string) => {
    // console.log("🔍 handlePostChange called:", {
    //   index,
    //   newContent: newContent.substring(0, 20),
    // });

    if (activeTab !== "drafts") return;

    if (editedContent.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    const newPosts = [
      ...(((editedContent.posts as Record<string, ContentPost[]>)[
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
      ...editedContent,
      posts: {
        ...editedContent.posts,
        [draftType || "twitter"]: ensureUniqueIds(newPosts),
      },
    };

    setEditedContent((prev) => ({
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

    // console.log(
    //   "🔍 hasUserMadeChanges set to TRUE, total chars:",
    //   totalCharacterCount
    // );
  };

  const handleDeletePost = async (index: number) => {
    if (activeTab !== "drafts") return;
    if (editedContent.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }
    try {
      const newPosts = [
        ...(((editedContent.posts as Record<string, ContentPost[]>)[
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

        // Safely remove media references (only delete if no longer referenced)
        await Promise.allSettled(
          mediaToDelete.map((mediaId: string) =>
            safelyRemoveMediaReference(mediaId)
          )
        );

        const newThreadContent: Content = {
          ...editedContent,
          posts: {
            ...editedContent.posts,
            [draftType || "twitter"]: [resetPost],
          },
        };

        setEditedContent((prev) => ({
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

        // Safely remove media references (only delete if no longer referenced)
        await Promise.allSettled(
          mediaToDelete.map((mediaId: string) =>
            safelyRemoveMediaReference(mediaId)
          )
        );

        // Reindex positions after deletion
        const updatedPosts = newPosts.map((post, newIndex) => ({
          ...post,
          position: newIndex,
        }));

        const newThreadContent: Content = {
          ...editedContent,
          posts: {
            ...editedContent.posts,
            [draftType || "twitter"]: ensureUniqueIds(updatedPosts),
          },
        };

        setEditedContent((prev) => ({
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
    if (editedContent.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be modified."
      );
      return;
    }
    const posts = [
      ...(((editedContent.posts as Record<string, ContentPost[]>)[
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
      ...editedContent,
      posts: {
        ...editedContent.posts,
        [draftType || "twitter"]: ensureUniqueIds(posts),
      },
    };
    setEditedContent((prev) => ({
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
    if (editedContent.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    // Get the correct socialAccountId for upload
    const socialAccountId =
      editedContent.socialAccountId || getCurrentSocialAccount?.()?.id || "";
    if (!socialAccountId) {
      toast.error("No social account selected for media upload.");
      return;
    }

    const newPosts = [
      ...(((editedContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];
    const post = newPosts[postIndex];
    const currentMedia = post.media?.mediaIds || [];
    const totalFiles = currentMedia.length + files.length;

    // Get platform-specific media limits
    const platform = draftType || "twitter";
    const mediaLimits = getPlatformMediaLimits(platform as any);

    // Unified media enforcement for platforms with special rules
    const enforcement = await enforcePlatformMediaRules(
      platform,
      currentMedia,
      files
    );
    if (!enforcement.valid) {
      toast.error(
        enforcement.error || "Invalid media selection for this platform."
      );
      return;
    }

    // Non-TikTok/LinkedIn platforms: use existing count-based limit
    if (
      platform !== "tiktok" &&
      platform !== "linkedIn" &&
      hasMediaCount(mediaLimits) &&
      totalFiles > mediaLimits.mediaCount
    ) {
      toast.error(
        `Maximum ${mediaLimits.mediaCount} media files per ${platform} post`
      );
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
      ...editedContent,
      posts: { ...editedContent.posts, [draftType || "twitter"]: newPosts },
    };

    setEditedContent((prev) => ({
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
            // Use S3 direct upload instead of form data upload
            // Get presigned URL
            const presignResponse = await fetch("/api/content/media/presign", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                fileName: file.name,
                fileType: file.type,
                fileSize: file.size,
                socialAccountId,
              }),
            });

            if (!presignResponse.ok) {
              const errorText = await presignResponse.text();
              throw new Error(`Failed to get presigned URL: ${errorText}`);
            }

            const { presignedUrl, fileName } = await presignResponse.json();

            // Upload to S3 directly
            const uploadResponse = await fetch(presignedUrl, {
              method: "PUT",
              headers: {
                "Content-Type": file.type,
                "Content-Length": file.size.toString(),
              },
              body: file,
            });

            if (!uploadResponse.ok) {
              throw new Error(
                `S3 upload failed: ${uploadResponse.status} ${uploadResponse.statusText}`
              );
            }

            // Confirm upload in database
            const response = await fetch("/api/content/media/confirm", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                fileName,
                originalFileName: file.name,
                fileType: file.type,
                fileSize: file.size,
                socialAccountId,
                metadata: {
                  platformMetadata: {
                    originalFileName: file.name,
                    uploadTimestamp: new Date().toISOString(),
                  },
                },
              }),
            });

            if (!response.ok) {
              const uploadErrorData = await response
                .json()
                .catch(() => ({ error: "Unknown error" }));
              console.error("Upload failed:", {
                status: response.status,
                error: uploadErrorData,
                file: {
                  name: file.name,
                  type: file.type,
                  size: file.size,
                  sizeMB: (file.size / (1024 * 1024)).toFixed(2),
                },
              });
              throw new Error(
                `Upload failed: ${uploadErrorData.error || response.statusText}`
              );
            }

            const data = await response.json();
            await storeMediaFile(data.id, file);

            setMediaUploadStatus((prev) => ({
              ...prev,
              [tempId]: "success",
            }));

            // Show toast if deduplicated
            if (data.deduplicated) {
              toast.success(
                "This image/video was already uploaded and is being reused."
              );
            }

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
        ...(((editedContent.posts as Record<string, ContentPost[]>)[
          draftType || "twitter"
        ] ?? []) as ContentPost[]),
      ];

      // Filter out failed uploads and replace temp IDs with real IDs
      const finalMediaIds = optimisticMediaIds
        .filter((id) => {
          // Keep existing media IDs (not temp IDs)
          if (!id.startsWith("temp-")) {
            return true;
          }

          // For temp IDs, only keep them if they have a successful real ID
          const match = mediaIds.find((item) => item.tempId === id);
          return match && match.realId && !match.error;
        })
        .map((id) => {
          // Replace temp IDs with real IDs
          if (id.startsWith("temp-")) {
            const match = mediaIds.find((item) => item.tempId === id);
            return match && match.realId && !match.error ? match.realId : id;
          }
          return id;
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
        ...editedContent,
        posts: {
          ...editedContent.posts,
          [draftType || "twitter"]: finalPosts,
        },
      };

      setEditedContent((prev) => ({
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
    if (editedContent.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited."
      );
      return;
    }

    const newPosts = [
      ...(((editedContent.posts as Record<string, ContentPost[]>)[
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
        ...editedContent,
        posts: { ...editedContent.posts, [draftType || "twitter"]: newPosts },
      };

      setEditedContent((prev) => ({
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
        // Update post first (remove the reference)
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
          ...editedContent,
          posts: { ...editedContent.posts, [draftType || "twitter"]: newPosts },
        };

        setEditedContent((prev) => ({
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

        // Now safely remove the media reference (only delete if no longer referenced)
        await safelyRemoveMediaReference(mediaIdToRemove);
      } catch (error) {
        console.error("Error removing media:", error);
        toast.error("Failed to remove media");
      }
    }
  };

  const handleRetryUpload = async (postIndex: number, mediaIndex: number) => {
    const mediaId = (
      ((editedContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]
    )[postIndex].media?.mediaIds?.[mediaIndex];
    if (!mediaId || !mediaId.startsWith("temp-")) return;

    // Get the correct socialAccountId for upload
    const socialAccountId =
      editedContent.socialAccountId || getCurrentSocialAccount?.()?.id || "";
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
          const retryErrorData = await response
            .json()
            .catch(() => ({ error: "Unknown error" }));
          console.error("Upload failed:", {
            status: response.status,
            error: retryErrorData,
            file: {
              name: files[0].name,
              type: files[0].type,
              size: files[0].size,
              sizeMB: (files[0].size / (1024 * 1024)).toFixed(2),
            },
          });
          throw new Error(
            `Upload failed: ${retryErrorData.error || response.statusText}`
          );
        }

        const data = await response.json();
        await storeMediaFile(data.id, files[0]);

        // Log deduplication if it occurred
        if (data.deduplicated) {
          toast.success(
            "This image/video was already uploaded and is being reused."
          );
        }

        // Update with real ID
        const newPosts = [
          ...(((editedContent.posts as Record<string, ContentPost[]>)[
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
          ...editedContent,
          posts: {
            ...editedContent.posts,
            [draftType || "twitter"]: newPosts,
          },
        };

        setEditedContent((prev) => ({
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
    if (editedContent.status === "pending_approval") {
      return;
    }

    const newPosts = [
      ...(((editedContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];

    // Get the original post's media
    const originalPost = newPosts[index];
    const originalMedia = originalPost.media?.mediaIds || [];

    // Update current post with content before cursor
    newPosts[index] = {
      ...newPosts[index],
      content: beforeCursor,
      // Keep media with the first post (before cursor)
      media: {
        mediaIds: originalMedia,
        taggedUsers: originalPost.media?.taggedUsers || {},
        descriptions: originalPost.media?.descriptions || {},
      },
    };

    // Create new post with content after cursor (no media initially)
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
      ...editedContent,
      posts: { ...editedContent.posts, [draftType || "twitter"]: newPosts },
    };

    setEditedContent((prev) => ({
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
          ((editedContent.posts as Record<string, ContentPost[]>)[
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
        ((editedContent.posts as Record<string, ContentPost[]>)[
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
    if (index === 0 || editedContent.status === "pending_approval") {
      return;
    }

    const newPosts = [
      ...(((editedContent.posts as Record<string, ContentPost[]>)[
        draftType || "twitter"
      ] ?? []) as ContentPost[]),
    ];
    const previousContent = newPosts[index - 1].content;
    const currentContent = newPosts[index].content;
    const currentPost = newPosts[index];

    // Get media from both posts
    const previousMedia = newPosts[index - 1].media?.mediaIds || [];
    const currentMedia = currentPost.media?.mediaIds || [];
    const mergedMedia = [...previousMedia, ...currentMedia];

    // Merge tagged users and descriptions
    const previousTaggedUsers = newPosts[index - 1].media?.taggedUsers || {};
    const currentTaggedUsers = currentPost.media?.taggedUsers || {};
    const mergedTaggedUsers = { ...previousTaggedUsers, ...currentTaggedUsers };

    const previousDescriptions = newPosts[index - 1].media?.descriptions || {};
    const currentDescriptions = currentPost.media?.descriptions || {};
    const mergedDescriptions = {
      ...previousDescriptions,
      ...currentDescriptions,
    };

    // Merge content and media
    newPosts[index - 1] = {
      ...newPosts[index - 1],
      content: previousContent + currentContent,
      media: {
        mediaIds: mergedMedia,
        taggedUsers: mergedTaggedUsers,
        descriptions: mergedDescriptions,
      },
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
      ...editedContent,
      posts: { ...editedContent.posts, [draftType || "twitter"]: newPosts },
    };

    setEditedContent((prev) => ({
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
      ...(((editedContent.posts as Record<string, ContentPost[]>)[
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
      ...editedContent,
      posts: { ...editedContent.posts, [draftType || "twitter"]: newPosts },
    };

    setEditedContent((prev) => ({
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
      ...(((editedContent.posts as Record<string, ContentPost[]>)[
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
      ...editedContent,
      posts: { ...editedContent.posts, [draftType || "twitter"]: newPosts },
    };

    setEditedContent((prev) => ({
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

  // ================== Render Helpers ==================

  // DEBUG: Log threadContent and posts before rendering
  const postsRaw = (editedContent.posts as Record<string, ContentPost[]>)[
    draftType || "twitter"
  ];
  const posts: ContentPost[] = Array.isArray(postsRaw) ? postsRaw : [];
  // console.log(
  //   "[Editor] Rendering posts:",
  //   posts,
  //   "threadContent.posts:",
  //   editedContent.posts,
  //   "draftType:",
  //   draftType
  // );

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
        <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center animate-pulse">
          <div className="w-6 h-6 bg-muted-foreground/30 rounded-full" />
        </div>
      );
    }

    if (!profileImageUrl) {
      return (
        <div className="w-12 h-12 rounded-full bg-muted/50 border-2 border-border flex items-center justify-center">
          <span className="text-xs text-muted-foreground">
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
        className="w-12 h-12 rounded-full border-2 border-border hover:border-blue-500 transition-colors duration-200 object-cover"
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

  // AI Rewrite Modal state
  const [aiModal, setAiModal] = useState<{
    isVisible: boolean;
    selectedText: string;
    fullContent: string;
    selectionRange: { start: number; end: number };
    position: { x: number; y: number };
    platform: string;
    postIndex: number;
    textareaRef?: HTMLTextAreaElement;
  } | null>(null);

  // Inline diff state for AI suggestions
  const [inlineDiff, setInlineDiff] = useState<{
    postIndex: number;
    originalText: string;
    suggestedText: string;
    position: { start: number; end: number };
  } | null>(null);
  const sparklesButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Function to show AI modal with the provided parameters
  const onShowAIModal = useCallback(
    (params: {
      selectedText: string;
      fullContent: string;
      selectionRange: { start: number; end: number };
      position: { x: number; y: number };
      platform: string;
      postIndex: number;
      textareaRef?: HTMLTextAreaElement;
    }) => {
      // Clear any existing inline diff when showing new AI modal
      setInlineDiff(null);

      setAiModal({
        isVisible: true,
        selectedText: params.selectedText,
        fullContent: params.fullContent,
        selectionRange: params.selectionRange,
        position: params.position,
        platform: params.platform,
        postIndex: params.postIndex,
        textareaRef: params.textareaRef,
      });
    },
    []
  );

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

  // Hide AI modal on outside click or Escape
  useEffect(() => {
    if (!aiModal?.isVisible) return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as Element;
      const isInsideAIModal =
        target.closest("[data-ai-modal]") ||
        target.hasAttribute("data-ai-modal");

      if (!isInsideAIModal) {
        setAiModal(null);
        setInlineDiff(null);
        setAiModalHeight(0);
      }
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAiModal(null);
        setInlineDiff(null);
        setAiModalHeight(0);
      }
    };

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleEsc);

    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [aiModal?.isVisible]);

  // Update AI modal position on scroll/resize
  useEffect(() => {
    if (!aiModal?.isVisible || !aiModal.textareaRef) return;

    const updateAIModalPosition = () => {
      if (!aiModal?.textareaRef) return;

      const textarea = aiModal.textareaRef;
      const computedStyle = window.getComputedStyle(textarea);
      const rect = textarea.getBoundingClientRect();

      let textHeight = 0;
      let diffHeight = 0;

      // Check if inline diff is active for the same post as the AI modal
      if (inlineDiff && inlineDiff.postIndex === aiModal.postIndex) {
        // When diff is active, calculate text height up to the diff start position
        const measureElement = document.createElement("div");

        // Copy styles from textarea
        measureElement.style.font = computedStyle.font;
        measureElement.style.fontSize = computedStyle.fontSize;
        measureElement.style.fontFamily = computedStyle.fontFamily;
        measureElement.style.lineHeight = computedStyle.lineHeight;
        measureElement.style.padding = computedStyle.padding;
        measureElement.style.border = computedStyle.border;
        measureElement.style.whiteSpace = "pre-wrap";
        measureElement.style.wordBreak = "break-word";
        measureElement.style.width = textarea.offsetWidth + "px";
        measureElement.style.position = "absolute";
        measureElement.style.visibility = "hidden";
        measureElement.style.pointerEvents = "none";
        measureElement.style.top = "-9999px";

        // Add text up to the start of the diff
        measureElement.textContent = aiModal.fullContent.substring(
          0,
          inlineDiff.position.start
        );
        document.body.appendChild(measureElement);

        textHeight = measureElement.offsetHeight;
        document.body.removeChild(measureElement);

        // Create temporary container to measure the diff height
        const diffContainer = document.createElement("div");
        diffContainer.style.font = computedStyle.font;
        diffContainer.style.fontSize = computedStyle.fontSize;
        diffContainer.style.fontFamily = computedStyle.fontFamily;
        diffContainer.style.lineHeight = computedStyle.lineHeight;
        diffContainer.style.width = textarea.offsetWidth + "px";
        diffContainer.style.position = "absolute";
        diffContainer.style.visibility = "hidden";
        diffContainer.style.top = "-9999px";

        // Create red diff block (original text with strikethrough)
        const redBlock = document.createElement("div");
        redBlock.textContent = inlineDiff.originalText;
        redBlock.style.textDecoration = "line-through";
        redBlock.style.marginBottom = "2px";
        redBlock.style.padding = "4px";
        redBlock.style.borderRadius = "4px";

        // Create green diff block (suggested text)
        const greenBlock = document.createElement("div");
        greenBlock.textContent = inlineDiff.suggestedText;
        greenBlock.style.padding = "4px";
        greenBlock.style.borderRadius = "4px";

        diffContainer.appendChild(redBlock);
        diffContainer.appendChild(greenBlock);
        document.body.appendChild(diffContainer);

        // Get total diff height
        diffHeight = diffContainer.offsetHeight;

        // Clean up
        document.body.removeChild(diffContainer);
      } else {
        // No diff active, use original logic
        const measureElement = document.createElement("div");

        // Copy styles from textarea
        measureElement.style.font = computedStyle.font;
        measureElement.style.fontSize = computedStyle.fontSize;
        measureElement.style.fontFamily = computedStyle.fontFamily;
        measureElement.style.lineHeight = computedStyle.lineHeight;
        measureElement.style.padding = computedStyle.padding;
        measureElement.style.border = computedStyle.border;
        measureElement.style.whiteSpace = "pre-wrap";
        measureElement.style.wordBreak = "break-word";
        measureElement.style.width = textarea.offsetWidth + "px";
        measureElement.style.position = "absolute";
        measureElement.style.visibility = "hidden";
        measureElement.style.pointerEvents = "none";
        measureElement.style.top = "-9999px";

        // Add text up to end of selection
        measureElement.textContent = aiModal.fullContent.substring(
          0,
          aiModal.selectionRange.end
        );
        document.body.appendChild(measureElement);

        textHeight = measureElement.offsetHeight;
        document.body.removeChild(measureElement);
      }

      // Position just below and slightly to the right of the selected text or diff
      const x = rect.left + window.scrollX + 150; // 150px right offset
      const y =
        rect.top +
        window.scrollY +
        textHeight +
        diffHeight +
        (diffHeight > 0 ? 12 : 5); // 12px padding when diff is active, 5px normally

      // Update the AI modal position
      setAiModal((prev) =>
        prev
          ? {
              ...prev,
              position: { x, y },
            }
          : null
      );
    };

    // Initial position update
    updateAIModalPosition();

    window.addEventListener("scroll", updateAIModalPosition, true);
    window.addEventListener("resize", updateAIModalPosition);
    return () => {
      window.removeEventListener("scroll", updateAIModalPosition, true);
      window.removeEventListener("resize", updateAIModalPosition);
    };
  }, [
    aiModal?.isVisible,
    aiModal?.textareaRef,
    aiModal?.selectionRange,
    aiModal?.fullContent,
    inlineDiff,
  ]);

  // Clear AI modal and inline diff when platform changes
  useEffect(() => {
    if (aiModal?.isVisible || inlineDiff) {
      setAiModal(null);
      setInlineDiff(null);
      setAiModalHeight(0); // Clear modal height when switching platforms
    }
  }, [currentPlatform]);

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
        "flex items-center gap-2 w-full px-4 py-2 hover:bg-muted text-left text-sm transition-colors",
        danger ? "text-red-500 hover:bg-red-500/10" : ""
      )}
      onClick={onClick}
      tabIndex={0}
      type="button"
    >
      <span className="text-lg w-5 flex-shrink-0">{icon}</span>
      <span>{label}</span>
    </button>
  );

  // Ensure at least one post exists for the current platform
  useEffect(() => {
    const platform = draftType || currentPlatform || "twitter";
    const postsArr = (editedContent.posts as Record<string, ContentPost[]>)[
      platform
    ];
    if (!Array.isArray(postsArr) || postsArr.length === 0) {
      setEditedContent((prev) => ({
        ...prev,
        posts: {
          ...prev.posts,
          [platform]: [
            {
              id: `post-${uuidv4()}`,
              content: "",
              media: { mediaIds: [] },
              position: 0,
            },
          ],
        },
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftType, currentPlatform, editedContent.posts]);

  // Add TikTok media type state
  const [tiktokMediaCounts, setTiktokMediaCounts] = useState<{
    images: number;
    videos: number;
  }>({ images: 0, videos: 0 });

  // Expose current content to parent component
  useImperativeHandle(ref, () => ({
    getCurrentContent: () => editedContent,
    updateContent: (newContent: Content) => {
      setEditedContent(newContent);
      updateContentHash(newContent);
    },
  }));

  // Track TikTok media types when platform or media changes
  useEffect(() => {
    const updateTiktokCounts = async () => {
      if ((draftType || currentPlatform) === "tiktok") {
        const postsArr =
          (editedContent.posts as Record<string, ContentPost[]>)[
            draftType || currentPlatform || "tiktok"
          ] || [];
        // Only track for the currently edited post
        const post = postsArr[currentlyEditedPost] || postsArr[0];
        const mediaIds = post?.media?.mediaIds || [];
        const counts = await getTiktokMediaTypes(mediaIds);
        setTiktokMediaCounts(counts);
      }
    };
    updateTiktokCounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftType, currentPlatform, editedContent.posts, currentlyEditedPost]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  // ================== Render ==================

  // Helper: Dynamic sync from current team's platform to the current platform only
  const syncFromCurrentTeamPlatformToCurrent = () => {
    // Get the current team's platform
    const currentTeamPlatform = getCurrentTeamProvider();

    // Get posts from the current team's platform
    const sourcePosts =
      (editedContent.posts as Record<string, ContentPost[]>)[
        currentTeamPlatform
      ] || [];
    if (sourcePosts.length === 0) {
      toast.error(`No content found in ${currentTeamPlatform} to sync`);
      return;
    }

    // Combine content
    const combinedContent = sourcePosts.map((p) => p.content).join("\n\n");

    // Merge all media fields (this creates shared references)
    const allMediaIds = sourcePosts.flatMap((p) => p.media?.mediaIds || []);
    const allUrls = sourcePosts.flatMap((p) => p.media?.urls || []);
    const allDescriptions = sourcePosts.reduce(
      (acc, p) => {
        if (p.media?.descriptions) {
          Object.entries(p.media.descriptions).forEach(([mediaId, desc]) => {
            acc[mediaId] = desc;
          });
        }
        return acc;
      },
      {} as { [mediaId: string]: string }
    );
    const allTaggedUsers = sourcePosts.reduce(
      (acc, p) => {
        if (p.media?.taggedUsers) {
          Object.entries(p.media.taggedUsers).forEach(([mediaId, users]) => {
            acc[mediaId] = users;
          });
        }
        return acc;
      },
      {} as { [mediaId: string]: any[] }
    );

    const mergedMedia =
      allMediaIds.length ||
      allUrls.length ||
      Object.keys(allDescriptions).length ||
      Object.keys(allTaggedUsers).length
        ? {
            mediaIds: allMediaIds.length ? allMediaIds : undefined,
            urls: allUrls.length ? allUrls : undefined,
            descriptions: Object.keys(allDescriptions).length
              ? allDescriptions
              : undefined,
            taggedUsers: Object.keys(allTaggedUsers).length
              ? allTaggedUsers
              : undefined,
          }
        : undefined;

    // Sync only to the current platform (where the button was pressed)
    const targetPlatform = currentPlatform;

    const newContent: Content = {
      ...editedContent,
      posts: {
        ...editedContent.posts,
        [targetPlatform]: [
          {
            id: `${targetPlatform}-${sourcePosts[0]?.id || "sync"}`,
            content: combinedContent,
            media: mergedMedia,
            position: 0,
          },
        ],
      },
    };

    // Set for the target platform only
    setEditedContent((prev) => ({
      ...prev,
      posts: {
        ...prev.posts,
        [targetPlatform]: [
          {
            id: `${targetPlatform}-${sourcePosts[0]?.id || "sync"}`,
            content: combinedContent,
            media: mergedMedia,
            position: 0,
          },
        ],
      },
    }));

    // Update hash and mark as user-changed to trigger auto-save
    updateContentHash(newContent);
    setContentState((prev) => ({
      ...prev,
      hasUserMadeChanges: true,
    }));

    console.log(
      `[Sync] Synced ${allMediaIds.length} media files from ${currentTeamPlatform} to ${targetPlatform}`
    );

    toast.success(
      `Content synced from ${currentTeamPlatform} to ${targetPlatform}`
    );
  };

  return (
    <div className="w-full max-w-[600px] mx-auto">
      {/* Header Controls */}
      <div className="flex sm:flex-row md:justify-end justify-between items-center mb-4 gap-2 sm:gap-0">
        {/* Mobile sync status */}
        <div className="md:hidden mt-4 flex justify-center">
          <SyncStatus
            {...syncStatus}
            onRetrySync={triggerSync}
            onConnectAccount={handleConnectAccount}
            hasTwitterAccounts={hasTwitterConnected}
            className="text-xs"
          />
        </div>

        {/* Controls based on active tab */}
        <TooltipProvider>
          {/* Dynamic sync button (only if not on current team's platform) */}
          {currentPlatform !== getCurrentTeamProvider() && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={syncFromCurrentTeamPlatformToCurrent}
                  className="p-2 hover:bg-muted rounded-full transition-colors duration-200"
                  aria-label={`Sync from ${getCurrentTeamProvider()} to ${currentPlatform}`}
                  type="button"
                >
                  <RefreshCw
                    size={20}
                    className="text-muted-foreground hover:text-blue-500 transition-colors duration-200"
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                Sync from {getCurrentTeamProvider()} to {currentPlatform}
              </TooltipContent>
            </Tooltip>
          )}
          {/* Close editor button */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => {
                  hideEditor();
                }}
                className="p-2 hover:bg-muted rounded-full transition-colors duration-200"
                aria-label="Close editor"
              >
                <X
                  size={20}
                  className="text-muted-foreground hover:text-red-500 transition-colors duration-200"
                />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Close draft</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      {/* Post Content */}
      <div
        className="gradient-background rounded-xl border border-border py-4 pr-2"
        style={{
          paddingBottom: `${aiModalHeight > 0 ? Math.max(16, aiModalHeight + 16) : 16}px`,
        }}
      >
        {postsWithUniqueIds.map((post, index) => (
          <div
            key={post.id}
            className={`relative p-2 sm:p-4 ${
              editedContent.status === "pending_approval" ? "opacity-80" : ""
            }`}
          >
            {/* Thread line - only show if more than one post and platform supports threads */}
            {isMultiPost &&
              currentPlatform === "twitter" &&
              index <
                (
                  ((editedContent.posts as Record<string, ContentPost[]>)[
                    draftType || "twitter"
                  ] ?? []) as ContentPost[]
                ).length -
                  1 && (
                <div
                  className="absolute left-8 sm:left-10 w-0.5 bg-border"
                  style={{
                    top: "4rem",
                    bottom: "-1rem",
                  }}
                />
              )}

            <div className="flex gap-2 sm:gap-3">
              {/* FORCE SAME LAYOUT: Always render avatar in left column for ALL platforms including LinkedIn */}
              <div className="flex-shrink-0">{getTeamAwareAvatar()}</div>

              <div className="flex-1 min-w-0">
                {/* User info header - shows team creator's info when team is selected */}
                <div className="flex items-start sm:items-center justify-between">
                  {/* FORCE SAME LAYOUT: Use identical structure for ALL platforms including LinkedIn */}
                  <div className="flex flex-col sm:flex-row sm:items-center text-muted-foreground">
                      <div className="flex items-center">
                        <span
                          className={cn(
                            "font-bold text-sm sm:text-base",
                            isUserAccountDetailsLoading
                              ? "text-muted-foreground animate-pulse"
                              : "text-foreground"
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
                            ? "text-muted-foreground animate-pulse"
                            : "text-muted-foreground"
                        )}
                      >
                        {handle}
                      </span>
                    </div>
                  {/* 3-dot menu button REMOVED from here */}
                </div>

                {/* Submission status */}
                {editedContent.status === "pending_approval" && (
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
                    onPaste={(files) => {
                      if (activeTab === "drafts") {
                        handleMediaUpload(index, files);
                      }
                    }}
                    onDrop={(files) => {
                      if (activeTab === "drafts") {
                        handleMediaUpload(index, files);
                      }
                    }}
                    placeholder={
                      index === 0 ? "What's happening?" : "Add to thread..."
                    }
                    className={`text-foreground text-sm sm:text-base min-h-[60px] mt-2 w-full ${
                      editedContent.status === "pending_approval"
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
                    maxLength={getPlatformCharacterLimit()}
                    onAIModalHeightChange={setAiModalHeight}
                    platform={currentPlatform}
                    postIndex={index}
                    onShowAIModal={onShowAIModal}
                    inlineDiff={
                      inlineDiff?.postIndex === index ? inlineDiff : null
                    }
                  />
                )}
                {currentPlatform === "linkedIn" && (
                  <LinkedInInputBox
                    value={post.content}
                    onFocus={() => setCurrentlyEditedPost(index)}
                    onChange={(value) => {
                      if (activeTab === "drafts") {
                        handlePostChange(index, value);
                      }
                    }}
                    onPaste={(files) => {
                      if (activeTab === "drafts") {
                        handleMediaUpload(index, files);
                      }
                    }}
                    onDrop={(files) => {
                      if (activeTab === "drafts") {
                        handleMediaUpload(index, files);
                      }
                    }}
                    onSplitContent={(before, after) => {
                      if (activeTab === "drafts") {
                        handleSplitContent(index, before, after);
                      }
                    }}
                    onNavigateUp={() => {
                      if (index > 0) {
                        const prevTextarea = textareaRefs.current[index - 1];
                        if (prevTextarea) {
                          prevTextarea.focus();
                        }
                      }
                    }}
                    onNavigateDown={() => {
                      if (index < posts.length - 1) {
                        const nextTextarea = textareaRefs.current[index + 1];
                        if (nextTextarea) {
                          nextTextarea.focus();
                        }
                      }
                    }}
                    onMergeWithPrevious={() => {
                      if (activeTab === "drafts" && index > 0) {
                        handleMergeWithPrevious(index);
                      }
                    }}
                    placeholder={
                      index === 0
                        ? "Write a LinkedIn post..."
                        : "Write another LinkedIn post..."
                    }
                    className={`text-foreground text-sm sm:text-base min-h-[60px] mt-2 w-full ${
                      editedContent.status === "pending_approval"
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
                    maxLength={getPlatformCharacterLimit()}
                    onAIModalHeightChange={setAiModalHeight}
                    platform={currentPlatform}
                    postIndex={index}
                    onShowAIModal={onShowAIModal}
                    inlineDiff={
                      inlineDiff?.postIndex === index ? inlineDiff : null
                    }
                  />
                )}
                {currentPlatform === "tiktok" && (
                  <TiktokInputBox
                    value={post.content}
                    onFocus={() => setCurrentlyEditedPost(index)}
                    onChange={(value) => {
                      if (activeTab === "drafts") {
                        handlePostChange(index, value);
                      }
                    }}
                    onPaste={(files) => {
                      if (activeTab === "drafts") {
                        handleMediaUpload(index, files);
                      }
                    }}
                    onDrop={(files) => {
                      if (activeTab === "drafts") {
                        handleMediaUpload(index, files);
                      }
                    }}
                    onSplitContent={(before, after) => {
                      if (activeTab === "drafts") {
                        handleSplitContent(index, before, after);
                      }
                    }}
                    onNavigateUp={() => {
                      if (index > 0) {
                        const prevTextarea = textareaRefs.current[index - 1];
                        if (prevTextarea) {
                          prevTextarea.focus();
                        }
                      }
                    }}
                    onNavigateDown={() => {
                      if (index < posts.length - 1) {
                        const nextTextarea = textareaRefs.current[index + 1];
                        if (nextTextarea) {
                          nextTextarea.focus();
                        }
                      }
                    }}
                    onMergeWithPrevious={() => {
                      if (activeTab === "drafts" && index > 0) {
                        handleMergeWithPrevious(index);
                      }
                    }}
                    placeholder={
                      index === 0
                        ? "Write a TikTok caption..."
                        : "Write another TikTok caption..."
                    }
                    className={`text-foreground text-sm sm:text-base min-h-[60px] mt-2 w-full ${
                      editedContent.status === "pending_approval"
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
                    maxLength={getPlatformCharacterLimit()}
                    onAIModalHeightChange={setAiModalHeight}
                    platform={currentPlatform}
                    postIndex={index}
                    onShowAIModal={onShowAIModal}
                    inlineDiff={
                      inlineDiff?.postIndex === index ? inlineDiff : null
                    }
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
                    {currentPlatform === "twitter" && (
                      <ThreadPosition
                        position={index + 1}
                        totalTweets={
                          (
                            (
                              editedContent.posts as Record<
                                string,
                                ContentPost[]
                              >
                            )[draftType || "twitter"] ?? []
                          ).length
                        }
                      />
                    )}
                    <CharacterCount
                      content={post.content}
                      isVerified={teamAwareVerifiedType !== null}
                      platform={currentPlatform}
                    />
                    <MediaUpload
                      onUpload={(files) => handleMediaUpload(index, files)}
                      socialAccountId={
                        editedContent.socialAccountId ||
                        getCurrentSocialAccount?.()?.id
                      }
                      maxFiles={(() => {
                        const platform =
                          draftType || currentPlatform || "twitter";
                        const mediaLimits = getPlatformMediaLimits(
                          platform as any
                        );
                        if (
                          platform === "tiktok" &&
                          isTiktokMediaLimits(mediaLimits)
                        ) {
                          // Use stateful counts
                          const { images, videos } = tiktokMediaCounts;
                          if (videos > 0) return 0; // Can't add more if a video is present
                          if (images > 0) return TIKTOK_IMAGE_LIMIT - images; // Only images allowed
                          return TIKTOK_IMAGE_LIMIT; // No media yet
                        } else if (hasMediaCount(mediaLimits)) {
                          return (
                            mediaLimits.mediaCount -
                            (post.media?.mediaIds?.length || 0)
                          );
                        } else {
                          return 0;
                        }
                      })()}
                      disabled={
                        activeTab !== "drafts" ||
                        ((draftType || currentPlatform) === "tiktok" &&
                          (tiktokMediaCounts.videos > 0 ||
                            (tiktokMediaCounts.images > 0 &&
                              tiktokMediaCounts.images >= TIKTOK_IMAGE_LIMIT)))
                      }
                    />

                    {activeTab === "drafts" &&
                      currentPlatform === "twitter" && (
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
                      className="p-2 hover:bg-muted/80 rounded-full text-purple-400 hover:text-purple-500 transition-colors duration-200"
                      type="button"
                    >
                      <Sparkles className="w-4 h-4" />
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
                          className="p-2 hover:bg-muted/80 rounded-full text-muted-foreground hover:text-foreground"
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

      {/* Writing Prompt for empty drafts */}
      {isContentEmpty && activeTab === "drafts" && showBasePrompt && (
        <div className="mt-6">
          <WritingPromptBase onCloseClick={() => setShowBasePrompt(false)} />
        </div>
      )}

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
              maxHeight: 180,
              overflowY: "auto",
            }}
            className="bg-card border border-border rounded-lg shadow-lg p-1 text-foreground text-sm"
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
                {currentPlatform === "twitter" && (
                  <MenuOption
                    icon={<span>🧵</span>}
                    label="Rewrite as thread start"
                  />
                )}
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

      {/* AI Rewrite Modal */}
      {aiModal?.isVisible &&
        typeof window !== "undefined" &&
        createPortal(
          <AIRewriteModal
            isVisible={aiModal.isVisible}
            selectedText={aiModal.selectedText}
            fullContent={aiModal.fullContent}
            selectionRange={aiModal.selectionRange}
            position={aiModal.position}
            platform={aiModal.platform}
            onClose={() => {
              setAiModal(null);
              setInlineDiff(null);
              setAiModalHeight(0); // Clear the modal height when closing
            }}
            onTextReplace={(newText: string) => {
              if (aiModal) {
                // Update the specific post content
                const { start, end } = aiModal.selectionRange;
                const currentPost = (
                  editedContent.posts as Record<string, ContentPost[]>
                )[draftType || "twitter"][aiModal.postIndex];
                if (currentPost) {
                  const newContent =
                    currentPost.content.substring(0, start) +
                    newText +
                    currentPost.content.substring(end);
                  handlePostChange(aiModal.postIndex, newContent);
                }
                setAiModal(null);
                setInlineDiff(null);
                setAiModalHeight(0); // Clear the modal height when accepting changes
              }
            }}
            onShowInlineDiff={(originalText: string, suggestedText: string) => {
              if (aiModal && originalText && suggestedText) {
                setInlineDiff({
                  postIndex: aiModal.postIndex,
                  originalText,
                  suggestedText,
                  position: aiModal.selectionRange,
                });
              } else {
                // Clear inline diff
                setInlineDiff(null);
              }
            }}
            onModalHeightChange={setAiModalHeight}
          />,
          document.body
        )}
    </div>
  );
});

export default PlayGround;
