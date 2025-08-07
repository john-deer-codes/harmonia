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
} from "lucide-react";
import { cn } from "@/lib/utils";
import toast from "react-hot-toast";
import { useEditor } from "./context/Editor";
import { useUserAccount } from "./context/account";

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
  preview: string; // Short snippet preview
  fullContent: string; // Full tweet content
}

interface TweetSample {
  id: string;
  content: string;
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
  const { getTeamName, getTeamHandle, getTeamProfileImageUrl, selectedTeamId } =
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

  // Get current team info for display
  const currentTeamName = getTeamName(selectedTeamId);
  const currentTeamHandle = getTeamHandle(selectedTeamId);
  const currentTeamProfileImageUrl = getTeamProfileImageUrl(selectedTeamId);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Function to detect if a prompt is vague or unclear
  const isPromptVague = (prompt: string): boolean => {
    const vaguePhrases = [
      "help me",
      "create content",
      "write something",
      "make a post",
      "need ideas",
      "what should i write",
      "help with content",
      "create a tweet",
      "write a tweet",
      "make something viral",
      "content ideas",
      "post ideas",
    ];

    const shortLength = prompt.trim().length < 20;
    const containsVaguePhrase = vaguePhrases.some((phrase) =>
      prompt.toLowerCase().includes(phrase)
    );
    const lackSpecifics =
      !prompt.includes("about") &&
      !prompt.includes("for") &&
      !prompt.includes("regarding") &&
      !prompt.match(/\b(product|service|company|business|app|tool|feature)\b/i);

    return shortLength || (containsVaguePhrase && lackSpecifics);
  };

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
    setAttachments([]); // Clear attachments after sending
    setIsLoading(true);

    // Simulate AI response based on filter
    setTimeout(() => {
      let aiMessage: ChatMessage;

      // Check if the prompt is vague and needs clarifying questions
      if (isPromptVague(messageContent)) {
        aiMessage = {
          id: (Date.now() + 1).toString(),
          content:
            "I'd love to help you create great content! To give you the best suggestions, could you help me understand:\n\n• What type of content are you looking to create? (tweet, thread, story, etc.)\n• What specific topic or subject should this be about?\n• Who is your target audience?\n• What tone would you like? (professional, casual, inspiring, etc.)\n\nJust reply with the details and I'll create tailored content for you!",
          isAI: true,
          type: "text",
        };
      }
      // Generate angle options for tweet/thread requests
      else if (selectedFilter === "tweet" || selectedFilter === "thread") {
        const generateAngles = (): AngleOption[] => [
          {
            id: "1",
            label: "One-liner",
            preview:
              "I just wired in an AI chat mode to SuperX and it's basically like having a growth whisperer in your pocket now",
            fullContent:
              "I just wired in an AI chat mode to SuperX and it's basically like having a growth whisperer in your pocket now",
          },
          {
            id: "2",
            label: "Paragraph",
            preview:
              "Building SuperX out loud means adding things that actually move the needle—today that's the new AI chat...",
            fullContent:
              "Building SuperX out loud means adding things that actually move the needle—today that's the new AI chat mode that reads your growth and spits back what works",
          },
          {
            id: "3",
            label: "Question",
            preview:
              "What if you could just ask your growth data what your followers want and get an answer right away?...",
            fullContent:
              "What if you could just ask your growth data what your followers want, and it actually told you?\n\nThat's the AI chat mode I just dropped into SuperX.\n\nWhy keep guessing what works when you can just...ask?\n\nSeriously, it's wild.\n\nTry it and see what your own data says.",
          },
        ];

        aiMessage = {
          id: (Date.now() + 1).toString(),
          content:
            "I've generated 3 different angles for your tweet. Select the one that resonates most with you:",
          isAI: true,
          type: "angle_selection",
          angles: generateAngles(),
        };
      } else {
        // Default text response for other filters
        let aiResponse =
          "I'm here to help you with your content! What would you like assistance with?";

        switch (selectedFilter) {
          case "expose":
            aiResponse = `I'll help you create an exposé-style breakdown that reveals insights and gets people talking.`;
            break;
          case "article":
            aiResponse = `Let me help you structure this into a well-formatted article with proper flow and engagement.`;
            break;
        }

        aiMessage = {
          id: (Date.now() + 1).toString(),
          content: aiResponse,
          isAI: true,
          type: "text",
        };
      }

      setMessages((prev) => [...prev, aiMessage]);
      setIsLoading(false);
      // Auto-focus back to input after AI responds
      setTimeout(() => {
        textareaRef.current?.focus();
        // Save the updated conversation to history
        setTimeout(() => saveCurrentChatToHistory(), 100);
      }, 100);
    }, 1000);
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

