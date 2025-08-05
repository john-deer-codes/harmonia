import React, {
  useState,
  useEffect,
  forwardRef,
  useRef,
  useCallback,
} from "react";
import debounce from "lodash/debounce";
import {
  Pencil,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
} from "lucide-react";
import data from "@emoji-mart/data";
import { init, SearchIndex } from "emoji-mart";
import {
  LINKEDIN_CHARACTER_STANDARD_LIMIT,
  getPlatformMediaLimits,
  isValidLinkedInMedia,
  LINKEDIN_MEDIA_LIMIT,
} from "@/types/drafts";
import { getMediaType } from "@/lib/storage/mediaLocalStorage";

// Mock user data for LinkedIn
interface User {
  id: string;
  username: string;
  name: string;
  profileImageUrl?: string;
}

const MOCK_LINKEDIN_USERS: User[] = [
  {
    id: "1",
    username: "john-doe",
    name: "John Doe",
    profileImageUrl: "https://placehold.co/40x40",
  },
  {
    id: "2",
    username: "jane-smith",
    name: "Jane Smith",
    profileImageUrl: "https://placehold.co/40x40",
  },
  {
    id: "3",
    username: "susan-lee",
    name: "Susan Lee",
    profileImageUrl: "https://placehold.co/40x40",
  },
  {
    id: "4",
    username: "michael-brown",
    name: "Michael Brown",
    profileImageUrl: "https://placehold.co/40x40",
  },
];

const searchLinkedInUsers = async (query: string): Promise<User[]> => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  return MOCK_LINKEDIN_USERS.filter(
    (user) =>
      user.username.toLowerCase().includes(query.toLowerCase()) ||
      user.name.toLowerCase().includes(query.toLowerCase())
  ).slice(0, 5);
};

// Emoji result type
interface EmojiResult {
  emoji: string;
  name: string;
  keywords: string[];
}

