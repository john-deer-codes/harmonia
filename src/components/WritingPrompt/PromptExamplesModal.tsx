// components/WritingPrompt/PromptExamplesModal.tsx
import React, { useEffect, useRef } from "react";
import { examples } from "./promptData";
import { Prompt, PromptExample } from "./types";
import { X } from "lucide-react";

interface PromptExamplesModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPrompt: Prompt;
}

export function PromptExamplesModal({
  isOpen,
  onClose,
  selectedPrompt,
}: PromptExamplesModalProps) {
  const promptExamples = examples[selectedPrompt.id] || [];
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        modalRef.current &&
        !modalRef.current.contains(e.target as Node) &&
        isOpen
      ) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[60] flex items-center justify-center p-4">
      <div
        ref={modalRef}
        className="modal-content w-full max-w-7xl max-h-[90vh] overflow-y-auto bg-muted rounded-xl shadow-2xl animate-in fade-in duration-200"
      >
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-lg p-6 mb-8">
            <h2 className="text-xl font-bold mb-2 text-foreground">
              {selectedPrompt.title}
            </h2>
            <p className="text-muted-foreground">{selectedPrompt.description}</p>
          </div>

          <h3 className="text-xl font-semibold mb-6 text-foreground">
            A few examples for you:
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {promptExamples.length > 0 ? (
              promptExamples.map((example, index) => (
                <div
                  key={index}
                  className="bg-muted rounded-lg p-4 border border-gray-700 hover:border-gray-600 transition-colors"
                >
                  <div className="flex items-center mb-4">
                    <a
                      href={example.author.authorProfileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center group"
                    >
                      <div className="w-10 h-10 rounded-full overflow-hidden mr-3 ring-2 ring-transparent group-hover:ring-blue-500 transition-all">
                        <img
                          src={example.author.avatar}
                          alt={example.author.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.src =
                              "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%234B5563'/%3E%3Ctext x='50' y='50' font-size='40' text-anchor='middle' dominant-baseline='middle' fill='%236B7280'%3E?%3C/text%3E%3C/svg%3E";
                          }}
                        />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground group-hover:text-blue-400 transition-colors">
                          {example.author.name}
                        </p>
                        <p className="text-muted-foreground text-sm">
                          {example.author.username}
                        </p>
                      </div>
                    </a>
                  </div>

                  <div className="mb-4 whitespace-pre-wrap">
                    {example.content.split("\n").map((paragraph, idx) => (
                      <React.Fragment key={idx}>
                        <p
                          className={`mb-2 ${
                            paragraph.startsWith('"')
                              ? "text-yellow-500"
                              : "text-gray-200"
                          }`}
                        >
                          {paragraph}
                        </p>
                        {idx < example.content.split("\n").length - 1 &&
                          paragraph.trim() !== "" && <br />}
                      </React.Fragment>
                    ))}
                  </div>

                  <a
                    href={example.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground text-sm hover:text-blue-400 transition-colors"
                  >
                    {example.date}
                  </a>
                </div>
              ))
            ) : (
              <div className="col-span-3 text-center py-8">
                <p className="text-muted-foreground">
                  No examples available for this prompt.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
