// app/content/editor/twitter/page.tsx

"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Menu, X, Info, MessageCircle } from "lucide-react";
import { useUserAccount } from "@/components/editor/context/account";
import { useEditor } from "@/components/editor/context/Editor";
import LoadingState from "@/components/editor/LoadingState";
import PlayGround from "@/components/editor/Main";
import MetadataTab from "@/components/editor/MetadataTab";
import CommentsTab from "@/components/editor/CommentsTab";
import ActionsMenu from "@/components/editor/PowerTab";
import WelcomeScreen from "./WelcomeScreen";
import EditorSidebar from "@/components/editor/EditorSideBar";
import { cn } from "@/utils/ts-merge";
import {
  useWritingPrompt,
  WritingPromptProvider,
} from "@/components/WritingPrompt/WritingPromptContext";
import { PromptCategoriesModal } from "@/components/WritingPrompt/PromptCategoriesModal";
import { PromptExamplesModal } from "@/components/WritingPrompt/PromptExamplesModal";
import { useSearchParams } from "next/navigation";
import SharedDraftLoaded from "@/components/notification/SharedDraftLoaded";
import { draftStorage } from "@/utils/localStorage";
import ConnectTwitterModal from "@/components/auth/ConnectTwitterModal";
import { EmojiProvider } from "@/components/editor/context/EmojiContext";

function TwitterEditorContent() {
  const {
    editorState,
    isMetadataTabVisible,
    isCommentsVisible,
    isSidebarVisible,
    toggleMetadataTab,
    toggleComments,
    showEditor,
  } = useEditor();
  const { isLoading, socialAccounts, email, name, profileImageUrl } =
    useUserAccount();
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
  const [sharedDraftLoaded, setSharedDraftLoaded] = useState(false);

  // Character counting and modal state for Twitter connection
  const [totalCharacterCount, setTotalCharacterCount] = useState(0);
  const [showConnectTwitterModal, setShowConnectTwitterModal] = useState(false);
  const [hasShownConnectModal, setHasShownConnectModal] = useState(false);
  const [reminderDisabled, setReminderDisabled] = useState(false);

  // Use editor context for metadata visibility
  const isMobileMetadataVisible = isSidebarVisible && isMetadataTabVisible;

  // Check if user has a Twitter account connected
  const hasTwitterAccount =
    socialAccounts?.some((account) => account.provider === "twitter") || false;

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

  // Periodic reminder effect - show modal every 1 minute if conditions are met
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
      }, 60000); // 60 seconds = 1 minute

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
    try {
      let newDraftId: string = token;
      let draftType: "thread" = "thread";

      const draftStatus = (await draftStorage.getThreads()).find(
        (t) => t.id === newDraftId
      )?.status;

      // console.log("the draft status", draftStatus);

      if (!draftStatus) {
        return;
      }

      if (draftStatus == "pending_approval") {
        // TODO: for now --need better fail safe ui;
        // need to let user know it's be submitted
        toast(
          "This draft has been submitted already for revision. Please wait for approval"
        );
        return;
      }

      // Show the editor with the imported draft
      showEditor(newDraftId);

      // After successfully loading the draft
      setSharedDraftLoaded(true);
    } catch (error) {
      console.error("Error loading shared draft:", error);
      // Optionally show an error message to the user
    }
  };

  // Allow loading to complete for both authenticated and unauthenticated users
  if (isLoading) {
    return <LoadingState />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-black text-white">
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
                  onClick={toggleComments}
                  className={cn(
                    "p-1 transition-transform duration-200",
                    isCommentsVisible && "text-blue-500"
                  )}
                >
                  {isCommentsVisible ? (
                    <X className="w-6 h-6" />
                  ) : (
                    <MessageCircle className="w-6 h-6" />
                  )}
                </button>
                <button
                  onClick={toggleMetadataTab}
                  className={cn(
                    "p-1 transition-transform duration-200",
                    isMetadataTabVisible && "text-blue-500"
                  )}
                >
                  {isMetadataTabVisible ? (
                    <X className="w-6 h-6" />
                  ) : (
                    <Info className="w-6 h-6" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {editorState.isVisible ? (
          <div className="flex flex-col h-full relative">
            {/* Scrollable content area */}
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-4xl mx-auto pt-5 p-4 pb-40">
                <PlayGround
                  draftId={editorState.selectedDraftId}
                  draftType={editorState.selectedDraftType}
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

      {/* Add the notification component */}
      <SharedDraftLoaded
        isVisible={sharedDraftLoaded}
        onDismiss={() => setSharedDraftLoaded(false)}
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
