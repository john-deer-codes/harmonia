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
  selectedDraftType: "tweet" | "thread" | null;
  selectedItemStatus?: DraftStatus;
};

type EditorContextType = {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  editorState: EditorState;
  showEditor: (draftId?: string, type?: "tweet" | "thread") => void;
  hideEditor: () => void;
  loadDraft: () => Promise<Tweet | ThreadWithTweets | null>;
  loadScheduledItem: () => Promise<Tweet | ThreadWithTweets | null>;
  refreshSidebar: () => void;
  refreshCounter: number;
  isSidebarVisible: boolean;
  toggleSidebar: () => void;
  isMetadataTabVisible: boolean;
  toggleMetadataTab: () => void;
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
  saveDraft: (data: Tweet | { thread: Thread; tweets: Tweet[] }, immediate?: boolean) => Promise<void>;
  deleteDraft: (id: string, type: "tweet" | "thread") => Promise<void>;
  getDraftById: (id: string, type: "tweet" | "thread") => Promise<Tweet | ThreadWithTweets | null>;
};

const EditorContext = createContext<EditorContextType | undefined>(undefined);

export function EditorProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<Tab>("drafts");
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [isSidebarVisible, setIsSidebarVisible] = useState(true);
  const [isMetadataTabVisible, setIsMetadataTabVisible] = useState(false);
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

    try {
      await userPreferencesManager.setMetadataTabVisible(newValue);
    } catch (error) {
      console.error("Error saving metadata tab preference:", error);
    }
  }, [isMetadataTabVisible]);

  // ================== Editor Management ==================

  const showEditor = useCallback(
    async (draftId?: string, type?: "tweet" | "thread") => {
      if (activeTab === "scheduled" || activeTab === "published") {
        if (draftId) {
          setEditorState({
            isVisible: true,
            selectedDraftId: draftId,
            selectedDraftType: type || "tweet",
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
          const newId = `tweet-${uuidv4()}`;
          const newTweet: Tweet = {
            id: newId,
            content: "",
            media: { mediaIds: [] },
            tags: [],
            createdAt: new Date(),
            status: "draft",
            teamId: selectedTeamId || undefined,
          };

          try {
            await saveTweet(newTweet, false); // Don't force immediate sync for new empty drafts
            setEditorState({
              isVisible: true,
              selectedDraftId: newId,
              selectedDraftType: "tweet",
              selectedItemStatus: mapTabToTweetStatus(activeTab),
            });
            setRefreshCounter((prev) => prev + 1);
          } catch (error) {
            console.error("Error creating new tweet:", error);
          }
        } else {
          // Load existing draft
          let draftType = type;
          if (!draftType) {
            try {
              // Check if it's a thread first
              const thread = await getThreadWithTweets(draftId);
              draftType = thread ? "thread" : "tweet";
            } catch (error) {
              console.error("Error determining draft type:", error);
              draftType = "tweet"; // fallback
            }
          }

          setEditorState({
            isVisible: true,
            selectedDraftId: draftId,
            selectedDraftType: draftType || "tweet",
            selectedItemStatus: mapTabToTweetStatus(activeTab),
          });
          setRefreshCounter((prev) => prev + 1);
        }
      }
    },
    [activeTab, selectedTeamId, saveTweet, getThreadWithTweets]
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

  const loadScheduledItem = useCallback(async (): Promise<
    Tweet | ThreadWithTweets | null
  > => {
    if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
      return null;
    }

    try {
      if (editorState.selectedDraftType === "tweet") {
        const tweet = await getTweet(editorState.selectedDraftId);
        if (tweet && (tweet.status === "scheduled" || tweet.status === "published")) {
          return tweet;
        }
      } else {
        const thread = await getThreadWithTweets(editorState.selectedDraftId);
        if (thread && (thread.status === "scheduled" || thread.status === "published")) {
          return thread;
        }
      }
      return null;
    } catch (error) {
      console.error("Error loading scheduled item:", error);
      return null;
    }
  }, [editorState.selectedDraftId, editorState.selectedDraftType, getTweet, getThreadWithTweets]);

  const loadDraft = useCallback(async (): Promise<
    Tweet | ThreadWithTweets | null
  > => {
    if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
      return null;
    }

    try {
      if (editorState.selectedDraftType === "tweet") {
        const tweet = await getTweet(editorState.selectedDraftId);
        if (tweet && tweet.status === "draft") {
          return tweet;
        }
      } else {
        const thread = await getThreadWithTweets(editorState.selectedDraftId);
        if (thread && thread.status === "draft") {
          return thread;
        }
      }
      return null;
    } catch (error) {
      console.error("Error loading draft:", error);
      return null;
    }
  }, [editorState.selectedDraftId, editorState.selectedDraftType, getTweet, getThreadWithTweets]);

  // ================== Storage Operations ==================

  const saveDraft = useCallback(async (
    data: Tweet | { thread: Thread; tweets: Tweet[] }, 
    immediate = false
  ) => {
    try {
      if ('thread' in data) {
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
  }, [saveTweet, saveThread]);

  const deleteDraft = useCallback(async (id: string, type: "tweet" | "thread") => {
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
  }, [deleteStoredTweet, deleteStoredThread, editorState.selectedDraftId, hideEditor]);

  const getDraftById = useCallback(async (id: string, type: "tweet" | "thread") => {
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
  }, [getTweet, getThreadWithTweets]);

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

// // components/Editor/context/Editor.tsx
// "use client";
// import React, {
//   createContext,
//   useContext,
//   useState,
//   useCallback,
//   useEffect,
// } from "react";
// import { Tweet, Thread, ThreadWithTweets, DraftStatus } from "@/types/drafts";
// import { v4 as uuidv4 } from "uuid";
// import { useDraftStorage } from "@/hooks/useDraftStorage";
// import { useTeam } from "./TeamContext";
// import { mapTabToTweetStatus, Tab } from "@/utils/tweetUtils";
// import { userPreferencesManager } from "@/utils/preferencesManager";

// type EditorState = {
//   isVisible: boolean;
//   selectedDraftId: string | null;
//   selectedDraftType: "tweet" | "thread" | null;
//   selectedItemStatus?: DraftStatus;
// };

// type EditorContextType = {
//   activeTab: Tab;
//   setActiveTab: (tab: Tab) => void;
//   editorState: EditorState;
//   showEditor: (draftId?: string, type?: "tweet" | "thread") => void;
//   hideEditor: () => void;
//   loadDraft: () => Promise<Tweet | ThreadWithTweets | null>;
//   loadScheduledItem: () => Promise<Tweet | ThreadWithTweets | null>;
//   refreshSidebar: () => void;
//   refreshCounter: number;
//   isSidebarVisible: boolean;
//   toggleSidebar: () => void;
//   isMetadataTabVisible: boolean;
//   toggleMetadataTab: () => void;
//   handleNewDraft: () => void;
//   handleScheduleDraft: () => void;
//   handlePublishDraft: () => void;
//   isSubmitModalOpen: boolean;
//   setSubmitModalOpen: (open: boolean) => void;
//   selectedTeamId: string | null;
//   setSelectedTeamId: (teamId: string | null) => void;
//   isTeamAdmin: boolean;
//   isLoadingPreferences: boolean;

//   // New storage-related methods
//   saveDraft: (
//     data: Tweet | { thread: Thread; tweets: Tweet[] },
//     immediate?: boolean
//   ) => Promise<void>;
//   deleteDraft: (id: string, type: "tweet" | "thread") => Promise<void>;
//   getDraftById: (
//     id: string,
//     type: "tweet" | "thread"
//   ) => Promise<Tweet | ThreadWithTweets | null>;
// };

// const EditorContext = createContext<EditorContextType | undefined>(undefined);

// export function EditorProvider({ children }: { children: React.ReactNode }) {
//   const [activeTab, setActiveTab] = useState<Tab>("drafts");
//   const [refreshCounter, setRefreshCounter] = useState(0);
//   const [isSidebarVisible, setIsSidebarVisible] = useState(true);
//   const [isMetadataTabVisible, setIsMetadataTabVisible] = useState(false);
//   const [isLoadingPreferences, setIsLoadingPreferences] = useState(true);
//   const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);

//   const [editorState, setEditorState] = useState<EditorState>({
//     isVisible: false,
//     selectedDraftId: null,
//     selectedDraftType: null,
//   });

//   // Use our new storage hook
//   const {
//     currentUserId,
//     saveTweet,
//     saveThread,
//     deleteTweet: deleteStoredTweet,
//     deleteThread: deleteStoredThread,
//     getTweet,
//     getThreadWithTweets,
//     refresh: refreshStorage,
//   } = useDraftStorage();

//   const {
//     selectedTeamId,
//     setSelectedTeamId,
//     isTeamAdmin: checkIsTeamAdmin,
//   } = useTeam();

//   // Load user preferences on mount
//   useEffect(() => {
//     const loadPreferences = async () => {
//       try {
//         setIsLoadingPreferences(true);
//         const [sidebarVisible, metadataTabVisible] = await Promise.all([
//           userPreferencesManager.getSidebarVisible(),
//           userPreferencesManager.getMetadataTabVisible(),
//         ]);

//         setIsSidebarVisible(sidebarVisible);
//         setIsMetadataTabVisible(metadataTabVisible);
//       } catch (error) {
//         console.error("Error loading user preferences:", error);
//         setIsSidebarVisible(true);
//         setIsMetadataTabVisible(false);
//       } finally {
//         setIsLoadingPreferences(false);
//       }
//     };

//     if (typeof window !== "undefined") {
//       loadPreferences();
//     } else {
//       setIsLoadingPreferences(false);
//     }
//   }, []);

//   const toggleSidebar = useCallback(async () => {
//     const newValue = !isSidebarVisible;
//     setIsSidebarVisible(newValue);

//     try {
//       await userPreferencesManager.setSidebarVisible(newValue);
//     } catch (error) {
//       console.error("Error saving sidebar preference:", error);
//     }
//   }, [isSidebarVisible]);

//   const toggleMetadataTab = useCallback(async () => {
//     const newValue = !isMetadataTabVisible;
//     setIsMetadataTabVisible(newValue);

//     try {
//       await userPreferencesManager.setMetadataTabVisible(newValue);
//     } catch (error) {
//       console.error("Error saving metadata tab preference:", error);
//     }
//   }, [isMetadataTabVisible]);

//   // ================== Editor Management ==================

//   const showEditor = useCallback(
//     async (draftId?: string, type?: "tweet" | "thread") => {
//       if (activeTab === "scheduled" || activeTab === "published") {
//         if (draftId) {
//           setEditorState({
//             isVisible: true,
//             selectedDraftId: draftId,
//             selectedDraftType: type || "tweet",
//             selectedItemStatus: activeTab,
//           });
//         }
//         return;
//       }

//       // Handle draft creation/editing
//       if (activeTab === "drafts") {
//         if (!draftId) {
//           // Create new tweet
//           console.log("Creating new tweet");
//           const newId = `tweet-${uuidv4()}`;
//           const newTweet: Tweet = {
//             id: newId,
//             content: "",
//             media: { mediaIds: [] },
//             tags: [],
//             createdAt: new Date(),
//             status: "draft",
//             teamId: selectedTeamId || undefined,
//           };

//           try {
//             await saveTweet(newTweet, false); // Don't force immediate sync for new empty drafts
//             setEditorState({
//               isVisible: true,
//               selectedDraftId: newId,
//               selectedDraftType: "tweet",
//               selectedItemStatus: mapTabToTweetStatus(activeTab),
//             });
//             setRefreshCounter((prev) => prev + 1);
//           } catch (error) {
//             console.error("Error creating new tweet:", error);
//           }
//         } else {
//           // Load existing draft
//           let draftType = type;
//           if (!draftType) {
//             try {
//               // Check if it's a thread first
//               const thread = await getThreadWithTweets(draftId);
//               draftType = thread ? "thread" : "tweet";
//             } catch (error) {
//               console.error("Error determining draft type:", error);
//               draftType = "tweet"; // fallback
//             }
//           }

//           setEditorState({
//             isVisible: true,
//             selectedDraftId: draftId,
//             selectedDraftType: draftType || "tweet",
//             selectedItemStatus: mapTabToTweetStatus(activeTab),
//           });
//           setRefreshCounter((prev) => prev + 1);
//         }
//       }
//     },
//     [activeTab, selectedTeamId, saveTweet, getThreadWithTweets]
//   );

//   const hideEditor = useCallback(() => {
//     setEditorState({
//       isVisible: false,
//       selectedDraftId: null,
//       selectedDraftType: null,
//     });
//     setRefreshCounter((prev) => prev + 1);
//   }, []);

//   // ================== Data Loading ==================

//   const loadScheduledItem = useCallback(async (): Promise<
//     Tweet | ThreadWithTweets | null
//   > => {
//     if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
//       return null;
//     }

//     try {
//       if (editorState.selectedDraftType === "tweet") {
//         const tweet = await getTweet(editorState.selectedDraftId);
//         if (
//           tweet &&
//           (tweet.status === "scheduled" || tweet.status === "published")
//         ) {
//           return tweet;
//         }
//       } else {
//         const thread = await getThreadWithTweets(editorState.selectedDraftId);
//         if (
//           thread &&
//           (thread.status === "scheduled" || thread.status === "published")
//         ) {
//           return thread;
//         }
//       }
//       return null;
//     } catch (error) {
//       console.error("Error loading scheduled item:", error);
//       return null;
//     }
//   }, [
//     editorState.selectedDraftId,
//     editorState.selectedDraftType,
//     getTweet,
//     getThreadWithTweets,
//   ]);

//   const loadDraft = useCallback(async (): Promise<
//     Tweet | ThreadWithTweets | null
//   > => {
//     if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
//       return null;
//     }

//     try {
//       if (editorState.selectedDraftType === "tweet") {
//         const tweet = await getTweet(editorState.selectedDraftId);
//         if (tweet && tweet.status === "draft") {
//           return tweet;
//         }
//       } else {
//         const thread = await getThreadWithTweets(editorState.selectedDraftId);
//         if (thread && thread.status === "draft") {
//           return thread;
//         }
//       }
//       return null;
//     } catch (error) {
//       console.error("Error loading draft:", error);
//       return null;
//     }
//   }, [
//     editorState.selectedDraftId,
//     editorState.selectedDraftType,
//     getTweet,
//     getThreadWithTweets,
//   ]);

//   // ================== Storage Operations ==================

//   const saveDraft = useCallback(
//     async (
//       data: Tweet | { thread: Thread; tweets: Tweet[] },
//       immediate = false
//     ) => {
//       try {
//         if ("thread" in data) {
//           // It's a thread with tweets
//           await saveThread(data.thread, data.tweets, immediate);
//         } else {
//           // It's a single tweet
//           await saveTweet(data, immediate);
//         }
//       } catch (error) {
//         console.error("Error saving draft:", error);
//         throw error;
//       }
//     },
//     [saveTweet, saveThread]
//   );

//   const deleteDraft = useCallback(
//     async (id: string, type: "tweet" | "thread") => {
//       try {
//         if (type === "tweet") {
//           await deleteStoredTweet(id);
//         } else {
//           await deleteStoredThread(id);
//         }

//         // Close editor if we're deleting the currently open item
//         if (editorState.selectedDraftId === id) {
//           hideEditor();
//         }
//       } catch (error) {
//         console.error("Error deleting draft:", error);
//         throw error;
//       }
//     },
//     [
//       deleteStoredTweet,
//       deleteStoredThread,
//       editorState.selectedDraftId,
//       hideEditor,
//     ]
//   );

//   const getDraftById = useCallback(
//     async (id: string, type: "tweet" | "thread") => {
//       try {
//         if (type === "tweet") {
//           return await getTweet(id);
//         } else {
//           return await getThreadWithTweets(id);
//         }
//       } catch (error) {
//         console.error("Error getting draft:", error);
//         return null;
//       }
//     },
//     [getTweet, getThreadWithTweets]
//   );

//   const refreshSidebar = useCallback(() => {
//     setRefreshCounter((prev) => prev + 1);
//     refreshStorage(); // Also refresh the underlying storage
//   }, [refreshStorage]);

//   // ================== Keyboard Shortcuts ==================

//   useEffect(() => {
//     const handleTabSwitch = (e: CustomEvent<Tab>) => {
//       setActiveTab(e.detail);
//     };

//     const handleNewDraft = () => {
//       showEditor();
//     };

//     const handleScheduleDraft = () => {
//       window.dispatchEvent(new CustomEvent("openScheduler"));
//     };

//     const handlePublishDraft = () => {
//       window.dispatchEvent(new CustomEvent("publishCurrent"));
//     };

//     const handleToggleSidebar = () => {
//       toggleSidebar();
//     };

//     window.addEventListener("switchTab", handleTabSwitch as EventListener);
//     window.addEventListener("newDraft", handleNewDraft);
//     window.addEventListener("scheduleDraft", handleScheduleDraft);
//     window.addEventListener("publishDraft", handlePublishDraft);
//     window.addEventListener("toggleSidebar", handleToggleSidebar);

//     return () => {
//       window.removeEventListener("switchTab", handleTabSwitch as EventListener);
//       window.removeEventListener("newDraft", handleNewDraft);
//       window.removeEventListener("scheduleDraft", handleScheduleDraft);
//       window.removeEventListener("publishDraft", handlePublishDraft);
//       window.removeEventListener("toggleSidebar", handleToggleSidebar);
//     };
//   }, [showEditor, toggleSidebar]);

//   // Reset editor state when tab changes
//   useEffect(() => {
//     setEditorState({
//       isVisible: false,
//       selectedDraftId: null,
//       selectedDraftType: null,
//     });
//   }, [activeTab]);

//   // Hide metadata tab if editor is not visible
//   useEffect(() => {
//     if (!editorState.isVisible) {
//       setIsMetadataTabVisible(false);
//     }
//   }, [editorState.isVisible]);

//   const contextValue: EditorContextType = {
//     activeTab,
//     setActiveTab,
//     editorState,
//     showEditor,
//     hideEditor,
//     loadDraft,
//     loadScheduledItem,
//     refreshSidebar,
//     refreshCounter,
//     isSidebarVisible,
//     toggleSidebar,
//     isMetadataTabVisible,
//     toggleMetadataTab,
//     handleNewDraft: () => window.dispatchEvent(new CustomEvent("newDraft")),
//     handleScheduleDraft: () =>
//       window.dispatchEvent(new CustomEvent("scheduleDraft")),
//     handlePublishDraft: () =>
//       window.dispatchEvent(new CustomEvent("publishDraft")),
//     isSubmitModalOpen,
//     setSubmitModalOpen,
//     selectedTeamId,
//     setSelectedTeamId,
//     isTeamAdmin: selectedTeamId ? checkIsTeamAdmin(selectedTeamId) : false,
//     isLoadingPreferences,

//     // New storage methods
//     saveDraft,
//     deleteDraft,
//     getDraftById,
//   };

//   return (
//     <EditorContext.Provider value={contextValue}>
//       {children}
//     </EditorContext.Provider>
//   );
// }

// export function useEditor() {
//   const context = useContext(EditorContext);
//   if (context === undefined) {
//     throw new Error("useEditor must be used within a EditorProvider");
//   }
//   return context;
// }

// // // components/Editor/Editor.tsx
// // "use client";
// // import React, {
// //   createContext,
// //   useContext,
// //   useState,
// //   useCallback,
// //   useEffect,
// // } from "react";
// // import { Tweet, Thread, ThreadWithTweets, DraftStatus } from "@/types/drafts";
// // import { v4 as uuidv4 } from "uuid";
// // import { draftStorage } from "@/utils/localStorage";
// // import { useTeam } from "./TeamContext";
// // import { mapTabToTweetStatus, Tab } from "@/utils/tweetUtils";
// // import { userPreferencesManager } from "@/utils/preferencesManager";

// // type EditorState = {
// //   isVisible: boolean;
// //   selectedDraftId: string | null;
// //   selectedDraftType: "tweet" | "thread" | null;
// //   selectedItemStatus?: DraftStatus;
// // };

// // type EditorContextType = {
// //   activeTab: Tab;
// //   setActiveTab: (tab: Tab) => void;
// //   editorState: EditorState;
// //   showEditor: (draftId?: string, type?: "tweet" | "thread") => void;
// //   hideEditor: () => void;
// //   loadDraft: () => Promise<Tweet | ThreadWithTweets | null>;
// //   loadScheduledItem: () => Promise<Tweet | ThreadWithTweets | null>;
// //   refreshSidebar: () => void;
// //   refreshCounter: number;
// //   isSidebarVisible: boolean;
// //   toggleSidebar: () => void;
// //   isMetadataTabVisible: boolean;
// //   toggleMetadataTab: () => void;
// //   handleNewDraft: () => void;
// //   handleScheduleDraft: () => void;
// //   handlePublishDraft: () => void;
// //   isSubmitModalOpen: boolean;
// //   setSubmitModalOpen: (open: boolean) => void;
// //   selectedTeamId: string | null;
// //   setSelectedTeamId: (teamId: string | null) => void;
// //   isTeamAdmin: boolean;
// //   isLoadingPreferences: boolean;
// // };

// // const EditorContext = createContext<EditorContextType | undefined>(undefined);

// // export function EditorProvider({ children }: { children: React.ReactNode }) {
// //   const [activeTab, setActiveTab] = useState<Tab>("drafts");
// //   const [refreshCounter, setRefreshCounter] = useState(0);
// //   const [isSidebarVisible, setIsSidebarVisible] = useState(true);
// //   const [isMetadataTabVisible, setIsMetadataTabVisible] = useState(false);
// //   const [isLoadingPreferences, setIsLoadingPreferences] = useState(true);
// //   const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);

// //   const [editorState, setEditorState] = useState<EditorState>({
// //     isVisible: false,
// //     selectedDraftId: null,
// //     selectedDraftType: null,
// //   });

// //   const {
// //     selectedTeamId,
// //     setSelectedTeamId,
// //     isTeamAdmin: checkIsTeamAdmin,
// //   } = useTeam();

// //   // Load user preferences on mount
// //   useEffect(() => {
// //     const loadPreferences = async () => {
// //       try {
// //         setIsLoadingPreferences(true);
// //         const [sidebarVisible, metadataTabVisible] = await Promise.all([
// //           await userPreferencesManager.getSidebarVisible(),
// //           await userPreferencesManager.getMetadataTabVisible(),
// //         ]);

// //         setIsSidebarVisible(sidebarVisible);
// //         setIsMetadataTabVisible(metadataTabVisible);
// //       } catch (error) {
// //         console.error("Error loading user preferences:", error);
// //         // Set defaults on error
// //         setIsSidebarVisible(true);
// //         setIsMetadataTabVisible(false);
// //       } finally {
// //         setIsLoadingPreferences(false);
// //       }
// //     };

// //     if (typeof window !== "undefined") {
// //       loadPreferences();
// //     } else {
// //       setIsLoadingPreferences(false);
// //     }
// //   }, []);

// //   const toggleSidebar = useCallback(async () => {
// //     const newValue = !isSidebarVisible;
// //     setIsSidebarVisible(newValue);

// //     try {
// //       await userPreferencesManager.setSidebarVisible(newValue);
// //     } catch (error) {
// //       console.error("Error saving sidebar preference:", error);
// //     }
// //   }, [isSidebarVisible]);

// //   const toggleMetadataTab = useCallback(async () => {
// //     const newValue = !isMetadataTabVisible;
// //     setIsMetadataTabVisible(newValue);

// //     try {
// //       await userPreferencesManager.setMetadataTabVisible(newValue);
// //     } catch (error) {
// //       console.error("Error saving metadata tab preference:", error);
// //     }
// //   }, [isMetadataTabVisible]);

// //   const showEditor = useCallback(
// //     async (draftId?: string, type?: "tweet" | "thread") => {
// //       if (activeTab === "scheduled" || activeTab === "published") {
// //         // For scheduled items, just show the preview
// //         if (draftId) {
// //           setEditorState({
// //             isVisible: true,
// //             selectedDraftId: draftId,
// //             selectedDraftType: type || "tweet",
// //             selectedItemStatus: activeTab,
// //           });
// //         }
// //         return;
// //       }

// //       // Handle draft creation/editing
// //       if (activeTab === "drafts") {
// //         if (!draftId) {
// //           console.log("No draft id - creating new tweet");
// //           const newId = `tweet-${uuidv4()}`;
// //           const newTweet: Tweet = {
// //             id: newId,
// //             content: "",
// //             media: {
// //               mediaIds: [],
// //             },
// //             tags: [],
// //             createdAt: new Date(),
// //             status: "draft",
// //             teamId: selectedTeamId || undefined,
// //           };

// //           try {
// //             await draftStorage.saveTweet(newTweet, true);
// //             setEditorState({
// //               isVisible: true,
// //               selectedDraftId: newId,
// //               selectedDraftType: "tweet",
// //               selectedItemStatus: mapTabToTweetStatus(activeTab),
// //             });
// //             setRefreshCounter((prev) => prev + 1);
// //           } catch (error) {
// //             console.error("Error creating new tweet:", error);
// //           }
// //         } else {
// //           // Load existing draft
// //           let draftType = type;
// //           if (!draftType) {
// //             try {
// //               const threads = await draftStorage.getThreads();
// //               const thread = threads.find((t) => t.id === draftId);
// //               draftType = thread ? "thread" : "tweet";
// //             } catch (error) {
// //               console.error("Error determining draft type:", error);
// //               draftType = "tweet"; // fallback
// //             }
// //           }

// //           setEditorState({
// //             isVisible: true,
// //             selectedDraftId: draftId,
// //             selectedDraftType: draftType || "tweet",
// //             selectedItemStatus: mapTabToTweetStatus(activeTab),
// //           });
// //           setRefreshCounter((prev) => prev + 1);
// //         }
// //       }
// //     },
// //     [activeTab, selectedTeamId]
// //   );

// //   const hideEditor = useCallback(() => {
// //     setEditorState({
// //       isVisible: false,
// //       selectedDraftId: null,
// //       selectedDraftType: null,
// //     });
// //     setRefreshCounter((prev) => prev + 1);
// //   }, []);

// //   const loadScheduledItem = useCallback(async (): Promise<
// //     Tweet | ThreadWithTweets | null
// //   > => {
// //     if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
// //       return null;
// //     }

// //     try {
// //       if (editorState.selectedDraftType === "tweet") {
// //         const tweets = await draftStorage.getTweets();
// //         return (
// //           tweets.find(
// //             (t) =>
// //               t.id === editorState.selectedDraftId &&
// //               (t.status === "scheduled" || t.status === "published")
// //           ) || null
// //         );
// //       }

// //       const threads = await draftStorage.getThreads();
// //       const thread = threads.find((t) => t.id === editorState.selectedDraftId);

// //       if (
// //         thread &&
// //         (thread.status === "scheduled" || thread.status === "published")
// //       ) {
// //         const tweets = await draftStorage.getTweets();
// //         const threadTweets = tweets
// //           .filter((t) => t.threadId === thread.id)
// //           .sort((a, b) => (a.position || 0) - (b.position || 0))
// //           .map((tweet) => ({
// //             ...tweet,
// //             status: "scheduled" as const,
// //             scheduledFor: thread.scheduledFor,
// //           }));

// //         return {
// //           ...thread,
// //           tweets: threadTweets,
// //         };
// //       }

// //       return null;
// //     } catch (error) {
// //       console.error("Error loading scheduled item:", error);
// //       return null;
// //     }
// //   }, [editorState.selectedDraftId, editorState.selectedDraftType]);

// //   const refreshSidebar = useCallback(() => {
// //     setRefreshCounter((prev) => prev + 1);
// //   }, []);

// //   const loadDraft = useCallback(async (): Promise<
// //     Tweet | ThreadWithTweets | null
// //   > => {
// //     if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
// //       return null;
// //     }

// //     try {
// //       if (editorState.selectedDraftType === "tweet") {
// //         const tweets = await draftStorage.getTweets();
// //         return (
// //           tweets.find(
// //             (t) => t.id === editorState.selectedDraftId && t.status === "draft"
// //           ) || null
// //         );
// //       } else {
// //         const [threads, tweets] = await Promise.all([
// //           await draftStorage.getThreads(),
// //           await draftStorage.getTweets(),
// //         ]);

// //         const thread = threads.find(
// //           (t) => t.id === editorState.selectedDraftId
// //         );

// //         if (thread && thread.status === "draft") {
// //           const threadTweets = tweets
// //             .filter((t) => t.threadId === thread.id)
// //             .sort((a, b) => (a.position || 0) - (b.position || 0));

// //           return {
// //             ...thread,
// //             tweets: threadTweets.map((t) => ({
// //               ...t,
// //               status: thread.status,
// //             })),
// //           } as ThreadWithTweets;
// //         }
// //       }

// //       return null;
// //     } catch (error) {
// //       console.error("Error loading draft:", error);
// //       return null;
// //     }
// //   }, [editorState.selectedDraftId, editorState.selectedDraftType]);

// //   // Handle keyboard shortcuts
// //   useEffect(() => {
// //     const handleTabSwitch = (e: CustomEvent<Tab>) => {
// //       setActiveTab(e.detail);
// //     };

// //     const handleNewDraft = () => {
// //       showEditor();
// //     };

// //     const handleScheduleDraft = () => {
// //       window.dispatchEvent(new CustomEvent("openScheduler"));
// //     };

// //     const handlePublishDraft = () => {
// //       window.dispatchEvent(new CustomEvent("publishCurrent"));
// //     };

// //     const handleToggleSidebar = () => {
// //       toggleSidebar();
// //     };

// //     window.addEventListener("switchTab", handleTabSwitch as EventListener);
// //     window.addEventListener("newDraft", handleNewDraft);
// //     window.addEventListener("scheduleDraft", handleScheduleDraft);
// //     window.addEventListener("publishDraft", handlePublishDraft);
// //     window.addEventListener("toggleSidebar", handleToggleSidebar);

// //     return () => {
// //       window.removeEventListener("switchTab", handleTabSwitch as EventListener);
// //       window.removeEventListener("newDraft", handleNewDraft);
// //       window.removeEventListener("scheduleDraft", handleScheduleDraft);
// //       window.removeEventListener("publishDraft", handlePublishDraft);
// //       window.removeEventListener("toggleSidebar", handleToggleSidebar);
// //     };
// //   }, [showEditor, toggleSidebar]);

// //   // Reset editor state when tab changes
// //   useEffect(() => {
// //     setEditorState({
// //       isVisible: false,
// //       selectedDraftId: null,
// //       selectedDraftType: null,
// //     });
// //   }, [activeTab]);

// //   // Hide metadata tab if editor is not visible
// //   useEffect(() => {
// //     if (!editorState.isVisible) {
// //       setIsMetadataTabVisible(false);
// //     }
// //   }, [editorState.isVisible]);

// //   const contextValue: EditorContextType = {
// //     activeTab,
// //     setActiveTab,
// //     editorState,
// //     showEditor,
// //     hideEditor,
// //     loadDraft,
// //     loadScheduledItem,
// //     refreshSidebar,
// //     refreshCounter,
// //     isSidebarVisible,
// //     toggleSidebar,
// //     isMetadataTabVisible,
// //     toggleMetadataTab,
// //     handleNewDraft: () => window.dispatchEvent(new CustomEvent("newDraft")),
// //     handleScheduleDraft: () =>
// //       window.dispatchEvent(new CustomEvent("scheduleDraft")),
// //     handlePublishDraft: () =>
// //       window.dispatchEvent(new CustomEvent("publishDraft")),
// //     isSubmitModalOpen,
// //     setSubmitModalOpen: (open: boolean) => setIsSubmitModalOpen(open),
// //     selectedTeamId,
// //     setSelectedTeamId,
// //     isTeamAdmin: selectedTeamId ? checkIsTeamAdmin(selectedTeamId) : false,
// //     isLoadingPreferences,
// //   };

// //   return (
// //     <EditorContext.Provider value={contextValue}>
// //       {children}
// //     </EditorContext.Provider>
// //   );
// // }

// // export function useEditor() {
// //   const context = useContext(EditorContext);
// //   if (context === undefined) {
// //     throw new Error("useEditor must be used within a EditorProvider");
// //   }
// //   return context;
// // }

// // // // components/Editor/Editor.tsx
// // // "use client";
// // // import React, {
// // //   createContext,
// // //   useContext,
// // //   useState,
// // //   useCallback,
// // //   useEffect,
// // // } from "react";
// // // import { Tweet, Thread, ThreadWithTweets, DraftStatus } from "@/types/drafts";
// // // import { v4 as uuidv4 } from "uuid";
// // // import { tweetStorage } from "@/utils/localStorage";

// // // import { useTeam } from "./TeamContext";
// // // import { mapTabToTweetStatus, Tab } from "@/utils/tweetUtils";
// // // import { userPreferencesManager } from "@/utils/preferencesManager";

// // // type EditorState = {
// // //   isVisible: boolean;
// // //   selectedDraftId: string | null;
// // //   selectedDraftType: "tweet" | "thread" | null;
// // //   selectedItemStatus?: DraftStatus;
// // // };

// // // type EditorContextType = {
// // //   activeTab: Tab;
// // //   setActiveTab: (tab: Tab) => void;
// // //   editorState: EditorState;
// // //   showEditor: (draftId?: string, type?: "tweet" | "thread") => void;
// // //   hideEditor: () => void;
// // //   loadDraft: () => Tweet | ThreadWithTweets | null | undefined;
// // //   loadScheduledItem: () => Tweet | ThreadWithTweets | null;
// // //   refreshSidebar: () => void;
// // //   refreshCounter: number;
// // //   isSidebarVisible: boolean;
// // //   toggleSidebar: () => void;
// // //   isMetadataTabVisible: boolean;
// // //   toggleMetadataTab: () => void;
// // //   handleNewDraft: () => void;
// // //   handleScheduleDraft: () => void;
// // //   handlePublishDraft: () => void;
// // //   isSubmitModalOpen: boolean;
// // //   setSubmitModalOpen: (open: boolean) => void;
// // //   selectedTeamId: string | null;
// // //   setSelectedTeamId: (teamId: string | null) => void;
// // //   isTeamAdmin: boolean;
// // // };

// // // const EditorContext = createContext<EditorContextType | undefined>(undefined);

// // // export function EditorProvider({ children }: { children: React.ReactNode }) {
// // //   const [activeTab, setActiveTab] = useState<Tab>("drafts");
// // //   const [refreshCounter, setRefreshCounter] = useState(0);
// // //   const [isSidebarVisible, setIsSidebarVisible] = useState(() => {
// // //     if (typeof window === "undefined") return true;
// // //     return userPreferencesManager.getSidebarVisible();
// // //   });
// // //   const [editorState, setEditorState] = useState<EditorState>({
// // //     isVisible: false,
// // //     selectedDraftId: null,
// // //     selectedDraftType: null,
// // //   });
// // //   const [isMetadataTabVisible, setIsMetadataTabVisible] = useState(() => {
// // //     if (typeof window === "undefined") return false;
// // //     return userPreferencesManager.getMetadataTabVisible();
// // //   });
// // //   const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
// // //   const {
// // //     selectedTeamId,
// // //     setSelectedTeamId,
// // //     isTeamAdmin: checkIsTeamAdmin,
// // //   } = useTeam();

// // //   const toggleSidebar = () => {
// // //     const newValue = !isSidebarVisible;
// // //     setIsSidebarVisible(newValue);
// // //     if (typeof window !== "undefined") {
// // //       userPreferencesManager.setSidebarVisible(newValue);
// // //     }
// // //   };

// // //   const toggleMetadataTab = () => {
// // //     const newValue = !isMetadataTabVisible;
// // //     setIsMetadataTabVisible(newValue);
// // //     if (typeof window !== "undefined") {
// // //       userPreferencesManager.setMetadataTabVisible(newValue);
// // //     }
// // //   };

// // //   const showEditor = useCallback(
// // //     (draftId?: string, type?: "tweet" | "thread") => {
// // //       if (activeTab === "scheduled" || activeTab === "published") {
// // //         // For scheduled items, just show the preview
// // //         if (draftId) {
// // //           setEditorState({
// // //             isVisible: true,
// // //             selectedDraftId: draftId,
// // //             selectedDraftType: type || "tweet",
// // //             selectedItemStatus: activeTab,
// // //           });
// // //         }
// // //         return;
// // //       }

// // //       // Handle draft creation/editing
// // //       if (activeTab == "drafts") {
// // //         if (!draftId) {
// // //           console.log("No draft id - creating new tweet");
// // //           const newId = `tweet-${uuidv4()}`;
// // //           const newTweet: Tweet = {
// // //             id: newId,
// // //             content: "",
// // //             media: {
// // //               mediaIds: [],
// // //             },
// // //             tags: [],
// // //             createdAt: new Date(),
// // //             status: "draft",
// // //             teamId: selectedTeamId || undefined,
// // //           };

// // //           tweetStorage.saveTweet(newTweet, true);

// // //           setEditorState({
// // //             isVisible: true,
// // //             selectedDraftId: newId,
// // //             selectedDraftType: "tweet",
// // //             selectedItemStatus: mapTabToTweetStatus(activeTab),
// // //           });

// // //           setRefreshCounter((prev) => prev + 1);
// // //         } else {
// // //           // Load existing draft

// // //           let draftType = type;
// // //           if (!draftType) {
// // //             const thread = tweetStorage
// // //               .getThreads()
// // //               .find((t) => t.id === draftId);
// // //             draftType = thread ? "thread" : "tweet";
// // //           }

// // //           setEditorState({
// // //             isVisible: true,
// // //             selectedDraftId: draftId,
// // //             selectedDraftType: draftType || "tweet",
// // //             selectedItemStatus: mapTabToTweetStatus(activeTab),
// // //           });

// // //           setRefreshCounter((prev) => prev + 1);
// // //         }
// // //       }
// // //     },
// // //     [activeTab]
// // //   );

// // //   const hideEditor = useCallback(() => {
// // //     setEditorState({
// // //       isVisible: false,
// // //       selectedDraftId: null,
// // //       selectedDraftType: null,
// // //     });
// // //     setRefreshCounter((prev) => prev + 1);
// // //   }, []);

// // //   const loadScheduledItem = useCallback(() => {
// // //     if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
// // //       return null;
// // //     }

// // //     if (editorState.selectedDraftType === "tweet") {
// // //       const tweets = tweetStorage.getTweets();
// // //       return (
// // //         tweets.find(
// // //           (t) =>
// // //             t.id === editorState.selectedDraftId &&
// // //             (t.status === "scheduled" || t.status === "published")
// // //         ) || null
// // //       );
// // //     }

// // //     const threads = tweetStorage.getThreads();
// // //     const thread = threads.find((t) => t.id === editorState.selectedDraftId);

// // //     if (
// // //       thread &&
// // //       (thread.status === "scheduled" || thread.status === "published")
// // //     ) {
// // //       const tweets = tweetStorage
// // //         .getTweets()
// // //         .filter((t) => t.threadId === thread.id)
// // //         .sort((a, b) => (a.position || 0) - (b.position || 0))
// // //         .map((tweet) => ({
// // //           ...tweet,
// // //           status: "scheduled" as const,
// // //           scheduledFor: thread.scheduledFor,
// // //         }));

// // //       return {
// // //         ...thread,
// // //         tweets,
// // //       };
// // //     }

// // //     return null;
// // //   }, [editorState.selectedDraftId, editorState.selectedDraftType]);

// // //   const refreshSidebar = useCallback(() => {
// // //     setRefreshCounter((prev) => prev + 1);
// // //   }, []);

// // //   const loadDraft = useCallback(() => {
// // //     if (!editorState.selectedDraftId || !editorState.selectedDraftType) {
// // //       return null;
// // //     }

// // //     // First load the local draft immediately to prevent UI errors
// // //     let localDraft = null;

// // //     if (editorState.selectedDraftType === "tweet") {
// // //       const tweets = tweetStorage.getTweets();
// // //       localDraft = tweets.find(
// // //         (t) => t.id === editorState.selectedDraftId && t.status === "draft"
// // //       );
// // //     } else {
// // //       const threads = tweetStorage.getThreads();
// // //       const thread = threads.find((t) => t.id === editorState.selectedDraftId);

// // //       if (thread && thread.status === "draft") {
// // //         const tweets = tweetStorage
// // //           .getTweets()
// // //           .filter((t) => t.threadId === thread.id)
// // //           .sort((a, b) => (a.position || 0) - (b.position || 0));

// // //         localDraft = {
// // //           ...thread,
// // //           tweets: tweets.map((t) => ({
// // //             ...t,
// // //             status: thread.status,
// // //           })),
// // //         } as ThreadWithTweets;
// // //       }
// // //     }

// // //     return localDraft;
// // //   }, [
// // //     editorState.selectedDraftId,
// // //     editorState.selectedDraftType,
// // //     refreshSidebar,
// // //   ]);

// // //   // Handle keyboard shortcuts
// // //   useEffect(() => {
// // //     const handleTabSwitch = (e: CustomEvent<Tab>) => {
// // //       setActiveTab(e.detail);
// // //     };

// // //     const handleNewDraft = () => {
// // //       showEditor();
// // //     };

// // //     const handleScheduleDraft = () => {
// // //       // We'll implement this when we add scheduling functionality
// // //       window.dispatchEvent(new CustomEvent("openScheduler"));
// // //     };

// // //     const handlePublishDraft = () => {
// // //       // We'll implement this when we add publishing functionality
// // //       window.dispatchEvent(new CustomEvent("publishCurrent"));
// // //     };

// // //     window.addEventListener("switchTab", handleTabSwitch as EventListener);
// // //     window.addEventListener("newDraft", handleNewDraft);
// // //     window.addEventListener("scheduleDraft", handleScheduleDraft);
// // //     window.addEventListener("publishDraft", handlePublishDraft);

// // //     return () => {
// // //       window.removeEventListener("switchTab", handleTabSwitch as EventListener);
// // //       window.removeEventListener("newDraft", handleNewDraft);
// // //       window.removeEventListener("scheduleDraft", handleScheduleDraft);
// // //       window.removeEventListener("publishDraft", handlePublishDraft);
// // //     };
// // //   }, [showEditor]);

// // //   useEffect(() => {
// // //     setEditorState({
// // //       isVisible: false,
// // //       selectedDraftId: null,
// // //       selectedDraftType: null,
// // //     });
// // //   }, [activeTab]);

// // //   // toggleSidebar to listen for keyboard event
// // //   useEffect(() => {
// // //     const handleToggleSidebar = () => {
// // //       setIsSidebarVisible((prev) => !prev);
// // //     };

// // //     window.addEventListener("toggleSidebar", handleToggleSidebar);
// // //     return () =>
// // //       window.removeEventListener("toggleSidebar", handleToggleSidebar);
// // //   }, []);

// // //   // Hide Metadatatab if nothing is opened in editor
// // //   useEffect(() => {
// // //     if (!editorState.isVisible) {
// // //       setIsMetadataTabVisible(false);
// // //     }
// // //   }, [editorState.isVisible]);

// // //   return (
// // //     <EditorContext.Provider
// // //       value={{
// // //         activeTab,
// // //         setActiveTab,
// // //         editorState,
// // //         showEditor,
// // //         hideEditor,
// // //         loadDraft,
// // //         loadScheduledItem,
// // //         refreshSidebar,
// // //         refreshCounter,
// // //         isSidebarVisible,
// // //         toggleSidebar,
// // //         isMetadataTabVisible,
// // //         toggleMetadataTab,
// // //         handleNewDraft: () => window.dispatchEvent(new CustomEvent("newDraft")),
// // //         handleScheduleDraft: () =>
// // //           window.dispatchEvent(new CustomEvent("scheduleDraft")),
// // //         handlePublishDraft: () =>
// // //           window.dispatchEvent(new CustomEvent("publishDraft")),
// // //         isSubmitModalOpen,
// // //         setSubmitModalOpen: (open: boolean) => setIsSubmitModalOpen(open),
// // //         selectedTeamId,
// // //         setSelectedTeamId,
// // //         isTeamAdmin: selectedTeamId ? checkIsTeamAdmin(selectedTeamId) : false,
// // //       }}
// // //     >
// // //       {children}
// // //     </EditorContext.Provider>
// // //   );
// // // }

// // // export function useEditor() {
// // //   const context = useContext(EditorContext);
// // //   if (context === undefined) {
// // //     throw new Error("useEditor must be used within a EditorProvider");
// // //   }
// // //   return context;
// // // }
