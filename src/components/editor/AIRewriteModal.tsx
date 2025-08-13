import React from "react";

export type AIRewriteOption =
  | "improveGrammar"
  | "translateToEnglish"
  | "addHook"
  | "moreDetails"
  | "makeEngaging"
  | "makeHumorous"
  | "makeCreative"
  | "makeSarcastic"
  | "makeInspirational"
  | "makeConcise";

interface AIRewriteModalProps {
  isVisible: boolean;
  selectedText: string;
  fullContent: string;
  selectionRange: { start: number; end: number };
  position: { x: number; y: number };
  onClose: () => void;
  onTextReplace?: (newText: string) => void;
  onShowInlineDiff?: (originalText: string, suggestedText: string) => void;
  onModalHeightChange?: (height: number) => void;
  onOptionSelect?: (option: AIRewriteOption) => void;
}

const AIRewriteModal: React.FC<AIRewriteModalProps> = ({
  isVisible,
  selectedText,
  fullContent,
  selectionRange,
  position,
  onClose,
  onTextReplace,
  onShowInlineDiff,
  onModalHeightChange,
  onOptionSelect,
}) => {
  const [aiCommand, setAiCommand] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [aiResponse, setAiResponse] = React.useState("");
  const [showDiff, setShowDiff] = React.useState(false);
  const [followUpCommand, setFollowUpCommand] = React.useState("");
  const [conversationHistory, setConversationHistory] = React.useState<
    Array<{
      command: string;
      result: string;
      timestamp: string;
    }>
  >([]);
  const modalRef = React.useRef<HTMLDivElement>(null);

  if (typeof window === "undefined") {
    return null;
  }

  // Reset modal state when it becomes visible
  React.useEffect(() => {
    if (isVisible) {
      setAiCommand("");
      setIsLoading(false);
      setAiResponse("");
      setShowDiff(false);
      setFollowUpCommand("");
      setConversationHistory([]);
    }
  }, [isVisible]);

  // Calculate modal height and notify parent
  React.useLayoutEffect(() => {
    if (!isVisible || !modalRef.current) {
      // Modal is not visible, report 0 height
      onModalHeightChange?.(0);
      return;
    }

    const modal = modalRef.current;
    const modalRect = modal.getBoundingClientRect();
    const calculatedHeight = modalRect.height;

    // Report height to parent so it can adjust padding
    onModalHeightChange?.(calculatedHeight);
  }, [isVisible, showDiff, isLoading, onModalHeightChange]); // Re-calculate when content changes

  if (!isVisible) {
    return null;
  }

  // Calculate which occurrence of the selected text this is
  const calculateOccurrenceIndex = (
    fullText: string,
    selectedText: string,
    selectionStart: number
  ): number => {
    let index = 0;
    let searchPos = 0;

    while (searchPos < selectionStart) {
      const foundPos = fullText.indexOf(selectedText, searchPos);
      if (foundPos === -1 || foundPos >= selectionStart) {
        break;
      }
      if (foundPos < selectionStart) {
        index++;
      }
      searchPos = foundPos + 1;
    }

    return index;
  };

  const callRewriteAPI = async (
    command: string,
    textToRewrite: string
  ): Promise<string> => {
    try {
      const occurrenceIndex = calculateOccurrenceIndex(
        fullContent,
        textToRewrite,
        selectionRange.start
      );

      const response = await fetch("/api/ai/rewrite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullContent: fullContent,
          selectedText: textToRewrite,
          command: command,
          occurrenceIndex: occurrenceIndex,
          conversationHistory: conversationHistory,
          context: {
            platform: "twitter",
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to rewrite text");
      }

      return data.rewrittenText;
    } catch (error) {
      console.error("Error calling rewrite API:", error);
      throw error;
    }
  };

  const handleAISubmit = async (command?: string) => {
    console.log("🚀 handleAISubmit called with command:", command);
    console.log("🚀 Current aiCommand state:", aiCommand);
    console.log("🚀 Selected text:", selectedText);

    try {
      const commandToUse = command || aiCommand.trim();
      console.log("🚀 Command to use:", commandToUse);

      if (!commandToUse) {
        console.log("❌ No command, returning early");
        return;
      }

      // If using a preset command, update the input field
      if (command) {
        console.log("🚀 Setting aiCommand to:", command);
        setAiCommand(command);
      }

      console.log("🚀 Setting loading to true");
      setIsLoading(true);

      try {
        console.log("🚀 Calling rewrite API...");
        const response = await callRewriteAPI(commandToUse, selectedText);
        console.log("🚀 API response:", response);

        // Add this command and result to conversation history
        const newHistoryItem = {
          command: commandToUse,
          result: response,
          timestamp: new Date().toISOString(),
        };
        setConversationHistory((prev) => [...prev, newHistoryItem]);

        setAiResponse(response);
        setShowDiff(true);
        setIsLoading(false);

        // Trigger inline diff in parent component
        if (onShowInlineDiff) {
          onShowInlineDiff(selectedText, response);
        }

        console.log("🚀 All state updated successfully");
      } catch (error) {
        console.error("❌ Error calling API:", error);
        setIsLoading(false);

        // Show error to user (you could add error state management here)
        alert(
          `Failed to rewrite text: ${error instanceof Error ? error.message : "Unknown error"}`
        );
      }
    } catch (error) {
      console.error("❌ Error in handleAISubmit:", error);
      setIsLoading(false);
    }
  };

  const handleAccept = () => {
    if (onTextReplace && aiResponse) {
      onTextReplace(aiResponse);
    }
    setShowDiff(false);
    setAiCommand("");
    setAiResponse("");
    onClose();
  };

  const handleReject = () => {
    setShowDiff(false);
    setAiResponse("");

    // Clear inline diff in parent component
    if (onShowInlineDiff) {
      onShowInlineDiff("", ""); // Empty strings will clear the diff
    }
  };

  const handleFollowUp = async () => {
    if (!followUpCommand.trim() || !aiResponse) return;

    setIsLoading(true);

    try {
      console.log("🚀 Calling follow-up rewrite API...");
      // For follow-ups, we're modifying the current aiResponse, not the original selectedText
      const response = await callRewriteAPI(followUpCommand, aiResponse);
      console.log("🚀 Follow-up API response:", response);

      // Add this follow-up command and result to conversation history
      const newHistoryItem = {
        command: followUpCommand,
        result: response,
        timestamp: new Date().toISOString(),
      };
      setConversationHistory((prev) => [...prev, newHistoryItem]);

      setAiResponse(response);
      setFollowUpCommand("");
      setIsLoading(false);

      // Update inline diff with new response
      if (onShowInlineDiff) {
        onShowInlineDiff(selectedText, response);
      }
    } catch (error) {
      console.error("❌ Error in follow-up API call:", error);
      setIsLoading(false);

      // Show error to user
      alert(
        `Failed to process follow-up command: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  };

  return (
    <div
      ref={modalRef}
      data-ai-modal="true"
      className="fixed z-[9999] bg-background border border-border rounded-lg shadow-xl w-[480px] max-w-[90vw] overflow-hidden"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium">Describe your change...</h3>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-1 rounded-full hover:bg-muted"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
        <div className="mt-2 flex gap-2">
          <input
            type="text"
            value={aiCommand}
            onChange={(e) => setAiCommand(e.target.value)}
            placeholder="Enter AI command (e.g., 'make this more engaging')"
            className="flex-1 p-2 border border-border rounded-md text-sm bg-background"
            disabled={isLoading}
            onKeyDown={async (e) => {
              if (e.key === "Enter" && aiCommand.trim()) {
                await handleAISubmit();
              }
            }}
          />
          <button
            onClick={async () => await handleAISubmit()}
            disabled={!aiCommand.trim() || isLoading}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
          >
            Send
          </button>
        </div>
      </div>

      <div className="p-4">
        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
            <span className="ml-2 text-sm text-muted-foreground">
              Processing...
            </span>
          </div>
        )}

        {/* Accept/Reject Buttons - show when we have a response */}
        {showDiff && !isLoading && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <button
                onClick={handleAccept}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center justify-center gap-2"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                Accept
              </button>
              <button
                onClick={handleReject}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center justify-center gap-2"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
                Reject
              </button>
            </div>

            {/* Follow-up Input */}
            <div className="space-y-2">
              <p className="text-sm font-medium">Follow-up command:</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={followUpCommand}
                  onChange={(e) => setFollowUpCommand(e.target.value)}
                  placeholder="Further refine the result..."
                  className="flex-1 p-2 border border-border rounded-md text-sm bg-background"
                  disabled={isLoading}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && followUpCommand.trim()) {
                      handleFollowUp();
                    }
                  }}
                />
                <button
                  onClick={handleFollowUp}
                  disabled={!followUpCommand.trim() || isLoading}
                  className="px-3 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Actions - only show when not loading and no diff */}
        {!isLoading && !showDiff && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <button
                data-ai-modal="true"
                onClick={async (e) => {
                  console.log("📝 Improve grammar button clicked");
                  e.stopPropagation();
                  onOptionSelect?.("improveGrammar");
                  await handleAISubmit("improve grammar");
                }}
                className="flex-1 px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
              >
                <span>📝</span>
                Improve grammar
              </button>
              <button
                onClick={async (e) => {
                  e.stopPropagation();
                  onOptionSelect?.("translateToEnglish");
                  await handleAISubmit("translate to English");
                }}
                className="flex-1 px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
              >
                <span>🌐</span>
                Translate to English
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Rephrase with</p>
              <div className="flex gap-2">
                <button
                  onClick={async (e) => {
                    e.stopPropagation();
                    onOptionSelect?.("addHook");
                    await handleAISubmit("add an engaging hook");
                  }}
                  className="flex-1 px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                >
                  <span>❤️</span>
                  An engaging hook
                </button>
                <button
                  onClick={async (e) => {
                    e.stopPropagation();
                    onOptionSelect?.("moreDetails");
                    await handleAISubmit("add more details");
                  }}
                  className="flex-1 px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                >
                  <span>🔄</span>
                  More details
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Make it more</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      onOptionSelect?.("makeEngaging");
                      await handleAISubmit("make it more engaging");
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>❤️</span>
                    Engaging
                  </button>
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      onOptionSelect?.("makeHumorous");
                      await handleAISubmit("make it more humorous");
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>😄</span>
                    Humorous
                  </button>
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      onOptionSelect?.("makeCreative");
                      await handleAISubmit("make it more creative");
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>🔗</span>
                    Creative
                  </button>
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      onOptionSelect?.("makeSarcastic");
                      await handleAISubmit("make it more sarcastic");
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>😏</span>
                    Sarcastic
                  </button>
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      onOptionSelect?.("makeInspirational");
                      await handleAISubmit("make it more inspirational");
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>⭐</span>
                    Inspirational
                  </button>
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      onOptionSelect?.("makeConcise");
                      await handleAISubmit("make it more concise");
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>💬</span>
                    Concise
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AIRewriteModal;
