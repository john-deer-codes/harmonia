import React, { useState, useEffect, useRef } from "react";
import {
  Bot,
  Send,
  Sparkles,
  Mic,
  FileText,
  Image,
  X,
  Undo2,
  History,
  Plus,
  RefreshCw,
  Copy,
  ChevronDown,
  ChevronUp,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import toast from "react-hot-toast";
import { useEditor } from "./context/Editor";
import { useUserAccount } from "./context/account";
import { draftStorage } from "@/utils/draftStorage";

interface AIChatTabProps {
  className?: string;
}

type InputMode = "text" | "audio" | "file" | "image";
type FilterType = "thread" | "tweet" | "expose" | "article";

interface Attachment {
  id: string;
  type: "file" | "text";
  name: string;
  content: string;
  size?: number;
}

type MessageType = "text" | "angle_selection" | "full_tweet" | "angle_samples";

interface AngleOption {
  id: string;
  label: string; // e.g., "One-liner", "Paragraph", "Question"
  content: string; // Full tweet content
  strategy: string; // Strategy explanation
  expanded?: boolean; // Track if angle details are expanded
}

interface TweetSample {
  id: string;
  content: string[]; // Array where single element = tweet, multiple elements = thread
  expanded?: boolean;
}

interface ChatMessage {
  id: string;
  content: string;
  isAI: boolean;
  type: MessageType;
  angles?: AngleOption[];
  selectedAngle?: AngleOption;
  expanded?: boolean;
  samples?: TweetSample[];
  selectedAngleLabel?: string;
}

const AIChatTab: React.FC<AIChatTabProps> = ({ className }) => {
  const { loadDraft, saveDraft } = useEditor();
  const { getTeamName, getTeamHandle, getTeamProfileImageUrl, selectedTeamId, id: userId, getCurrentSocialAccount } =
    useUserAccount();

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [inputMode, setInputMode] = useState<InputMode>("text");
  const [selectedFilter, setSelectedFilter] = useState<FilterType>("thread");
  const [isRecording, setIsRecording] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<
    Array<{
      id: string;
      title: string;
      lastEdited: Date;
      messages: ChatMessage[];
    }>
  >([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Get current team info for display
  const currentTeamName = getTeamName(selectedTeamId);
  const currentTeamHandle = getTeamHandle(selectedTeamId);
  const currentTeamProfileImageUrl = getTeamProfileImageUrl(selectedTeamId);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when new messages are added (not when existing messages are updated)
  const prevMessageCountRef = useRef(messages.length);
  useEffect(() => {
    if (messages.length > prevMessageCountRef.current) {
      // Only scroll if new messages were added
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevMessageCountRef.current = messages.length;
  }, [messages]);

  // Load conversation history when component mounts or context changes
  useEffect(() => {
    if (userId) {
      loadConversationsFromDB();
    }
  }, [userId, selectedTeamId]);

  // Auto-save conversations when messages change (debounced)
  useEffect(() => {
    if (messages.length > 0 && userId) {
      const timeoutId = setTimeout(() => {
        saveCurrentChatToHistory();
      }, 2000); // Save after 2 seconds of inactivity

      return () => clearTimeout(timeoutId);
    }
  }, [messages, userId]);

  const handleSendMessage = async () => {
    if (!message.trim() && inputMode === "text") return;

    let messageContent = message;

    // Handle different input modes
    switch (inputMode) {
      case "audio":
        messageContent = isRecording ? "[Recording...]" : "[Audio message]";
        break;
      case "file":
        messageContent = "[Knowledge base file uploaded]";
        break;
      default:
        messageContent = message;
    }

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      content: messageContent,
      isAI: false,
      type: "text",
    };
    setMessages((prev) => [...prev, userMessage]);
    setMessage("");
    setInputMode("text"); // Reset to text mode after sending
    setIsRecording(false);
    const currentAttachments = [...attachments];
    setAttachments([]); // Clear attachments after sending
    setIsLoading(true);

    try {
      const response = await fetch("/api/ai/tweet-generator", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: messageContent,
          inputMode,
          selectedFilter,
          attachments: currentAttachments,
          chatHistory: messages,
          userContext: {
            selectedTeamId,
            teamName: currentTeamName,
            teamHandle: currentTeamHandle,
            teamProfileImageUrl: currentTeamProfileImageUrl,
          },
          action: "send_message",
        }),
      });

      const result = await response.json();

      if (result.success && result.data) {
        const aiMessage: ChatMessage = {
          ...result.data.message,
          angles: result.data.angles,
        };
        setMessages((prev) => [...prev, aiMessage]);
      } else {
        throw new Error(result.error || "Failed to get AI response");
      }
    } catch (error) {
      console.error("Error sending message:", error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content:
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
        isAI: true,
        type: "text",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      // Auto-focus back to input after AI responds
      setTimeout(() => {
        textareaRef.current?.focus();
        // Save the updated conversation to history
        setTimeout(() => saveCurrentChatToHistory(), 100);
      }, 100);
    }
  };

  const handleAudioToggle = () => {
    setIsRecording(!isRecording);
    setInputMode("audio");
    // TODO: Implement actual audio recording
  };

  const handleFileUpload = () => {
    fileInputRef.current?.click();
    setInputMode("file");
  };

  const handleImageUpload = () => {
    imageInputRef.current?.click();
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (file && attachments.length < 5) {
      try {
        const content = await file.text();
        const attachment: Attachment = {
          id: Date.now().toString(),
          type: "file",
          name: file.name,
          content: content,
          size: file.size,
        };
        setAttachments((prev) => [...prev, attachment]);
        setInputMode("text");
      } catch (error) {
        console.error("Error reading file:", error);
        toast.error("Failed to read file");
      }
    } else if (attachments.length >= 5) {
      toast.error("Maximum 5 attachments allowed");
    }
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && attachments.length < 5) {
      // Create image attachment
      const attachment: Attachment = {
        id: Date.now().toString(),
        type: "file", // Use 'file' type for images too
        name: file.name,
        content: `[Image: ${file.name}]`, // Placeholder content for images
        size: file.size,
      };
      setAttachments((prev) => [...prev, attachment]);
      toast.success("Image added as attachment");

      // Ensure we stay in text mode and focus the input
      setInputMode("text");
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 100);
    } else if (attachments.length >= 5) {
      toast.error("Maximum 5 attachments allowed");
    }

    // Reset the file input
    if (event.target) {
      event.target.value = "";
    }
  };

  const handlePromptClick = async (prompt: string) => {
    // Directly send the prompt without setting message state first
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      content: prompt,
      isAI: false,
      type: "text",
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await fetch("/api/ai/tweet-generator", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: prompt,
          inputMode: "text",
          selectedFilter,
          attachments: [],
          chatHistory: messages,
          userContext: {
            selectedTeamId,
            teamName: currentTeamName,
            teamHandle: currentTeamHandle,
            teamProfileImageUrl: currentTeamProfileImageUrl,
          },
          action: "send_message",
        }),
      });

      const result = await response.json();

      if (result.success && result.data) {
        const aiMessage: ChatMessage = {
          ...result.data.message,
          angles: result.data.angles,
        };
        setMessages((prev) => [...prev, aiMessage]);
      } else {
        throw new Error(result.error || "Failed to get AI response");
      }
    } catch (error) {
      console.error("Error sending prompt:", error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content: error instanceof Error ? error.message : "Something went wrong. Please try again.",
        isAI: true,
        type: "text",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      textareaRef.current?.focus();
      setTimeout(() => saveCurrentChatToHistory(), 100);
    }
  };

  const handlePaste = (event: React.ClipboardEvent) => {
    const pastedText = event.clipboardData.getData("text");

    // If text is longer than 500 characters, create an attachment
    if (pastedText.length > 500 && attachments.length < 5) {
      event.preventDefault();
      const attachment: Attachment = {
        id: Date.now().toString(),
        type: "text",
        name: `Pasted Text (${pastedText.length} chars)`,
        content: pastedText,
      };
      setAttachments((prev) => [...prev, attachment]);
      toast.success("Large text converted to attachment");
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((attachment) => attachment.id !== id));
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return "";
    const kb = bytes / 1024;
    return kb > 1024 ? `${(kb / 1024).toFixed(1)}MB` : `${kb.toFixed(1)}KB`;
  };

  const handleRevertToMessage = (messageIndex: number) => {
    // Get the message content to put in input box
    const revertedMessage = messages[messageIndex];
    
    // Keep messages up to but not including the selected message
    const newMessages = messages.slice(0, messageIndex);
    setMessages(newMessages);
    
    // Put the reverted message content into the input box
    setMessage(revertedMessage.content);
    
    // Focus the input after a brief delay
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 100);
    
    toast.success("Message reverted to input");
  };

  const handleAngleSelection = async (
    _messageId: string,
    angle: AngleOption
  ) => {
    // Create user message for the selection
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      content: `Selected **${angle.label}** angle`,
      isAI: false,
      type: "text",
    };

    // Add user message and generate AI response
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await fetch("/api/ai/tweet-generator", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: "",
          inputMode: "text",
          selectedFilter,
          attachments: [],
          chatHistory: messages,
          userContext: {
            selectedTeamId,
            teamName: currentTeamName,
            teamHandle: currentTeamHandle,
            teamProfileImageUrl: currentTeamProfileImageUrl,
          },
          action: "select_angle",
          selectedAngle: angle,
        }),
      });

      const result = await response.json();

      if (result.success && result.data) {
        const aiMessage: ChatMessage = {
          ...result.data.message,
          samples: result.data.samples?.map((sample: TweetSample) => ({
            ...sample,
            expanded: false,
          })),
          selectedAngleLabel: angle.label,
          expanded: false,
        };
        setMessages((prev) => [...prev, aiMessage]);
      } else {
        throw new Error(result.error || "Failed to get AI response");
      }
    } catch (error) {
      console.error("Error selecting angle:", error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content:
          error instanceof Error
            ? error.message
            : "Failed to generate samples. Please try again.",
        isAI: true,
        type: "text",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setTimeout(() => saveCurrentChatToHistory(), 100);
    }
  };

  const handleSeeMore = async (_messageId: string) => {
    // Create user message for see more request
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      content: "See more angles",
      isAI: false,
      type: "text",
    };

    // Add user message and generate AI response
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await fetch("/api/ai/tweet-generator", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: "",
          inputMode: "text",
          selectedFilter,
          attachments: [],
          chatHistory: messages,
          userContext: {
            selectedTeamId,
            teamName: currentTeamName,
            teamHandle: currentTeamHandle,
            teamProfileImageUrl: currentTeamProfileImageUrl,
          },
          action: "see_more_angles",
        }),
      });

      const result = await response.json();

      if (result.success && result.data) {
        const aiMessage: ChatMessage = {
          ...result.data.message,
          angles: result.data.angles,
        };
        setMessages((prev) => [...prev, aiMessage]);
      } else {
        throw new Error(result.error || "Failed to get AI response");
      }
    } catch (error) {
      console.error("Error getting more angles:", error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content:
          error instanceof Error
            ? error.message
            : "Failed to get more angles. Please try again.",
        isAI: true,
        type: "text",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setTimeout(() => saveCurrentChatToHistory(), 100);
    }
  };

  const handleExpandTweet = (messageId: string) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId ? { ...msg, expanded: !msg.expanded } : msg
      )
    );
  };

  const handleToggleAngleDetails = (messageId: string, angleId: string) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId
          ? {
              ...msg,
              angles: msg.angles?.map((angle) =>
                angle.id === angleId
                  ? { ...angle, expanded: !angle.expanded }
                  : angle
              ),
            }
          : msg
      )
    );
  };

  const handleUseTweet = async (content: string) => {
    try {
      // Load current draft from editor
      const currentDraft = await loadDraft();

      if (currentDraft) {
        // Get the current platform from the editor state
        const platformKeys = Object.keys(currentDraft.posts);
        const platform = platformKeys[0] as keyof typeof currentDraft.posts;

        if (platform && currentDraft.posts[platform]) {
          // Update the first post's content with the selected tweet
          const platformPosts = currentDraft.posts[platform];
          const updatedDraft = {
            ...currentDraft,
            posts: {
              ...currentDraft.posts,
              [platform]: platformPosts.map((post: any, index: number) =>
                index === 0 ? { ...post, content } : post
              ),
            },
            updatedAt: new Date(),
          };

          // Save the updated draft
          await saveDraft(updatedDraft, true);
          // Dispatch custom event to update editor content without reload
          window.dispatchEvent(
            new CustomEvent("editorContentUpdated", {
              detail: { draftId: currentDraft.id },
            })
          );
          toast.success("Tweet content added to editor!");
        } else {
          // If no posts exist, create a new post structure
          const updatedDraft = {
            ...currentDraft,
            posts: {
              ...currentDraft.posts,
              twitter: [
                {
                  id: `post-${Date.now()}`,
                  content,
                  media: { mediaIds: [] },
                  position: 0,
                },
              ],
            },
            updatedAt: new Date(),
          };

          await saveDraft(updatedDraft, true);
          // Dispatch custom event to update editor content without reload
          window.dispatchEvent(
            new CustomEvent("editorContentUpdated", {
              detail: { draftId: currentDraft.id },
            })
          );
          toast.success("Tweet content added to editor!");
        }
      } else {
        // If no draft is loaded, copy to clipboard as fallback
        await navigator.clipboard.writeText(content);
        toast.success("Tweet content copied to clipboard!");
      }
    } catch (error) {
      console.error("Error adding tweet to editor:", error);
      // Fallback to clipboard copy
      try {
        await navigator.clipboard.writeText(content);
        toast.success("Tweet content copied to clipboard!");
      } catch (clipboardError) {
        toast.error("Failed to copy tweet content");
      }
    }
  };

  const handleRefreshTweet = (_messageId: string) => {
    // TODO: Generate new variations of the selected angle
    toast.success("Generating new variation...");
  };

  const handleSeeMoreSamples = async (
    messageId: string,
    angleLabel: string
  ) => {
    // Find the message with samples to get previous samples and selected angle
    const currentMessage = messages.find((msg) => msg.id === messageId);
    const previousSamples = currentMessage?.samples || [];

    // Find the selected angle from the conversation history
    let selectedAngle = null;
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg.selectedAngle) {
        selectedAngle = msg.selectedAngle;
        break;
      }
    }

    // Create user message for see more samples
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      content: `See more **${angleLabel}** samples`,
      isAI: false,
      type: "text",
    };

    // Add user message and generate AI response
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await fetch("/api/ai/tweet-generator", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: "",
          inputMode: "text",
          selectedFilter,
          attachments: [],
          chatHistory: messages,
          userContext: {
            selectedTeamId,
            teamName: currentTeamName,
            teamHandle: currentTeamHandle,
            teamProfileImageUrl: currentTeamProfileImageUrl,
          },
          action: "see_more_samples",
          selectedAngleLabel: angleLabel,
          selectedAngle: selectedAngle,
          previousSamples: previousSamples,
        }),
      });

      const result = await response.json();

      if (result.success && result.data) {
        const aiMessage: ChatMessage = {
          ...result.data.message,
          samples: result.data.samples,
          selectedAngleLabel: angleLabel,
        };
        setMessages((prev) => [...prev, aiMessage]);
      } else {
        throw new Error(result.error || "Failed to get AI response");
      }
    } catch (error) {
      console.error("Error getting more samples:", error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content:
          error instanceof Error
            ? error.message
            : "Failed to get more samples. Please try again.",
        isAI: true,
        type: "text",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setTimeout(() => saveCurrentChatToHistory(), 100);
    }
  };

  const handleCheckoutAnotherAngle = async () => {
    // Create user message for checkout another angle
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      content: "Checkout another angle",
      isAI: false,
      type: "text",
    };

    // Add user message and generate AI response with original angles
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await fetch("/api/ai/tweet-generator", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: "",
          inputMode: "text",
          selectedFilter,
          attachments: [],
          chatHistory: messages,
          userContext: {
            selectedTeamId,
            teamName: currentTeamName,
            teamHandle: currentTeamHandle,
            teamProfileImageUrl: currentTeamProfileImageUrl,
          },
          action: "checkout_another_angle",
        }),
      });

      const result = await response.json();

      if (result.success && result.data) {
        const aiMessage: ChatMessage = {
          ...result.data.message,
          angles: result.data.angles,
        };
        setMessages((prev) => [...prev, aiMessage]);
      } else {
        throw new Error(result.error || "Failed to get AI response");
      }
    } catch (error) {
      console.error("Error checking out another angle:", error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content:
          error instanceof Error
            ? error.message
            : "Failed to get fresh angles. Please try again.",
        isAI: true,
        type: "text",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setTimeout(() => saveCurrentChatToHistory(), 100);
    }
  };

  // Load conversations from IndexedDB
  const loadConversationsFromDB = async () => {
    if (!userId) return;
    
    setIsLoadingHistory(true);
    try {
      const currentSocialAccount = getCurrentSocialAccount?.();
      const socialAccountId = currentSocialAccount?.id || 'guest';
      
      const conversations = await draftStorage.getConversations(
        userId,
        socialAccountId,
        selectedTeamId
      );
      
      const formattedHistory = conversations.map(conv => ({
        id: conv.id,
        title: conv.title,
        lastEdited: new Date(conv.updatedAt),
        messages: conv.messages,
      }));
      
      setChatHistory(formattedHistory);
    } catch (error) {
      console.error('Failed to load conversation history:', error);
      toast.error('Failed to load conversation history');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  // Save current conversation to IndexedDB
  const saveCurrentChatToHistory = async () => {
    if (messages.length === 0 || !userId) return;
    
    try {
      const currentSocialAccount = getCurrentSocialAccount?.();
      const socialAccountId = currentSocialAccount?.id || 'guest';
      
      const firstUserMessage = messages.find((m) => !m.isAI);
      const title = firstUserMessage
        ? firstUserMessage.content.slice(0, 50) +
          (firstUserMessage.content.length > 50 ? "..." : "")
        : "New Chat";

      const conversationId = await draftStorage.saveConversation({
        id: currentChatId || undefined,
        userId,
        socialAccountId,
        teamId: selectedTeamId,
        title,
        messages: [...messages],
      });

      // Update currentChatId if this was a new conversation
      if (!currentChatId) {
        setCurrentChatId(conversationId);
      }

      // Reload conversation history to update the UI
      await loadConversationsFromDB();
    } catch (error) {
      console.error('Failed to save conversation:', error);
      toast.error('Failed to save conversation');
    }
  };

  const startNewChat = async () => {
    await saveCurrentChatToHistory();
    setMessages([]);
    setAttachments([]);
    setMessage("");
    setCurrentChatId(null); // Reset current chat ID for new chat
    textareaRef.current?.focus();
    toast.success("Started new chat");
  };

  const loadChatFromHistory = async (chatId: string) => {
    try {
      await saveCurrentChatToHistory(); // Save current before switching
      
      const conversation = await draftStorage.getConversation(chatId);
      if (conversation) {
        setMessages(conversation.messages);
        setCurrentChatId(chatId); // Set the loaded chat as current
        setAttachments([]); // Clear attachments when loading different chat
        setMessage("");
        setShowHistory(false);
        textareaRef.current?.focus();
      } else {
        toast.error("Conversation not found");
      }
    } catch (error) {
      console.error('Failed to load conversation:', error);
      toast.error('Failed to load conversation');
    }
  };

  const formatTimeAgo = (date: Date): string => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const samplePrompts = [
    "Create a list of productivity tips",
    "Write about my latest project launch",
    "Tell a story about a recent challenge I overcame",
  ];

  return (
    <div
      className={cn(
        "w-full bg-background h-full flex flex-col",
        "md:border-l md:border-border",
        className
      )}
    >
      {/* AI Chat Header */}
      <div className="border-b border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot size={20} className="text-blue-500" />
            <h2 className="text-lg font-semibold text-foreground">
              Harmonia
            </h2>
            <Sparkles size={16} className="text-purple-400" />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground hover:text-foreground"
              title="Chat History"
            >
              <History size={16} />
            </button>
            <button
              onClick={startNewChat}
              className="p-2 hover:bg-muted rounded-lg transition-colors text-muted-foreground hover:text-foreground"
              title="New Chat"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Get help with content ideas, editing, and optimization from Harmonia
        </p>
      </div>

      {/* History Panel */}
      {showHistory && (
        <div className="border-b border-border bg-background/95 backdrop-blur-sm">
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-foreground">
                Chat History
              </h3>
              <button
                onClick={() => setShowHistory(false)}
                className="p-1 hover:bg-muted rounded transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {isLoadingHistory ? (
              <div className="text-center py-8 text-muted-foreground">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2"></div>
                <p className="text-sm">Loading conversations...</p>
              </div>
            ) : chatHistory.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <History size={32} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm">No previous chats</p>
                <p className="text-xs">
                  Start a conversation to see your history
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {chatHistory.map((chat) => (
                  <button
                    key={chat.id}
                    onClick={() => loadChatFromHistory(chat.id)}
                    className="w-full text-left p-3 hover:bg-muted rounded-lg transition-colors group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {chat.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {chat.messages.length} messages •{" "}
                          {formatTimeAgo(chat.lastEdited)}
                        </p>
                      </div>
                      <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="w-2 h-2 bg-blue-500 rounded-full" />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-6">
        {messages.length === 0 ? (
          <div className="text-center text-muted-foreground">
            <Bot size={48} className="mx-auto mb-4 text-gray-600" />
            <p className="text-sm">Start a conversation with Harmonia</p>
            <p className="text-xs mt-2">
              Ask for content suggestions, editing help, or writing tips
            </p>
          </div>
        ) : (
          messages.map((msg, index) => (
            <div
              key={msg.id}
              className={cn(
                "flex group",
                msg.isAI ? "justify-start" : "justify-end"
              )}
            >
              {msg.isAI ? (
                // AI Message
                <div className="max-w-[95%]">
                  {msg.type === "text" && (
                    <div className="bg-muted text-foreground p-3 rounded-lg">
                      <pre className="text-sm whitespace-pre-wrap font-sans">
                        {msg.content}
                      </pre>
                    </div>
                  )}

                  {msg.type === "angle_selection" && msg.angles && (
                    <div className="bg-muted text-foreground p-3 rounded-lg">
                      <div
                        className="text-sm mb-4 whitespace-pre-line"
                        dangerouslySetInnerHTML={{
                          __html: msg.content
                            .replace(/\\n/g, "\n") // Convert escaped \n to actual newlines
                            .replace(/\n/g, "<br />"), // Convert newlines to br tags
                        }}
                      />
                      <div className="space-y-3">
                        {msg.angles.map((angle) => (
                          <div
                            key={angle.id}
                            className="w-full bg-background border border-border rounded-lg hover:border-blue-500 hover:bg-blue-500/5 transition-all"
                          >
                            <div
                              className="p-3 cursor-pointer"
                              onClick={() =>
                                handleAngleSelection(msg.id, angle)
                              }
                              title="Click to select this angle"
                            >
                              <div className="flex items-start justify-between mb-2">
                                <div className="flex items-start gap-2">
                                  {currentTeamProfileImageUrl ? (
                                    <img
                                      src={currentTeamProfileImageUrl}
                                      alt={currentTeamName}
                                      className="w-8 h-8 rounded-full"
                                    />
                                  ) : (
                                    <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                                      <Bot size={12} className="text-foreground" />
                                    </div>
                                  )}
                                  <div>
                                    <div className="text-xs font-medium text-foreground block">
                                      {currentTeamName}
                                    </div>
                                    <div className="text-xs text-muted-foreground block">
                                      {currentTeamHandle}
                                    </div>
                                  </div>
                                </div>
                                <div className="bg-blue-500 text-white px-2 py-1 rounded text-xs font-medium flex items-center gap-1">
                                  {angle.label}
                                  <div title={angle.strategy}>
                                    <Info
                                      size={10}
                                      className="text-foreground/80 hover:text-foreground cursor-help"
                                    />
                                  </div>
                                </div>
                              </div>
                              <p className="text-sm text-foreground whitespace-pre-line">
                                {angle.expanded
                                  ? angle.content
                                  : angle.content.length > 140
                                    ? angle.content.substring(0, 140) + "..."
                                    : angle.content}
                              </p>
                            </div>

                            {/* Arrow and conditionally show Use Tweet Button */}
                            <div className="px-3 pb-3 flex items-center justify-between">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleAngleDetails(msg.id, angle.id);
                                }}
                                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-blue-500 transition-colors"
                              >
                                {angle.expanded ? (
                                  <>
                                    <ChevronUp size={14} />
                                    Show Less
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown size={14} />
                                    Show More
                                  </>
                                )}
                              </button>

                              {angle.expanded && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleUseTweet(angle.content);
                                  }}
                                  className="bg-blue-500 text-white px-3 py-1 rounded text-xs hover:bg-blue-600 transition-colors flex items-center gap-1"
                                >
                                  <Copy size={12} />
                                  Use Tweet
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 space-y-3">
                        <div className="p-2 bg-orange-500/10 rounded-lg border border-orange-500/20">
                          <div className="flex items-start gap-2">
                            <Sparkles size={14} className="text-orange-500" />
                            <p className="text-xs text-orange-600">
                              Please select an angle above to continue
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleSeeMore(msg.id)}
                          className="w-full p-2 bg-background border border-border rounded-lg hover:border-blue-500 hover:bg-blue-500/5 transition-all text-center"
                        >
                          <p className="text-xs text-muted-foreground hover:text-blue-500">
                            See More Angles
                          </p>
                        </button>
                      </div>
                    </div>
                  )}

                  {msg.type === "full_tweet" && msg.selectedAngle && (
                    <div className="bg-muted text-foreground rounded-lg overflow-hidden">
                      {/* Tweet Preview Card */}
                      <div className="p-3 bg-background border border-border rounded-lg mb-3">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-start gap-2">
                            {currentTeamProfileImageUrl ? (
                              <img
                                src={currentTeamProfileImageUrl}
                                alt={currentTeamName}
                                className="w-8 h-8 rounded-full"
                              />
                            ) : (
                              <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                                <Bot size={12} className="text-foreground" />
                              </div>
                            )}
                            <div>
                              <div className="text-xs font-medium text-foreground block">
                                {currentTeamName}
                              </div>
                              <div className="text-xs text-muted-foreground block">
                                {currentTeamHandle}
                              </div>
                            </div>
                          </div>
                          <div className="bg-blue-500 text-white px-2 py-1 rounded text-xs font-medium">
                            {msg.selectedAngle.label}
                          </div>
                        </div>
                        <p className="text-sm text-foreground whitespace-pre-line">
                          {msg.expanded
                            ? msg.selectedAngle.content
                            : msg.selectedAngle.content.substring(0, 60) +
                              (msg.selectedAngle.content.length > 60
                                ? "..."
                                : "")}
                        </p>
                      </div>

                      {/* Controls */}
                      <div className="p-3 flex items-center justify-between">
                        <button
                          onClick={() => handleExpandTweet(msg.id)}
                          className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                        >
                          {msg.expanded ? "Show Preview" : "Show Full Tweet"}
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              handleUseTweet(msg.selectedAngle?.content || "")
                            }
                            className="bg-blue-500 text-white px-3 py-1 rounded text-xs hover:bg-blue-600 transition-colors flex items-center gap-1"
                          >
                            <Copy size={12} />
                            Use Tweet
                          </button>
                          <button
                            onClick={() => handleRefreshTweet(msg.id)}
                            className="p-1 hover:bg-muted rounded transition-colors"
                            title="Generate new variation"
                          >
                            <RefreshCw
                              size={12}
                              className="text-muted-foreground"
                            />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {msg.type === "angle_samples" &&
                    msg.samples &&
                    msg.selectedAngleLabel && (
                      <div className="bg-muted text-foreground p-3 rounded-lg">
                        <div
                          className="text-sm mb-4 whitespace-pre-line"
                          dangerouslySetInnerHTML={{
                            __html: msg.content
                              .replace(/\\n/g, "\n") // Convert escaped \n to actual newlines
                              .replace(/\n/g, "<br />"), // Convert newlines to br tags
                          }}
                        />
                        <div className="space-y-3">
                          {msg.samples.map((sample) => (
                            <div
                              key={sample.id}
                              className="bg-background border border-border rounded-lg overflow-hidden"
                            >
                              {/* Tweet Preview Card */}
                              <div className="p-3">
                                <div className="flex items-start justify-between mb-2">
                                  <div className="flex items-start gap-2">
                                    {currentTeamProfileImageUrl ? (
                                      <img
                                        src={currentTeamProfileImageUrl}
                                        alt={currentTeamName}
                                        className="w-8 h-8 rounded-full"
                                      />
                                    ) : (
                                      <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                                        <Bot size={12} className="text-foreground" />
                                      </div>
                                    )}
                                    <div>
                                      <div className="text-xs font-medium text-foreground block">
                                        {currentTeamName}
                                      </div>
                                      <div className="text-xs text-muted-foreground block">
                                        {currentTeamHandle}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="bg-blue-500 text-white px-2 py-1 rounded text-xs font-medium">
                                    {msg.selectedAngleLabel}
                                  </div>
                                </div>
                                <p className="text-sm text-foreground whitespace-pre-line">
                                  {sample.expanded === true
                                    ? sample.content.join('\n\n')
                                    : (() => {
                                        const fullContent = sample.content.join('\n\n');
                                        return fullContent.length > 100 
                                          ? fullContent.substring(0, 100) + "..."
                                          : fullContent;
                                      })()}
                                </p>
                              </div>

                              {/* Sample Controls */}
                              <div className="p-3 bg-muted/50 flex items-center justify-between border-t border-border">
                                <button
                                  onClick={() => {
                                    setMessages((prev) =>
                                      prev.map((m) =>
                                        m.id === msg.id
                                          ? {
                                              ...m,
                                              samples: m.samples?.map((s) =>
                                                s.id === sample.id
                                                  ? {
                                                      ...s,
                                                      expanded: !s.expanded,
                                                    }
                                                  : s
                                              ),
                                            }
                                          : m
                                      )
                                    );
                                  }}
                                  className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                                >
                                  {sample.expanded === true
                                    ? "Show Preview"
                                    : "Show Full Tweet"}
                                </button>
                                <div className="flex items-start gap-2">
                                  <button
                                    onClick={() =>
                                      handleUseTweet(sample.content.join('\n\n'))
                                    }
                                    className="bg-blue-500 text-white px-3 py-1 rounded text-xs hover:bg-blue-600 transition-colors flex items-center gap-1"
                                  >
                                    <Copy size={12} />
                                    Use Tweet
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleRefreshTweet(sample.id)
                                    }
                                    className="p-1 hover:bg-muted rounded transition-colors"
                                    title="Generate new variation"
                                  >
                                    <RefreshCw
                                      size={12}
                                      className="text-muted-foreground"
                                    />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Bottom Controls */}
                        <div className="mt-4 flex flex-col sm:flex-row gap-2">
                          <button
                            onClick={() =>
                              handleSeeMoreSamples(
                                msg.id,
                                msg.selectedAngleLabel || ""
                              )
                            }
                            className="flex-1 p-2 bg-background border border-border rounded-lg hover:border-blue-500 hover:bg-blue-500/5 transition-all text-center"
                          >
                            <p className="text-xs text-muted-foreground hover:text-blue-500">
                              See More {msg.selectedAngleLabel || ""} Samples
                            </p>
                          </button>
                          <button
                            onClick={() => handleCheckoutAnotherAngle()}
                            className="flex-1 p-2 bg-orange-500/10 border border-orange-500/20 rounded-lg hover:border-orange-500 hover:bg-orange-500/20 transition-all text-center"
                          >
                            <p className="text-xs text-orange-600 hover:text-orange-500">
                              Checkout Another Angle
                            </p>
                          </button>
                        </div>
                      </div>
                    )}
                </div>
              ) : (
                // User Message
                <div
                  className={cn(
                    "max-w-[80%] p-3 rounded-lg bg-blue-500 text-white"
                  )}
                >
                  <div>
                    <p
                      className="text-sm"
                      dangerouslySetInnerHTML={{
                        __html: msg.content.replace(
                          /\*\*(.*?)\*\*/g,
                          "<strong>$1</strong>"
                        ),
                      }}
                    />

                    {/* Revert button for user messages */}
                    <div className="flex justify-end mt-2">
                      <button
                        onClick={() => handleRevertToMessage(index)}
                        className="p-1 rounded-full hover:bg-black/10 text-foreground/70 hover:text-foreground opacity-0 group-hover:opacity-100 transition-all duration-200"
                        title="Revert to this point"
                      >
                        <Undo2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-muted p-3 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                <span className="text-sm text-muted-foreground">
                  Harmonia is thinking...
                </span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Sample Prompts - Only show when no messages */}
      {messages.length === 0 && (
        <div className="border-t border-border px-4 py-3 bg-background/50">
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Examples
            </p>
            <div className="flex flex-col gap-2">
              {samplePrompts.map((prompt, index) => (
                <button
                  key={index}
                  onClick={() => handlePromptClick(prompt)}
                  className="p-2 text-left text-xs bg-muted hover:bg-muted/80 rounded-md transition-colors text-foreground"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Message Input Area - Fixed to bottom */}
      <div className="border-t border-border p-4 space-y-3 bg-background">
        {/* Attachments Display */}
        {attachments.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Attachments ({attachments.length}/5)
            </p>
            <div className="flex flex-wrap gap-2">
              {attachments.map((attachment) => (
                <div
                  key={attachment.id}
                  className="flex items-center gap-2 px-3 py-2 bg-blue-500/10 text-blue-600 rounded-lg text-sm border border-blue-500/20 max-w-full"
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0 overflow-hidden">
                    {attachment.type === "file" ? (
                      attachment.name.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                        <Image size={14} className="flex-shrink-0" />
                      ) : (
                        <FileText size={14} className="flex-shrink-0" />
                      )
                    ) : (
                      <div className="w-3.5 h-3.5 bg-blue-500 rounded flex-shrink-0" />
                    )}
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <p
                        className="truncate font-medium text-left"
                        title={attachment.name}
                      >
                        {attachment.name}
                      </p>
                      {attachment.size && (
                        <p className="text-xs text-blue-500">
                          {formatFileSize(attachment.size)}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => removeAttachment(attachment.id)}
                    className="p-1 hover:bg-blue-500/20 rounded transition-colors flex-shrink-0"
                    title="Remove attachment"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Text Input */}
        <div className="flex gap-2">
          <textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            onPaste={handlePaste}
            placeholder={
              inputMode === "audio"
                ? isRecording
                  ? "Recording..."
                  : "Audio mode active"
                : inputMode === "file"
                  ? "Knowledge base mode active"
                  : "Ask Harmonia for help with your content..."
            }
            rows={3}
            className="flex-1 px-3 py-2 bg-muted rounded-lg text-sm placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            disabled={isLoading || inputMode !== "text"}
          />
        </div>

        {/* Controls Row */}
        <div className="flex items-center justify-between">
          {/* Input Mode Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleAudioToggle}
              className={cn(
                "p-2 rounded-lg transition-colors",
                inputMode === "audio" || isRecording
                  ? "bg-red-500 text-white"
                  : "bg-muted hover:bg-muted/80 text-muted-foreground"
              )}
              title="Audio Recording"
            >
              <Mic size={16} />
            </button>

            <button
              onClick={handleFileUpload}
              className={cn(
                "p-2 rounded-lg transition-colors",
                inputMode === "file"
                  ? "bg-blue-500 text-white"
                  : "bg-muted hover:bg-muted/80 text-muted-foreground"
              )}
              title="Upload Knowledge Base File"
            >
              <FileText size={16} />
            </button>

            <button
              onClick={handleImageUpload}
              className="p-2 rounded-lg transition-colors bg-muted hover:bg-muted/80 text-muted-foreground"
              title="Upload Image"
            >
              <Image size={16} />
            </button>

            {/* Filter Selection */}
            <select
              value={selectedFilter}
              onChange={(e) => setSelectedFilter(e.target.value as FilterType)}
              className="px-3 py-2 bg-muted rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="thread">Thread</option>
              <option value="tweet">Tweet</option>
              <option value="expose">Exposé</option>
              <option value="article">Article</option>
            </select>
          </div>

          {/* Send Button */}
          <button
            onClick={handleSendMessage}
            disabled={(!message.trim() && inputMode === "text") || isLoading}
            className="p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Send message"
          >
            <Send size={16} />
          </button>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.doc,.docx"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageChange}
        className="hidden"
      />
    </div>
  );
};

export default AIChatTab;
