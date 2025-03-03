// components/WritingPrompt/WritingPromptContext.tsx
import React, { createContext, useContext, useState, ReactNode } from "react";
import { Prompt } from "./types";
import { prompts } from "./promptData";

interface WritingPromptContextType {
  // State
  selectedPrompt: Prompt;
  isCategoriesModalOpen: boolean;
  isExamplesModalOpen: boolean;

  // Methods
  selectPrompt: (prompt: Prompt) => void;
  getRandomPrompt: () => void;
  openCategoriesModal: () => void;
  closeCategoriesModal: () => void;
  openExamplesModal: () => void;
  closeExamplesModal: () => void;
  toggleCategoriesModal: () => void;
}

const WritingPromptContext = createContext<
  WritingPromptContextType | undefined
>(undefined);

export function WritingPromptProvider({ children }: { children: ReactNode }) {
  // Default to 'offer-help' prompt or the first one if not found
  const [selectedPrompt, setSelectedPrompt] = useState<Prompt>(
    prompts.find((p) => p.id === "offer-help") || prompts[0]
  );
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState(false);
  const [isExamplesModalOpen, setIsExamplesModalOpen] = useState(false);

  const selectPrompt = (prompt: Prompt) => {
    setSelectedPrompt(prompt);
  };

  const getRandomPrompt = () => {
    const randomIndex = Math.floor(Math.random() * prompts.length);
    setSelectedPrompt(prompts[randomIndex]);
  };

  const openCategoriesModal = () => setIsCategoriesModalOpen(true);
  const closeCategoriesModal = () => setIsCategoriesModalOpen(false);
  const openExamplesModal = () => setIsExamplesModalOpen(true);
  const closeExamplesModal = () => setIsExamplesModalOpen(false);
  const toggleCategoriesModal = () =>
    setIsCategoriesModalOpen((prev) => {
      return !prev;
    });

  const value = {
    // State
    selectedPrompt,
    isCategoriesModalOpen,
    isExamplesModalOpen,

    // Methods
    selectPrompt,
    getRandomPrompt,
    openCategoriesModal,
    closeCategoriesModal,
    openExamplesModal,
    closeExamplesModal,
    toggleCategoriesModal,
  };

  return (
    <WritingPromptContext.Provider value={value}>
      {children}
    </WritingPromptContext.Provider>
  );
}

// Custom hook to use the Writing Prompt context
export function useWritingPrompt() {
  const context = useContext(WritingPromptContext);
  if (context === undefined) {
    throw new Error(
      "useWritingPrompt must be used within a WritingPromptProvider"
    );
  }
  return context;
}
