import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Lightbulb,
  SmilePlus,
  Reply,
  Heart,
  Eye,
  Sparkles,
  Quote,
  MoveDiagonal,
  MoreVertical,
  X,
} from "lucide-react";
import { useWritingPrompt } from "@/components/WritingPrompt/WritingPromptContext";
import { useEmoji } from "./context/EmojiContext";
import { Picker } from "emoji-mart";
import data from "@emoji-mart/data";
import ThreadPreview from "./ThreadPreview";
import { useEditor } from "./context/Editor";
import { getMediaFile } from "../../lib/storage/mediaLocalStorage";
import { Content } from "@/types/drafts";
import AIAnalyzerModal from "./AIAnalyzerModal";

interface ActionButtonProps {
  icon: React.ReactNode;
  count?: number;
  onClick?: () => void;
  tooltip?: string;
  label?: string;
  showLabel?: boolean;
}

const ActionButton: React.FC<ActionButtonProps> = ({
  icon,
  count,
  onClick,
  tooltip,
  label,
  showLabel = false,
}) => (
  <button
    onClick={onClick}
    className="p-2 hover:bg-muted rounded-lg transition-colors duration-200 flex items-center gap-2 text-muted-foreground hover:text-foreground relative group w-full"
    title={tooltip}
  >
    {icon}
    {showLabel && label && <span className="text-sm">{label}</span>}
    {count !== undefined && <span className="text-sm">{count}</span>}
    {tooltip && !showLabel && (
      <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-2 py-1 bg-popover text-popover-foreground text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-border shadow-md">
        {tooltip}
      </div>
    )}
  </button>
);

