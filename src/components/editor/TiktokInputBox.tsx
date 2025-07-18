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
  maxLength?: number;
  displayOnly?: boolean;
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
      maxLength = TIKTOK_CHARACTER_STANDARD_LIMIT,
      displayOnly = false,
    },
    ref
  ) => {
    const [formattedContent, setFormattedContent] = useState<
      (string | JSX.Element)[]
    >([]);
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

    return (
      <div className="relative w-full">
        {!displayOnly && (
          <textarea
            ref={setRefs}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={onFocus}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            className={`w-full bg-transparent border-none resize-none focus:ring-0 focus:outline-none text-transparent caret-white ${className}`}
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
      </div>
    );
  }
);

TiktokInputBox.displayName = "TiktokInputBox";

export default TiktokInputBox;
