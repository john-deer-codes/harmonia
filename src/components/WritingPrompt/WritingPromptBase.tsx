// components/WritingPrompt/WritingPromptBase.tsx
import React from "react";
import { useWritingPrompt } from "./WritingPromptContext";

interface WritingPromptBaseProps {
  onCloseClick: () => void;
}

export function WritingPromptBase({ onCloseClick }: WritingPromptBaseProps) {
  const {
    getRandomPrompt,
    selectedPrompt,
    openCategoriesModal,
    openExamplesModal,
  } = useWritingPrompt();
  return (
    <div className="p-6 rounded-xl card-modern">
      <div className="flex items-center justify-center mb-4">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="h-6 w-6 text-muted-foreground mr-2"
        >
          <path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
        <h2 className="text-xl text-muted-foreground font-semibold">
          WRITING PROMPT
        </h2>
      </div>

      <div className="text-center mb-6">
        <h1 className="text-3xl font-bold mb-4">{selectedPrompt.title}</h1>
        <p className="text-muted-foreground text-lg">{selectedPrompt.description}</p>
      </div>

      <div className="flex justify-center gap-2">
        <button
          onClick={openCategoriesModal}
          className="btn-outline flex items-center gap-2 p-2"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
            <path
              d="M4 6h16M4 12h16M4 18h7"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          Try Another
        </button>

        <button
          onClick={openExamplesModal}
          className="btn-outline flex items-center gap-2 p-2"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
            <path
              d="M8 10h8M8 14h4"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <rect
              x="3"
              y="5"
              width="18"
              height="14"
              rx="2"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
          Examples
        </button>

        <button
          onClick={getRandomPrompt}
          className="btn-outline flex items-center gap-2 p-2"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
            <path
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <button
          onClick={onCloseClick}
          className="btn-outline flex items-center gap-2 p-2"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
            <path
              d="M6 18L18 6M6 6l12 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
