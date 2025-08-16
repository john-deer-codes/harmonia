// components/editor/TwitterInputBox.tsx
import React, {
  useState,
  useEffect,
  forwardRef,
  JSX,
  useRef,
  useCallback,
  MouseEvent,
  useImperativeHandle,
} from "react";
import debounce from "lodash/debounce";
import { useEmoji } from "./context/EmojiContext";
import data from "@emoji-mart/data";
import { init, SearchIndex } from "emoji-mart";
import {
  TWITTER_CHARACTER_STANDARD_LIMIT,
  getPlatformMediaLimits,
} from "@/types/drafts";
import AIRewriteModal from "./AIRewriteModal";

// Initialize emoji-mart data once
let isEmojiMartInitialized = false;
const initializeEmojiMart = async () => {
  if (!isEmojiMartInitialized) {
    await init({ data });
    isEmojiMartInitialized = true;
  }
};

// Mock user data to simulate API responses
interface User {
  id: string;
  username: string;
  name: string;
  profileImageUrl?: string;
}

const isValidUrl = (text: string): boolean => {
  // Simple but effective URL detection
  const urlRegex = /^(https?:\/\/|www\.)[^\s]+\.[^\s]{2,}$/i;
  const localhostRegex = /^https?:\/\/localhost(:\d+)?(\/[^\s]*)?$/i;

  // Also catch common patterns without protocol
  const domainRegex =
    /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.(com|org|net|edu|gov|mil|int|co|io|ly|me|tv|cc|tk|ml|ga|cf|ru)$/i;

  return (
    urlRegex.test(text) || domainRegex.test(text) || localhostRegex.test(text)
  );
};

// Mock users for demonstration
const MOCK_USERS: User[] = [
  {
    id: "1",
    username: "elonmusk",
    name: "Elon Musk",
    profileImageUrl: "https://placehold.co/40x40",
  },
  {
    id: "2",
    username: "jack",
    name: "Jack Dorsey",
    profileImageUrl: "https://placehold.co/40x40",
  },
  {
    id: "3",
    username: "naval",
    name: "Naval Ravikant",
    profileImageUrl: "https://placehold.co/40x40",
  },
  {
    id: "4",
    username: "TaylorLorenz",
    name: "Taylor Lorenz",
    profileImageUrl: "https://placehold.co/40x40",
  },
  {
    id: "5",
    username: "lexfridman",
    name: "Lex Fridman",
    profileImageUrl: "https://placehold.co/40x40",
  },
  {
    id: "6",
    username: "tim_cook",
    name: "Tim Cook",
    profileImageUrl: "https://placehold.co/40x40",
  },
  {
    id: "7",
    username: "sundarpichai",
    name: "Sundar Pichai",
    profileImageUrl: "https://placehold.co/40x40",
  },
  {
    id: "8",
    username: "balajis",
    name: "Balaji Srinivasan",
    profileImageUrl: "https://placehold.co/40x40",
  },
];

// Simulate API call to search users
const searchUsers = async (query: string): Promise<User[]> => {
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 100));

  // Filter users based on query (case insensitive)
  return MOCK_USERS.filter(
    (user) =>
      user.username.toLowerCase().includes(query.toLowerCase()) ||
      user.name.toLowerCase().includes(query.toLowerCase())
  ).slice(0, 5); // Limit to 5 results
};

interface MentionInputProps {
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
  isVerified?: boolean;
  onSplitContent?: (beforeCursor: string, afterCursor: string) => void;
  onNavigateUp?: () => void;
  onNavigateDown?: () => void;
  onMergeWithPrevious?: () => void;
  displayOnly?: boolean;
  platform?: string;
  onAIModalHeightChange?: (height: number) => void;
}

interface MentionPopup {
  isVisible: boolean;
  query: string;
  position: { top: number; left: number };
  users: User[];
  selectedIndex: number;
}

interface EmojiResult {
  emoji: string;
  name: string;
  keywords: string[];
}

const DEFAULT_TEXTAREA_HEIGHT = "60px";
const TWITTER_BLUE = "text-[#1d9bf0]"; // Twitter's blue color

