// components/WritingPrompt/PromptCategoriesModal.tsx
import React, { useState, useEffect, useRef } from "react";
import { categories, prompts } from "./promptData";
import { Prompt } from "./types";
import { X, Search, RefreshCw } from "lucide-react";

interface PromptCategoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPrompt: (prompt: Prompt) => void;
}

export function PromptCategoriesModal({
  isOpen,
  onClose,
  onSelectPrompt,
}: PromptCategoriesModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all-prompts");
  const modalRef = useRef<HTMLDivElement>(null);

  const filteredPrompts = prompts.filter((prompt) => {
    const matchesCategory =
      selectedCategory === "all-prompts" ||
      prompt.categoryId === selectedCategory;
    const matchesSearch =
      prompt.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      prompt.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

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
        className="modal-content w-full max-w-6xl max-h-[90vh] overflow-y-auto bg-gray-900 rounded-xl shadow-2xl animate-in fade-in duration-200"
      >
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-white">
              Writing Prompts
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <p className="text-gray-400 mb-4">
            Choose a starting point for your next tweet or thread.
          </p>

          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search a prompt..."
              className="w-full bg-gray-800 rounded-lg pl-10 pr-20 py-2 text-white placeholder-gray-500 border border-gray-700 focus:border-blue-500 focus:outline-none"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button className="absolute right-2 top-1/2 transform -translate-y-1/2 px-3 py-1 text-sm text-gray-400 hover:text-white transition-colors flex items-center gap-1">
              <RefreshCw className="h-4 w-4" />
              Random
            </button>
          </div>

          <div className="mb-4">
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`rounded-full px-4 py-2 text-sm transition-colors ${
                    selectedCategory === category.id
                      ? "bg-blue-500 text-white"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {filteredPrompts.map((prompt) => (
              <div
                key={prompt.id}
                className="bg-gray-800 rounded-lg p-4 cursor-pointer hover:bg-gray-700 transition-colors border border-transparent hover:border-gray-600"
                onClick={() => {
                  onSelectPrompt(prompt);
                  onClose();
                }}
              >
                <h3 className="text-lg font-semibold text-white mb-2">
                  {prompt.title}
                </h3>
                <p className="text-gray-400 text-sm mb-4">
                  {prompt.description}
                </p>

                {prompt.isThreadFriendly && (
                  <div className="flex items-center">
                    <span className="inline-flex items-center rounded-full bg-gray-700 px-2 py-1 text-xs text-gray-300">
                      🧵 Thread-friendly
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
