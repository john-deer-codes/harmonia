import React from "react";

interface AIRewriteOption {
  id: string;
  label: string;
  description: string;
  icon: string;
}

const AI_REWRITE_OPTIONS: AIRewriteOption[] = [
  {
    id: "improve_grammar",
    label: "Improve grammar",
    description: "Fix grammar and improve clarity",
    icon: "📝"
  },
  {
    id: "translate_english",
    label: "Translate to English",
    description: "Convert to English",
    icon: "🌐"
  },
  {
    id: "engaging_hook",
    label: "An engaging hook",
    description: "Make it more engaging",
    icon: "❤️"
  },
  {
    id: "more_details",
    label: "More details",
    description: "Add more context",
    icon: "🔄"
  },
  {
    id: "engaging",
    label: "Engaging",
    description: "Make it more engaging",
    icon: "❤️"
  },
  {
    id: "humorous",
    label: "Humorous",
    description: "Add humor",
    icon: "😄"
  },
  {
    id: "creative",
    label: "Creative",
    description: "Make it more creative",
    icon: "🔗"
  },
  {
    id: "sarcastic",
    label: "Sarcastic",
    description: "Add sarcasm",
    icon: "😏"
  },
  {
    id: "inspirational",
    label: "Inspirational",
    description: "Make it inspiring",
    icon: "⭐"
  },
  {
    id: "concise",
    label: "Concise",
    description: "Make it shorter",
    icon: "💬"
  }
];

interface AIRewriteModalProps {
  isVisible: boolean;
  selectedText: string;
  position: { x: number; y: number };
  onClose: () => void;
  onOptionSelect: (option: AIRewriteOption) => void;
  onTextReplace?: (newText: string) => void;
  onShowInlineDiff?: (originalText: string, suggestedText: string) => void;
}

const AIRewriteModal: React.FC<AIRewriteModalProps> = ({
  isVisible,
  selectedText,
  position,
  onClose,
  onOptionSelect,
  onTextReplace,
  onShowInlineDiff
}) => {
  const [aiCommand, setAiCommand] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [aiResponse, setAiResponse] = React.useState("");
  const [showDiff, setShowDiff] = React.useState(false);
  const [followUpCommand, setFollowUpCommand] = React.useState("");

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
    }
  }, [isVisible]);

  if (!isVisible) {
    return null;
  }

  const handleOptionClick = (optionId: string) => {
    const option = AI_REWRITE_OPTIONS.find(opt => opt.id === optionId);
    if (option) {
      onOptionSelect(option);
    }
  };

  const generateMockResponse = (command: string, text: string): string => {
    const lowerCommand = command.toLowerCase();
    
    if (lowerCommand.includes('engaging') || lowerCommand.includes('hook')) {
      return `🚀 ${text} - This changes everything!`;
    } else if (lowerCommand.includes('professional') || lowerCommand.includes('formal')) {
      return text.replace(/!/g, '.').replace(/\b(amazing|awesome|cool)\b/gi, 'excellent');
    } else if (lowerCommand.includes('shorter') || lowerCommand.includes('concise')) {
      return text.split(' ').slice(0, Math.ceil(text.split(' ').length * 0.6)).join(' ');
    } else if (lowerCommand.includes('longer') || lowerCommand.includes('detailed')) {
      return `${text} Here's some additional context that makes this point even more compelling and relevant.`;
    } else if (lowerCommand.includes('funny') || lowerCommand.includes('humorous')) {
      return `${text} 😂 (Just kidding... or am I?)`;
    } else {
      return `${text} [AI enhanced]`;
    }
  };

  const handleAISubmit = (command?: string) => {
    console.log('🚀 handleAISubmit called with command:', command);
    console.log('🚀 Current aiCommand state:', aiCommand);
    console.log('🚀 Selected text:', selectedText);
    
    try {
      const commandToUse = command || aiCommand.trim();
      console.log('🚀 Command to use:', commandToUse);
      
      if (!commandToUse) {
        console.log('❌ No command, returning early');
        return;
      }
      
      // If using a preset command, update the input field
      if (command) {
        console.log('🚀 Setting aiCommand to:', command);
        setAiCommand(command);
      }
      
      console.log('🚀 Setting loading to true');
      setIsLoading(true);
      
      // Simulate 1 second API call
      setTimeout(() => {
        try {
          console.log('🚀 Timeout executing, generating response...');
          const response = generateMockResponse(commandToUse, selectedText);
          console.log('🚀 Generated response:', response);
          setAiResponse(response);
          setShowDiff(true);
          setIsLoading(false);
          
          // Trigger inline diff in parent component
          if (onShowInlineDiff) {
            onShowInlineDiff(selectedText, response);
          }
          
          console.log('🚀 All state updated successfully');
        } catch (error) {
          console.error('❌ Error in setTimeout:', error);
          setIsLoading(false);
        }
      }, 1000);
    } catch (error) {
      console.error('❌ Error in handleAISubmit:', error);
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
    
    setTimeout(() => {
      const response = generateMockResponse(followUpCommand, aiResponse);
      setAiResponse(response);
      setFollowUpCommand("");
      setIsLoading(false);
    }, 1000);
  };


  // Use the position as-is since it's relative to the parent container
  const adjustedX = position.x;
  const adjustedY = position.y;

  // Return the modal inline (no portal) so it scrolls with parent container
  return (
    <div 
      data-ai-modal="true"
      className="fixed z-[9999] bg-background border border-border rounded-lg shadow-xl w-[480px] max-w-[90vw] overflow-hidden"
      style={{
        left: `${adjustedX}px`,
        top: `${adjustedY}px`,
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
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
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
            onKeyDown={(e) => {
              if (e.key === 'Enter' && aiCommand.trim()) {
                handleAISubmit();
              }
            }}
          />
          <button
            onClick={handleAISubmit}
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
            <span className="ml-2 text-sm text-muted-foreground">Processing...</span>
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
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Accept
              </button>
              <button
                onClick={handleReject}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center justify-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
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
                    if (e.key === 'Enter' && followUpCommand.trim()) {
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
                onClick={(e) => {
                  console.log('📝 Improve grammar button clicked');
                  e.stopPropagation();
                  handleAISubmit('improve grammar');
                }}
                className="flex-1 px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
              >
                <span>📝</span>
                Improve grammar
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleAISubmit('translate to English');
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
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAISubmit('add an engaging hook');
                  }}
                  className="flex-1 px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                >
                  <span>❤️</span>
                  An engaging hook
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAISubmit('add more details');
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
                    onClick={(e) => {
                    e.stopPropagation();
                    handleAISubmit('make it more engaging');
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>❤️</span>
                    Engaging
                  </button>
                  <button
                    onClick={(e) => {
                    e.stopPropagation();
                    handleAISubmit('make it more humorous');
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>😄</span>
                    Humorous
                  </button>
                  <button
                    onClick={(e) => {
                    e.stopPropagation();
                    handleAISubmit('make it more creative');
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>🔗</span>
                    Creative
                  </button>
                  <button
                    onClick={(e) => {
                    e.stopPropagation();
                    handleAISubmit('make it more sarcastic');
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>😏</span>
                    Sarcastic
                  </button>
                  <button
                    onClick={(e) => {
                    e.stopPropagation();
                    handleAISubmit('make it more inspirational');
                    }}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>⭐</span>
                    Inspirational
                  </button>
                  <button
                    onClick={(e) => {
                    e.stopPropagation();
                    handleAISubmit('make it more concise');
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
export type { AIRewriteOption };