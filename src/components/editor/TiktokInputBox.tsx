import { TIKTOK_CHARACTER_STANDARD_LIMIT } from "@/types/drafts";
import React, { useState, useEffect, forwardRef, useRef, JSX } from "react";

interface TiktokInputBoxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  readOnly?: boolean;
  onFocus?: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  onPaste?: (files: File[]) => void;
  onDrop?: (files: File[]) => void;
  maxLength?: number;
  displayOnly?: boolean;
  platform?: string; // Add platform prop
}

const DEFAULT_TEXTAREA_HEIGHT = "60px";

// TikTok username: 2-24 chars, letters, numbers, underscores, periods, no consecutive periods, cannot start/end with period
const isValidTiktokUsername = (username: string): boolean => {
  const name = username.startsWith("@") ? username.substring(1) : username;
  if (name.length < 2 || name.length > 24) return false;
  if (/^\.|\.$/.test(name)) return false;
  if (/\.\./.test(name)) return false;
  return /^[a-zA-Z0-9._]+$/.test(name);
};

// TikTok hashtag: 1-100 chars, letters, numbers, underscores
const isValidTiktokHashtag = (hashtag: string): boolean => {
  const tag = hashtag.startsWith("#") ? hashtag.substring(1) : hashtag;
  if (tag.length < 1 || tag.length > 100) return false;
  return /^[a-zA-Z0-9_]+$/.test(tag);
};

const TiktokInputBox = forwardRef<HTMLTextAreaElement, TiktokInputBoxProps>(
  (
    {
      value,
      onChange,
      placeholder,
      className = "",
      readOnly = false,
      onFocus,
      onKeyDown,
      onPaste,
      onDrop,
      maxLength = TIKTOK_CHARACTER_STANDARD_LIMIT,
      displayOnly = false,
      platform = "tiktok",
    },
    ref
  ) => {
    const [formattedContent, setFormattedContent] = useState<
      (string | JSX.Element)[]
    >([]);
    const [isDragOver, setIsDragOver] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    // Combine forwarded ref with local ref
    const setRefs = (element: HTMLTextAreaElement) => {
      textareaRef.current = element;
      if (typeof ref === "function") {
        ref(element);
      } else if (ref) {
        ref.current = element;
      }
    };

    // Format TikTok content: highlight @mentions and #hashtags
    const formatContent = (text: string) => {
      const retLines = text.split("\n");
      const formattedText: (string | JSX.Element)[] = [];
      retLines.forEach((retLine, lineIndex) => {
        const words = retLine.split(" ");
        words.forEach((word, index) => {
          let element: string | JSX.Element = word;
          if (word.startsWith("@")) {
            element = (
              <span
                key={`mention-${lineIndex}-${index}`}
                className={
                  isValidTiktokUsername(word) ? "text-pink-400" : "text-red-400"
                }
              >
                {word}
              </span>
            );
          } else if (word.startsWith("#")) {
            element = (
              <span
                key={`hashtag-${lineIndex}-${index}`}
                className={
                  isValidTiktokHashtag(word) ? "text-green-400" : "text-red-400"
                }
              >
                {word}
              </span>
            );
          }
          formattedText.push(element);
          if (index !== words.length - 1) formattedText.push(" ");
        });
        if (lineIndex !== retLines.length - 1) formattedText.push("\n");
      });
      setFormattedContent(formattedText);
    };

    useEffect(() => {
      formatContent(value);
    }, [value]);

    // Handle clipboard paste events
    const handlePaste = (e: React.ClipboardEvent) => {
      if (!onPaste || displayOnly) return;

      const clipboardData = e.clipboardData;
      if (!clipboardData) return;

      const files: File[] = [];

      // Check for files in clipboard
      if (clipboardData.files && clipboardData.files.length > 0) {
        for (let i = 0; i < clipboardData.files.length; i++) {
          const file = clipboardData.files[i];
          // Accept image and video files
          if (
            file.type.startsWith("image/") ||
            file.type.startsWith("video/")
          ) {
            files.push(file);
          }
        }
      }

      // Check for image/video data in clipboard (for screenshots, etc.)
      if (files.length === 0) {
        const items = Array.from(clipboardData.items);
        for (const item of items) {
          if (
            item.type.startsWith("image/") ||
            item.type.startsWith("video/")
          ) {
            const file = item.getAsFile();
            if (file) {
              files.push(file);
            }
          }
        }
      }

      // If we found image files, call the onPaste callback
      if (files.length > 0) {
        e.preventDefault(); // Prevent default paste behavior for images
        onPaste(files);
      }
    };

    // Handle drag and drop events
    const handleDragOver = (e: React.DragEvent) => {
      if (!onDrop || displayOnly) return;
      e.preventDefault();
      setIsDragOver(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
      if (!onDrop || displayOnly) return;
      e.preventDefault();
      setIsDragOver(false);
    };

    const handleDrop = (e: React.DragEvent) => {
      if (!onDrop || displayOnly) return;
      e.preventDefault();
      setIsDragOver(false);

      const files: File[] = [];
      const droppedFiles = Array.from(e.dataTransfer.files);

      // Filter for image and video files
      for (const file of droppedFiles) {
        if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
          files.push(file);
        }
      }

      if (files.length > 0) {
        onDrop(files);
      }
    };

    return (
      <div
        className={`relative w-full ${isDragOver ? "ring-2 ring-blue-500 ring-opacity-50 bg-blue-500/10" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {!displayOnly && (
          <textarea
            ref={setRefs}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={onFocus}
            onKeyDown={onKeyDown}
            onPaste={handlePaste}
            placeholder={placeholder}
            className={`w-full bg-transparent border-none resize-none focus:ring-0 focus:outline-none text-transparent caret-black dark:caret-white ${className}`}
            readOnly={readOnly}
            spellCheck={false}
            maxLength={maxLength}
            style={{
              height: value.trim() ? "auto" : DEFAULT_TEXTAREA_HEIGHT,
              minHeight: DEFAULT_TEXTAREA_HEIGHT,
            }}
          />
        )}
        <div
          className={`${displayOnly ? "" : "absolute inset-0"} pointer-events-none whitespace-pre-wrap break-words ${className}`}
          style={displayOnly ? {} : { minHeight: DEFAULT_TEXTAREA_HEIGHT }}
        >
          {formattedContent.length > 0
            ? formattedContent
            : !displayOnly && (
                <span className="text-gray-400">{placeholder}</span>
              )}
        </div>

        {/* Drag and drop overlay */}
        {isDragOver && !displayOnly && (
          <div className="absolute inset-0 bg-blue-500/20 border-2 border-dashed border-blue-500 rounded-lg flex items-center justify-center z-10">
            <div className="text-blue-500 text-center">
              <div className="text-2xl mb-2">📁</div>
              <div className="text-sm font-medium">
                Drop images or videos here
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);

TiktokInputBox.displayName = "TiktokInputBox";

export default TiktokInputBox;
