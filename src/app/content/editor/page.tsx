// app/content/editor/page.tsx
"use client";

// Monkey-patch to suppress 'cssRules' property errors for html-to-image
if (typeof window !== "undefined" && window.CSSStyleSheet) {
  const orig = Object.getOwnPropertyDescriptor(
    CSSStyleSheet.prototype,
    "cssRules"
  )?.get;
  if (orig) {
    Object.defineProperty(CSSStyleSheet.prototype, "cssRules", {
      get: function () {
        try {
          return orig.call(this);
        } catch (e) {
          return [];
        }
      },
    });
  }
}

import { useEffect, useState, useRef, useCallback } from "react";
import toast from "react-hot-toast";
import {
  Menu,
  X,
  Info,
  MessageCircle,
  Megaphone,
  Download,
  Share,
  Clock,
  Send,
  ChevronLeft,
  Bot,
} from "lucide-react";
import { useUserAccount } from "@/components/editor/context/account";
import { useEditor } from "@/components/editor/context/Editor";
import LoadingState from "@/components/editor/LoadingState";
import PlayGround from "@/components/editor/Main";
import MetadataTab from "@/components/editor/MetadataTab";
import CommentsTab from "@/components/editor/CommentsTab";
import AIChatTab from "@/components/editor/AIChatTab";
import ActionsMenu from "@/components/editor/PowerTab";
import WelcomeScreen from "./WelcomeScreen";
import EditorSidebar from "@/components/editor/EditorSideBar";
import { cn } from "@/lib/utils";
import {
  useWritingPrompt,
  WritingPromptProvider,
} from "@/components/WritingPrompt/WritingPromptContext";
import { PromptCategoriesModal } from "@/components/WritingPrompt/PromptCategoriesModal";
import { PromptExamplesModal } from "@/components/WritingPrompt/PromptExamplesModal";
import { useSearchParams } from "next/navigation";
import { v4 as uuidv4 } from "uuid";

