// components/Editor/context/Editor.tsx
"use client";
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from "react";
import { Tweet, Thread, ThreadWithTweets, DraftStatus } from "@/types/drafts";
import { v4 as uuidv4 } from "uuid";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { useTeam } from "./TeamContext";
import { mapTabToTweetStatus, Tab } from "@/utils/tweetUtils";
import { userPreferencesManager } from "@/utils/preferencesManager";

type EditorState = {
  isVisible: boolean;
  selectedDraftId: string | null;
  selectedDraftType: "thread" | null;
  selectedItemStatus?: DraftStatus;
};

type EditorContextType = {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  editorState: EditorState;
  showEditor: (draftId?: string) => void;
  hideEditor: () => void;
  loadDraft: () => Promise<ThreadWithTweets | null>;
  loadScheduledItem: () => Promise<ThreadWithTweets | null>;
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

  // New storage-related methods
  saveDraft: (
    data: Tweet | { thread: Thread; tweets: Tweet[] },
    immediate?: boolean
  ) => Promise<void>;
  deleteDraft: (id: string, type: "tweet" | "thread") => Promise<void>;
  getDraftById: (
    id: string,
    type: "tweet" | "thread"
  ) => Promise<Tweet | ThreadWithTweets | null>;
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

  const [editorState, setEditorState] = useState<EditorState>({
    isVisible: false,
    selectedDraftId: null,
    selectedDraftType: null,
  });

  // Use our new storage hook
  const {
    currentUserId,
    userDetails,
    saveTweet,
    saveThread,
    deleteTweet: deleteStoredTweet,
    deleteThread: deleteStoredThread,
    getTweet,
    getThreadWithTweets,
    refresh: refreshStorage,
    saveUserDetails,
  } = useDraftStorage();

  const {
    selectedTeamId,
    setSelectedTeamId,
    isTeamAdmin: checkIsTeamAdmin,
  } = useTeam();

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
    async (draftId?: string) => {
      if (activeTab === "scheduled" || activeTab === "published") {
        if (draftId) {
          setEditorState({
            isVisible: true,
            selectedDraftId: draftId,
            selectedDraftType: "thread",
            selectedItemStatus: activeTab,
          });
        }
        return;
      }

      // Handle draft creation/editing
      if (activeTab === "drafts") {
        if (!draftId) {
          // Create new tweet
          console.log("Creating new tweet");
          const threadNewId = `thread-${uuidv4()}`;
          const tweetNewId = `tweet-${uuidv4()}`;

          const creationDate = new Date();

          const newTweet: Tweet = {
            id: tweetNewId,
            content: "",
            media: { mediaIds: [] },
            createdAt: creationDate,
            threadId: threadNewId,
            position: 0,
          };

          const newThread: Thread = {
            id: threadNewId,
            userId: currentUserId || "guest-user",
            status: "draft",
            tweetIds: [newTweet.id],
            createdAt: creationDate,
            teamId: selectedTeamId ?? undefined,
          };

          try {
            await saveThread(newThread, [newTweet], true);
            // await saveTweet(newTweet, true);

            setEditorState({
              isVisible: true,
              selectedDraftId: newThread.id,
              selectedDraftType: "thread",
              selectedItemStatus: mapTabToTweetStatus(activeTab),
            });
            setRefreshCounter((prev) => prev + 1);
          } catch (error) {
            console.error("Error creating new tweet:", error);
          }
        } else {
          setEditorState({
            isVisible: true,
            selectedDraftId: draftId,
            selectedDraftType: "thread",
            selectedItemStatus: mapTabToTweetStatus(activeTab),
          });
          setRefreshCounter((prev) => prev + 1);
        }
      }
    },
    [activeTab, selectedTeamId, saveThread, currentUserId, mapTabToTweetStatus]
  );

  const hideEditor = useCallback(() => {
    setEditorState({
      isVisible: false,
      selectedDraftId: null,
      selectedDraftType: null,
    });
    setRefreshCounter((prev) => prev + 1);
  }, []);

  // ================== Data Loading ==================

  const loadScheduledItem =
    useCallback(async (): Promise<ThreadWithTweets | null> => {
      if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
        return null;
      }

      try {
        const thread = await getThreadWithTweets(editorState.selectedDraftId);
        if (
          thread &&
          (thread.status === "scheduled" || thread.status === "published")
        ) {
          return thread;
        }

        return null;
      } catch (error) {
        console.error("Error loading scheduled item:", error);
        return null;
      }
    }, [
      editorState.selectedDraftId,
      editorState.selectedDraftType,
      getTweet,
      getThreadWithTweets,
    ]);

  const loadDraft = useCallback(async (): Promise<ThreadWithTweets | null> => {
    if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
      return null;
    }

    try {
      const thread = await getThreadWithTweets(editorState.selectedDraftId);
      if (thread && thread.status === "draft") {
        return thread;
      }

      return null;
    } catch (error) {
      console.error("Error loading draft:", error);
      return null;
    }
  }, [
    editorState.selectedDraftId,
    editorState.selectedDraftType,
    getTweet,
    getThreadWithTweets,
  ]);

  // ================== Storage Operations ==================

  const saveDraft = useCallback(
    async (
      data: Tweet | { thread: Thread; tweets: Tweet[] },
      immediate = false
    ) => {
      try {
        if ("thread" in data) {
          // It's a thread with tweets
          await saveThread(data.thread, data.tweets, immediate);
        } else {
          // It's a single tweet
          await saveTweet(data, immediate);
        }
      } catch (error) {
        console.error("Error saving draft:", error);
        throw error;
      }
    },
    [saveTweet, saveThread]
  );

  const deleteDraft = useCallback(
    async (id: string, type: "tweet" | "thread") => {
      try {
        if (type === "tweet") {
          await deleteStoredTweet(id);
        } else {
          await deleteStoredThread(id);
        }

        // Close editor if we're deleting the currently open item
        if (editorState.selectedDraftId === id) {
          hideEditor();
        }
      } catch (error) {
        console.error("Error deleting draft:", error);
        throw error;
      }
    },
    [
      deleteStoredTweet,
      deleteStoredThread,
      editorState.selectedDraftId,
      hideEditor,
    ]
  );

  const getDraftById = useCallback(
    async (id: string, type: "tweet" | "thread") => {
      try {
        if (type === "tweet") {
          return await getTweet(id);
        } else {
          return await getThreadWithTweets(id);
        }
      } catch (error) {
        console.error("Error getting draft:", error);
        return null;
      }
    },
    [getTweet, getThreadWithTweets]
  );

  const refreshSidebar = useCallback(() => {
    setRefreshCounter((prev) => prev + 1);
    refreshStorage(); // Also refresh the underlying storage
  }, [refreshStorage]);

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
    setEditorState({
      isVisible: false,
      selectedDraftId: null,
      selectedDraftType: null,
    });
  }, [activeTab]);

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

    // New storage methods
    saveDraft,
    deleteDraft,
    getDraftById,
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