  const handlePromptClick = (prompt: string) => {
    setMessage(prompt);
    textareaRef.current?.focus();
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
    // Keep messages up to and including the selected user message
    const newMessages = messages.slice(0, messageIndex + 1);
    setMessages(newMessages);
    toast.success("Conversation reverted");
  };

  const handleAngleSelection = (_messageId: string, angle: AngleOption) => {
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

    // Simulate AI response with 3 samples of the selected angle
    setTimeout(() => {
      const generateSamples = (selectedAngle: AngleOption): TweetSample[] => {
        switch (selectedAngle.label) {
          case "One-liner":
            return [
              {
                id: "1",
                content:
                  "I just wired in an AI chat mode to SuperX and it's basically like having a growth whisperer in your pocket now",
              },
              {
                id: "2",
                content:
                  "Added AI chat to SuperX today. It's like having a personal growth consultant that actually knows your data.",
              },
              {
                id: "3",
                content:
                  "New AI chat feature in SuperX = growth insights on tap. No more guessing what content works.",
              },
            ];
          case "Paragraph":
            return [
              {
                id: "1",
                content:
                  "Building SuperX out loud means adding things that actually move the needle—today that's the new AI chat mode that reads your growth and spits back what works",
              },
              {
                id: "2",
                content:
                  "The problem with most AI tools? They don't understand your specific audience. That's why I built an AI chat for SuperX that analyzes YOUR growth data and tells you exactly what YOUR followers want to see.",
              },
              {
                id: "3",
                content:
                  "Every creator faces the same problem: what content should I make next? I just solved this with an AI chat mode that reads your performance data and gives you the exact angles that convert for your audience.",
              },
            ];
          case "Question":
            return [
              {
                id: "1",
                content:
                  "What if you could just ask your growth data what your followers want, and it actually told you?\n\nThat's the AI chat mode I just dropped into SuperX.\n\nWhy keep guessing what works when you can just...ask?\n\nSeriously, it's wild.\n\nTry it and see what your own data says.",
              },
              {
                id: "2",
                content:
                  'What if I told you there\'s a way to never guess what content to make again?\n\nJust shipped AI chat to SuperX.\n\nAsk it: "What should I post next?"\n\nGet answers based on your actual performance data.\n\nNo more shooting in the dark.',
              },
              {
                id: "3",
                content:
                  'Why are we all playing the content guessing game?\n\nYour data already knows what works.\n\nI just built AI chat for SuperX that lets you ASK your data directly.\n\n"What angle should I try?"\n"What topics perform best?"\n"When should I post?"\n\nGet real answers, not generic advice.',
              },
            ];
          default:
            return [
              {
                id: "1",
                content: selectedAngle.fullContent,
              },
              {
                id: "2",
                content: selectedAngle.fullContent + " (Variation 2)",
              },
              {
                id: "3",
                content: selectedAngle.fullContent + " (Variation 3)",
              },
            ];
        }
      };

      const aiMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content: `Here are 3 samples of the ${angle.label} angle:`,
        isAI: true,
        type: "angle_samples",
        samples: generateSamples(angle),
        selectedAngleLabel: angle.label,
      };

      setMessages((prev) => [...prev, aiMessage]);
      setIsLoading(false);
      setTimeout(() => saveCurrentChatToHistory(), 100);
    }, 800);
  };

  const handleSeeMore = (_messageId: string) => {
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

    // Simulate AI response with more angle options
    setTimeout(() => {
      const generateMoreAngles = (): AngleOption[] => [
        {
          id: "4",
          label: "Story",
          preview:
            "Last month I was stuck with the same growth problem everyone has—how do you actually know what works?...",
          fullContent:
            "Last month I was stuck with the same growth problem everyone has—how do you actually know what works?\n\nThen I built this AI chat that reads your growth data and tells you exactly what your audience wants.\n\nIt's like having a crystal ball for content.\n\nJust dropped it into SuperX and the results are wild.",
        },
        {
          id: "5",
          label: "Statistics",
          preview:
            "73% of creators guess what content will work. I just built something that eliminates the guesswork entirely...",
          fullContent:
            "73% of creators guess what content will work.\n\nI just built something that eliminates the guesswork entirely.\n\nAI chat mode that reads your growth data → tells you exactly what your followers want → gives you the content that works.\n\nNo more shooting in the dark.\n\nTry it: [link]",
        },
        {
          id: "6",
          label: "Controversy",
          preview:
            "Everyone's building AI tools that nobody asked for. I built one that actually solves a real problem...",
          fullContent:
            "Everyone's building AI tools that nobody asked for.\n\nI built one that actually solves a real problem.\n\nInstead of guessing what content works → ask your data directly → get answers that actually convert.\n\nJust shipped this to SuperX.\n\nThe difference is night and day.",
        },
      ];

      const aiMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content: "Here are 3 more angles for your content:",
        isAI: true,
        type: "angle_selection",
        angles: generateMoreAngles(),
      };

      setMessages((prev) => [...prev, aiMessage]);
      setIsLoading(false);
      setTimeout(() => saveCurrentChatToHistory(), 100);
    }, 800);
  };

  const handleExpandTweet = (messageId: string) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId ? { ...msg, expanded: !msg.expanded } : msg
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
          window.dispatchEvent(new CustomEvent("editorContentUpdated", {
            detail: { draftId: currentDraft.id }
          }));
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
          window.dispatchEvent(new CustomEvent("editorContentUpdated", {
            detail: { draftId: currentDraft.id }
          }));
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

  const handleSeeMoreSamples = (_messageId: string, angleLabel: string) => {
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

    // Generate more samples of the same angle
    setTimeout(() => {
      const generateMoreSamples = (angleLabel: string): TweetSample[] => {
        switch (angleLabel) {
          case "One-liner":
            return [
              {
                id: "4",
                content:
                  "SuperX now has AI chat that reads your growth data and tells you exactly what to post next. Game changer.",
              },
              {
                id: "5",
                content:
                  "Built an AI chat for SuperX that turns your analytics into actionable content advice. No more guesswork.",
              },
              {
                id: "6",
                content:
                  "Your growth data just got a voice. New AI chat in SuperX tells you what content actually works.",
              },
            ];
          case "Paragraph":
            return [
              {
                id: "4",
                content:
                  "Here's the thing about content creation—everyone's flying blind. You post, hope for the best, repeat. I just changed that game entirely with AI chat for SuperX that analyzes your data and tells you exactly what angles drive engagement.",
              },
              {
                id: "5",
                content:
                  "Most creators are stuck in a loop: create content → check analytics → wonder why it didn't work → repeat. I built something that breaks this cycle: AI chat that reads your performance data and gives you the insights you need before you create.",
              },
              {
                id: "6",
                content:
                  "The difference between successful creators and everyone else? They know what works before they post it. That's why I built AI chat for SuperX—it gives you the same advantage by reading your data and telling you exactly what your audience wants.",
              },
            ];
          case "Question":
            return [
              {
                id: "4",
                content:
                  'What if your analytics could talk?\n\nNot just show you charts and numbers, but actually tell you:\n\n"Post this type of content"\n"Use this angle"\n"Your audience loves when you..."\n\nThat\'s what I just built for SuperX.\n\nAI chat that makes your data useful.',
              },
              {
                id: "5",
                content:
                  "Remember when you had to guess what content would work?\n\nThose days are over.\n\nNew AI chat in SuperX reads your growth patterns and tells you:\n\n→ What topics perform best\n→ Which angles get engagement\n→ When your audience is most active\n\nWhy guess when you can know?",
              },
              {
                id: "6",
                content:
                  'Ever wonder what your top-performing posts have in common?\n\nI built AI chat for SuperX that figures it out for you.\n\nAsk: "What makes my best content work?"\n\nGet specific, actionable answers based on your actual data.\n\nNo more content roulette.',
              },
            ];
          default:
            return [
              {
                id: "4",
                content: `More ${angleLabel} sample 1`,
              },
              {
                id: "5",
                content: `More ${angleLabel} sample 2`,
              },
              {
                id: "6",
                content: `More ${angleLabel} sample 3`,
              },
            ];
        }
      };

      const aiMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content: `Here are 3 more samples of the ${angleLabel} angle:`,
        isAI: true,
        type: "angle_samples",
        samples: generateMoreSamples(angleLabel),
        selectedAngleLabel: angleLabel,
      };

      setMessages((prev) => [...prev, aiMessage]);
      setIsLoading(false);
      setTimeout(() => saveCurrentChatToHistory(), 100);
    }, 800);
  };

  const handleCheckoutAnotherAngle = () => {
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

    setTimeout(() => {
      const generateAngles = (): AngleOption[] => [
        {
          id: "1",
          label: "One-liner",
          preview:
            "I just wired in an AI chat mode to SuperX and it's basically like having a growth whisperer in your pocket now",
          fullContent:
            "I just wired in an AI chat mode to SuperX and it's basically like having a growth whisperer in your pocket now",
        },
        {
          id: "2",
          label: "Paragraph",
          preview:
            "Building SuperX out loud means adding things that actually move the needle—today that's the new AI chat...",
          fullContent:
            "Building SuperX out loud means adding things that actually move the needle—today that's the new AI chat mode that reads your growth and spits back what works",
        },
        {
          id: "3",
          label: "Question",
          preview:
            "What if you could just ask your growth data what your followers want and get an answer right away?...",
          fullContent:
            "What if you could just ask your growth data what your followers want, and it actually told you?\n\nThat's the AI chat mode I just dropped into SuperX.\n\nWhy keep guessing what works when you can just...ask?\n\nSeriously, it's wild.\n\nTry it and see what your own data says.",
        },
      ];

      const aiMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content: "Here are the main content angles to choose from:",
        isAI: true,
        type: "angle_selection",
        angles: generateAngles(),
      };

      setMessages((prev) => [...prev, aiMessage]);
      setIsLoading(false);
      setTimeout(() => saveCurrentChatToHistory(), 100);
    }, 800);
  };

  const saveCurrentChatToHistory = () => {
    if (messages.length > 0) {
      const firstUserMessage = messages.find((m) => !m.isAI);
      const title = firstUserMessage
        ? firstUserMessage.content.slice(0, 50) +
          (firstUserMessage.content.length > 50 ? "..." : "")
        : "New Chat";

      setChatHistory((prev) => {
        if (currentChatId) {
          // Update existing chat
          return prev.map((chat) =>
            chat.id === currentChatId
              ? {
                  ...chat,
                  title,
                  lastEdited: new Date(),
                  messages: [...messages],
                }
              : chat
          );
        } else {
          // Create new chat
          const newChatId = Date.now().toString();
          setCurrentChatId(newChatId);
          const chatToSave = {
            id: newChatId,
            title,
            lastEdited: new Date(),
            messages: [...messages],
          };
          return [chatToSave, ...prev.slice(0, 9)]; // Keep only last 10 chats
        }
      });
    }
  };

  const startNewChat = () => {
    saveCurrentChatToHistory();
    setMessages([]);
    setAttachments([]);
    setMessage("");
    setCurrentChatId(null); // Reset current chat ID for new chat
    textareaRef.current?.focus();
    toast.success("Started new chat");
  };

  const loadChatFromHistory = (chatId: string) => {
    const chat = chatHistory.find((c) => c.id === chatId);
    if (chat) {
      saveCurrentChatToHistory(); // Save current before switching
      setMessages(chat.messages);
      setCurrentChatId(chatId); // Set the loaded chat as current
      setAttachments([]); // Clear attachments when loading different chat
      setMessage("");
      setShowHistory(false);
      textareaRef.current?.focus();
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
              AI Assistant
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
          Get help with content ideas, editing, and optimization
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

            {chatHistory.length === 0 ? (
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
            <p className="text-sm">Start a conversation with AI Assistant</p>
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
                      <p className="text-sm">{msg.content}</p>
                    </div>
                  )}

                  {msg.type === "angle_selection" && msg.angles && (
                    <div className="bg-muted text-foreground p-3 rounded-lg">
                      <p className="text-sm mb-4">{msg.content}</p>
                      <div className="space-y-3">
                        {msg.angles.map((angle) => (
                          <button
                            key={angle.id}
                            onClick={() => handleAngleSelection(msg.id, angle)}
                            className="w-full p-3 bg-background border border-border rounded-lg hover:border-blue-500 hover:bg-blue-500/5 transition-all text-left group/angle"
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
                                    <Bot size={12} className="text-white" />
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
                                {angle.label}
                              </div>
                            </div>
                            <p className="text-sm text-foreground">
                              {angle.preview}
                            </p>
                          </button>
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
                                <Bot size={12} className="text-white" />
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
                            ? msg.selectedAngle.fullContent
                            : msg.selectedAngle.preview}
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
                              handleUseTweet(
                                msg.selectedAngle?.fullContent || ""
                              )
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
                        <p className="text-sm mb-4">{msg.content}</p>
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
                                        <Bot size={12} className="text-white" />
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
                                  {sample.expanded
                                    ? sample.content
                                    : sample.content.length > 120
                                      ? sample.content.substring(0, 120) + "..."
                                      : sample.content}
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
                                  {sample.expanded
                                    ? "Show Preview"
                                    : "Show Full Tweet"}
                                </button>
                                <div className="flex items-start gap-2">
                                  <button
                                    onClick={() =>
                                      handleUseTweet(sample.content)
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
                        className="p-1 rounded-full hover:bg-black/10 text-white/70 hover:text-white opacity-0 group-hover:opacity-100 transition-all duration-200"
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
                  AI is thinking...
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
                  : "Ask AI for help with your content..."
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
