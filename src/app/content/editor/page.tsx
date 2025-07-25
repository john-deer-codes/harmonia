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
} from "lucide-react";
import { useUserAccount } from "@/components/editor/context/account";
import { useEditor } from "@/components/editor/context/Editor";
import LoadingState from "@/components/editor/LoadingState";
import PlayGround from "@/components/editor/Main";
import MetadataTab from "@/components/editor/MetadataTab";
import CommentsTab from "@/components/editor/CommentsTab";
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

import { draftStorage } from "@/utils/localStorage";
import ConnectTwitterModal from "@/components/auth/ConnectTwitterModal";
import { EmojiProvider } from "@/components/editor/context/EmojiContext";
import { DraftStatus } from "@prisma/client";
import PlatformSwitcher from "./PlatformSwitcher";
import React from "react";
import TweetImageCard from "@/components/editor/TweetImageCard";
import * as htmlToImage from "html-to-image";
import { createRoot } from "react-dom/client";
import { getMediaFile } from "@/lib/storage/indexedDB";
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
import { Content, ContentMetadata, ContentPost } from "@/types/drafts";
import SubmissionModal from "./SubmissionModal";
import { format } from "date-fns";

function TwitterEditorContent() {
  // Fix: Move useRef to the top, before any early returns or conditionals
  const playGroundRef = useRef<any>(null);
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
  const [isPlatformSwitcherOpen, setPlatformSwitcherOpen] = useState(false);
  const [
    platformSwitcherInitialPlatforms,
    setPlatformSwitcherInitialPlatforms,
  ] = useState<any[]>([]);
  const { syncStatus, triggerSync, forceSyncItem } = useDraftStorage();
  const [showShareModal, setShowShareModal] = useState(false);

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
    const draft = editorState.selectedDraftId
      ? getDraftById(editorState.selectedDraftId, "content")
      : null;

    if (draft instanceof Promise) {
      draft.then(setCurrentDraft);
    } else {
      setCurrentDraft(draft);
    }
  }, [editorState.selectedDraftId]);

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

  const handleRepurpose = async () => {
    const newThreadId = `thread-${uuidv4()}`;
    // const threadTeamId = editedContent.teamId || selectedTeamId || undefined;
    // const repurposePosts: ContentPost[] =
    //   (editedContent.posts as Record<string, ContentPost[]>)[
    //     draftType || "twitter"
    //   ] ?? [];
    // const repurposedPosts = repurposePosts.map(
    //   (post: ContentPost, index: number) => ({
    //     ...post,
    //     position: index,
    //   })
    // );
    // const repurposedThread: Content = {
    //   id: newThreadId,
    //   socialAccountId: "",
    //   posts: { [draftType || "twitter"]: repurposedPosts },
    //   status: "draft",
    //   teamId: threadTeamId,
    //   scheduledFor: undefined,
    //   requiresApproval: false,
    //   tags: [],
    //   checklist: [],
    //   slotId: undefined,
    //   campaignId: undefined,
    //   metadata: {} as ContentMetadata,
    //   createdAt: new Date(),
    //   updatedAt: new Date(),
    // };
    // await saveDraft(repurposedThread, true);
    // hideEditor();
    // setActiveTab("drafts");
    // refreshSidebar();
  };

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

      if (!currentDraft) {
        throw new Error("No content to schedule");
      }

      // // Prepare the content for scheduling
      const contentToSchedule: Content = {
        ...currentDraft,
        scheduledFor: scheduledDate,
        status: "scheduled",
        metadata: {
          ...currentDraft.metadata,
          ...metadata, // Include any metadata from scheduler (stagger settings, etc.)
        } as ContentMetadata,
      };

      // // Call the new  schedule API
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

      // Update local content with scheduled status
      const scheduledThread: Content = {
        ...contentToSchedule,
        status: "scheduled",
        scheduledFor: scheduledDate,
      };

      // // Save to local storage
      // await saveDraft(scheduledThread, true);
      // markContentAsSaved(scheduledThread);

      // // Show success message
      const postType =
        ((currentDraft.posts as Record<string, ContentPost[]>)["twitter"] ?? [])
          .length > 1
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
      // Prepare the content in the new unified format

      // 1. Get current teamId and platform
      const currentTeamId = currentDraft?.teamId;
      // Use the selected draft type as the platform, fallback to 'twitter'
      const currentPlatform = editorState.selectedDraftType || "twitter";
      // 2. Build SelectedTeam object
      const currentSelectedTeam = currentTeamId
        ? { id: currentTeamId, platform: currentPlatform }
        : null;
      // 3. Get existing selectedTeams (filter out any with same id as current)
      const prevSelectedTeams = (
        currentDraft?.metadata?.crossPostingSettings?.selectedTeams || []
      ).filter((team) => !currentTeamId || team.id !== currentTeamId);
      // 4. Merge, always include current team if available
      const mergedSelectedTeams = currentSelectedTeam
        ? [...prevSelectedTeams, currentSelectedTeam]
        : prevSelectedTeams;

      // Build a valid Content object for publishing
      const contentToPublish: Content = {
        id: currentDraft?.id || "",
        socialAccountId: currentDraft?.socialAccountId || "", // always string
        posts: currentDraft?.posts || {},
        status: "draft",
        tags: currentDraft?.tags || [],
        requiresApproval: currentDraft?.requiresApproval ?? false,
        createdAt: currentDraft?.createdAt || new Date(),
        updatedAt: new Date(),
        groupId: currentDraft?.groupId,
        slotId: currentDraft?.slotId,
        teamSlotId: currentDraft?.teamSlotId,
        campaignId: currentDraft?.campaignId,
        teamId: currentDraft?.teamId,
        scheduledFor: currentDraft?.scheduledFor,
        scheduledAt: currentDraft?.scheduledAt,
        checklist: currentDraft?.checklist,
        metadata: {
          ...currentDraft?.metadata,
          title: currentDraft?.metadata?.title || "",
          createdAt: currentDraft?.metadata?.createdAt || new Date(),
          lastEdited: currentDraft?.metadata?.lastEdited || new Date(),
          tags: currentDraft?.metadata?.tags || [],
          stats: currentDraft?.metadata?.stats || {
            wordCount: 0,
            characterCount: 0,
            readingTime: "",
            postCount: 0,
          },
          crossPostingSettings: {
            enabled:
              currentDraft?.metadata?.crossPostingSettings?.enabled ?? false,
            selectedTeams: mergedSelectedTeams,
          },
        },
        mediaContent: undefined,
        lastSaved: currentDraft?.lastSaved,
      };

      // Build mediaContent for all platforms and posts
      const mediaContent: { [postId: string]: string[] } = {};
      const postsByPlatform = contentToPublish.posts as Record<
        string,
        ContentPost[]
      >;
      for (const platform of Object.keys(postsByPlatform)) {
        const posts = postsByPlatform[platform] || [];
        for (const post of posts) {
          if (post.media?.mediaIds && post.media.mediaIds.length > 0) {
            try {
              // Fetch all media files for this post
              // eslint-disable-next-line no-await-in-loop
              const mediaData = await Promise.all(
                post.media.mediaIds.map(async (mediaId: string) => {
                  const mediaFile = await getMediaFile(mediaId);
                  return mediaFile || "";
                })
              );
              // Filter out empty strings (failed loads)
              const validMediaData = mediaData.filter(
                (data) => data.length > 0
              );
              if (validMediaData.length > 0) {
                mediaContent[post.id] = validMediaData;
              }
            } catch (error) {
              console.error(
                `Error loading media for post ${post.id} on platform ${platform}:`,
                error
              );
              // Continue without media for this post
            }
          }
        }
      }
      if (Object.keys(mediaContent).length > 0) {
        contentToPublish.mediaContent = mediaContent;
      }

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
          errorData.error || "Failed to post to Twitter/X. Please try again."
        );
      }

      const result = await response.json();
      console.log("Published successfully:", result);

      // Update local storage with published status
      const publishedThread: Content = {
        ...contentToPublish,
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
        toast.success("Draft migrated to your Twitter account and team!");
      } else {
        // ELSE LOGIC: auto-save any open non-guest draft after Twitter connect
        // Find the currently open draft
        const openDraftId = editorState.selectedDraftId;
        if (openDraftId) {
          const openDraft = await getDraftById(openDraftId, "content");
          if (openDraft && openDraft.socialAccountId !== "guest") {
            await saveDraft(openDraft, true);
            toast.success("Draft auto-saved after Twitter connect!");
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

  // Allow loading to complete for both authenticated and unauthenticated users
  if (isLoading) {
    return <LoadingState />;
  }

  // Handler for platform changes (stub for now)
  const handlePlatformsChange = (platforms: any) => {
    // You can handle platform changes here
  };

  // When opening PlatformSwitcher, compute initialPlatforms
  const openPlatformSwitcher = () => {
    const draftId = editorState.selectedDraftId || "";
    getDraftById(draftId, "content").then((content) => {
      if (content) {
        const posts = content.posts || {};
        const platforms = [
          {
            id: "twitter",
            name: "X/Twitter",
            icon: <span className="font-bold text-white">𝕏</span>,
            available:
              Array.isArray(posts.twitter) &&
              posts.twitter.some(
                (p: any) => p && p.content && p.content.trim().length > 0
              ),
            hasDropdown: false,
            dropdownValue: "Everyone",
          },
          {
            id: "linkedIn",
            name: "LinkedIn",
            icon: <span className="text-blue-600 font-bold">in</span>,
            available:
              Array.isArray(posts.linkedIn) &&
              posts.linkedIn.some(
                (p: any) => p && p.content && p.content.trim().length > 0
              ),
          },
          {
            id: "tiktok",
            name: "TikTok",
            icon: <span className="text-pink-500 font-bold">🎵</span>,
            available:
              Array.isArray(posts.tiktok) &&
              posts.tiktok.some(
                (p: any) => p && p.content && p.content.trim().length > 0
              ),
          },
          {
            id: "threads",
            name: "Threads",
            icon: <span className="text-white">@</span>,
            available: false,
          },
          {
            id: "bluesky",
            name: "Bluesky",
            icon: <span className="text-blue-400">🦋</span>,
            available: false,
          },
          {
            id: "mastodon",
            name: "Mastodon",
            icon: <span className="text-purple-400">🐘</span>,
            available: false,
          },
        ];
        setPlatformSwitcherInitialPlatforms(platforms);
      }
      setPlatformSwitcherOpen(true);
    });
  };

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
    <div className="flex h-screen overflow-hidden bg-black text-white">
      {/* TweetImageCard preview hidden for production/export mode */}
      {/* Mobile Sidebar Overlay */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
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
          editorState.isVisible && isMetadataTabVisible && isCommentsVisible
            ? "lg:mr-[640px] md:mr-80" // Both panels on lg+, one panel on md
            : editorState.isVisible &&
                (isMetadataTabVisible || isCommentsVisible)
              ? "md:mr-80" // One panel: 320px
              : "w-full" // No panels
        }
      `}
      >
        {/* Mobile Header - Now with transforming menu button */}
        {editorState.isVisible && (
          <div className="sticky top-0 z-40 bg-black md:hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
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
                  onClick={() => setShowShareModal(true)}
                  aria-label="Share draft"
                  className={cn(
                    "p-1 transition-transform duration-200",
                    isCommentsVisible && "text-blue-500"
                  )}
                >
                  {isCommentsVisible ? (
                    <X className="w-6 h-6" />
                  ) : (
                    <svg
                      className="w-4 h-4 sm:w-[18px] sm:h-[18px]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
                    </svg>
                  )}
                </button>
                <button
                  onClick={toggleComments}
                  className={cn(
                    "p-1 transition-transform duration-200",
                    isCommentsVisible && "text-blue-500"
                  )}
                  aria-label="Toggle comments"
                >
                  <MessageCircle
                    className={cn(
                      "w-6 h-6",
                      isCommentsVisible ? "text-blue-500" : "text-white"
                    )}
                  />
                </button>
                <button
                  onClick={toggleMetadataTab}
                  className={cn(
                    "p-1 transition-transform duration-200",
                    isMetadataTabVisible && "text-blue-500"
                  )}
                  aria-label="Toggle metadata"
                >
                  <Info
                    className={cn(
                      "w-6 h-6",
                      isMetadataTabVisible ? "text-blue-500" : "text-white"
                    )}
                  />
                </button>
              </div>
            </div>
          </div>
        )}

        {editorState.isVisible ? (
          <div className="flex flex-col h-full relative ">
            <div className="flex absolute bg-black w-full p-4 z-50 justify-between">
              <div className="flex  left-2 space-x-1 items-center">
                <button
                  onClick={toggleSidebar}
                  className="p-2 hover:bg-gray-800 rounded-full text-gray-400 group"
                  title="Toggle sidebar"
                >
                  <ChevronLeft
                    className={cn(
                      "w-5 h-5 transition-transform duration-200",
                      isSidebarVisible ? "rotate-[0deg]" : "rotate-[-180deg]"
                    )}
                  />
                </button>
                <PlatformDropdown />

                <div className="flex items-center h-full">
                  <button
                    className="flex items-center justify-center p-1.5 bg-neutral-800 hover:bg-neutral-700 rounded-lg transition-colors cursor-pointer border border-neutral-700 shadow-sm"
                    style={{ width: "30px", height: "30px" }}
                    onClick={openPlatformSwitcher}
                    type="button"
                    aria-label="Open Platform Switcher"
                    title="Platforms"
                  >
                    <Menu className="w-5 h-5 text-neutral-300" />
                  </button>
                </div>
                <button
                  title="download tweets"
                  onClick={async () => {
                    // Find the current draft
                    const draftId = editorState.selectedDraftId;
                    if (!draftId) return;
                    const draft = await getDraftById(draftId, "content");
                    if (!draft || !draft.posts || !draft.posts.twitter) return;
                    // Author info
                    const authorName =
                      teamOwnerSocialAccount?.displayName ||
                      teamOwnerSocialAccount?.username ||
                      name;
                    const authorHandle = teamOwnerSocialAccount?.username
                      ? `@${teamOwnerSocialAccount.username}`
                      : handle;
                    const authorAvatar =
                      teamOwnerSocialAccount?.profileImageUrl ||
                      profileImageUrl ||
                      "/logo.png";
                    let verifiedType =
                      teamOwnerSocialAccount?.metadata?.verifiedType ||
                      teamOwnerSocialAccount?.metadata?.verified_type ||
                      "blue";
                    // Date/time
                    const now = new Date();
                    const dateStr = now.toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    });
                    // Random metrics
                    function formatK(num: number) {
                      if (num >= 1000) {
                        return (
                          (num / 1000).toFixed(num % 1000 === 0 ? 0 : 1) + "k"
                        );
                      }
                      return num.toString();
                    }
                    function getRandomMetrics() {
                      const retweets = Math.floor(Math.random() * 1901) + 100; // 100-2000
                      const likes =
                        retweets + Math.floor(Math.random() * 4901) + 100; // likes > retweets
                      return {
                        likes: formatK(likes),
                        retweets: formatK(retweets),
                      };
                    }
                    // Create a hidden container
                    const container = document.createElement("div");
                    container.style.position = "fixed";
                    container.style.left = "-9999px";
                    container.style.top = "0";
                    container.style.pointerEvents = "none";
                    container.style.display = "none";
                    document.body.appendChild(container);
                    // Render each tweet card
                    const tweetNodes: { node: HTMLElement; root: any }[] = [];
                    for (let i = 0; i < draft.posts.twitter.length; i++) {
                      const post = draft.posts.twitter[i];
                      let mediaUrl = null;
                      let hasImage = false;
                      if (
                        post.media &&
                        Array.isArray(post.media.mediaIds) &&
                        post.media.mediaIds.length > 0
                      ) {
                        // eslint-disable-next-line no-await-in-loop
                        mediaUrl = await getMediaFile(post.media.mediaIds[0]);
                        // Check if it's an image (not video)
                        if (
                          mediaUrl &&
                          /\.(jpg|jpeg|png|gif|webp)$/i.test(mediaUrl)
                        ) {
                          hasImage = true;
                        }
                      }
                      const node = document.createElement("div");
                      container.appendChild(node);
                      // Render React component into node (React 18+)
                      const root = createRoot(node);
                      root.render(
                        <TweetImageCard
                          authorName={authorName}
                          authorHandle={authorHandle}
                          authorAvatar={authorAvatar}
                          verifiedType={
                            verifiedType as import("@/components/editor/VerificationBadge").BadgeVariant
                          }
                          content={post.content}
                          date={dateStr}
                          metrics={getRandomMetrics()}
                          mediaUrl={mediaUrl}
                        />
                      );
                      tweetNodes.push({ node, root });
                    }
                    // Wait a tick for rendering
                    await new Promise((r) => setTimeout(r, 100));
                    // Export each as image
                    for (let i = 0; i < tweetNodes.length; i++) {
                      const { node, root } = tweetNodes[i];
                      // Determine export size based on presence of image
                      const hasImage = node.querySelector("img[src]") !== null;
                      const size = hasImage ? 1500 : 1000;
                      try {
                        const dataUrl = await htmlToImage.toPng(node, {
                          width: size,
                          height: size,
                          backgroundColor: "#fff",
                        });
                        const link = document.createElement("a");
                        link.href = dataUrl;
                        link.download = `tweet_${i + 1}.png`;
                        link.click();
                      } catch (e) {
                        toast.error("Failed to export tweet image");
                      } finally {
                        root.unmount();
                      }
                    }
                    // Cleanup
                    document.body.removeChild(container);
                  }}
                >
                  <Download className="w-5 h-5 text-neutral-300" />
                </button>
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
                        "text-gray-400 hover:bg-gray-800 text-sm sm:text-base",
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
                <button
                  className={cn(
                    "transition-all duration-200 p-1.5 sm:p-2 hover:bg-gray-800 rounded-full",
                    isCommentsVisible && "text-blue-500"
                  )}
                  onClick={toggleComments}
                  aria-label="Toggle comments"
                >
                  <MessageCircle
                    size={16}
                    className={cn(
                      "md:block hidden sm:w-[18px] sm:h-[18px]",
                      isCommentsVisible ? "text-blue-500" : "text-white"
                    )}
                  />
                </button>{" "}
                {/*  */}
                <button
                  className="transition-all duration-200 p-1.5 sm:p-2 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white"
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
                </button>{" "}
                {/*  */}
                <button
                  className={cn(
                    "transition-all duration-200 p-1.5 sm:p-2 hover:bg-gray-800 rounded-full",
                    isMetadataTabVisible && "text-blue-500"
                  )}
                  onClick={toggleMetadataTab}
                  aria-label="Show metadata"
                >
                  <Info
                    size={16}
                    className={cn(
                      "md:block hidden  sm:w-[18px] sm:h-[18px]",
                      isMetadataTabVisible ? "text-blue-500" : "text-white"
                    )}
                  />
                </button>{" "}
              </div>
            </div>

            {/* Scrollable content area */}
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-4xl mx-auto pt-16 p-4 pb-40">
                {/* Pass draftType from editorState to PlayGround */}
                <PlayGround
                  draftId={editorState.selectedDraftId}
                  draftType={editorState.selectedDraftType as string | null}
                  // Ensure draftType is always set and PlayGround can handle all platforms
                />
              </div>
            </div>

            {/* Actions Menu */}
            <div className="fixed bottom-0 left-0 right-0 md:relative md:bottom-10 flex justify-center bg-black md:bg-transparent">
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
          hidden lg:block fixed top-0 w-80 h-screen border-l bg-black border-gray-800 
          transition-all duration-300 ease-in-out z-40
          ${
            isCommentsVisible && editorState.selectedDraftId
              ? isMetadataTabVisible
                ? "right-80" // Position to the left of metadata panel
                : "right-0" // Normal right position when only comments visible
              : "-right-80" // Hidden off-screen
          }
        `}
      >
        <CommentsTab />
      </div>

      {/* Medium Screen Comments Panel (md to lg) */}
      <div
        className={`
          hidden md:block lg:hidden fixed top-0 w-80 h-screen border-l bg-black border-gray-800 
          transition-all duration-300 ease-in-out z-40
          ${
            isCommentsVisible &&
            editorState.selectedDraftId &&
            !isMetadataTabVisible
              ? "right-0" // Show comments only if metadata is not visible
              : "-right-80" // Hidden
          }
        `}
      >
        <CommentsTab />
      </div>

      {/* Metadata Panel */}
      {/* Desktop Metadata Panel (lg and above) */}
      <div
        className={`
          hidden lg:block fixed right-0 top-0 w-80 h-screen border-l bg-black border-gray-800 
          transition-transform duration-300 ease-in-out z-30
          ${isMetadataTabVisible && editorState.selectedDraftId ? "translate-x-0" : "translate-x-full"}
        `}
      >
        <MetadataTab />
      </div>

      {/* Medium Screen Metadata Panel (md to lg) */}
      <div
        className={`
          hidden md:block lg:hidden fixed right-0 top-0 w-80 h-screen border-l bg-black border-gray-800 
          transition-transform duration-300 ease-in-out z-30
          ${
            isMetadataTabVisible &&
            editorState.selectedDraftId &&
            !isCommentsVisible
              ? "translate-x-0" // Show metadata only if comments is not visible
              : "translate-x-full" // Hidden
          }
        `}
      >
        <MetadataTab />
      </div>

      {/* Mobile Comments Panel */}
      <div
        className={`
          fixed inset-y-0 right-0 w-[80%] max-w-md z-50 md:hidden bg-black
          transition-transform duration-300 ease-in-out border-l border-gray-800
          ${isCommentsVisible ? "translate-x-0" : "translate-x-full"}
        `}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-medium">Comments</h2>
          <button
            onClick={toggleComments}
            className="p-2 hover:bg-gray-800 rounded-full"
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
          fixed inset-y-0 right-0 w-[80%] max-w-md z-50 md:hidden bg-black
          transition-transform duration-300 ease-in-out border-l border-gray-800
          ${isMetadataTabVisible && !isCommentsVisible ? "translate-x-0" : "translate-x-full"}
        `}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-medium">Metadata</h2>
          <button
            onClick={toggleMetadataTab}
            className="p-2 hover:bg-gray-800 rounded-full"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="h-[calc(100vh-4rem)] overflow-y-auto">
          <MetadataTab />
        </div>
      </div>

      {/* Mobile Backdrop */}
      <div
        className={`
          fixed inset-0 bg-black/50 backdrop-blur-sm z-40 md:hidden
          transition-opacity duration-300
          ${isMetadataTabVisible || isCommentsVisible ? "opacity-100" : "opacity-0 pointer-events-none"}
        `}
        onClick={() => {
          if (isMetadataTabVisible) toggleMetadataTab();
          if (isCommentsVisible) toggleComments();
        }}
      />

      {/* Connect Twitter Modal */}
      <ConnectTwitterModal
        isOpen={showConnectTwitterModal}
        onClose={() => setShowConnectTwitterModal(false)}
        onDontRemindAgain={handleDontRemindAgain}
        characterCount={totalCharacterCount}
      />

      {/* Platform Switcher Modal */}
      <PlatformSwitcher
        isOpen={isPlatformSwitcherOpen}
        onClose={() => setPlatformSwitcherOpen(false)}
        onPlatformsChange={handlePlatformsChange}
        onPlatformEdit={(platformId) => {
          const draftId = editorState.selectedDraftId || "";
          const draft = getDraftById(draftId, "content");
          Promise.resolve(draft).then((content) => {
            if (content) {
              const posts = content.posts || {};
              // Only copy Twitter to LinkedIn if posts.linkedIn is missing or all posts are empty
              const linkedInEmpty =
                !Array.isArray(posts.linkedIn) ||
                posts.linkedIn.length === 0 ||
                posts.linkedIn.every(
                  (p) => !p || !p.content || p.content.trim().length === 0
                );
              if (
                platformId === "linkedIn" &&
                linkedInEmpty &&
                posts.twitter &&
                posts.twitter.length > 0
              ) {
                // Combine all Twitter post content into one string, separated by two newlines
                const combinedContent = posts.twitter
                  .map((post) => post.content)
                  .join("\n\n");
                // Merge all media fields from all Twitter posts
                const allMediaIds = posts.twitter.flatMap(
                  (post) => post.media?.mediaIds || []
                );
                const allUrls = posts.twitter.flatMap(
                  (post) => post.media?.urls || []
                );
                // Merge descriptions and taggedUsers
                const allDescriptions = posts.twitter.reduce(
                  (acc, post) => {
                    if (post.media?.descriptions) {
                      Object.entries(post.media.descriptions).forEach(
                        ([mediaId, desc]) => {
                          acc[mediaId] = desc;
                        }
                      );
                    }
                    return acc;
                  },
                  {} as { [mediaId: string]: string }
                );
                const allTaggedUsers = posts.twitter.reduce(
                  (acc, post) => {
                    if (post.media?.taggedUsers) {
                      Object.entries(post.media.taggedUsers).forEach(
                        ([mediaId, users]) => {
                          acc[mediaId] = users;
                        }
                      );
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
                posts.linkedIn = [
                  {
                    id: `linkedin-${posts.twitter[0].id}`,
                    content: combinedContent,
                    media: mergedMedia,
                    position: 0,
                  },
                ];
                // Save the updated draft
                saveDraft({ ...content, posts }, true).then(() => {
                  setTimeout(() => {
                    getDraftById(draftId, "content").then((reloaded) => {
                      window.dispatchEvent(
                        new CustomEvent("reloadEditorDraft", {
                          detail: { draftId },
                        })
                      );
                    });
                  }, 200);
                });
              }
              // --- Twitter to TikTok conversion ---
              const tiktokEmpty =
                !Array.isArray(posts.tiktok) ||
                posts.tiktok.length === 0 ||
                posts.tiktok.every(
                  (p) => !p || !p.content || p.content.trim().length === 0
                );
              if (
                platformId === "tiktok" &&
                tiktokEmpty &&
                posts.twitter &&
                posts.twitter.length > 0
              ) {
                // Combine all Twitter post content into one string, separated by two newlines
                const combinedContent = posts.twitter
                  .map((post) => post.content)
                  .join("\n\n");
                // Merge all media fields from all Twitter posts
                const allMediaIds = posts.twitter.flatMap(
                  (post) => post.media?.mediaIds || []
                );
                const allUrls = posts.twitter.flatMap(
                  (post) => post.media?.urls || []
                );
                // Merge descriptions and taggedUsers
                const allDescriptions = posts.twitter.reduce(
                  (acc, post) => {
                    if (post.media?.descriptions) {
                      Object.entries(post.media.descriptions).forEach(
                        ([mediaId, desc]) => {
                          acc[mediaId] = desc;
                        }
                      );
                    }
                    return acc;
                  },
                  {} as { [mediaId: string]: string }
                );
                const allTaggedUsers = posts.twitter.reduce(
                  (acc, post) => {
                    if (post.media?.taggedUsers) {
                      Object.entries(post.media.taggedUsers).forEach(
                        ([mediaId, users]) => {
                          acc[mediaId] = users;
                        }
                      );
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
                posts.tiktok = [
                  {
                    id: `tiktok-${posts.twitter[0].id}`,
                    content: combinedContent,
                    media: mergedMedia,
                    position: 0,
                  },
                ];
                // Save the updated draft
                saveDraft({ ...content, posts }, true).then(() => {
                  setTimeout(() => {
                    getDraftById(draftId, "content").then((reloaded) => {
                      window.dispatchEvent(
                        new CustomEvent("reloadEditorDraft", {
                          detail: { draftId },
                        })
                      );
                    });
                  }, 200);
                });
              }
            }
            setDraftType(platformId as any);
            setPlatformSwitcherOpen(false);
          });
        }}
        initialPlatforms={platformSwitcherInitialPlatforms}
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
            currentDraft={currentDraft}
            saveContent={saveDraft}
          />

          {/* Publish Confirmation Modal */}

          <PublishConfirmationModal
            isOpen={showPublishConfirmation}
            onClose={() => setShowPublishConfirmation(false)}
            onConfirm={handleConfirmPublish}
            content={
              currentDraft ??
              ({
                posts: {},
              } as Content)
            }
            isLoading={publishingStatus === "publishing"}
            platform={editorState.selectedDraftType || "twitter"}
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
    <WritingPromptProvider>
      <EmojiProvider>
        <TwitterEditorContent />
      </EmojiProvider>
    </WritingPromptProvider>
  );
}

const PlatformDropdown = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { editorState, setDraftType, selectedDraftType } = useEditor();

  const platforms = [
    {
      id: "twitter",
      name: "X/Twitter",
      icon: <IconBrandX />,
    },
    {
      id: "linkedIn",
      name: "LinkedIn",
      icon: <IconBrandLinkedin />,
    },
    {
      id: "tiktok",
      name: "TikTok",
      icon: <IconBrandTiktok />,
    },
  ];

  const selectedPlatform =
    platforms.find((p) => p.id === editorState.selectedDraftType) ||
    platforms[0];

  return (
    <div className="relative">
      {/* Selected item button */}
      <button
        className="flex items-center justify-center p-1.5 bg-neutral-800 hover:bg-neutral-700 rounded-lg transition-colors cursor-pointer ring-2 ring-inset ring-neutral-700 focus:ring-4 focus:ring-inset focus:ring-blue-500 relative"
        style={{ width: "30px", height: "30px" }}
        onClick={() => setIsOpen(!isOpen)}
        type="button"
        aria-label={`Current platform: ${selectedPlatform.name}. Click to change.`}
      >
        <span className="relative flex items-center justify-center w-full h-full">
          <span className="absolute inset-0 rounded-full ring-2 ring-inset ring-neutral-800 pointer-events-none" />
          <span className="w-5 h-5 flex items-center justify-center relative z-10">
            {selectedPlatform.icon}
          </span>
        </span>
        {/* Dropdown indicator */}
        <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-neutral-600 rounded-full flex items-center justify-center">
          <span
            className={`w-1 h-1 border-l border-b border-neutral-400 transform transition-transform duration-200 ${isOpen ? "rotate-45" : "-rotate-45"}`}
          />
        </span>
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 bg-neutral-900 rounded-lg p-0.5 shadow-lg border border-neutral-800 z-50">
          {platforms.map((platform) => {
            const isSelected = editorState.selectedDraftType === platform.id;
            return (
              <button
                key={platform.id}
                className={`
                  flex items-center justify-center
                  p-1.5
                  bg-neutral-800
                  hover:bg-neutral-700
                  rounded-lg
                  transition-colors
                  cursor-pointer
                  ring-2 ring-inset ring-neutral-700
                  focus:ring-4 focus:ring-inset focus:ring-blue-500
                  mb-1 last:mb-0
                  ${isSelected ? "ring-blue-500 bg-neutral-700" : ""}
                `}
                style={{ width: "30px", height: "30px" }}
                onClick={() => {
                  setDraftType(platform.id as any);
                  setIsOpen(false);
                }}
                type="button"
                aria-label={`Switch to ${platform.name}`}
              >
                <span className="relative flex items-center justify-center w-full h-full">
                  <span className="absolute inset-0 rounded-full ring-2 ring-inset ring-neutral-800 pointer-events-none" />
                  <span
                    className={`
                      w-5 h-5 flex items-center justify-center relative z-10 transition-transform duration-300
                      ${isSelected ? "scale-110" : "scale-100"}
                    `}
                    style={
                      isSelected
                        ? {
                            animation:
                              "slideInPlatform 0.35s cubic-bezier(0.4,0,0.2,1)",
                          }
                        : {}
                    }
                  >
                    {platform.icon}
                  </span>
                </span>
                <style jsx>{`
                  @keyframes slideInPlatform {
                    0% {
                      transform: translateY(10px) scale(0.95);
                      opacity: 0.5;
                    }
                    60% {
                      transform: translateY(-4px) scale(1.08);
                      opacity: 1;
                    }
                    100% {
                      transform: translateY(0) scale(1.1);
                      opacity: 1;
                    }
                  }
                `}</style>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
