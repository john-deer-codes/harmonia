// src/components/editor/UnifiedChecklist.tsx

import React, { useState, useRef, KeyboardEvent, useEffect } from "react";
import { Check, X, Plus, ChevronDown, ChevronRight } from "lucide-react";
import { useEditor } from "./context/Editor";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { ChecklistItem, Content } from "@/types/drafts";
import { v4 as uuidv4 } from "uuid";
import { collapsibleSectionManager } from "@/utils/collapsibleSectionManager";

// Debounce utility (copied from TagsSection)
function debounce<T extends (...args: any[]) => void>(fn: T, delay: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export const UnifiedChecklist: React.FC = () => {
  const { editorState, loadDraft, activeTab, refreshSidebar, saveDraft } =
    useEditor();
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [currentInput, setCurrentInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const saveChecklistItems = async (updatedItems: ChecklistItem[]) => {
    try {
      // Always get the latest content
      const content: Content | null = await loadDraft();
      if (!content) return;

      const updatedContent: Content = {
        ...content,
        checklist: updatedItems,
      };

      await saveDraft(updatedContent, true); // immediate save
      refreshSidebar();
    } catch (error) {
      console.error("Error saving checklist items:", error);
    }
  };

  const debouncedSaveChecklistItems = React.useCallback(
    debounce((updatedItems: ChecklistItem[]) => {
      saveChecklistItems(updatedItems);
    }, 300),
    [saveChecklistItems]
  );

  useEffect(() => {
    const loadChecklistItems = async () => {
      if (editorState.selectedDraftId) {
        try {
          const content: Content | null = await loadDraft();
          if (!content) return;

          // Defensive programming: ensure checklist is always an array
          let checklist = content.checklist || [];

          // Handle corrupted data: if checklist is an object or array with empty objects
          if (!Array.isArray(checklist)) {
            console.warn(
              "Checklist is not an array, converting to empty array:",
              checklist
            );
            checklist = [];
          } else {
            // Filter out any invalid items (empty objects, null, undefined)
            checklist = checklist.filter(
              (item) =>
                item &&
                typeof item === "object" &&
                item.id &&
                typeof item.text === "string"
            );
          }

          setItems(checklist);
        } catch (error) {
          console.error("Error loading checklist items:", error);
        }
      }
    };
    loadChecklistItems();
  }, [editorState.selectedDraftId, loadDraft, activeTab]);

  const handleKeyPress = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && currentInput.trim()) {
      addItem();
    }
  };

  const addItem = () => {
    if (!currentInput.trim()) return;
    const newItems = [
      ...items,
      {
        id: `item-${uuidv4()}`,
        text: currentInput.trim(),
        completed: false,
        createdAt: Date.now(),
      },
    ];
    setItems(newItems);
    setCurrentInput("");
  };

  const toggleItem = (itemId: string) => {
    const updatedItems = items.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );
    setItems(updatedItems);
  };

  const removeItem = (itemId: string) => {
    const updatedItems = items.filter((item) => item.id !== itemId);
    setItems(updatedItems);
  };

  // Count completed items
  // const completedCount = items.filter((item) => item.completed).length;

  // Debounced save effect: always save latest items
  React.useEffect(() => {
    if (items.length === 0 && currentInput === "") return;
    debouncedSaveChecklistItems(items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  return (
    <div className="w-full space-y-4">
      {/* Input Section */}
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          value={currentInput}
          onChange={(e) => setCurrentInput(e.target.value)}
          onKeyUp={handleKeyPress}
          placeholder="Type anything to make it a todo..."
          className="w-full rounded-none bg-transparent text-sm text-gray-300 placeholder-gray-500 border-0 border-b border-gray-700 focus:border-gray-500 focus:ring-0 transition-colors pb-2"
        />
        <button
          onClick={addItem}
          className="absolute right-0 p-1 text-gray-500 hover:text-gray-300 transition-colors"
        >
          <Plus size={16} />
        </button>
      </div>
      {/* Checklist Items */}
      <div className="space-y-2 mt-4">
        {items.length === 0 && (
          <div className="text-sm text-gray-500 italic">No items yet</div>
        )}
        {items.map((item) => (
          <div
            key={item.id}
            className="group flex items-center space-x-3 py-2 px-1 hover:bg-gray-800/50 rounded-md transition-all"
          >
            <button
              onClick={() => toggleItem(item.id)}
              className={`flex-shrink-0 w-5 h-5 rounded border ${
                item.completed
                  ? "bg-blue-500 border-blue-500"
                  : "border-gray-600 hover:border-gray-500"
              } transition-colors`}
            >
              {item.completed && (
                <Check size={16} className="text-white m-auto" />
              )}
            </button>
            <span
              className={`flex-grow text-sm ${
                item.completed ? "text-gray-500 line-through" : "text-gray-300"
              }`}
            >
              {item.text}
            </span>
            <button
              onClick={() => removeItem(item.id)}
              className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-gray-300 transition-all"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default UnifiedChecklist;
