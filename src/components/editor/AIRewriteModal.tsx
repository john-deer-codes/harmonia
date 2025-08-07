import React from "react";
import { createPortal } from "react-dom";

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
}

const AIRewriteModal: React.FC<AIRewriteModalProps> = ({
  isVisible,
  selectedText,
  position,
  onClose,
  onOptionSelect
}) => {
  if (typeof window === "undefined") {
    return null;
  }
  
  if (!isVisible) {
    return null;
  }

  const handleOptionClick = (optionId: string) => {
    const option = AI_REWRITE_OPTIONS.find(opt => opt.id === optionId);
    if (option) {
      onOptionSelect(option);
    }
  };

  // Calculate position to avoid going off-screen
  const modalWidth = 480;
  const modalHeight = 400; // approximate height
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  
  let adjustedX = position.x;
  let adjustedY = position.y;
  
  // Adjust horizontal position if modal would go off-screen
  if (adjustedX + modalWidth > viewportWidth) {
    adjustedX = viewportWidth - modalWidth - 20;
  }
  if (adjustedX < 20) {
    adjustedX = 20;
  }
  
  // Adjust vertical position if modal would go off-screen
  if (adjustedY + modalHeight > viewportHeight) {
    adjustedY = position.y - modalHeight - 10; // Show above the selection
  }
  if (adjustedY < 20) {
    adjustedY = 20;
  }

  const modalContent = (
    <>
      {/* Invisible backdrop to catch outside clicks */}
      <div 
        className="fixed inset-0 z-[9998]"
        onClick={onClose}
      />
      
      {/* The actual modal */}
      <div 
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
          <p className="text-sm text-muted-foreground mt-1">
            Selected text: "{selectedText}"
          </p>
        </div>
        
        <div className="p-4">
          <div className="space-y-3">
            <div className="flex gap-2">
              <button
                onClick={() => handleOptionClick('improve_grammar')}
                className="flex-1 px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
              >
                <span>📝</span>
                Improve grammar
              </button>
              <button
                onClick={() => handleOptionClick('translate_english')}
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
                  onClick={() => handleOptionClick('engaging_hook')}
                  className="flex-1 px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                >
                  <span>❤️</span>
                  An engaging hook
                </button>
                <button
                  onClick={() => handleOptionClick('more_details')}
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
                    onClick={() => handleOptionClick('engaging')}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>❤️</span>
                    Engaging
                  </button>
                  <button
                    onClick={() => handleOptionClick('humorous')}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>😄</span>
                    Humorous
                  </button>
                  <button
                    onClick={() => handleOptionClick('creative')}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>🔗</span>
                    Creative
                  </button>
                  <button
                    onClick={() => handleOptionClick('sarcastic')}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>😏</span>
                    Sarcastic
                  </button>
                  <button
                    onClick={() => handleOptionClick('inspirational')}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>⭐</span>
                    Inspirational
                  </button>
                  <button
                    onClick={() => handleOptionClick('concise')}
                    className="px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg text-left text-sm flex items-center gap-2"
                  >
                    <span>💬</span>
                    Concise
                  </button>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex justify-between items-center mt-6 pt-4 border-t border-border">
            <div className="flex gap-2">
              <button className="p-2 hover:bg-muted rounded-full" title="Regenerate">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
              <button className="p-2 hover:bg-muted rounded-full" title="Undo">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                </svg>
              </button>
            </div>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 text-sm hover:bg-muted rounded-lg"
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 bg-primary text-primary-foreground text-sm rounded-lg hover:bg-primary/90 flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Save
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );

  return createPortal(modalContent, document.body);
};

export default AIRewriteModal;
export type { AIRewriteOption };