interface LinkedInInputBoxProps {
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

const LINKEDIN_BLUE = "text-[#0a66c2]";
const DEFAULT_TEXTAREA_HEIGHT = "60px";

const LinkedInInputBox = forwardRef<HTMLTextAreaElement, LinkedInInputBoxProps>(
  (
    {
      value,
      onChange,
      placeholder = "Write a LinkedIn post...",
      className = "",
      readOnly = false,
      onFocus,
      onKeyDown,
      onPaste,
      onDrop,
      maxLength = LINKEDIN_CHARACTER_STANDARD_LIMIT,
      displayOnly = false,
      platform = "linkedIn",
    },
    ref
  ) => {
    const [formattedContent, setFormattedContent] = useState<
      (string | React.ReactNode)[]
    >([]);
    const [mentionPopup, setMentionPopup] = useState({
      isVisible: false,
      query: "",
      position: { top: 0, left: 0 },
      users: [] as User[],
      selectedIndex: 0,
      isLoading: false,
    });
    const [emojiResults, setEmojiResults] = useState<EmojiResult[]>([]);
    const [showEmojiPopup, setShowEmojiPopup] = useState(false);
    const [selectedEmojiIndex, setSelectedEmojiIndex] = useState(0);
    const [popupPosition, setPopupPosition] = useState({ top: 0, left: 0 });
    const [isDragOver, setIsDragOver] = useState(false);

    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const wrapperRef = useRef<HTMLDivElement | null>(null);

    // Combine forwarded ref with local ref
    const setRefs = (element: HTMLTextAreaElement) => {
      textareaRef.current = element;
      if (typeof ref === "function") {
        ref(element);
      } else if (ref) {
        (ref as React.MutableRefObject<HTMLTextAreaElement | null>).current =
          element;
      }
    };

    // Emoji-mart initialization
    useEffect(() => {
      init({ data });
    }, []);

    // Format content for mentions, hashtags, links, and emojis
    const formatContent = (text: string) => {
      const retLines = text.split("\n");
      const formattedText: (string | React.ReactNode)[] = [];
      const mentionRegex = /@([a-zA-Z0-9\-_.]+)/g;
      const hashtagRegex = /#(\w+)/g;
      const urlRegex = /(https?:\/\/[^\s]+)/g;
      // Emojis: just render as-is, since input will have unicode emoji
      let charCount = 0;
      let cutoffReached = false;

      // Get platform-specific limits
      const mediaLimits = getPlatformMediaLimits(platform as any);
      const CUTOFF = Math.floor(mediaLimits.characterLimit * 0.7); // Show 70% of limit in preview
      let fadedBuffer: (string | React.ReactNode)[] = [];
      const pushFadedBuffer = () => {
        if (fadedBuffer.length > 0) {
          formattedText.push(
            <span
              key={`faded-${charCount}`}
              className="text-gray-500 opacity-60"
            >
              {fadedBuffer}
            </span>
          );
          fadedBuffer = [];
        }
      };
      retLines.forEach((retLine, lineIndex) => {
        let lastIndex = 0;
        let match: RegExpExecArray | null;
        let line = retLine;
        let elements: (string | React.ReactNode)[] = [];
        let idx = 0;
        while (idx < line.length) {
          // Mentions
          mentionRegex.lastIndex = idx;
          match = mentionRegex.exec(line);
          if (match && match.index === idx) {
            const mentionNode = (
              <span
                key={`mention-${lineIndex}-${idx}`}
                className={LINKEDIN_BLUE}
              >
                @{match[1]}
              </span>
            );
            if (!cutoffReached && charCount + match[0].length > CUTOFF) {
              // Split mention between preview and faded
              const charsLeft = CUTOFF - charCount;
              if (charsLeft > 0) {
                // Add part to preview, rest to faded
                formattedText.push(
                  <span
                    key={`mention-preview-${lineIndex}-${idx}`}
                    className={LINKEDIN_BLUE}
                  >
                    @{match[1].slice(0, charsLeft - 1)}
                  </span>
                );
                fadedBuffer.push(
                  <span
                    key={`mention-faded-${lineIndex}-${idx}`}
                    className={LINKEDIN_BLUE}
                  >
                    {match[1].slice(charsLeft - 1)}
                  </span>
                );
              } else {
                fadedBuffer.push(mentionNode);
              }
              cutoffReached = true;
            } else if (!cutoffReached) {
              formattedText.push(mentionNode);
            } else {
              fadedBuffer.push(mentionNode);
            }
            charCount += match[0].length;
            idx += match[0].length;
            continue;
          }
          // Hashtags
          hashtagRegex.lastIndex = idx;
          match = hashtagRegex.exec(line);
          if (match && match.index === idx) {
            const hashtagNode = (
              <span
                key={`hashtag-${lineIndex}-${idx}`}
                className={LINKEDIN_BLUE}
              >
                #{match[1]}
              </span>
            );
            if (!cutoffReached && charCount + match[0].length > CUTOFF) {
              const charsLeft = CUTOFF - charCount;
              if (charsLeft > 0) {
                formattedText.push(
                  <span
                    key={`hashtag-preview-${lineIndex}-${idx}`}
                    className={LINKEDIN_BLUE}
                  >
                    #{match[1].slice(0, charsLeft - 1)}
                  </span>
                );
                fadedBuffer.push(
                  <span
                    key={`hashtag-faded-${lineIndex}-${idx}`}
                    className={LINKEDIN_BLUE}
                  >
                    {match[1].slice(charsLeft - 1)}
                  </span>
                );
              } else {
                fadedBuffer.push(hashtagNode);
              }
              cutoffReached = true;
            } else if (!cutoffReached) {
              formattedText.push(hashtagNode);
            } else {
              fadedBuffer.push(hashtagNode);
            }
            charCount += match[0].length;
            idx += match[0].length;
            continue;
          }
          // URLs
          urlRegex.lastIndex = idx;
          match = urlRegex.exec(line);
          if (match && match.index === idx) {
            const urlNode = (
              <a
                key={`url-${lineIndex}-${idx}`}
                href={match[1]}
                target="_blank"
                rel="noopener noreferrer"
                className={LINKEDIN_BLUE}
                style={{ pointerEvents: "auto" }}
              >
                {match[1]}
              </a>
            );
            if (!cutoffReached && charCount + match[0].length > CUTOFF) {
              const charsLeft = CUTOFF - charCount;
              if (charsLeft > 0) {
                formattedText.push(
                  <a
                    key={`url-preview-${lineIndex}-${idx}`}
                    href={match[1]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={LINKEDIN_BLUE}
                    style={{ pointerEvents: "auto" }}
                  >
                    {match[1].slice(0, charsLeft)}
                  </a>
                );
                fadedBuffer.push(
                  <a
                    key={`url-faded-${lineIndex}-${idx}`}
                    href={match[1]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={LINKEDIN_BLUE}
                    style={{ pointerEvents: "auto" }}
                  >
                    {match[1].slice(charsLeft)}
                  </a>
                );
              } else {
                fadedBuffer.push(urlNode);
              }
              cutoffReached = true;
            } else if (!cutoffReached) {
              formattedText.push(urlNode);
            } else {
              fadedBuffer.push(urlNode);
            }
            charCount += match[0].length;
            idx += match[0].length;
            continue;
          }
          // Normal text (including emoji)
          if (!cutoffReached) {
            if (charCount < CUTOFF) {
              formattedText.push(line[idx]);
              charCount++;
              if (charCount === CUTOFF) {
                cutoffReached = true;
              }
            } else {
              cutoffReached = true;
              fadedBuffer.push(line[idx]);
            }
          } else {
            fadedBuffer.push(line[idx]);
          }
          idx++;
        }
        if (lineIndex !== retLines.length - 1) {
          if (!cutoffReached) {
            formattedText.push("\n");
          } else {
            fadedBuffer.push("\n");
          }
        }
      });
      pushFadedBuffer();
      setFormattedContent(formattedText);
    };

    // Emoji search logic
    const getCurrentEmojiQuery = useCallback(
      (text: string, cursorPos: number) => {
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
          return [];
        }
      },
      []
    );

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

    // Mention search logic
    const debouncedMentionSearch = useCallback(
      debounce(async (query: string) => {
        if (query.length > 0) {
          setMentionPopup((prev) => ({ ...prev, isLoading: true }));
          const results = await searchLinkedInUsers(query);
          setMentionPopup((prev) => ({
            ...prev,
            users: results,
            isLoading: false,
          }));
        }
      }, 300),
      []
    );

    // Find current mention query
    const getCurrentMentionQuery = (text: string, cursorPos: number) => {
      let startPos = cursorPos - 1;
      while (startPos >= 0) {
        if (text[startPos] === " " || text[startPos] === "\n") return null;
        if (text[startPos] === "@") {
          const query = text.substring(startPos + 1, cursorPos);
          return { query, startPos };
        }
        startPos--;
      }
      return null;
    };

    // Calculate popup position (simple version)
    const getCursorPosition = () => {
      return { top: 30, left: 0 };
    };

    // Insert mention at cursor
    const insertMention = (username: string) => {
      if (!textareaRef.current) return;
      const textarea = textareaRef.current;
      const cursorPos = textarea.selectionStart;
      const mentionData = getCurrentMentionQuery(value, cursorPos);
      if (!mentionData) return;
      const { startPos } = mentionData;
      const newValue =
        value.substring(0, startPos) +
        `@${username}` +
        value.substring(cursorPos);
      onChange(newValue);
      setMentionPopup((prev) => ({ ...prev, isVisible: false, query: "" }));
      setTimeout(() => {
        if (textareaRef.current) {
          const newCursorPos = startPos + username.length + 1;
          textareaRef.current.selectionStart = newCursorPos;
          textareaRef.current.selectionEnd = newCursorPos;
        }
      }, 0);
    };

    // Insert emoji at cursor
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
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
          }
        }, 0);
      },
      [value, onChange, getCurrentEmojiQuery]
    );

    // Handle textarea change
    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      onChange(newValue);
      formatContent(newValue);
      e.target.style.height = "auto";
      e.target.style.height = !newValue.trim()
        ? DEFAULT_TEXTAREA_HEIGHT
        : `${e.target.scrollHeight}px`;
      const cursorPos = e.target.selectionStart;
      const mentionData = getCurrentMentionQuery(newValue, cursorPos);
      const emojiData = getCurrentEmojiQuery(newValue, cursorPos);
      if (mentionData) {
        const { query } = mentionData;
        const position = getCursorPosition();
        setMentionPopup((prev) => ({
          ...prev,
          isVisible: true,
          query,
          position,
          selectedIndex: 0,
        }));
        debouncedMentionSearch(query);
        setShowEmojiPopup(false);
        setEmojiResults([]);
      } else if (emojiData) {
        const { query } = emojiData;
        const position = getCursorPosition();
        setShowEmojiPopup(true);
        setEmojiResults([]);
        setPopupPosition(position);
        debouncedSearchEmojis(query);
      } else {
        setMentionPopup((prev) => ({ ...prev, isVisible: false, query: "" }));
        setShowEmojiPopup(false);
        setEmojiResults([]);
      }
    };

    // Handle textarea paste
    const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const clipboardData = e.clipboardData;
      if (
        clipboardData &&
        clipboardData.items &&
        clipboardData.items.length > 0
      ) {
        const files: File[] = [];
        for (let i = 0; i < clipboardData.items.length; i++) {
          const item = clipboardData.items[i];
          if (item.kind === "file") {
            const file = item.getAsFile();
            if (
              file &&
              (file.type.startsWith("image/") || file.type.startsWith("video/"))
            ) {
              files.push(file);
            }
          }
        }
        if (files.length > 0 && onPaste) {
          onPaste(files);
        }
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

    // Keyboard navigation for mention and emoji popups
    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Mention popup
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
      // Emoji popup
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
      if (onKeyDown) onKeyDown(e);
    };

    // Click on mention suggestion
    const handleMentionClick = (username: string) => {
      insertMention(username);
    };

    // Click on emoji suggestion
    const handleEmojiClick = (emoji: EmojiResult) => {
      insertEmoji(emoji);
    };

    useEffect(() => {
      formatContent(value);
      const handleClickOutside = (e: MouseEvent) => {
        if (
          wrapperRef.current &&
          !wrapperRef.current.contains(e.target as Node)
        ) {
          setMentionPopup((prev) => ({ ...prev, isVisible: false, query: "" }));
          setShowEmojiPopup(false);
          setEmojiResults([]);
        }
      };
      document.addEventListener("click", handleClickOutside);
      return () => {
        document.removeEventListener("click", handleClickOutside);
      };
    }, [value]);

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
            value={value}
            onChange={handleChange}
            onFocus={onFocus}
            onKeyDown={handleKeyDown}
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
                <span className="text-muted-foreground">{placeholder}</span>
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
        {/* Mention popup */}
        {!displayOnly && mentionPopup.isVisible && (
          <div
            className="absolute z-50 bg-background border border-border rounded-lg shadow-lg overflow-hidden"
            style={{
              top: `${mentionPopup.position.top}px`,
              left: `${mentionPopup.position.left}px`,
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
        {/* Emoji popup */}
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
                  onClick={() => handleEmojiClick(emoji)}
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
      </div>
    );
  }
);

LinkedInInputBox.displayName = "LinkedInInputBox";

export default LinkedInInputBox;

// Add this function to enforce LinkedIn media rules
export async function enforceLinkedInMediaRules(
  currentMediaIds: string[],
  newFiles: File[]
): Promise<boolean> {
  // Fetch types for all current media
  const existingTypes: { type: string }[] = [];
  for (const id of currentMediaIds) {
    if (id.startsWith("temp-")) continue;
    const type = await getMediaType(id);
    if (type) existingTypes.push({ type });
  }
  // Add new files' types
  const allTypes = [
    ...existingTypes,
    ...newFiles.map((f) => ({ type: f.type })),
  ];
  // Validate using canonical function
  if (!isValidLinkedInMedia(allTypes)) {
    alert(
      `LinkedIn allows either 1 video (no images) or up to 9 images (no videos) per post.`
    );
    return false;
  }
  // Also block if total images would exceed 9
  const imagesCount = allTypes.filter((f) =>
    f.type.startsWith("image/")
  ).length;
  if (imagesCount > LINKEDIN_MEDIA_LIMIT) {
    alert(
      `LinkedIn allows up to ${LINKEDIN_MEDIA_LIMIT} images per post. You tried to add too many images.`
    );
    return false;
  }
  return true;
}
