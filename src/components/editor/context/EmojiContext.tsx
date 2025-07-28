import React, {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
} from "react";

interface EmojiContextType {
  isEmojiPickerOpen: boolean;
  openEmojiPicker: () => void;
  closeEmojiPicker: () => void;
  cursorPosition: { start: number; end: number } | null;
  setCursorPosition: (position: { start: number; end: number } | null) => void;
  insertEmoji: (emoji: string) => void;
  setInsertFunction: (fn: (emoji: string) => void) => void;
  setActiveTextarea: (
    textareaRef: React.RefObject<HTMLTextAreaElement>
  ) => void;
}

const EmojiContext = createContext<EmojiContextType | undefined>(undefined);

export const useEmoji = () => {
  const context = useContext(EmojiContext);
  if (!context) {
    throw new Error("useEmoji must be used within an EmojiProvider");
  }
  return context;
};

interface EmojiProviderProps {
  children: React.ReactNode;
}

export const EmojiProvider: React.FC<EmojiProviderProps> = ({ children }) => {
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [cursorPosition, setCursorPosition] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const insertFunctionRef = useRef<((emoji: string) => void) | null>(null);
  const activeTextareaRef = useRef<React.RefObject<HTMLTextAreaElement> | null>(
    null
  );

  const openEmojiPicker = useCallback(() => {
    setIsEmojiPickerOpen(true);
  }, []);

  const closeEmojiPicker = useCallback(() => {
    setIsEmojiPickerOpen(false);
  }, []);

  const setInsertFunction = useCallback((fn: (emoji: string) => void) => {
    insertFunctionRef.current = fn;
  }, []);

  const setActiveTextarea = useCallback(
    (textareaRef: React.RefObject<HTMLTextAreaElement>) => {
      activeTextareaRef.current = textareaRef;
    },
    []
  );

  const insertEmoji = useCallback(
    (emoji: string) => {
      // Try to insert into the currently active/focused textarea first
      if (activeTextareaRef.current?.current) {
        const textarea = activeTextareaRef.current.current;
        const cursorPos = textarea.selectionStart;
        const newValue =
          textarea.value.substring(0, cursorPos) +
          emoji +
          textarea.value.substring(cursorPos);

        // Update the value and trigger React's onChange
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
          window.HTMLTextAreaElement.prototype,
          "value"
        )?.set;

        if (nativeInputValueSetter) {
          nativeInputValueSetter.call(textarea, newValue);

          // Create and dispatch a React-compatible event
          const event = new Event("input", { bubbles: true });
          textarea.dispatchEvent(event);
        }

        // Set cursor position after emoji
        const newCursorPos = cursorPos + emoji.length;
        setTimeout(() => {
          textarea.focus();
          textarea.setSelectionRange(newCursorPos, newCursorPos);
        }, 0);

        closeEmojiPicker();
        return;
      }

      // Fallback to the insert function if no focused textarea
      if (insertFunctionRef.current) {
        insertFunctionRef.current(emoji);
      }
      closeEmojiPicker();
    },
    [closeEmojiPicker]
  );

  const value: EmojiContextType = {
    isEmojiPickerOpen,
    openEmojiPicker,
    closeEmojiPicker,
    cursorPosition,
    setCursorPosition,
    insertEmoji,
    setInsertFunction,
    setActiveTextarea,
  };

  return (
    <EmojiContext.Provider value={value}>{children}</EmojiContext.Provider>
  );
};
