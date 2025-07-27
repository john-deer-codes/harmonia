// components/Editor/context/Editor.tsx
"use client";
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from "react";
import { Content, ContentMetadata, PlatformKey } from "@/types/drafts";
import { v4 as uuidv4 } from "uuid";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { UserDetails, draftStorage } from "@/utils/localStorage";
import { useUserAccount } from "./account";
import { mapTabToTweetStatus, Tab } from "@/utils/tweetUtils";
import { userPreferencesManager } from "@/utils/preferencesManager";
import { toast } from "react-hot-toast";
import { DraftStatus } from "@prisma/client";

type EditorState = {
  isVisible: boolean;
  selectedDraftId: string | null;
  selectedDraftType: PlatformKey;
  selectedItemStatus?: DraftStatus;
};

type EditorContextType = {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  editorState: EditorState;
  selectedDraftType: PlatformKey;
  showEditor: (draftId?: string) => void;
  hideEditor: () => void;
  loadDraft: () => Promise<Content | null>;
  loadScheduledItem: () => Promise<Content | null>;
  refreshSidebar: () => void;
  refreshCounter: number;
  isSidebarVisible: boolean;
  toggleSidebar: () => void;
  isMetadataTabVisible: boolean;
  toggleMetadataTab: () => void;
  isCommentsVisible: boolean;
  toggleComments: () => void;
  handleNewDraft: () => void;
  handleScheduleDraft: () => void;
  handlePublishDraft: () => void;
  isSubmitModalOpen: boolean;
  setSubmitModalOpen: (open: boolean) => void;
  selectedTeamId: string | null;
  setSelectedTeamId: (teamId: string | null) => void;
  isTeamAdmin: boolean;
  isLoadingPreferences: boolean;
  saveDraft: (data: Content, immediate?: boolean) => Promise<void>;
  deleteDraft: (id: string, type: "content") => Promise<void>;
  getDraftById: (id: string, type: "content") => Promise<Content | null>;
  setDraftType: (type: PlatformKey) => void;
};

const EditorContext = createContext<EditorContextType | undefined>(undefined);

