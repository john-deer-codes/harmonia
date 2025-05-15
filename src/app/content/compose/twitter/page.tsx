// app/content/compose/twitter/page.tsx

"use client";

import { useEffect, useState } from "react";
import { Menu, X, Info } from "lucide-react";
import {
  UserAccountProvider,
  useUserAccount,
} from "@/components/editor/context/account";
import { useEditor } from "@/components/editor/context/Editor";
import LoadingState from "@/components/editor/LoadingState";
import PlayGround from "@/components/editor/Main";
import MetadataTab from "@/components/editor/MetadataTab";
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
import {
  importSharedTweet,
  importSharedThread,
} from "@/utils/sharedDraftImporter";
import SharedDraftLoaded from "@/components/notification/SharedDraftLoaded";

function TwitterEditorContent() {
  const {
    editorState,
    isMetadataTabVisible,
    isSidebarVisible,
    toggleMetadataTab,
    showEditor,
  } = useEditor();
  const { isLoading } = useUserAccount();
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

  // Use editor context for metadata visibility
  const isMobileMetadataVisible = isSidebarVisible && isMetadataTabVisible;

  // Check for content token in URL parameters
  useEffect(() => {
    const contentToken = searchParams.get("content");
    if (contentToken) {
      // Call the function to load shared draft
      loadSharedDraft(contentToken);
    }
  }, [searchParams]);

  // Function to load a shared draft from token
  const loadSharedDraft = async (token: string) => {
    try {
      // Fetch the shared draft data from API
      const response = await fetch(`/api/shared-draft/${token}`);

      if (!response.ok) {
        throw new Error("Failed to load shared draft");
      }

      const data = await response.json();
      const { draft } = data;

      // Import draft to localStorage and get the new ID
      let newDraftId: string;
      let draftType: "tweet" | "thread";

      if ("tweets" in draft) {
        // It's a thread
        newDraftId = await importSharedThread(draft);
        draftType = "thread";
      } else {
        // It's a single tweet
        newDraftId = await importSharedTweet(draft);
        draftType = "tweet";
      }

      // Show the editor with the imported draft
      showEditor(newDraftId, draftType);
      // After successfully loading the draft
      setSharedDraftLoaded(true);
    } catch (error) {
      console.error("Error loading shared draft:", error);
      // Optionally show an error message to the user
    }
  };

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
        ${isMetadataTabVisible && editorState.isVisible ? "md:mr-80" : "w-full"}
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

      {/* Metadata Panel */}
      {/* Desktop Metadata Panel */}
      <div
        className={`
          hidden md:block fixed right-0 top-0 w-80 h-screen border-l bg-black  border-gray-800 
          transition-transform duration-300 ease-in-out
          ${isMetadataTabVisible ? "translate-x-0" : "translate-x-full"}
        `}
      >
        <MetadataTab />
      </div>

      {/* Mobile Metadata Panel */}
      <div
        className={`
          fixed inset-y-0 right-0 w-[80%] max-w-md z-50 md:hidden bg-black
          transition-transform duration-300 ease-in-out border-l border-gray-800
          ${isMetadataTabVisible ? "translate-x-0" : "translate-x-full"}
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
          ${isMetadataTabVisible ? "opacity-100" : "opacity-0 pointer-events-none"}
        `}
        onClick={toggleMetadataTab}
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
    <UserAccountProvider>
      <WritingPromptProvider>
        <TwitterEditorContent />
      </WritingPromptProvider>
    </UserAccountProvider>
  );
}