const TwitterInputBox = forwardRef<HTMLTextAreaElement, MentionInputProps>(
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
      maxLength = TWITTER_CHARACTER_STANDARD_LIMIT,
      isVerified = false,
      onSplitContent,
      onNavigateUp,
      onNavigateDown,
      onMergeWithPrevious,
      displayOnly = false,
      platform = "twitter",
      onAIModalHeightChange,
    },
    ref
  ) => {
    const [formattedContent, setFormattedContent] = useState<
      (string | JSX.Element)[]
    >([]);
    const [mentionPopup, setMentionPopup] = useState<
      MentionPopup & { isLoading: boolean }
    >({
      isVisible: false,
      query: "",
      position: { top: 0, left: 0 },
      users: [],
      selectedIndex: 0,
      isLoading: false,
    });

    const [emojiResults, setEmojiResults] = useState<EmojiResult[]>([]);
    const [showEmojiPopup, setShowEmojiPopup] = useState(false);
    const [selectedEmojiIndex, setSelectedEmojiIndex] = useState(0);
    const [popupPosition, setPopupPosition] = useState({ top: 0, left: 0 });
    const [isDragOver, setIsDragOver] = useState(false);

    // Text selection and context menu states
    const [selectedText, setSelectedText] = useState("");
    const [selectionRange, setSelectionRange] = useState({ start: 0, end: 0 });
    const [aiSelectionRange, setAiSelectionRange] = useState({ start: 0, end: 0 });
    const [contextMenuVisible, setContextMenuVisible] = useState(false);
    const [contextMenuPosition, setContextMenuPosition] = useState({
      x: 0,
      y: 0,
    });
    const [highlightedText, setHighlightedText] = useState("");
    const [showHighlight, setShowHighlight] = useState(false);

    // AI Rewrite modal states
    const [aiRewriteModalVisible, setAiRewriteModalVisible] = useState(false);
    const [aiModalHeight, setAiModalHeight] = useState(0);
    
    // Inline diff states
    const [showInlineDiff, setShowInlineDiff] = useState(false);
    const [originalText, setOriginalText] = useState("");
    const [suggestedText, setSuggestedText] = useState("");
    const [diffPosition, setDiffPosition] = useState({ start: 0, end: 0 });


    const { setCursorPosition, setInsertFunction, setActiveTextarea } =
      useEmoji();

    // Function to clear highlight (to be called from parent)
    const clearHighlight = useCallback(() => {
      setShowHighlight(false);
      setHighlightedText("");
      setSelectedText("");
    }, []);

    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const wrapperRef = useRef<HTMLDivElement | null>(null);

    // Expose methods to parent component
    useImperativeHandle(ref, () => ({
      ...textareaRef.current!,
      clearHighlight: () => {
        setShowHighlight(false);
        setHighlightedText("");
        setSelectedText("");
      }
    }), []);
    
    // Report modal height changes to parent
    const handleModalHeightChange = useCallback((height: number) => {
      setAiModalHeight(height);
      onAIModalHeightChange?.(height);
    }, [onAIModalHeightChange]);

    // Combine forwarded ref with local ref
    const setRefs = (element: HTMLTextAreaElement) => {
      textareaRef.current = element;
      if (typeof ref === "function") {
        ref(element);
      } else if (ref) {
        ref.current = element;
      }
    };

    const isValidUsername = (username: string): boolean => {
      const name = username.startsWith("@") ? username.substring(1) : username;

      // Check for possessive form (username ending with 's or ')
      if (name.endsWith("'s") || name.endsWith("'")) {
        const baseUsername = name.endsWith("'s")
          ? name.slice(0, -2)
          : name.slice(0, -1);
        const usernameRegex = /^[a-zA-Z][a-zA-Z0-9_]{3,14}$/;
        return usernameRegex.test(baseUsername);
      }

      // Regular username validation
      const usernameRegex = /^[a-zA-Z][a-zA-Z0-9_]{3,14}$/;
      return usernameRegex.test(name);
    };

    const isValidHashtag = (hashtag: string): boolean => {
      const tag = hashtag.startsWith("#") ? hashtag.substring(1) : hashtag;

      // Must be 1-100 characters, contain at least one letter, no spaces
      if (tag.length < 1 || tag.length > 100) return false;

      // Must contain at least one letter
      if (!/[a-zA-Z]/.test(tag)) return false;

      // Only alphanumeric and underscores allowed
      const hashtagRegex = /^[a-zA-Z0-9_]+$/;
      return hashtagRegex.test(tag);
    };

    const formatContent = (text: string) => {
      let currentLength = 0;
      const retLines = text.split("\n");
      const formattedText: (string | JSX.Element)[] = [];

      // Get platform-specific limits
      const mediaLimits = getPlatformMediaLimits(platform as any);
      const standardLimit = mediaLimits.characterLimit;
      const extendedLimit = platform === "twitter" ? 25000 : standardLimit; // Only Twitter has extended limit
      const effectiveLimit =
        isVerified && platform === "twitter" ? extendedLimit : standardLimit;

      // Regex to match trailing punctuation (comma, period, exclamation, question, colon, semicolon)
      const trailingPunctRegex = /([@#][\w'']+)([.,!?;:]*)$/;

      retLines.forEach((retLine, lineIndex) => {
        const words = retLine.split(" ");
        const contentLength = words.length;

        words.forEach((word, index) => {
          let element: string | JSX.Element = word;
          const wordLength = word.length;
          const spaceLength = index !== contentLength - 1 ? 1 : 0;
          const newLineLength = lineIndex !== retLines.length - 1 ? 1 : 0;
          const willExceedLimit = currentLength + wordLength > effectiveLimit;
          const willExceedStandardLimit =
            currentLength + wordLength > standardLimit;

          // Split off trailing punctuation for handles, hashtags, and URLs
          let mainPart = word;
          let trailingPunct = "";
          let match = null;

          if (word.startsWith("@") || word.startsWith("#")) {
            match = word.match(trailingPunctRegex);
            if (match) {
              mainPart = match[1];
              trailingPunct = match[2];
            }
          }

          // Only apply red highlighting for non-verified users exceeding standard limit
          if (!isVerified && willExceedStandardLimit) {
            const remainingChars = standardLimit - currentLength;
            if (remainingChars > 0) {
              const normalPart = word.slice(0, remainingChars);
              const exceededPart = word.slice(remainingChars);
              element = (
                <span key={`${word}-${lineIndex}-${index}`}>
                  {normalPart}
                  <span className="bg-red-500/80">{exceededPart}</span>
                </span>
              );
            } else {
              element = (
                <span
                  key={`${word}-${lineIndex}-${index}`}
                  className="bg-red-500/80"
                >
                  {word}
                </span>
              );
            }
          } else if (mainPart.startsWith("@")) {
            // Make Twitter handle clickable in displayOnly mode
            const handleLink = `https://twitter.com/${mainPart.slice(1)}`;
            element = (
              <React.Fragment key={`frag-${mainPart}-${lineIndex}-${index}`}>
                {displayOnly ? (
                  <a
                    key={`${mainPart}-${lineIndex}-${index}`}
                    href={handleLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={
                      isValidUsername(mainPart) ? TWITTER_BLUE : "text-red-300"
                    }
                    style={{ pointerEvents: "auto" }}
                  >
                    {mainPart}
                  </a>
                ) : (
                  <span
                    key={`${mainPart}-${lineIndex}-${index}`}
                    className={
                      isValidUsername(mainPart) ? TWITTER_BLUE : "text-red-300"
                    }
                  >
                    {mainPart}
                  </span>
                )}
                {trailingPunct && (
                  <span key={`punct-${mainPart}-${lineIndex}-${index}`}>
                    {trailingPunct}
                  </span>
                )}
              </React.Fragment>
            );
          } else if (mainPart.startsWith("#")) {
            element = (
              <React.Fragment key={`frag-${mainPart}-${lineIndex}-${index}`}>
                <span
                  key={`${mainPart}-${lineIndex}-${index}`}
                  className={
                    isValidHashtag(mainPart) ? TWITTER_BLUE : "text-red-300"
                  }
                >
                  {mainPart}
                </span>
                {trailingPunct && (
                  <span key={`punct-${mainPart}-${lineIndex}-${index}`}>
                    {trailingPunct}
                  </span>
                )}
              </React.Fragment>
            );
          } else if (isValidUrl(word)) {
            // Make links clickable in displayOnly mode
            let url = word;
            if (!/^https?:\/\//i.test(url)) {
              url = "https://" + url;
            }
            element = displayOnly ? (
              <a
                key={`${word}-${lineIndex}-${index}`}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className={`${TWITTER_BLUE} break-all whitespace-pre-wrap`}
                style={{ pointerEvents: "auto" }}
              >
                {word}
              </a>
            ) : (
              <span
                key={`${word}-${lineIndex}-${index}`}
                className={TWITTER_BLUE}
              >
                {word}
              </span>
            );
          }

          formattedText.push(element);
          currentLength += wordLength;

          if (index !== contentLength - 1) {
            formattedText.push(" ");
            currentLength += spaceLength;
          }
        });

        if (lineIndex !== retLines.length - 1) {
          formattedText.push("\n");
          currentLength += 1;
        }
      });

      setFormattedContent(formattedText);
    };

    // Initialize emoji-mart on component mount
    useEffect(() => {
      initializeEmojiMart();
    }, []);

    const getCurrentEmojiQuery = useCallback(
      (text: string, cursorPos: number) => {
        // Look for :emoji pattern before cursor
        const beforeCursor = text.slice(0, cursorPos);
        const emojiMatch = beforeCursor.match(/:([a-zA-Z0-9_]+)$/);

        if (emojiMatch) {
          const query = emojiMatch[1];
          const startPos = cursorPos - emojiMatch[0].length;
          return { query, startPos, endPos: cursorPos };
        }

        return null;
      },
      []
    );

    const searchEmojis = useCallback(
      async (query: string): Promise<EmojiResult[]> => {
        if (!query || query.length < 1) return [];

        try {
          const emojis = await SearchIndex.search(query);
          return emojis.slice(0, 5).map((emoji: any) => ({
            emoji: emoji.skins[0].native,
            name: emoji.name || emoji.id,
            keywords: emoji.keywords || [],
          }));
        } catch (error) {
          console.error("Error searching emojis:", error);
          return [];
        }
      },
      []
    );

    // Create a debounced search function for emojis
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const debouncedSearchEmojis = useCallback(
      debounce(async (query: string) => {
        if (query.length > 0) {
          const results = await searchEmojis(query);
          setEmojiResults(results);
          setShowEmojiPopup(results.length > 0);
          setSelectedEmojiIndex(0);
        } else {
          setEmojiResults([]);
          setShowEmojiPopup(false);
        }
      }, 300),
      [searchEmojis]
    );

    // Set up emoji insertion function for emoji picker
    useEffect(() => {
      const insertEmojiAtCursor = (emoji: string) => {
        if (!textareaRef.current) return;

        const textarea = textareaRef.current;
        const cursorPos = textarea.selectionStart;

        const newValue =
          value.substring(0, cursorPos) + emoji + value.substring(cursorPos);

        onChange(newValue);

        // Set cursor position after the inserted emoji
        setTimeout(() => {
          if (textareaRef.current) {
            const newCursorPos = cursorPos + emoji.length;
            textareaRef.current.selectionStart = newCursorPos;
            textareaRef.current.selectionEnd = newCursorPos;
            textareaRef.current.focus();
          }
        }, 0);
      };

      setInsertFunction(insertEmojiAtCursor);
    }, [value, onChange, setInsertFunction]);

    // Initialize emoji-mart on component mount
    useEffect(() => {
      initializeEmojiMart();
    }, []);

    // Create a debounced search function for mentions
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const debouncedMentionSearch = useCallback(
      debounce(async (query: string) => {
        if (query.length > 0) {
          setMentionPopup((prev) => ({ ...prev, isLoading: true }));
          const results = await searchUsers(query);
          setMentionPopup((prev) => ({
            ...prev,
            users: results,
            isLoading: false,
          }));
        }
      }, 300),
      []
    );

    // Function to find the current mention query at cursor position
    const getCurrentMentionQuery = (
      text: string,
      cursorPos: number
    ): { query: string; startPos: number } | null => {
      // Look backwards from cursor position to find @ symbol
      let startPos = cursorPos - 1;
      while (startPos >= 0) {
        // If we hit a space or new line before finding @, there's no mention
        if (text[startPos] === " " || text[startPos] === "\n") {
          return null;
        }

        // If we find @, extract the query
        if (text[startPos] === "@") {
          const query = text.substring(startPos + 1, cursorPos);
          return { query, startPos };
        }

        startPos--;
      }

      return null;
    };

    // Function to calculate accurate cursor position
    const getCursorPosition = (): { top: number; left: number } => {
      if (!textareaRef.current) {
        return { top: 30, left: 0 };
      }

      const textarea = textareaRef.current;
      const cursorPos = textarea.selectionStart;

      // Create a temporary div to measure text position
      const tempDiv = document.createElement("div");
      const computedStyle = window.getComputedStyle(textarea);

      // Copy relevant styles from textarea
      tempDiv.style.font = computedStyle.font;
      tempDiv.style.fontSize = computedStyle.fontSize;
      tempDiv.style.fontFamily = computedStyle.fontFamily;
      tempDiv.style.lineHeight = computedStyle.lineHeight;
      tempDiv.style.padding = computedStyle.padding;
      tempDiv.style.border = computedStyle.border;
      tempDiv.style.whiteSpace = "pre-wrap";
      tempDiv.style.wordWrap = "break-word";
      tempDiv.style.width = textarea.offsetWidth + "px";
      tempDiv.style.visibility = "hidden";
      tempDiv.style.position = "absolute";
      tempDiv.style.top = "-9999px";

      // Get text up to cursor
      const textBeforeCursor = textarea.value.substring(0, cursorPos);
      tempDiv.textContent = textBeforeCursor;

      document.body.appendChild(tempDiv);

      // Calculate position
      const textHeight = tempDiv.offsetHeight;
      const lineHeight = parseInt(computedStyle.lineHeight) || 20;

      document.body.removeChild(tempDiv);

      return {
        top: textHeight + lineHeight + 4, // Add some spacing
        left: 0,
      };
    };

    // Function to insert mention at cursor
    const insertMention = (username: string) => {
      if (!textareaRef.current) return;

      const textarea = textareaRef.current;
      const cursorPos = textarea.selectionStart;
      const mentionData = getCurrentMentionQuery(value, cursorPos);

      if (!mentionData) return;

      const { startPos } = mentionData;

      // Replace the @query with @username
      const newValue =
        value.substring(0, startPos) +
        `@${username}` +
        value.substring(cursorPos);

      // Update value and cursor position
      onChange(newValue);

      // Close popup
      setMentionPopup((prev) => ({
        ...prev,
        isVisible: false,
        query: "",
      }));

      // Set cursor position after the inserted mention
      setTimeout(() => {
        if (textareaRef.current) {
          const newCursorPos = startPos + username.length + 1;
          textareaRef.current.selectionStart = newCursorPos;
          textareaRef.current.selectionEnd = newCursorPos;
        }
      }, 0);
    };

    const insertEmoji = useCallback(
      (emoji: EmojiResult) => {
        if (!textareaRef.current) return;

        const textarea = textareaRef.current;
        const cursorPos = textarea.selectionStart;
        const currentQuery = getCurrentEmojiQuery(value, cursorPos);
        if (!currentQuery) return;

        const beforeEmoji = value.slice(0, currentQuery.startPos);
        const afterEmoji = value.slice(currentQuery.endPos);
        const newValue = beforeEmoji + emoji.emoji + afterEmoji;
        const newCursorPos = currentQuery.startPos + emoji.emoji.length;

        onChange(newValue);
        setShowEmojiPopup(false);
        setEmojiResults([]);

        // Focus and set cursor position
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
          }
        }, 0);
      },
      [value, onChange, getCurrentEmojiQuery]
    );

    const handleFocus = () => {
      // Register this textarea as the active one for emoji insertion
      if (textareaRef.current) {
        setActiveTextarea({ current: textareaRef.current });
      }
      if (onFocus) {
        onFocus();
      }
    };

    // Handle mouse up for text selection
    const handleMouseUp = () => {
      setTimeout(handleTextSelect, 0);
    };

    // Handle keyboard selection
    const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (
        e.shiftKey &&
        (e.key === "ArrowLeft" ||
          e.key === "ArrowRight" ||
          e.key === "ArrowUp" ||
          e.key === "ArrowDown")
      ) {
        setTimeout(handleTextSelect, 0);
      }
    };

    // Handle text selection
    const handleTextSelect = () => {
      if (!textareaRef.current || displayOnly) return;

      const textarea = textareaRef.current;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      if (start !== end) {
        const selected = value.substring(start, end);
        setSelectedText(selected);
        setSelectionRange({ start, end });
        setHighlightedText(selected);

        // Create a temporary element to measure text position accurately
        const measureElement = document.createElement('div');
        const computedStyle = window.getComputedStyle(textarea);
        
        // Copy styles from textarea
        measureElement.style.font = computedStyle.font;
        measureElement.style.fontSize = computedStyle.fontSize;
        measureElement.style.fontFamily = computedStyle.fontFamily;
        measureElement.style.lineHeight = computedStyle.lineHeight;
        measureElement.style.padding = computedStyle.padding;
        measureElement.style.border = computedStyle.border;
        measureElement.style.whiteSpace = 'pre-wrap';
        measureElement.style.wordBreak = 'break-word';
        measureElement.style.width = textarea.offsetWidth + 'px';
        measureElement.style.position = 'absolute';
        measureElement.style.visibility = 'hidden';
        measureElement.style.pointerEvents = 'none';
        measureElement.style.top = '-9999px';
        
        // Add text up to end of selection
        measureElement.textContent = value.substring(0, end);
        document.body.appendChild(measureElement);
        
        // Get the position
        const rect = textarea.getBoundingClientRect();
        const textHeight = measureElement.offsetHeight;
        
        document.body.removeChild(measureElement);
        
        // Position just below and slightly to the right of the selected text
        const x = rect.left + 150; // 150px right offset
        const y = rect.top + textHeight + 5; // 5px below the selected text
        
        setContextMenuPosition({ x, y });
        
        setContextMenuVisible(true);
      } else {
        setSelectedText("");
        setSelectionRange({ start: 0, end: 0 });
        setHighlightedText("");
        setContextMenuVisible(false);
        setShowHighlight(false);
      }
    };

    // Handle right click context menu (prevent default but don't override our auto-show)
    const handleContextMenu = (e: MouseEvent<HTMLTextAreaElement>) => {
      e.preventDefault(); // Prevent browser context menu
    };

    // Handle AI Rewrite click
    const handleAIRewriteClick = useCallback(() => {
      console.log("AI Rewrite clicked with selected text:", selectedText);
      console.log("Current selectionRange:", selectionRange);
      console.log("Selected text from textarea:", textareaRef.current ? textareaRef.current.value.substring(selectionRange.start, selectionRange.end) : "no ref");
      console.log("Current displayOnly state:", displayOnly);

      if (selectedText) {
        // Preserve the current selection range for AI processing
        setAiSelectionRange(selectionRange);
        console.log("Preserved aiSelectionRange:", selectionRange);
        // Use functional state updates to avoid stale closures
        setContextMenuVisible(false);
        setShowHighlight(true);
        setAiRewriteModalVisible(true);
      }
    }, [selectedText, displayOnly, selectionRange]);

    // Close modals when clicking outside
    const handleClickOutside = useCallback(() => {
      console.log("handleClickOutside called");
      setContextMenuVisible(false);
      setShowHighlight(false);
      setAiRewriteModalVisible(false);
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      onChange(newValue);
      formatContent(newValue);

      e.target.style.height = "auto";
      e.target.style.height = !newValue.trim()
        ? DEFAULT_TEXTAREA_HEIGHT
        : `${e.target.scrollHeight}px`;

      // Update cursor position for emoji picker
      const cursorPos = e.target.selectionStart;
      setCursorPosition({ start: cursorPos, end: e.target.selectionEnd });

      // Check for mention popup
      const mentionData = getCurrentMentionQuery(newValue, cursorPos);

      // Check for emoji popup
      const emojiData = getCurrentEmojiQuery(newValue, cursorPos);

      if (mentionData) {
        const { query } = mentionData;
        const position = getCursorPosition();
        // Update popup state
        setMentionPopup((prev) => ({
          ...prev,
          isVisible: true,
          query,
          position,
          selectedIndex: 0,
        }));
        setPopupPosition(position);

        // Hide emoji popup if mention is active
        setShowEmojiPopup(false);
        setEmojiResults([]);

        // Search for matching users (debounced)
        debouncedMentionSearch(query);
      } else if (emojiData) {
        const { query } = emojiData;
        const position = getCursorPosition();
        // Update emoji popup state
        setShowEmojiPopup(true);
        setEmojiResults([]);
        setPopupPosition(position);

        // Search for matching emojis (debounced)
        debouncedSearchEmojis(query);
      } else {
        // Hide both popups if no queries found
        setMentionPopup((prev) => ({
          ...prev,
          isVisible: false,
          query: "",
        }));
        setShowEmojiPopup(false);
        setEmojiResults([]);
      }
    };

    // New handler for keyboard navigation and content splitting
    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Handle mention popup navigation
      if (mentionPopup.isVisible && mentionPopup.users.length > 0) {
        switch (e.key) {
          case "ArrowDown":
            e.preventDefault();
            setMentionPopup((prev) => ({
              ...prev,
              selectedIndex: (prev.selectedIndex + 1) % prev.users.length,
            }));
            return;

          case "ArrowUp":
            e.preventDefault();
            setMentionPopup((prev) => ({
              ...prev,
              selectedIndex:
                (prev.selectedIndex - 1 + prev.users.length) %
                prev.users.length,
            }));
            return;

          case "Enter":
          case "Tab":
            e.preventDefault();
            insertMention(
              mentionPopup.users[mentionPopup.selectedIndex].username
            );
            return;

          case "Escape":
            e.preventDefault();
            setMentionPopup((prev) => ({
              ...prev,
              isVisible: false,
              query: "",
            }));
            return;
        }
      }

      // Handle AI rewrite modal ESC key
      if (aiRewriteModalVisible && e.key === "Escape") {
        e.preventDefault();
        setAiRewriteModalVisible(false);
        setShowHighlight(false);
        setHighlightedText("");
        setSelectedText("");
        return;
      }

      // Handle emoji popup navigation
      if (showEmojiPopup && emojiResults.length > 0) {
        switch (e.key) {
          case "ArrowDown":
            e.preventDefault();
            setSelectedEmojiIndex((prev) =>
              prev < emojiResults.length - 1 ? prev + 1 : 0
            );
            return;

          case "ArrowUp":
            e.preventDefault();
            setSelectedEmojiIndex((prev) =>
              prev > 0 ? prev - 1 : emojiResults.length - 1
            );
            return;

          case "Enter":
            e.preventDefault();
            insertEmoji(emojiResults[selectedEmojiIndex]);
            return;

          case "Escape":
            e.preventDefault();
            setShowEmojiPopup(false);
            setEmojiResults([]);
            return;
        }
      }

      // Call the original onKeyDown if provided
      if (onKeyDown) {
        onKeyDown(e);
      }

      // Get textarea and selection info
      const textarea = e.currentTarget;
      const { selectionStart, selectionEnd, value: text } = textarea;

      // Handle Shift+Enter for content splitting
      if (e.key === "Enter" && e.shiftKey && onSplitContent && !readOnly) {
        e.preventDefault();

        // Split content at cursor position
        const beforeCursor = text.substring(0, selectionStart);
        const afterCursor = text.substring(selectionStart);

        // Call handler with both parts
        onSplitContent(beforeCursor, afterCursor);
        return;
      }

      // Handle arrow key navigation between inputs
      // Up arrow at beginning moves to previous input
      if (
        e.key === "ArrowUp" &&
        selectionStart === 0 &&
        !mentionPopup.isVisible &&
        !showEmojiPopup &&
        onNavigateUp
      ) {
        e.preventDefault();
        onNavigateUp();
        return;
      }

      // Down arrow at end moves to next input
      if (
        e.key === "ArrowDown" &&
        selectionStart === text.length &&
        !mentionPopup.isVisible &&
        !showEmojiPopup &&
        onNavigateDown
      ) {
        e.preventDefault();
        onNavigateDown();
        return;
      }

      // Add new handler for backspace at beginning to merge with previous tweet
      if (
        e.key === "Backspace" &&
        selectionStart === 0 &&
        selectionEnd === 0 &&
        onNavigateUp
      ) {
        // We need a new prop for this functionality
        if (typeof onMergeWithPrevious === "function") {
          e.preventDefault();
          onMergeWithPrevious();
          return;
        }
      }
    };

    // Handle click on mention suggestion
    const handleMentionClick = (username: string) => {
      insertMention(username);
    };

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

    useEffect(() => {
      formatContent(value);

      // Close popups when clicking outside
      const handleClickOutsideWrapper = (e: Event) => {
        const target = e.target as Node;

        // Check if click is inside the wrapper, context menu, or AI modal
        const isInsideWrapper =
          wrapperRef.current && wrapperRef.current.contains(target);
        const isInsideContextMenu =
          target instanceof Element &&
          (target.closest("[data-context-menu]") ||
            target.hasAttribute("data-context-menu"));
        const isInsideAIModal =
          target instanceof Element &&
          (target.closest("[data-ai-modal]") ||
            target.hasAttribute("data-ai-modal"));

        console.log('🔍 Click detection:', {
          isInsideWrapper,
          isInsideContextMenu,
          isInsideAIModal,
          targetTag: target instanceof Element ? target.tagName : 'not element',
          aiModalVisible: aiRewriteModalVisible
        });

        // If AI modal is visible, don't close it unless it's explicitly a click outside the modal area
        if (aiRewriteModalVisible && !isInsideAIModal) {
          console.log('🔒 AI modal is visible, ignoring outside clicks');
          return;
        }

        if (!isInsideWrapper && !isInsideContextMenu && !isInsideAIModal) {
          console.log('❌ Outside click detected, closing modal');
          setMentionPopup((prev) => ({
            ...prev,
            isVisible: false,
            query: "",
          }));
          setShowEmojiPopup(false);
          setEmojiResults([]);
          handleClickOutside();
        } else {
          console.log('✅ Inside click detected, keeping modal open');
        }
      };

      // Update AI modal position on scroll if visible
      const updateAIModalPosition = () => {
        if (!aiRewriteModalVisible || !textareaRef.current) return;
        
        const textarea = textareaRef.current;
        const end = selectionRange.end;
        
        // Create temporary element to measure text position
        const measureElement = document.createElement('div');
        const computedStyle = window.getComputedStyle(textarea);
        
        // Copy styles from textarea
        measureElement.style.font = computedStyle.font;
        measureElement.style.fontSize = computedStyle.fontSize;
        measureElement.style.fontFamily = computedStyle.fontFamily;
        measureElement.style.lineHeight = computedStyle.lineHeight;
        measureElement.style.padding = computedStyle.padding;
        measureElement.style.border = computedStyle.border;
        measureElement.style.whiteSpace = 'pre-wrap';
        measureElement.style.wordBreak = 'break-word';
        measureElement.style.width = textarea.offsetWidth + 'px';
        measureElement.style.position = 'absolute';
        measureElement.style.visibility = 'hidden';
        measureElement.style.pointerEvents = 'none';
        measureElement.style.top = '-9999px';
        
        // Add text up to end of selection
        measureElement.textContent = value.substring(0, end);
        document.body.appendChild(measureElement);
        
        // Get the position
        const rect = textarea.getBoundingClientRect();
        const textHeight = measureElement.offsetHeight;
        
        document.body.removeChild(measureElement);
        
        // Position just below and slightly to the right of the selected text
        const x = rect.left + 150; // 150px right offset
        const y = rect.top + textHeight + 5;
        
        setContextMenuPosition({ x, y });
      };

      document.addEventListener("click", handleClickOutsideWrapper);
      document.addEventListener("scroll", updateAIModalPosition, true); // true = capture phase to catch all scrolls
      window.addEventListener("resize", updateAIModalPosition);
      
      return () => {
        document.removeEventListener("click", handleClickOutsideWrapper);
        document.removeEventListener("scroll", updateAIModalPosition, true);
        window.removeEventListener("resize", updateAIModalPosition);
      };
    }, [value, aiRewriteModalVisible, selectionRange]);

    return (
      <div
        className={`relative w-full ${isDragOver ? "ring-2 ring-blue-500 ring-opacity-50 bg-blue-500/10" : ""}`}
        ref={wrapperRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {!displayOnly && (
          <textarea
            ref={setRefs}
            value={(() => {
              // Add newlines to make space for the visual diff
              if (showInlineDiff && originalText && suggestedText && textareaRef.current) {
                const beforeDiff = value.substring(0, diffPosition.start);
                const afterDiff = value.substring(diffPosition.end);
                
                // Calculate how many newlines we need based on diff content height
                const textarea = textareaRef.current;
                const computedStyle = window.getComputedStyle(textarea);
                const lineHeight = parseInt(computedStyle.lineHeight) || 20;
                
                // Create temporary elements to measure the diff content height
                const tempContainer = document.createElement('div');
                tempContainer.style.font = computedStyle.font;
                tempContainer.style.fontSize = computedStyle.fontSize;
                tempContainer.style.fontFamily = computedStyle.fontFamily;
                tempContainer.style.lineHeight = computedStyle.lineHeight;
                tempContainer.style.padding = '4px'; // px-1 class
                tempContainer.style.position = 'absolute';
                tempContainer.style.visibility = 'hidden';
                tempContainer.style.top = '-9999px';
                tempContainer.style.width = textarea.offsetWidth + 'px';
                
                // Create red diff block
                const redBlock = document.createElement('div');
                redBlock.textContent = originalText;
                redBlock.style.textDecoration = 'line-through';
                redBlock.style.marginBottom = '2px';
                redBlock.style.padding = '4px';
                
                // Create green diff block  
                const greenBlock = document.createElement('div');
                greenBlock.textContent = suggestedText;
                greenBlock.style.padding = '4px';
                
                tempContainer.appendChild(redBlock);
                tempContainer.appendChild(greenBlock);
                document.body.appendChild(tempContainer);
                
                // Get total height and calculate needed newlines
                const totalDiffHeight = tempContainer.offsetHeight;
                const neededNewlines = Math.ceil(totalDiffHeight / lineHeight);
                
                // Clean up
                document.body.removeChild(tempContainer);
                
                // Add the calculated number of newlines
                const newlines = '\n'.repeat(Math.max(1, neededNewlines));
                return beforeDiff + originalText + newlines + afterDiff;
              }
              return value;
            })()}
            onChange={handleChange}
            onFocus={handleFocus}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
            onMouseUp={handleMouseUp}
            onContextMenu={handleContextMenu}
            onPaste={handlePaste}
            placeholder={placeholder}
            className={`w-full bg-transparent border-none resize-none focus:ring-0 focus:outline-none text-transparent caret-black dark:caret-white ${className}`}
            readOnly={readOnly}
            spellCheck={false}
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
          {(() => {
            // Handle inline diff display
            if (showInlineDiff && originalText && suggestedText) {
              const beforeDiff = value.substring(0, diffPosition.start);
              const afterDiff = value.substring(diffPosition.end);
              
              return (
                <>
                  {beforeDiff}
                  <div className="block">
                    <div className="line-through text-red-600 bg-red-100 dark:bg-red-900/30 px-1 rounded">
                      {originalText}
                    </div>
                    <div className="text-green-600 bg-green-100 dark:bg-green-900/30 px-1 rounded">
                      {suggestedText}
                    </div>
                  </div>
                  {afterDiff}
                </>
              );
            }

            if (
              !showHighlight ||
              !highlightedText ||
              formattedContent.length === 0
            ) {
              return formattedContent.length > 0
                ? formattedContent
                : !displayOnly && (
                    <span className="text-muted-foreground">{placeholder}</span>
                  );
            }

            // Build text with smooth continuous highlighting
            let fullText = "";
            const textParts: Array<{
              text: string;
              isFormatted: boolean;
              element?: JSX.Element;
            }> = [];

            // Flatten content to understand the structure, treating line breaks as regular characters
            formattedContent.forEach((content) => {
              if (typeof content === "string") {
                fullText += content;
                textParts.push({ text: content, isFormatted: false });
              } else if (React.isValidElement(content)) {
                const textContent = (
                  (content as React.ReactElement<any>).props?.children || ""
                ).toString();
                fullText += textContent;
                textParts.push({
                  text: textContent,
                  isFormatted: true,
                  element: content,
                });
              }
            });

            // Find which occurrence of the selected text we're dealing with
            // Count how many times the selected text appears before our selection position
            const textBeforeSelection = value.substring(0, aiSelectionRange.start);
            const selectedText = value.substring(aiSelectionRange.start, aiSelectionRange.end);
            
            // Count occurrences of the selected text before our position
            let occurrenceIndex = 0;
            let searchPos = 0;
            while ((searchPos = textBeforeSelection.indexOf(selectedText, searchPos)) !== -1) {
              occurrenceIndex++;
              searchPos += selectedText.length;
            }
            
            // Now find the nth occurrence in the formatted text
            let highlightStart = -1;
            let currentOccurrence = 0;
            let searchStart = 0;
            
            while ((searchStart = fullText.indexOf(selectedText, searchStart)) !== -1) {
              if (currentOccurrence === occurrenceIndex) {
                highlightStart = searchStart;
                break;
              }
              currentOccurrence++;
              searchStart += selectedText.length;
            }
            
            if (highlightStart === -1) {
              return formattedContent;
            }
            
            const highlightEnd = highlightStart + selectedText.length;

            // Create smooth highlight with rounded corners only at start and end
            const result: (string | JSX.Element)[] = [];
            let currentPos = 0;
            let highlightSegmentIndex = 0; // Track which segment of highlight this is

            // First, count total highlight segments to know which are start/end
            let totalHighlightSegments = 0;
            textParts.forEach((part) => {
              const partStart = currentPos;
              const partEnd = currentPos + part.text.length;
              const intersectStart = Math.max(partStart, highlightStart);
              const intersectEnd = Math.min(partEnd, highlightEnd);
              if (intersectStart < intersectEnd) {
                totalHighlightSegments++;
              }
              currentPos = partEnd;
            });

            // Reset for actual rendering
            currentPos = 0;
            highlightSegmentIndex = 0;

            textParts.forEach((part, partIndex) => {
              const partStart = currentPos;
              const partEnd = currentPos + part.text.length;

              // Check if this part intersects with highlight
              const intersectStart = Math.max(partStart, highlightStart);
              const intersectEnd = Math.min(partEnd, highlightEnd);
              const hasIntersection = intersectStart < intersectEnd;

              if (!hasIntersection) {
                // No intersection - add the element as-is
                result.push(part.isFormatted ? part.element! : part.text);
              } else {
                // This part has highlighting
                const isFirstHighlight = highlightSegmentIndex === 0;
                const isLastHighlight =
                  highlightSegmentIndex === totalHighlightSegments - 1;
                const isSingleHighlight = totalHighlightSegments === 1;

                // Determine border radius classes
                let borderRadiusClass = "";
                if (isSingleHighlight) {
                  borderRadiusClass = "rounded-sm"; // Full rounded corners
                } else if (isFirstHighlight) {
                  borderRadiusClass = "rounded-l-sm"; // Only left corners
                } else if (isLastHighlight) {
                  borderRadiusClass = "rounded-r-sm"; // Only right corners
                } else {
                  borderRadiusClass = ""; // No rounded corners (rectangle)
                }

                const localHighlightStart = intersectStart - partStart;
                const localHighlightEnd = intersectEnd - partStart;

                const beforeText = part.text.slice(0, localHighlightStart);
                const highlightText = part.text.slice(
                  localHighlightStart,
                  localHighlightEnd
                );
                const afterText = part.text.slice(localHighlightEnd);

                // Add parts with proper highlighting
                const fragments: (string | JSX.Element)[] = [];

                if (beforeText) {
                  if (part.isFormatted && part.element) {
                    fragments.push(
                      React.cloneElement(part.element, {
                        key: `before-${partIndex}`,
                        children: beforeText,
                      })
                    );
                  } else {
                    fragments.push(beforeText);
                  }
                }

                if (highlightText) {
                  // Check if this is just empty lines (newlines with only whitespace) that we should skip highlighting
                  const isEmptyLine =
                    /^[\n\r]*\s*[\n\r]*$/.test(highlightText) &&
                    highlightText.includes("\n");

                  if (isEmptyLine) {
                    // Don't highlight empty lines, just add the text
                    fragments.push(highlightText);
                  } else {
                    // Normal highlighting for content
                    if (part.isFormatted && part.element) {
                      fragments.push(
                        <mark
                          key={`highlight-${partIndex}`}
                          className={`bg-orange-200 dark:bg-orange-800/50 text-inherit px-0.5 ${borderRadiusClass}`}
                          style={{
                            margin: 0,
                            boxDecorationBreak: "clone",
                            WebkitBoxDecorationBreak: "clone",
                          }}
                        >
                          {React.cloneElement(part.element, {
                            children: highlightText,
                            style: {
                              background: "transparent",
                              color: "inherit",
                            },
                          })}
                        </mark>
                      );
                    } else {
                      fragments.push(
                        <mark
                          key={`highlight-${partIndex}`}
                          className={`bg-orange-200 dark:bg-orange-800/50 text-inherit px-0.5 ${borderRadiusClass}`}
                          style={{
                            margin: 0,
                            boxDecorationBreak: "clone",
                            WebkitBoxDecorationBreak: "clone",
                          }}
                        >
                          {highlightText}
                        </mark>
                      );
                    }
                  }
                }

                if (afterText) {
                  if (part.isFormatted && part.element) {
                    fragments.push(
                      React.cloneElement(part.element, {
                        key: `after-${partIndex}`,
                        children: afterText,
                      })
                    );
                  } else {
                    fragments.push(afterText);
                  }
                }

                result.push(...fragments);
                highlightSegmentIndex++;
              }

              currentPos = partEnd;
            });

            return result;
          })()}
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

        {/* Mention popup - only show when not in display mode */}
        {!displayOnly && mentionPopup.isVisible && (
          <div
            className="absolute z-50 bg-background border border-border rounded-lg shadow-lg overflow-hidden"
            style={{
              top: `${popupPosition.top}px`,
              left: `${popupPosition.left}px`,
              minWidth: "300px",
              maxWidth: "400px",
              maxHeight: "200px",
            }}
          >
            {mentionPopup.isLoading ? (
              <div className="px-3 py-4 text-center text-muted-foreground">
                Searching...
              </div>
            ) : mentionPopup.users.length > 0 ? (
              <ul className="py-1 max-h-48 overflow-y-auto">
                {mentionPopup.users.map((user, index) => (
                  <li
                    key={user.id}
                    className={`px-3 py-2 flex items-center cursor-pointer hover:bg-muted ${
                      index === mentionPopup.selectedIndex ? "bg-muted" : ""
                    }`}
                    onClick={() => handleMentionClick(user.username)}
                  >
                    {user.profileImageUrl && (
                      <img
                        src={user.profileImageUrl}
                        alt={user.name}
                        className="w-8 h-8 rounded-full mr-2"
                      />
                    )}
                    <div>
                      <div className="font-medium">{user.name}</div>
                      <div className="text-muted-foreground text-sm">
                        @{user.username}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="px-3 py-4 text-center text-muted-foreground">
                No users found for "{mentionPopup.query}"
              </div>
            )}
          </div>
        )}

        {/* Emoji popup - only show when not in display mode */}
        {!displayOnly && showEmojiPopup && emojiResults.length > 0 && (
          <div
            className="absolute z-50 bg-background border border-border rounded-lg shadow-lg overflow-hidden"
            style={{
              top: `${popupPosition.top}px`,
              left: `${popupPosition.left}px`,
              minWidth: "280px",
              maxWidth: "350px",
              maxHeight: "200px",
            }}
          >
            <ul className="py-1 max-h-48 overflow-y-auto">
              {emojiResults.map((emoji, index) => (
                <li
                  key={`${emoji.name}-${index}`}
                  className={`px-3 py-2 cursor-pointer flex items-center gap-2 hover:bg-muted ${
                    index === selectedEmojiIndex ? "bg-muted" : ""
                  }`}
                  onClick={() => insertEmoji(emoji)}
                >
                  <span className="text-lg">{emoji.emoji}</span>
                  <span className="text-sm text-foreground">
                    :{emoji.name}:
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Context Menu */}
        {!displayOnly && contextMenuVisible && (
          <div
            data-context-menu
            className="fixed z-50 bg-background border border-border rounded-lg shadow-lg py-1 min-w-[160px]"
            style={{
              top: `${contextMenuPosition.y}px`,
              left: `${contextMenuPosition.x}px`,
            }}
          >
            <button
              onClick={handleAIRewriteClick}
              className="w-full px-3 py-2 text-left hover:bg-muted text-sm flex items-center gap-2"
            >
              <span className="text-blue-500">🤖</span>
              Rewrite with Harmonia
            </button>
            <button
              onClick={() => setContextMenuVisible(false)}
              className="w-full px-3 py-2 text-left hover:bg-muted text-sm text-muted-foreground flex items-center gap-2"
              disabled
            >
              <span className="text-gray-400">💬</span>
              Comment (disabled)
            </button>
          </div>
        )}

        {/* AI Rewrite Modal - positioned directly below selected text */}
        <AIRewriteModal
          isVisible={aiRewriteModalVisible}
          selectedText={selectedText}
          fullContent={value}
          selectionRange={aiSelectionRange}
          position={{
            x: contextMenuPosition.x,
            y: showInlineDiff && originalText && suggestedText ? (() => {
              // Calculate position after the diff div ends
              if (!textareaRef.current) return contextMenuPosition.y + 60;
              
              const textarea = textareaRef.current;
              const rect = textarea.getBoundingClientRect();
              const computedStyle = window.getComputedStyle(textarea);
              
              // Create temporary element to measure text position up to diff start
              const measureElement = document.createElement('div');
              measureElement.style.font = computedStyle.font;
              measureElement.style.fontSize = computedStyle.fontSize;
              measureElement.style.fontFamily = computedStyle.fontFamily;
              measureElement.style.lineHeight = computedStyle.lineHeight;
              measureElement.style.padding = computedStyle.padding;
              measureElement.style.border = computedStyle.border;
              measureElement.style.whiteSpace = 'pre-wrap';
              measureElement.style.wordBreak = 'break-word';
              measureElement.style.width = textarea.offsetWidth + 'px';
              measureElement.style.position = 'absolute';
              measureElement.style.visibility = 'hidden';
              measureElement.style.top = '-9999px';
              
              // Add text up to diff start
              const beforeDiff = value.substring(0, diffPosition.start);
              measureElement.textContent = beforeDiff;
              document.body.appendChild(measureElement);
              const beforeHeight = measureElement.offsetHeight;
              
              // Create and measure the actual diff content
              measureElement.innerHTML = '';
              const diffBlock = document.createElement('div');
              diffBlock.className = 'block';
              
              const redBlock = document.createElement('div');
              redBlock.textContent = originalText;
              redBlock.className = 'line-through text-red-600 bg-red-100 dark:bg-red-900/30 px-1 rounded';
              
              const greenBlock = document.createElement('div');
              greenBlock.textContent = suggestedText;
              greenBlock.className = 'text-green-600 bg-green-100 dark:bg-green-900/30 px-1 rounded';
              
              diffBlock.appendChild(redBlock);
              diffBlock.appendChild(greenBlock);
              measureElement.appendChild(diffBlock);
              
              const diffHeight = diffBlock.offsetHeight;
              document.body.removeChild(measureElement);
              
              // Position modal at: textarea top + text before diff + diff height + small spacing
              return rect.top + beforeHeight + diffHeight + 5;
            })() : contextMenuPosition.y
          }}
          onClose={() => {
            setAiRewriteModalVisible(false);
            setShowHighlight(false);
            setHighlightedText("");
            setSelectedText("");
            // Clear inline diff when modal is closed
            setShowInlineDiff(false);
            setOriginalText("");
            setSuggestedText("");
            // Reset AI selection range
            setAiSelectionRange({ start: 0, end: 0 });
          }}
          onTextReplace={(newText: string) => {
            // Replace the selected text with the new AI-generated text
            const { start, end } = aiSelectionRange; // Use preserved AI selection range
            const newValue = value.substring(0, start) + newText + value.substring(end);
            onChange(newValue);
            
            // Clear inline diff
            setShowInlineDiff(false);
            setOriginalText("");
            setSuggestedText("");
          }}
          onShowInlineDiff={(originalText: string, suggestedText: string) => {
            // Show inline diff in the editor
            if (originalText && suggestedText) {
              console.log("onShowInlineDiff called with:");
              console.log("- originalText:", originalText);
              console.log("- suggestedText:", suggestedText);
              console.log("- aiSelectionRange:", aiSelectionRange);
              
              // Validate that the selected text matches what's at the preserved position
              const actualTextAtPosition = value.substring(aiSelectionRange.start, aiSelectionRange.end);
              console.log("- text at preserved position:", actualTextAtPosition);
              console.log("- matches originalText?", actualTextAtPosition === originalText);
              
              // Use the text that's actually at the position, not the passed originalText
              const correctedOriginalText = actualTextAtPosition;
              
              setOriginalText(correctedOriginalText);
              setSuggestedText(suggestedText);
              setDiffPosition(aiSelectionRange); // Use preserved AI selection range
              setShowInlineDiff(true);
            } else {
              // Clear inline diff
              setShowInlineDiff(false);
              setOriginalText("");
              setSuggestedText("");
            }
          }}
          onModalHeightChange={handleModalHeightChange}
        />
      </div>
    );
  }
);

TwitterInputBox.displayName = "MentionInput";

export default TwitterInputBox;