const ActionsMenu: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showAIAnalyzer, setShowAIAnalyzer] = useState(false);
  const { toggleCategoriesModal } = useWritingPrompt();
  const { isEmojiPickerOpen, openEmojiPicker, closeEmojiPicker, insertEmoji } =
    useEmoji();
  const { loadDraft, editorState, toggleSidebar, toggleMetadataTab } =
    useEditor();
  const [draftContent, setDraftContent] = useState<Content | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const toggleMenu = () => setIsExpanded(!isExpanded);

  const handleEmojiSelect = useCallback(
    (emoji: any) => {
      insertEmoji(emoji.native);
      closeEmojiPicker();
    },
    [insertEmoji, closeEmojiPicker]
  );

  const handleFocusMode = () => {
    toggleSidebar();
    toggleMetadataTab();
  };

  useEffect(() => {
    if ((showPreview || showAIAnalyzer) && editorState.selectedDraftId) {
      loadDraft().then(setDraftContent);
    }
  }, [showPreview, showAIAnalyzer, editorState.selectedDraftId, loadDraft]);

  // Initialize emoji-mart picker
  useEffect(() => {
    if (isEmojiPickerOpen && pickerRef.current) {
      const picker = new Picker({
        data,
        onEmojiSelect: handleEmojiSelect,
        theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
        set: "native",
        showPreview: false,
        showSkinTones: false,
        emojiSize: 20,
        perLine: 8,
        maxFrequentRows: 2,
      });

      // Clear any existing content
      pickerRef.current.innerHTML = "";
      pickerRef.current.appendChild(picker as unknown as Node);
    }
  }, [isEmojiPickerOpen, handleEmojiSelect]);

  useEffect(() => {
    if (showPreview || showAIAnalyzer) {
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          setShowPreview(false);
          setShowAIAnalyzer(false);
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [showPreview, showAIAnalyzer]);

  useEffect(() => {
    if (isEmojiPickerOpen) {
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          closeEmojiPicker();
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [isEmojiPickerOpen, closeEmojiPicker]);

  useEffect(() => {
    if (!isEmojiPickerOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (
        pickerRef.current &&
        !pickerRef.current.contains(event.target as Node)
      ) {
        closeEmojiPicker();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isEmojiPickerOpen, closeEmojiPicker]);

  useEffect(() => {
    if (!showPreview) return;
    function handleClickOutside(event: MouseEvent) {
      if (
        previewRef.current &&
        !previewRef.current.contains(event.target as Node)
      ) {
        setShowPreview(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showPreview]);

  // Define actions with their handlers
  const actions = [
    {
      icon: <Sparkles className="w-5 h-5 text-purple-400" />,
      tooltip: "AI Analyzer",
      label: "AI Analyser",
      onClick: () => setShowAIAnalyzer(true),
    },
    {
      icon: <Lightbulb className="w-5 h-5" />,
      tooltip: "Suggestions",
      label: "Suggestions",
      onClick: () => {
        toggleCategoriesModal();
      },
    },
    {
      icon: <SmilePlus className="w-5 h-5" />,
      tooltip: "Emoji",
      label: "Emoji",
      onClick: openEmojiPicker,
    },
    {
      icon: <Reply className="w-5 h-5" />,
      tooltip: "Reply",
      label: "Reply",
      onClick: () => console.log("Reply clicked"),
    },
    {
      icon: <Quote className="w-5 h-5 rotate-180" />,
      tooltip: "Quote",
      label: "Quote",
      onClick: () => console.log("Quote clicked"),
    },
    {
      icon: <Heart className="w-5 h-5" />,
      tooltip: "Like",
      label: "Like",
      onClick: () => console.log("Like clicked"),
    },
    {
      icon: <Eye className="w-5 h-5" />,
      tooltip: "Preview",
      label: "Preview",
      onClick: () => setShowPreview(true),
    },
    {
      icon: <MoveDiagonal className="w-5 h-5" />,
      tooltip: "Focus Mode",
      label: "Focus Mode",
      onClick: handleFocusMode,
    },
  ];

  return (
    <>
      {/* Desktop View */}
      <div className="hidden md:flex bg-muted/80 backdrop-blur-sm rounded-full px-4 py-2 items-center gap-2">
        {actions.map((action, index) => (
          <ActionButton
            key={index}
            icon={action.icon}
            tooltip={action.tooltip}
            onClick={action.onClick}
          />
        ))}
      </div>

      {/* Mobile View */}
      <div className="md:hidden fixed bottom-4 right-4 z-50">
        {isExpanded ? (
          <div className="bg-muted/95 backdrop-blur-sm rounded-lg p-2 flex flex-col items-stretch gap-1 transform opacity-100 transition-all duration-200 ease-out">
            <button
              onClick={toggleMenu}
              className="p-2 hover:bg-muted rounded-lg transition-colors duration-200 flex items-center justify-between text-muted-foreground hover:text-foreground mb-2"
            >
              <span className="text-sm font-medium">Actions</span>
              <X className="w-5 h-5" />
            </button>
            {actions.map((action, index) => (
              <ActionButton
                key={index}
                icon={action.icon}
                label={action.label}
                showLabel={true}
                onClick={action.onClick}
              />
            ))}
          </div>
        ) : (
          <button
            onClick={toggleMenu}
            className="p-3 bg-muted/80 hover:bg-muted/90 rounded-full transition-colors duration-200 text-muted-foreground hover:text-foreground shadow-lg"
          >
            <MoreVertical className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Backdrop for mobile when menu is expanded */}
      {isExpanded && (
        <div
          className="md:hidden fixed inset-0 bg-background/20 backdrop-blur-sm z-40 transition-opacity duration-200 ease-in-out"
          onClick={toggleMenu}
        />
      )}

      {/* Emoji Picker Modal */}
      {isEmojiPickerOpen && (
        <div className="fixed inset-0 bg-background/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div
            className="relative bg-card rounded-lg overflow-hidden shadow-xl"
            ref={pickerRef}
          >
            <button
              onClick={closeEmojiPicker}
              className="absolute top-2 right-2 z-10 p-1 bg-muted hover:bg-muted rounded-full transition-colors"
            >
              <X className="w-4 h-4 text-foreground" />
            </button>
            <div className="emoji-mart-picker" />
          </div>
        </div>
      )}

      {/* Thread Preview Modal */}
      {showPreview &&
        draftContent &&
        typeof draftContent === "object" &&
        "status" in draftContent && (
          <div className="fixed inset-0 bg-background/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div
              className="max-w-2xl w-full max-h-[90vh] overflow-hidden"
              ref={previewRef}
            >
              <ThreadPreview
                content={draftContent}
                status={draftContent.status}
                onClose={() => setShowPreview(false)}
                getMediaUrl={getMediaFile}
              />
            </div>
          </div>
        )}

      {/* AI Analyzer Modal */}
      {showAIAnalyzer &&
        draftContent &&
        typeof draftContent === "object" &&
        "status" in draftContent && (
          <AIAnalyzerModal
            isOpen={showAIAnalyzer}
            onClose={() => setShowAIAnalyzer(false)}
            content={draftContent}
          />
        )}
    </>
  );
};

export default ActionsMenu;