export function EditorProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<Tab>("drafts");
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [isSidebarVisible, setIsSidebarVisible] = useState(true);
  const [isMetadataTabVisible, setIsMetadataTabVisible] = useState(false);
  const [isCommentsVisible, setIsCommentsVisible] = useState(false);
  const [isLoadingPreferences, setIsLoadingPreferences] = useState(true);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);

  const {
    selectedTeamId,
    setSelectedTeamId,
    isTeamAdmin: checkIsTeamAdmin,
    getTeamSocialAccount,
    getCurrentSocialAccount,
  } = useUserAccount();

  // Get the current team's social account provider to determine default platform
  const getCurrentTeamProvider = useCallback(() => {
    if (!selectedTeamId) {
      return "twitter"; // fallback to twitter if no team selected
    }

    const teamSocialAccount = getTeamSocialAccount(selectedTeamId);

    if (!teamSocialAccount) {
      return "twitter"; // fallback to twitter if no social account
    }

    // Map provider to platform ID (handle case variations)
    const provider = teamSocialAccount.provider.toLowerCase();
    let result: PlatformKey = "twitter"; // default fallback

    if (provider === "twitter") {
      result = "twitter";
    } else if (provider === "linkedin") {
      result = "linkedIn";
    } else if (provider === "tiktok") {
      result = "tiktok";
    }

    return result;
  }, [selectedTeamId, getTeamSocialAccount]);

  const [editorState, setEditorState] = useState<EditorState>({
    isVisible: false,
    selectedDraftId: null,
    selectedDraftType: "twitter", // This will be updated in useEffect
  });

  // Update the default draft type when team changes
  useEffect(() => {
    const defaultPlatform = getCurrentTeamProvider();

    setEditorState((prev) => ({
      ...prev,
      selectedDraftType: defaultPlatform,
    }));
  }, [getCurrentTeamProvider]);

  const setDraftType = useCallback((type: PlatformKey) => {
    setEditorState((prev) => ({ ...prev, selectedDraftType: type }));
  }, []);

  // Use our new storage hook
  const {
    currentUserId,
    userDetails,
    saveContent,
    deleteContent,
    getContent,
    refresh: refreshStorage,
    saveUserDetails,
  } = useDraftStorage();

  // Load user preferences on mount
  useEffect(() => {
    const loadPreferences = async () => {
      try {
        setIsLoadingPreferences(true);
        const [sidebarVisible, metadataTabVisible] = await Promise.all([
          userPreferencesManager.getSidebarVisible(),
          userPreferencesManager.getMetadataTabVisible(),
        ]);

        setIsSidebarVisible(sidebarVisible);
        setIsMetadataTabVisible(metadataTabVisible);
      } catch (error) {
        console.error("Error loading user preferences:", error);
        setIsSidebarVisible(true);
        setIsMetadataTabVisible(false);
      } finally {
        setIsLoadingPreferences(false);
      }
    };

    if (typeof window !== "undefined") {
      loadPreferences();
    } else {
      setIsLoadingPreferences(false);
    }
  }, []);

  const toggleSidebar = useCallback(async () => {
    const newValue = !isSidebarVisible;
    setIsSidebarVisible(newValue);

    try {
      await userPreferencesManager.setSidebarVisible(newValue);
    } catch (error) {
      console.error("Error saving sidebar preference:", error);
    }
  }, [isSidebarVisible]);

  const toggleMetadataTab = useCallback(async () => {
    const newValue = !isMetadataTabVisible;
    setIsCommentsVisible(false);
    setIsMetadataTabVisible(newValue);

    // On screens smaller than large, if we're showing metadata, hide comments
    if (newValue && typeof window !== "undefined") {
      const isLargeScreen = window.matchMedia("(min-width: 1024px)").matches;
      if (!isLargeScreen && isCommentsVisible) {
        setIsCommentsVisible(false);
      }
    }

    try {
      await userPreferencesManager.setMetadataTabVisible(newValue);
    } catch (error) {
      console.error("Error saving metadata tab preference:", error);
    }
  }, [isMetadataTabVisible, isCommentsVisible]);

  const toggleComments = useCallback(() => {
    const newCommentsVisible = !isCommentsVisible;
    setIsMetadataTabVisible(false);
    setIsCommentsVisible(newCommentsVisible);

    // On screens smaller than large, if we're showing comments, hide metadata
    if (newCommentsVisible && typeof window !== "undefined") {
      const isLargeScreen = window.matchMedia("(min-width: 1024px)").matches;
      if (!isLargeScreen && isMetadataTabVisible) {
        setIsMetadataTabVisible(false);
      }
    }
  }, [isCommentsVisible, isMetadataTabVisible]);

  // ================== Editor Management ==================

  const showEditor = useCallback(
    async (draftId?: string, platform?: PlatformKey) => {
      const selectedPlatform = platform || getCurrentTeamProvider();
      if (activeTab === "scheduled" || activeTab === "published") {
        if (draftId) {
          setEditorState({
            isVisible: true,
            selectedDraftId: draftId,
            selectedDraftType: selectedPlatform,
            selectedItemStatus: activeTab,
          });
        }
        return;
      }

      // Handle draft creation/editing
      if (activeTab === "drafts") {
        if (!draftId) {
          // Create new content
          console.log("Creating new content");

          // Get current social account ID
          const currentSocialAccount = getCurrentSocialAccount?.();
          const socialAccountId = currentSocialAccount?.id;

          if (!socialAccountId) {
            console.warn(
              "No social account available, creating draft as guest"
            );
            toast.error(
              "You can start writing, but connect a social account to save and publish."
            );
          }

          const contentId = `content-${uuidv4()}`;
          const creationDate = new Date();

          const newContent: Content = {
            id: contentId,
            socialAccountId: socialAccountId || "guest",
            posts: {
              [selectedPlatform]: [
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
            metadata: {} as ContentMetadata,
            createdAt: creationDate,
            updatedAt: creationDate,
          };

          // Save the new content to storage first
          try {
            await saveContent(newContent, true);
          } catch (error) {
            console.error("Error saving new content:", error);
          }

          setEditorState({
            isVisible: true,
            selectedDraftId: newContent.id,
            selectedDraftType: selectedPlatform,
            selectedItemStatus: mapTabToTweetStatus(activeTab),
          });
        } else {
          // Edit existing content
          setEditorState({
            isVisible: true,
            selectedDraftId: draftId,
            selectedDraftType: selectedPlatform,
            selectedItemStatus: mapTabToTweetStatus(activeTab),
          });
        }
      }
    },
    [
      activeTab,
      selectedTeamId,
      currentUserId,
      mapTabToTweetStatus,
      saveContent,
      getCurrentSocialAccount,
      getCurrentTeamProvider,
    ]
  );

  const hideEditor = useCallback(() => {
    const defaultPlatform = getCurrentTeamProvider();
    setEditorState({
      isVisible: false,
      selectedDraftId: null,
      selectedDraftType: defaultPlatform,
    });
  }, [getCurrentTeamProvider]);

  // ================== Data Loading ==================

  const loadScheduledItem = useCallback(async (): Promise<Content | null> => {
    if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
      return null;
    }

    try {
      const content = await getContent(editorState.selectedDraftId);
      if (
        content &&
        (content.status === "scheduled" || content.status === "published")
      ) {
        return content;
      }

      return null;
    } catch (error) {
      console.error("Error loading scheduled item:", error);
      return null;
    }
  }, [editorState.selectedDraftId, editorState.selectedDraftType, getContent]);

  const loadDraft = useCallback(async (): Promise<Content | null> => {
    if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
      return null;
    }

    try {
      const content = await getContent(editorState.selectedDraftId);
      if (content) {
        // Return any content that exists, not just drafts
        // The calling component can decide what to do based on status
        return content;
      }

      return null;
    } catch (error) {
      console.error("Error loading draft:", error);
      return null;
    }
  }, [editorState.selectedDraftId, editorState.selectedDraftType, getContent]);

  // ================== Storage Operations ==================

  const saveDraft = useCallback(
    async (data: Content, immediate = false) => {
      try {
        await saveContent(data, immediate);
      } catch (error) {
        console.error("Error saving draft:", error);
        throw error;
      }
    },
    [saveContent]
  );

  const refreshSidebar = useCallback(() => {
    setRefreshCounter((prev) => prev + 1);
    refreshStorage(); // Also refresh the underlying storage
  }, [refreshStorage]);

  const deleteDraft = useCallback(
    async (id: string, type: "content") => {
      try {
        console.log("🔍 Deleting draft:", id);
        await deleteContent(id);

        // Close editor if we're deleting the currently open item
        if (editorState.selectedDraftId === id) {
          console.log("🔍 Deleted draft was currently open, hiding editor");
          hideEditor();
        }

        // Always refresh sidebar after deletion to update the list
        console.log("🔍 Refreshing sidebar after draft deletion");
        refreshSidebar();
      } catch (error) {
        console.error("Error deleting draft:", error);
        throw error;
      }
    },
    [deleteContent, editorState.selectedDraftId, hideEditor, refreshSidebar]
  );

  const getDraftById = useCallback(
    async (id: string, type: "content") => {
      try {
        return await getContent(id);
      } catch (error) {
        console.error("Error getting draft:", error);
        return null;
      }
    },
    [getContent]
  );

  // ================== Keyboard Shortcuts ==================

  useEffect(() => {
    const handleTabSwitch = (e: CustomEvent<Tab>) => {
      setActiveTab(e.detail);
    };

    const handleNewDraft = () => {
      showEditor();
    };

    const handleScheduleDraft = () => {
      window.dispatchEvent(new CustomEvent("openScheduler"));
    };

    const handlePublishDraft = () => {
      window.dispatchEvent(new CustomEvent("publishCurrent"));
    };

    const handleToggleSidebar = () => {
      toggleSidebar();
    };

    window.addEventListener("switchTab", handleTabSwitch as EventListener);
    window.addEventListener("newDraft", handleNewDraft);
    window.addEventListener("scheduleDraft", handleScheduleDraft);
    window.addEventListener("publishDraft", handlePublishDraft);
    window.addEventListener("toggleSidebar", handleToggleSidebar);

    return () => {
      window.removeEventListener("switchTab", handleTabSwitch as EventListener);
      window.removeEventListener("newDraft", handleNewDraft);
      window.removeEventListener("scheduleDraft", handleScheduleDraft);
      window.removeEventListener("publishDraft", handlePublishDraft);
      window.removeEventListener("toggleSidebar", handleToggleSidebar);
    };
  }, [showEditor, toggleSidebar]);

  // Reset editor state when tab changes
  useEffect(() => {
    // Only reset if leaving the editor (e.g., going to a dashboard tab)
    if (
      activeTab !== "drafts" &&
      activeTab !== "scheduled" &&
      activeTab !== "published"
    ) {
      const defaultPlatform = getCurrentTeamProvider();
      setEditorState({
        isVisible: false,
        selectedDraftId: null,
        selectedDraftType: defaultPlatform,
      });
    }
    // Otherwise, do not reset the platform when opening a draft
  }, [activeTab, getCurrentTeamProvider]);

  // Hide metadata tab if editor is not visible
  useEffect(() => {
    if (!editorState.isVisible) {
      setIsMetadataTabVisible(false);
    }
  }, [editorState.isVisible]);

  // Refresh drafts when team changes to ensure proper filtering
  useEffect(() => {
    if (selectedTeamId !== null) {
      refreshSidebar();
    }
  }, [selectedTeamId, refreshSidebar]);

  const contextValue: EditorContextType = {
    activeTab,
    setActiveTab,
    editorState,
    selectedDraftType: editorState.selectedDraftType,
    showEditor,
    hideEditor,
    loadDraft,
    loadScheduledItem,
    refreshSidebar,
    refreshCounter,
    isSidebarVisible,
    toggleSidebar,
    isMetadataTabVisible,
    toggleMetadataTab,
    isCommentsVisible,
    toggleComments,
    handleNewDraft: () => window.dispatchEvent(new CustomEvent("newDraft")),
    handleScheduleDraft: () =>
      window.dispatchEvent(new CustomEvent("scheduleDraft")),
    handlePublishDraft: () =>
      window.dispatchEvent(new CustomEvent("publishDraft")),
    isSubmitModalOpen,
    setSubmitModalOpen: setIsSubmitModalOpen,
    selectedTeamId,
    setSelectedTeamId,
    isTeamAdmin: selectedTeamId ? checkIsTeamAdmin(selectedTeamId) : false,
    isLoadingPreferences,
    saveDraft,
    deleteDraft,
    getDraftById,
    setDraftType,
  };

  return (
    <EditorContext.Provider value={contextValue}>
      {children}
    </EditorContext.Provider>
  );
}

export function useEditor() {
  const context = useContext(EditorContext);
  if (context === undefined) {
    throw new Error("useEditor must be used within a EditorProvider");
  }
  return context;
}