import { draftStorage } from "@/utils/draftStorage";
import ConnectTwitterModal from "@/components/auth/ConnectTwitterModal";
import { EmojiProvider } from "@/components/editor/context/EmojiContext";
import { DraftStatus } from "@prisma/client";
import React from "react";
import TweetImageCard from "@/components/editor/TweetImageCard";
import * as htmlToImage from "html-to-image";
import { createRoot } from "react-dom/client";
import { getMediaFile } from "@/lib/storage/mediaLocalStorage";
import {
  IconBrandLinkedin,
  IconBrandTiktok,
  IconBrandTwitter,
  IconBrandX,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { SyncStatus } from "@/components/ui/SyncStatus";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import PublishConfirmationModal from "@/components/editor/PublishConfirmationModal";
import PublishingModal from "@/components/editor/PublishingModal";
import SchedulePickerModal from "@/components/editor/SchedulePicker";
import SharedDraftModal from "@/components/editor/SharedDraftModal";
import {
  Content,
  ContentMetadata,
  ContentPost,
  PlatformKey,
} from "@/types/drafts";
import SubmissionModal from "./SubmissionModal";
import { format } from "date-fns";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/components/ui/tooltip";
import PlatformDropdown from "./PlatformDropdown";

function TwitterEditorContent() {
  // Fix: Move useRef to the top, before any early returns or conditionals
  const playGroundRef = useRef<{ 
    getCurrentContent: () => Content;
    updateContent: (newContent: Content) => void;
  }>(null);
  const {
    editorState,
    isMetadataTabVisible,
    isCommentsVisible,
    isSidebarVisible,
    toggleMetadataTab,
    toggleComments,
    toggleSidebar,
    showEditor,
    getDraftById,
    saveDraft,
    deleteDraft,
    setDraftType,
    hideEditor,
    loadDraft,
    refreshSidebar,
    activeTab,
    setActiveTab,
    loadScheduledItem,
    isSubmitModalOpen,
    setSubmitModalOpen,
  } = useEditor();
  const {
    isLoading,
    socialAccounts,
    email,
    name,
    profileImageUrl,
    socialAccountTeamMemberships,
    getCurrentDisplayName,
    getCurrentVerificationType,
    getCurrentSubscriptionType,
    getCurrentSocialAccount,
    currentTeamId,
    id: userId,
    handle,
  } = useUserAccount();

  const [isMobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const {
    selectedPrompt,
    isCategoriesModalOpen,
    isExamplesModalOpen,
    closeCategoriesModal,
    closeExamplesModal,
    selectPrompt,
  } = useWritingPrompt();
  const searchParams = useSearchParams();

  const { syncStatus, triggerSync, forceSyncItem } = useDraftStorage();
  const [showShareModal, setShowShareModal] = useState(false);
  const [isAIChatVisible, setIsAIChatVisible] = useState(false);



  // Wrapper functions to ensure only one panel is visible at a time
  const handleToggleAIChat = () => {
    const willBeVisible = !isAIChatVisible;
    setIsAIChatVisible(willBeVisible);

    // Close other panels if this one is being opened
    if (willBeVisible) {
      if (isMetadataTabVisible) toggleMetadataTab();
      if (isCommentsVisible) toggleComments();
    }
  };

  const handleToggleMetadata = () => {
    const willBeVisible = !isMetadataTabVisible;
    toggleMetadataTab();

    // Close other panels if this one is being opened
    if (willBeVisible) {
      if (isAIChatVisible) setIsAIChatVisible(false);
      if (isCommentsVisible) toggleComments();
    }
  };

  const handleToggleComments = () => {
    const willBeVisible = !isCommentsVisible;
    toggleComments();

    // Close other panels if this one is being opened
    if (willBeVisible) {
      if (isAIChatVisible) setIsAIChatVisible(false);
      if (isMetadataTabVisible) toggleMetadataTab();
    }
  };

  // Character counting and modal state for Twitter connection
  const [totalCharacterCount, setTotalCharacterCount] = useState(0);
  const [showConnectTwitterModal, setShowConnectTwitterModal] = useState(false);
  const [hasShownConnectModal, setHasShownConnectModal] = useState(false);
  const [reminderDisabled, setReminderDisabled] = useState(false);

  // Preview tweet image card state (for export preview)

  const [currentDraft, setCurrentDraft] = React.useState<Content | null>(null);
  const [mediaUrl, setMediaUrl] = React.useState<string | null>(null);

  // Scheduling
  const [showScheduler, setShowScheduler] = useState(false);

  // Publishing
  const [publishingStatus, setPublishingStatus] = useState<
    "publishing" | "success" | "error" | null
  >(null);
  const [showPublishConfirmation, setShowPublishConfirmation] = useState(false);

  const [publishingError, setPublishingError] = useState<string | null>(null);

  // Update previewDraft when selectedDraftId changes
  useEffect(() => {
    const loadDraft = async () => {
      if (editorState.selectedDraftId) {
        const draft = await getDraftById(
          editorState.selectedDraftId,
          "content"
        );
        setCurrentDraft(draft);
      } else {
        setCurrentDraft(null);
      }
    };

    loadDraft();
  }, [editorState.selectedDraftId, getDraftById]);

  // Callback to refresh currentDraft when changes are saved
  const refreshCurrentDraft = useCallback(async () => {
    if (editorState.selectedDraftId) {
      const draft = await getDraftById(editorState.selectedDraftId, "content");
      setCurrentDraft(draft);
    }
  }, [editorState.selectedDraftId]);

  // Wrapper for saveDraft that also refreshes currentDraft
  const saveDraftAndRefresh = useCallback(
    async (content: any, immediate?: boolean) => {
      await saveDraft(content, immediate);
      await refreshCurrentDraft();
    },
    [saveDraft, refreshCurrentDraft]
  );

  // Update mediaUrl when previewDraft changes
  useEffect(() => {
    async function fetchMedia() {
      if (
        currentDraft &&
        currentDraft.posts &&
        currentDraft.posts.twitter &&
        currentDraft.posts.twitter[0] &&
        currentDraft.posts.twitter[0].media &&
        Array.isArray(currentDraft.posts.twitter[0].media.mediaIds) &&
        currentDraft.posts.twitter[0].media.mediaIds.length > 0
      ) {
        const url = await getMediaFile(
          currentDraft.posts.twitter[0].media.mediaIds[0]
        );
        setMediaUrl(url);
      } else {
        setMediaUrl(null);
      }
    }
    fetchMedia();
  }, [currentDraft]);

  // Use editor context for metadata visibility
  const isMobileMetadataVisible = isSidebarVisible && isMetadataTabVisible;

  // Check if user has a Twitter account connected
  const hasTwitterAccount =
    socialAccounts?.some((account) => account.provider === "twitter") || false;

  const validatePosts = useCallback(
    (): boolean => {
      // const subscriptionType = getCurrentSubscriptionType();
      // const hasExtendedCharacters = subscriptionType !== "None";
      // const MAX_CHARS = hasExtendedCharacters ? EXTENDED_LIMIT : STANDARD_LIMIT;
      // const posts: ContentPost[] =
      //   (threadContent.posts as Record<string, ContentPost[]>)[
      //     draftType || "twitter"
      //   ] ?? [];
      // const invalidPosts = posts.filter(
      //   (post: ContentPost) => post.content.length > MAX_CHARS
      // );
      // if (invalidPosts.length > 0) {
      //   const position =
      //     posts.findIndex(
      //       (post: ContentPost) => post.content.length > MAX_CHARS
      //     ) + 1;
      //   const message =
      //     posts.length > 1
      //       ? `Post ${position} exceeds ${MAX_CHARS} characters`
      //       : `Post exceeds ${MAX_CHARS} characters`;
      //   toast.error(message);
      //   return false;
      // }
      return true;
    },
    [
      // threadContent.posts, getCurrentSubscriptionType, draftType
    ]
  );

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
      // Get the latest content from the Main component
      const latestContent = playGroundRef.current?.getCurrentContent();

      // Use the latest content for validation and scheduling
      const contentToValidate = latestContent || currentDraft;

      // First, save the latest content to ensure we have the most up-to-date version
      // Exclude mediaContent as it should only be attached during publishing
      if (contentToValidate) {
        const { mediaContent: _, ...draftWithoutMediaContent } =
          contentToValidate;
        await saveDraftAndRefresh(draftWithoutMediaContent, true);
      }

      const postsByPlatform = contentToValidate?.posts as Record<
        string,
        ContentPost[]
      >;
      let hasContent = false;
      let targetPlatform: string | null = null;

      // Check each platform for content
      for (const [platform, posts] of Object.entries(postsByPlatform || {})) {
        if (Array.isArray(posts) && posts.length > 0) {
          const hasNonEmptyContent = posts.some(
            (post) => post.content && post.content.trim().length > 0
          );
          if (hasNonEmptyContent) {
            hasContent = true;
            targetPlatform = platform;
            break;
          }
        }
      }

      if (!hasContent) {
        throw new Error(
          "Please add content to at least one platform before scheduling."
        );
      }

      // Get current social account
      const currentSocialAccount = getCurrentSocialAccount?.();
      if (!currentSocialAccount) {
        throw new Error(
          "No social account selected. Please connect a social account."
        );
      }

      // Get current teamId and platform
      const currentTeamId = contentToValidate?.teamId;

      // Get the actual platform from the current team's social account
      let currentPlatform: PlatformKey = "twitter"; // fallback
      if (currentTeamId && socialAccountTeamMemberships) {
        for (const membership of socialAccountTeamMemberships) {
          const team = membership.teams.find((t) => t.id === currentTeamId);
          if (team) {
            // Use the social account's provider as the platform
            currentPlatform = membership.socialAccount.provider as PlatformKey;
            break;
          }
        }
      }

      // Build SelectedTeam object
      const currentSelectedTeam = currentTeamId
        ? { id: currentTeamId, platform: currentPlatform }
        : null;

      // Get existing selectedTeams (filter out any with same id as current)
      const prevSelectedTeams = (
        contentToValidate?.metadata?.crossPostingSettings?.selectedTeams || []
      ).filter((team) => {
        if (!currentTeamId) return true;
        return team.id !== currentTeamId;
      });

      // Merge, always include current team if available
      const mergedSelectedTeams = currentSelectedTeam
        ? [...prevSelectedTeams, currentSelectedTeam]
        : prevSelectedTeams;

      // Build a valid Content object for scheduling
      const contentToSchedule: Content = {
        id: contentToValidate?.id || "",
        socialAccountId: contentToValidate?.socialAccountId || "",
        posts: contentToValidate?.posts || {},
        status: "draft",
        tags: contentToValidate?.tags || [],
        requiresApproval: contentToValidate?.requiresApproval ?? false,
        createdAt: contentToValidate?.createdAt || new Date(),
        updatedAt: new Date(),
        groupId: contentToValidate?.groupId,
        slotId: contentToValidate?.slotId,
        teamSlotId: contentToValidate?.teamSlotId,
        campaignId: contentToValidate?.campaignId,
        teamId: contentToValidate?.teamId,
        scheduledFor: scheduledDate,
        scheduledAt: contentToValidate?.scheduledAt,
        checklist: contentToValidate?.checklist,
        metadata: {
          ...contentToValidate?.metadata,
          title: contentToValidate?.metadata?.title || "",
          createdAt: contentToValidate?.metadata?.createdAt || new Date(),
          lastEdited: contentToValidate?.metadata?.lastEdited || new Date(),
          tags: contentToValidate?.metadata?.tags || [],
          stats: contentToValidate?.metadata?.stats || {
            wordCount: 0,
            characterCount: 0,
            readingTime: "",
            postCount: 0,
          },
          crossPostingSettings: {
            enabled:
              contentToValidate?.metadata?.crossPostingSettings?.enabled ??
              false,
            selectedTeams: mergedSelectedTeams,
          },
          // Include any metadata from scheduler (stagger settings, etc.)
          ...metadata,
        },
        mediaContent: undefined,
        lastSaved: contentToValidate?.lastSaved,
      };

      // Call the schedule API
      const scheduleResponse = await fetch("/api/schedule/", {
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

      // Update local storage with scheduled status (exclude mediaContent)
      const { mediaContent: _, ...contentWithoutMediaContent } =
        contentToSchedule;
      const scheduledThread: Content = {
        ...contentWithoutMediaContent,
        status: "scheduled",
        scheduledFor: scheduledDate,
        updatedAt: new Date(),
      };

      await saveDraft(scheduledThread, true);

      // Show success message
      const postType =
        (
          (contentToValidate?.posts as Record<string, ContentPost[]>)[
            targetPlatform || "twitter"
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
          errorMessage = "Please connect a social account to schedule posts.";
        } else if (error.message.includes("authentication")) {
          errorMessage = "Please log in again to schedule posts.";
        } else {
          errorMessage = error.message;
        }
      }

      toast.error(errorMessage);
    }
  };

  const handlePublish = useCallback(
    async () => {
      if (!validatePosts()) return;
      setShowPublishConfirmation(true);
    },
    [
      // validatePosts
    ]
  );

  const handleConfirmPublish = async () => {
    setShowPublishConfirmation(false);
    setPublishingStatus("publishing");
    setPublishingError(null);

    try {
      // Get the latest content from the Main component
      const latestContent = playGroundRef.current?.getCurrentContent();

      // Use the latest content for validation and publishing
      const contentToValidate = latestContent || currentDraft;

      // First, save the latest content to ensure we have the most up-to-date version
      // Exclude mediaContent as it should only be attached during publishing
      if (contentToValidate) {
        const { mediaContent: _, ...draftWithoutMediaContent } =
          contentToValidate;
        await saveDraftAndRefresh(draftWithoutMediaContent, true);
      }
      const postsByPlatform = contentToValidate?.posts as Record<
        string,
        ContentPost[]
      >;
      let hasContent = false;
      let targetPlatform: string | null = null;

      // Check each platform for content
      for (const [platform, posts] of Object.entries(postsByPlatform || {})) {
        if (Array.isArray(posts) && posts.length > 0) {
          const hasNonEmptyContent = posts.some(
            (post) => post.content && post.content.trim().length > 0
          );
          if (hasNonEmptyContent) {
            hasContent = true;
            targetPlatform = platform;
            break;
          }
        }
      }

      if (!hasContent) {
        throw new Error(
          "Please add content to at least one platform before publishing."
        );
      }

      // Get current teamId and platform
      const currentTeamId = contentToValidate?.teamId;

      // Get the actual platform from the current team's social account
      let currentPlatform: PlatformKey = "twitter"; // fallback
      if (currentTeamId && socialAccountTeamMemberships) {
        for (const membership of socialAccountTeamMemberships) {
          const team = membership.teams.find((t) => t.id === currentTeamId);
          if (team) {
            // Use the social account's provider as the platform
            currentPlatform = membership.socialAccount.provider as PlatformKey;
            break;
          }
        }
      }

      // Build SelectedTeam object
      const currentSelectedTeam = currentTeamId
        ? { id: currentTeamId, platform: currentPlatform }
        : null;

      // Get existing selectedTeams (filter out any with same id as current)
      const prevSelectedTeams = (
        contentToValidate?.metadata?.crossPostingSettings?.selectedTeams || []
      ).filter((team) => {
        if (!currentTeamId) return true;
        return team.id !== currentTeamId;
      });

      // Merge, always include current team if available
      const mergedSelectedTeams = currentSelectedTeam
        ? [...prevSelectedTeams, currentSelectedTeam]
        : prevSelectedTeams;

      // Build a valid Content object for publishing
      const contentToPublish: Content = {
        id: contentToValidate?.id || "",
        socialAccountId: contentToValidate?.socialAccountId || "",
        posts: contentToValidate?.posts || {},
        status: "draft",
        tags: contentToValidate?.tags || [],
        requiresApproval: contentToValidate?.requiresApproval ?? false,
        createdAt: contentToValidate?.createdAt || new Date(),
        updatedAt: new Date(),
        groupId: contentToValidate?.groupId,
        slotId: contentToValidate?.slotId,
        teamSlotId: contentToValidate?.teamSlotId,
        campaignId: contentToValidate?.campaignId,
        teamId: contentToValidate?.teamId,
        scheduledFor: contentToValidate?.scheduledFor,
        scheduledAt: contentToValidate?.scheduledAt,
        checklist: contentToValidate?.checklist,
        metadata: {
          ...contentToValidate?.metadata,
          title: contentToValidate?.metadata?.title || "",
          createdAt: contentToValidate?.metadata?.createdAt || new Date(),
          lastEdited: contentToValidate?.metadata?.lastEdited || new Date(),
          tags: contentToValidate?.metadata?.tags || [],
          stats: contentToValidate?.metadata?.stats || {
            wordCount: 0,
            characterCount: 0,
            readingTime: "",
            postCount: 0,
          },
          crossPostingSettings: {
            enabled:
              contentToValidate?.metadata?.crossPostingSettings?.enabled ??
              false,
            selectedTeams: mergedSelectedTeams,
          },
        },
        mediaContent: undefined,
        lastSaved: contentToValidate?.lastSaved,
      };

      // No need to fetch media content on client side anymore
      // The server will fetch media content using the media IDs from the posts

      // Post to publish API with the new content structure
      const response = await fetch("/api/publish/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: contentToPublish,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error ||
            `Failed to post to ${targetPlatform || "social media"}. Please try again.`
        );
      }

      const result = await response.json();
      console.log("Published successfully:", result);

      // Update local storage with published status (exclude mediaContent)
      const { mediaContent: _, ...contentWithoutMediaContent } =
        contentToPublish;
      const publishedThread: Content = {
        ...contentWithoutMediaContent,
        status: "published",
        updatedAt: new Date(),
      };

      await saveDraft(publishedThread, true);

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

  // Check localStorage for reminder preference on mount
  useEffect(() => {
    const reminderDisabledFromStorage =
      localStorage.getItem("twitter-connect-reminder-disabled") === "true";
    setReminderDisabled(reminderDisabledFromStorage);
  }, []);

  // Save reminder preference to localStorage
  const handleDontRemindAgain = () => {
    localStorage.setItem("twitter-connect-reminder-disabled", "true");
    setReminderDisabled(true);
  };

  // Periodic reminder effect - show modal every 3 minutes if conditions are met
  useEffect(() => {
    // Don't set up reminders if user has Twitter or disabled reminders
    if (hasTwitterAccount || reminderDisabled || !totalCharacterCount) {
      return;
    }

    // Only start reminders after initial 100 characters and first modal has been shown
    if (totalCharacterCount >= 100 && hasShownConnectModal) {
      const reminderInterval = setInterval(() => {
        // Check conditions again in case they changed
        if (
          !hasTwitterAccount &&
          !reminderDisabled &&
          !showConnectTwitterModal
        ) {
          setShowConnectTwitterModal(true);
        }
      }, 180000); // 180 seconds = 3 minutes

      return () => clearInterval(reminderInterval);
    }
  }, [
    hasTwitterAccount,
    reminderDisabled,
    totalCharacterCount,
    hasShownConnectModal,
    showConnectTwitterModal,
  ]);

  // Check for content token in URL parameters
  useEffect(
    () => {
      const contentToken = searchParams.get("content");
      if (contentToken) {
        // Call the function to load shared draft
        loadSharedDraft(contentToken);
      }
    },
    [
      // searchParams
    ]
  );

  const handleConnectAccount = useCallback(() => {
    setShowConnectTwitterModal(true);
  }, []);

  // Character counting effect - listen for content changes in the editor
  useEffect(() => {
    const handleContentChange = (event: CustomEvent) => {
      const { characterCount } = event.detail;
      setTotalCharacterCount(characterCount);

      // Show modal if user has typed 100+ characters, doesn't have Twitter, and hasn't seen modal yet
      if (
        characterCount >= 100 &&
        !hasTwitterAccount &&
        !hasShownConnectModal &&
        !showConnectTwitterModal
      ) {
        setShowConnectTwitterModal(true);
        setHasShownConnectModal(true);
      }
    };

    window.addEventListener(
      "editorContentChange",
      handleContentChange as EventListener
    );
    return () => {
      window.removeEventListener(
        "editorContentChange",
        handleContentChange as EventListener
      );
    };
  }, [hasTwitterAccount, hasShownConnectModal, showConnectTwitterModal]);

  // Function to load a shared draft from token
  const loadSharedDraft = async (token: string) => {
    const MAX_ATTEMPTS = 5;
    const DELAY_MS = 200;
    let attempt = 0;
    let content = null;
    let newDraftId: string = token;

    while (attempt < MAX_ATTEMPTS) {
      content = await draftStorage.getContent(newDraftId);
      if (content) break;
      // Wait before retrying
      await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
      attempt++;
    }

    if (!content) {
      toast.error("Content not found");
      console.log("Content not found for ID:", newDraftId);
      return;
    }

    // Check if content is pending approval
    if (content.status === "pending_approval") {
      toast.error(
        "This content has been submitted for approval and cannot be edited. Please wait for approval."
      );
      return;
    }

    // Show the editor with the found content
    showEditor(newDraftId);

    // Show success toast
    toast.success("Content loaded successfully");
  };

  // MIGRATION LOGIC: Move guest draft to Twitter account after connect
  useEffect(() => {
    async function migrateAnyGuestDraft() {
      const twitterConnected = searchParams.get("twitter_connected");
      if (twitterConnected !== "true") return;

      // Don't show migration toast if user is coming from settings page
      // (settings page already shows a connection success toast)
      const isFromSettings =
        window.location.pathname.includes("/settings") ||
        document.referrer.includes("/settings");

      // Find ANY guest draft
      const allDrafts = await draftStorage.getContents();
      const guestDraft = allDrafts.find((d) => d.socialAccountId === "guest");
      if (guestDraft) {
        // Find first Twitter account and team
        const firstTwitterAccount = socialAccounts?.find(
          (a) => a.provider === "twitter"
        );
        let firstTeamId;
        if (firstTwitterAccount && socialAccountTeamMemberships) {
          const membership = socialAccountTeamMemberships.find(
            (m) => m.socialAccount.id === firstTwitterAccount.id
          );
          if (membership && membership.teams.length > 0) {
            firstTeamId = membership.teams[0].id;
          }
        }
        if (!firstTwitterAccount || !firstTeamId) return;
        const newDraftId = `content-${uuidv4()}`;
        const newDraft: import("@/types/drafts").Content = {
          id: newDraftId,
          socialAccountId: firstTwitterAccount.id,
          posts: {
            twitter: (
              (
                guestDraft.posts as Record<
                  string,
                  import("@/types/drafts").ContentPost[]
                >
              ).twitter ?? []
            ).map(
              (post: import("@/types/drafts").ContentPost, idx: number) => ({
                id: `post-${uuidv4()}`,
                content: post.content,
                media: post.media ? { ...post.media } : { mediaIds: [] },
                position: idx,
              })
            ),
          },
          status: "draft" as DraftStatus,
          teamId: firstTeamId,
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
        await saveDraft(newDraft, true);
        showEditor(newDraftId);
        await deleteDraft(guestDraft.id, "content");

        // Only show toast if not coming from settings
        if (!isFromSettings) {
          toast.success("Draft migrated to your Twitter account and team!");
        }
      } else {
        // ELSE LOGIC: auto-save any open non-guest draft after Twitter connect
        // Find the currently open draft
        const openDraftId = editorState.selectedDraftId;
        if (openDraftId) {
          const openDraft = await getDraftById(openDraftId, "content");
          if (openDraft && openDraft.socialAccountId !== "guest") {
            await saveDraft(openDraft, true);

            // Only show toast if not coming from settings
            if (!isFromSettings) {
              toast.success("Draft auto-saved after Twitter connect!");
            }
          }
        }
      }
    }
    migrateAnyGuestDraft();
  }, [
    searchParams,
    socialAccounts,
    // socialAccountTeamMemberships,
    // editorState.selectedDraftId,
  ]);

  // Listen for openShareModal event from SidebarItem and open the share modal for the correct draft
  useEffect(() => {
    function handleOpenShareModal(event: CustomEvent) {
      const { draftId } = event.detail || {};
      if (!draftId) return;
      // If the draft is not currently selected, select it first
      if (editorState.selectedDraftId !== draftId) {
        showEditor(draftId);
        // Wait a tick for the editor to load, then open the modal
        setTimeout(() => setShowShareModal(true), 150);
      } else {
        setShowShareModal(true);
      }
    }
    window.addEventListener(
      "openShareModal",
      handleOpenShareModal as EventListener
    );
    return () => {
      window.removeEventListener(
        "openShareModal",
        handleOpenShareModal as EventListener
      );
    };
  }, [editorState.selectedDraftId, showEditor]);

  // Listen for openSidebarActionModal event from SidebarItem
  useEffect(() => {
    function handleOpenSidebarActionModal(event: CustomEvent) {
      const { draftId, action } = event.detail || {};
      if (!draftId || !action) return;
      // If the draft is not currently selected, select it first
      if (editorState.selectedDraftId !== draftId) {
        showEditor(draftId);
        // Wait a tick for the editor to load, then open the modal
        setTimeout(() => {
          if (action === "publish") setShowPublishConfirmation(true);
          if (action === "schedule") setShowScheduler(true);
        }, 150);
      } else {
        if (action === "publish") setShowPublishConfirmation(true);
        if (action === "schedule") setShowScheduler(true);
      }
    }
    window.addEventListener(
      "openSidebarActionModal",
      handleOpenSidebarActionModal as EventListener
    );
    return () => {
      window.removeEventListener(
        "openSidebarActionModal",
        handleOpenSidebarActionModal as EventListener
      );
    };
  }, [editorState.selectedDraftId, showEditor]);

  // Allow loading to complete for both authenticated and unauthenticated users
  if (isLoading) {
    return <LoadingState />;
  }

  // Helper to get team owner's social account (copied from Main.tsx)
  const getTeamOwnerSocialAccount = () => {
    if (
      !currentTeamId ||
      !socialAccountTeamMemberships ||
      currentTeamId === userId
    ) {
      return getCurrentSocialAccount?.();
    }
    for (const membership of socialAccountTeamMemberships) {
      const team = membership.teams.find((t) => t.id === currentTeamId);
      if (team && team.ownerSocialAccount) {
        return team.ownerSocialAccount;
      }
    }
    return getCurrentSocialAccount?.();
  };
  const teamOwnerSocialAccount = getTeamOwnerSocialAccount();

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* TweetImageCard preview hidden for production/export mode */}
      {/* Mobile Sidebar Overlay */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-background bg-opacity-50 z-40 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`
        fixed md:relative md:flex-shrink-0 transition-all duration-300 z-50
        ${
          isMobileSidebarOpen
            ? "translate-x-0"
            : "-translate-x-full md:translate-x-0"
        }
      `}
      >
        <EditorSidebar />
      </div>

      {/* Main Content */}
      <div
        className={`
        flex-1 transition-all duration-300 ease-in-out relative
        ${
          editorState.isVisible && isAIChatVisible
            ? "md:mr-96" // AI chat panel: 384px
            : editorState.isVisible &&
                (isMetadataTabVisible || isCommentsVisible)
              ? "md:mr-80" // Metadata/Comments panels: 320px
              : "w-full" // No panels
        }
      `}
      >
        {/* Mobile Header - Now with transforming menu button */}
        {editorState.isVisible && (
          <div className="sticky top-0 z-40 bg-background md:hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <button
                onClick={() => setMobileSidebarOpen(!isMobileSidebarOpen)}
                className="p-1 transition-transform duration-200"
              >
                {isMobileSidebarOpen ? (
                  <X className="w-6 h-6" />
                ) : (
                  <Menu className="w-6 h-6" />
                )}
              </button>
              <h1 className="text-lg font-medium">Compose Tweet</h1>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleToggleComments}
                  className={cn(
                    "p-1 transition-transform duration-200",
                    isCommentsVisible && "text-blue-500"
                  )}
                  aria-label="Toggle comments"
                >
                  <MessageCircle
                    className={cn(
                      "w-6 h-6",
                      isCommentsVisible ? "text-blue-500" : "text-foreground"
                    )}
                  />
                </button>
                <button
                  onClick={handleToggleMetadata}
                  className={cn(
                    "p-1 transition-transform duration-200",
                    isMetadataTabVisible && "text-blue-500"
                  )}
                  aria-label="Toggle metadata"
                >
                  <Info
                    className={cn(
                      "w-6 h-6",
                      isMetadataTabVisible ? "text-blue-500" : "text-foreground"
                    )}
                  />
                </button>
              </div>
            </div>
          </div>
        )}

        {editorState.isVisible ? (
          <div className="flex flex-col h-full relative ">
            <div className="flex absolute bg-background w-full p-4 z-50 justify-between">
              <div className="flex  left-2 space-x-1 items-center">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={toggleSidebar}
                      className="p-2 hover:bg-muted rounded-full text-muted-foreground group"
                      aria-label="Toggle sidebar"
                    >
                      <ChevronLeft
                        className={cn(
                          "w-5 h-5 transition-transform duration-200",
                          isSidebarVisible
                            ? "rotate-[0deg]"
                            : "rotate-[-180deg]"
                        )}
                      />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Toggle sidebar</TooltipContent>
                </Tooltip>
                <PlatformDropdown />
              </div>
              <div className="flex space-x-3 ">
                {/* Sync Status */}
                <SyncStatus
                  {...syncStatus}
                  onRetrySync={triggerSync}
                  onConnectAccount={handleConnectAccount}
                  hasTwitterAccounts={hasTwitterAccount}
                  className="hidden md:flex"
                />

                {activeTab === "drafts" && (
                  <>
                    {/* Schedule Button */}
                    <button
                      className={cn(
                        "px-2 sm:px-4 py-1.5 rounded-full flex items-center gap-1 sm:gap-2",
                        "text-muted-foreground hover:bg-muted text-sm sm:text-base",
                        // Add a blue outline border for visibility
                        "outline outline-1 outline-blue-400"
                        // (!isValidAndAuthorized || threadContent.requiresApproval) &&
                        //   "opacity-50 cursor-not-allowed hover:bg-transparent"
                      )}
                      onClick={() => {
                        // isValidAndAuthorized &&
                        // !threadContent.requiresApproval &&
                        setShowScheduler(true);
                      }}
                      // disabled={
                      //   !isValidAndAuthorized || threadContent.requiresApproval
                      // }
                      // title={
                      //   threadContent.requiresApproval
                      //     ? "This draft requires approval and cannot be scheduled."
                      //     : !isValidToPublish
                      //       ? "Post content exceeds character limit"
                      //       : !hasTwitterConnected
                      //         ? "Connect your Twitter account to schedule posts"
                      //         : !canUserPublish
                      //           ? "Only team admins can schedule posts"
                      //           : undefined
                      // }
                    >
                      <Clock size={16} className="sm:w-[18px] sm:h-[18px]" />
                      <span>Schedule</span>
                    </button>
                  </>
                )}
                {activeTab != "published" && (
                  <>
                    {/* Publish Button */}
                    <button
                      onClick={handlePublish}
                      className={cn(
                        "px-2 sm:px-4 py-1.5 bg-blue-500 text-white rounded-full",
                        "hover:bg-blue-600 flex items-center gap-1 sm:gap-2 text-sm sm:text-base"
                        // (!isValidAndAuthorized || threadContent.requiresApproval) &&
                        //   "opacity-50 cursor-not-allowed hover:bg-blue-500"
                      )}
                      // disabled={
                      //   !isValidAndAuthorized || threadContent.requiresApproval
                      // }
                      // title={
                      //   threadContent.requiresApproval
                      //     ? "This draft requires approval and cannot be published."
                      //     : !isValidToPublish
                      //       ? "Post content exceeds character limit"
                      //       : !hasTwitterConnected
                      //         ? "Connect your Twitter account to publish posts"
                      //         : !canUserPublish
                      //           ? "Only team admins can publish posts"
                      //           : undefined
                      // }
                    >
                      <Send size={16} className="sm:w-[18px] sm:h-[18px]" />
                      <span>Publish</span>
                    </button>
                  </>
                )}
              </div>
              <div className="flex px-2 justify-end">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      className="transition-all duration-200 p-1.5 sm:p-2 hover:bg-muted rounded-full text-muted-foreground hover:text-foreground"
                      onClick={() => setShowShareModal(true)}
                      aria-label="Share draft"
                    >
                      <svg
                        className="w-4 h-4 md:block hidden sm:w-[18px] sm:h-[18px]"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
                      </svg>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Share draft</TooltipContent>
                </Tooltip>{" "}
                {/*  */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      className={cn(
                        "transition-all duration-200 p-1.5 sm:p-2 hover:bg-muted rounded-full",
                        isCommentsVisible && "text-blue-500"
                      )}
                      onClick={handleToggleComments}
                      aria-label="Toggle comments"
                    >
                      <MessageCircle
                        size={16}
                        className={cn(
                          "md:block hidden sm:w-[18px] sm:h-[18px]",
                          isCommentsVisible
                            ? "text-blue-500"
                            : "text-foreground"
                        )}
                      />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Show comments</TooltipContent>
                </Tooltip>{" "}
                {/*  */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      className={cn(
                        "transition-all duration-200 p-1.5 sm:p-2 hover:bg-muted rounded-full",
                        isMetadataTabVisible && "text-blue-500"
                      )}
                      onClick={handleToggleMetadata}
                      aria-label="Show metadata"
                    >
                      <Info
                        size={16}
                        className={cn(
                          "md:block hidden  sm:w-[18px] sm:h-[18px]",
                          isMetadataTabVisible
                            ? "text-blue-500"
                            : "text-foreground"
                        )}
                      />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Show metadata</TooltipContent>
                </Tooltip>{" "}
                {/*  */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      className={cn(
                        "transition-all duration-200 p-1.5 sm:p-2 hover:bg-muted rounded-full",
                        isAIChatVisible && "text-blue-500"
                      )}
                      onClick={handleToggleAIChat}
                      aria-label="AI Chat"
                    >
                      <Bot
                        size={16}
                        className={cn(
                          "md:block hidden sm:w-[18px] sm:h-[18px]",
                          isAIChatVisible ? "text-blue-500" : "text-foreground"
                        )}
                      />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>AI Chat</TooltipContent>
                </Tooltip>{" "}
              </div>
            </div>

            {/* Scrollable content area */}
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-[600px] mx-auto pt-20 p-4 pb-40">
                {/* Pass draftType from editorState to PlayGround */}
                <PlayGround
                  ref={playGroundRef}
                  draftId={editorState.selectedDraftId}
                  draftType={editorState.selectedDraftType as string | null}
                  // Ensure draftType is always set and PlayGround can handle all platforms
                />
              </div>
            </div>

            {/* Actions Menu */}
            <div className="fixed bottom-0 left-0 right-0 md:relative md:bottom-10 flex justify-center bg-background md:bg-transparent">
              <div className="w-full md:w-auto md:relative md:bottom-14">
                <ActionsMenu />
              </div>
            </div>
          </div>
        ) : (
          <WelcomeScreen />
        )}
      </div>

      {isCategoriesModalOpen && (
        <PromptCategoriesModal
          isOpen={isCategoriesModalOpen}
          onClose={closeCategoriesModal}
          onSelectPrompt={selectPrompt}
        />
      )}

      {/* Examples Modal */}
      {isExamplesModalOpen && (
        <PromptExamplesModal
          isOpen={isExamplesModalOpen}
          onClose={closeExamplesModal}
          selectedPrompt={selectedPrompt}
        />
      )}

      {/* Comments Panel */}
      {/* Desktop Comments Panel */}
      <div
        className={`
          hidden md:block fixed top-0 right-0 w-80 h-screen border-l bg-background border-border 
          transition-transform duration-300 ease-in-out z-40
          ${
            isCommentsVisible &&
            editorState.selectedDraftId &&
            !isMetadataTabVisible &&
            !isAIChatVisible
              ? "translate-x-0"
              : "translate-x-full"
          }
        `}
      >
        <CommentsTab />
      </div>

      {/* Metadata Panel */}
      {/* Desktop Metadata Panel */}
      <div
        className={`
          hidden md:block fixed right-0 top-0 w-80 h-screen border-l bg-background border-border 
          transition-transform duration-300 ease-in-out z-30
          ${
            isMetadataTabVisible &&
            editorState.selectedDraftId &&
            !isCommentsVisible &&
            !isAIChatVisible
              ? "translate-x-0"
              : "translate-x-full"
          }
        `}
      >
        <MetadataTab />
      </div>

      {/* Mobile Comments Panel */}
      <div
        className={`
          fixed inset-y-0 right-0 w-[80%] max-w-md z-50 md:hidden bg-background
          transition-transform duration-300 ease-in-out border-l border-border
          ${isCommentsVisible && !isMetadataTabVisible && !isAIChatVisible ? "translate-x-0" : "translate-x-full"}
        `}
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-medium">Comments</h2>
          <button
            onClick={handleToggleComments}
            className="p-2 hover:bg-muted rounded-full"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="h-[calc(100vh-4rem)] overflow-y-auto">
          <CommentsTab />
        </div>
      </div>

      {/* Mobile Metadata Panel */}
      <div
        className={`
          fixed inset-y-0 right-0 w-[80%] max-w-md z-50 md:hidden bg-background
          transition-transform duration-300 ease-in-out border-l border-border
          ${isMetadataTabVisible && !isCommentsVisible && !isAIChatVisible ? "translate-x-0" : "translate-x-full"}
        `}
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-medium">Metadata</h2>
          <button
            onClick={handleToggleMetadata}
            className="p-2 hover:bg-muted rounded-full"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="h-[calc(100vh-4rem)] overflow-y-auto">
          <MetadataTab />
        </div>
      </div>

      {/* AI Chat Panel */}
      {/* Desktop AI Chat Panel */}
      <div
        className={`
          hidden md:block fixed right-0 top-0 w-96 h-screen border-l bg-background border-border 
          transition-transform duration-300 ease-in-out z-20
          ${
            isAIChatVisible &&
            editorState.selectedDraftId &&
            !isMetadataTabVisible &&
            !isCommentsVisible
              ? "translate-x-0"
              : "translate-x-full"
          }
        `}
      >
        <AIChatTab />
      </div>

      {/* Mobile AI Chat Panel */}
      <div
        className={`
          fixed inset-y-0 right-0 w-[80%] max-w-md z-50 md:hidden bg-background
          transition-transform duration-300 ease-in-out border-l border-border
          ${isAIChatVisible && !isMetadataTabVisible && !isCommentsVisible ? "translate-x-0" : "translate-x-full"}
        `}
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-medium">AI Assistant</h2>
          <button
            onClick={handleToggleAIChat}
            className="p-2 hover:bg-muted rounded-full"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="h-[calc(100vh-4rem)] overflow-y-auto">
          <AIChatTab />
        </div>
      </div>

      {/* Mobile Backdrop */}
      <div
        className={`
          fixed inset-0 bg-background/50 backdrop-blur-sm z-40 md:hidden
          transition-opacity duration-300
          ${isMetadataTabVisible || isCommentsVisible || isAIChatVisible ? "opacity-100" : "opacity-0 pointer-events-none"}
        `}
        onClick={() => {
          if (isMetadataTabVisible) handleToggleMetadata();
          if (isCommentsVisible) handleToggleComments();
          if (isAIChatVisible) handleToggleAIChat();
        }}
      />

      {/* Connect Twitter Modal */}
      <ConnectTwitterModal
        isOpen={showConnectTwitterModal}
        onClose={() => setShowConnectTwitterModal(false)}
        onDontRemindAgain={handleDontRemindAgain}
        characterCount={totalCharacterCount}
      />

      {/* Scheduler Modal */}
      {currentDraft && (
        <>
          <SchedulePickerModal
            isOpen={showScheduler}
            onClose={() => setShowScheduler(false)}
            onSchedule={handleSchedulePost}
            teamId={currentTeamId || undefined}
            socialAccountId={
              currentDraft?.socialAccountId || getCurrentSocialAccount?.()?.id
            }
            saveContent={saveDraftAndRefresh}
          />

          {/* Publish Confirmation Modal */}

          <PublishConfirmationModal
            isOpen={showPublishConfirmation}
            onClose={() => setShowPublishConfirmation(false)}
            onConfirm={handleConfirmPublish}
            isLoading={publishingStatus === "publishing"}
            platform={(() => {
              // Get the actual platform from the current team's social account
              if (currentTeamId && socialAccountTeamMemberships) {
                for (const membership of socialAccountTeamMemberships) {
                  const team = membership.teams.find(
                    (t) => t.id === currentTeamId
                  );
                  if (team) {
                    return membership.socialAccount.provider;
                  }
                }
              }
              return "twitter"; // fallback
            })()}
            teamId={currentTeamId || undefined}
            saveContent={saveDraftAndRefresh}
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
            isThread={false}
          />
        </>
      )}

      {/* Submission Modal */}
      {/* <SubmissionModal
        isOpen={isSubmitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        onProceed={() => {
          setSubmitModalOpen(false);
          hideEditor();
          refreshSidebar();
        }}
      /> */}

      {/* Connect Twitter Modal */}
      <ConnectTwitterModal
        isOpen={showConnectTwitterModal}
        onClose={() => setShowConnectTwitterModal(false)}
        onDontRemindAgain={() => {
          localStorage.setItem("twitter-connect-reminder-disabled", "true");
          setShowConnectTwitterModal(false);
        }}
        characterCount={
          //   posts.reduce(
          //   (total: number, post: ContentPost) => total + post.content.length,
          //   0
          // )
          0
        }
      />

      {/* Share Draft Modal */}
      <SharedDraftModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        draftId={editorState.selectedDraftId!}
      />

    </div>
  );
}

export default function TwitterEditor() {
  return (
    <TooltipProvider>
      <WritingPromptProvider>
        <EmojiProvider>
          <TwitterEditorContent />
        </EmojiProvider>
      </WritingPromptProvider>
    </TooltipProvider>
  );
}
