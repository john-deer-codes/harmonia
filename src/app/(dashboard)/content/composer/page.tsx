"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Send,
  Paperclip,
  ChevronDown,
  Sparkles,
  Zap,
  Crown,
  X,
  Plus,
  Edit3,
  GripVertical,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/utils/ts-merge";
import { useUserAccount } from "@/components/editor/context/account";
import { draftStorage } from "@/utils/localStorage";
import { draftSync } from "@/lib/sync/draftSync";
import { Content } from "@/types/drafts";
import { nanoid } from "nanoid";
import toast from "react-hot-toast";
import ThreadPreview from "@/components/editor/ThreadPreview";

type EngagementPotential = "high" | "medium" | "low";

interface TweetSuggestion {
  id: string;
  content: string[];
  engagement_potential: EngagementPotential;
  tone: string;
}

interface Attachment {
  id: string;
  content: string;
  wordCount: number;
  title: string;
}

interface ChatMessage {
  id: string;
  type: "user" | "assistant";
  content: string;
  attachments?: Attachment[];
  timestamp: Date;
  suggestions?: TweetSuggestion[];
  level?: string;
}

const SearchPage = () => {
  const router = useRouter();
  const {
    id,
    isLoading: userLoading,
    socialAccounts,
    currentTeamId,
    getCurrentDisplayName,
    getCurrentHandle,
    getCurrentSocialAccount,
    getCurrentTeam,
    socialAccountTeamMemberships,
  } = useUserAccount();
  const [input, setInput] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("Basic");
  const [showDropdown, setShowDropdown] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [currentTemplates, setCurrentTemplates] = useState<TweetSuggestion[]>(
    []
  );
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(
    null
  );
  const [leftPanelWidth, setLeftPanelWidth] = useState(40); // percentage
  const [isDragging, setIsDragging] = useState(false);
  const [previewThread, setPreviewThread] = useState<TweetSuggestion | null>(
    null
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const MAX_ATTACHMENTS = 5;

  // Get team-aware display info for the preview
  const currentSocialAccount = getCurrentSocialAccount?.();
  const currentTeam = getCurrentTeam?.();

  const getTeamOwnerSocialAccount = () => {
    if (
      !currentTeamId ||
      !socialAccountTeamMemberships ||
      currentTeamId === id
    ) {
      return currentSocialAccount;
    }

    for (const membership of socialAccountTeamMemberships) {
      const team = membership.teams.find((t) => t.id === currentTeamId);
      if (team && team.ownerSocialAccount) {
        return team.ownerSocialAccount;
      }
    }

    return currentSocialAccount;
  };

  const teamOwnerSocialAccount = getTeamOwnerSocialAccount();

  const displayName =
    teamOwnerSocialAccount?.displayName ||
    teamOwnerSocialAccount?.username ||
    "Your Name";
  const handle = teamOwnerSocialAccount?.username
    ? `@${teamOwnerSocialAccount.username}`
    : "@yourhandle";
  const profileImageUrl = teamOwnerSocialAccount?.profileImageUrl;

  const getVerificationStatus = () => {
    if (!teamOwnerSocialAccount?.metadata?.verified) {
      return { isVerified: false, verifiedType: null };
    }
    return {
      isVerified: true,
      verifiedType:
        teamOwnerSocialAccount.metadata.verifiedType ||
        teamOwnerSocialAccount.metadata.verified_type ||
        "blue",
    };
  };

  const { isVerified, verifiedType } = getVerificationStatus();

  const levels = [
    {
      name: "Basic",
      icon: Sparkles,
      color: "text-blue-400",
      description: "Simple tweets",
    },
    {
      name: "Pro",
      icon: Zap,
      color: "text-blue-500",
      description: "Engaging content",
    },
    {
      name: "Expert",
      icon: Crown,
      color: "text-blue-600",
      description: "Viral potential",
    },
  ];

  // Auto-scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isLoading]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Handle panel resizing
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging || !containerRef.current) return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const newLeftWidth =
        ((e.clientX - containerRect.left) / containerRect.width) * 100;

      // Constrain between 25% and 70% so the chat never goes below a quarter of the screen
      const constrainedWidth = Math.min(Math.max(newLeftWidth, 25), 70);
      setLeftPanelWidth(constrainedWidth);
    },
    [isDragging]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      return () => {
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const countWords = (text: string) => {
    return text
      .trim()
      .split(/\s+/)
      .filter((word) => word.length > 0).length;
  };

  const createAttachmentFromText = (content: string, fileName?: string) => {
    const wordCount = countWords(content);
    if (attachments.length < MAX_ATTACHMENTS) {
      const newAttachment: Attachment = {
        id: Date.now().toString(),
        content,
        wordCount,
        title: fileName
          ? `${fileName} (${wordCount} words)`
          : `Content (${wordCount} words)`,
      };
      setAttachments((prev) => [...prev, newAttachment]);
      return true;
    }
    return false;
  };

  const handleFileSelect = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (attachments.length + files.length > MAX_ATTACHMENTS) {
      toast.error(
        `Can only add ${MAX_ATTACHMENTS - attachments.length} more attachment(s). Maximum of ${MAX_ATTACHMENTS} total.`
      );
      return;
    }

    const allowedExtensions = [".txt", ".csv", ".md", ".json", ".log"];
    const validFiles: File[] = [];
    const invalidFiles: string[] = [];

    files.forEach((file) => {
      const fileName = file.name.toLowerCase();
      const isValidFile = allowedExtensions.some((ext) =>
        fileName.endsWith(ext)
      );

      if (!isValidFile) {
        invalidFiles.push(file.name);
      } else if (file.size > 1024 * 1024) {
        invalidFiles.push(`${file.name} (too large)`);
      } else {
        validFiles.push(file);
      }
    });

    if (invalidFiles.length > 0) {
      toast.error(
        `Invalid files:\n${invalidFiles.join("\n")}\n\nOnly text-based files under 1MB are allowed (txt, csv, md, json, log)`
      );
    }

    const newAttachments: Attachment[] = [];

    try {
      for (const file of validFiles) {
        const content = await file.text();
        const wordCount = countWords(content);

        newAttachments.push({
          id: `${Date.now()}-${Math.random()}`,
          content,
          wordCount,
          title: `${file.name} (${wordCount} words)`,
        });
      }

      setAttachments((prev) => [...prev, ...newAttachments]);

      if (newAttachments.length > 0) {
        console.log(`Successfully added ${newAttachments.length} file(s)`);
      }
    } catch (error) {
      toast.error("Error reading one or more files. Please try again.");
    }

    e.target.value = "";
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setInput(value);

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }

    const wordCount = countWords(value);
    if (wordCount > 150 && attachments.length < MAX_ATTACHMENTS) {
      createAttachmentFromText(value);
      setInput("");

      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pastedText = e.clipboardData.getData("text");
    const wordCount = countWords(pastedText);

    if (wordCount > 150 && attachments.length < MAX_ATTACHMENTS) {
      e.preventDefault();
      createAttachmentFromText(pastedText, "Pasted Content");
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((att) => att.id !== id));
  };

  const createThreadFromSuggestion = (suggestion: TweetSuggestion) => {
    const contentId = nanoid();
    const currentSocialAccount = getCurrentSocialAccount?.();
    const socialAccountId = currentSocialAccount?.id;

    if (!socialAccountId) {
      throw new Error(
        "No social account available. Please connect a social account first."
      );
    }

    const content = suggestion.content;

    const contentObj: Content = {
      id: contentId,
      socialAccountId,
      provider: "twitter",
      posts: content.map((text, idx) => ({
        id: `${contentId}-${idx}`,
        content: text.trim(),
        media: { mediaIds: [] },
        position: idx,
      })),
      status: "draft",
      tags: [suggestion.tone],
      teamId: currentTeamId || undefined,
      scheduledFor: undefined,
      requiresApproval: false,
      checklist: [],
      slotId: undefined,
      campaignId: undefined,
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    return contentObj;
  };

  const handleUseSuggestion = async (suggestion: TweetSuggestion) => {
    try {
      setIsSaving(true);
      const content = createThreadFromSuggestion(suggestion);

      await draftStorage.saveContent(content, true);
      await draftSync.triggerImmediateSync();

      router.push(`/content/editor/twitter?content=${content.id}`);
    } catch (error) {
      console.error("Failed to save suggestion:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Failed to save suggestion";
      toast.error(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAsDraft = async (suggestion: TweetSuggestion) => {
    try {
      setIsSaving(true);
      const content = createThreadFromSuggestion(suggestion);

      await draftStorage.saveContent(content, true);
      await draftSync.triggerImmediateSync();

      setDropdownOpen(null);
      toast.success("Suggestion saved as draft");
    } catch (error) {
      console.error("Failed to save suggestion:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Failed to save suggestion";
      toast.error(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  // Helper to map API suggestion to TweetSuggestion
  function mapApiSuggestionToTweetSuggestion(
    apiSuggestion: any,
    idx: number
  ): TweetSuggestion {
    return {
      id: apiSuggestion.id || `${Date.now()}-${idx}`,
      content: apiSuggestion.content,
      engagement_potential: apiSuggestion.potential as EngagementPotential,
      tone: apiSuggestion.tone,
    };
  }

  // Helper to get user context for API
  function getUserContext() {
    return {
      follower_count: teamOwnerSocialAccount?.metadata?.followers_count || 0,
      bio: teamOwnerSocialAccount?.metadata?.bio || "",
      subscription_tier:
        teamOwnerSocialAccount?.metadata?.subscriptionType ||
        teamOwnerSocialAccount?.metadata?.subscription_type ||
        "Basic",
      goals: undefined, // Optionally add goals if available
    };
  }

  // New function to call the backend API
  async function generateTweetSuggestionsApi(
    userInput: string,
    previousOutput?: any,
    followup?: boolean
  ): Promise<TweetSuggestion[]> {
    const user_context = getUserContext();
    let body: any = {
      user_input: userInput,
      user_context,
    };
    if (followup && previousOutput) {
      body.followup = true;
      body.previous_output = previousOutput;
      // Optionally add previous_conversation if you want to support it
    }
    const res = await fetch("/api/ai/generate-tweet-suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || "Failed to generate tweet suggestions");
    }
    const data = await res.json();
    // For first request: data.suggestions (array)
    // For followup: data.refined_suggestion (object)
    if (data.suggestions) {
      return data.suggestions.map(mapApiSuggestionToTweetSuggestion);
    } else if (data.refined_suggestion) {
      return [mapApiSuggestionToTweetSuggestion(data.refined_suggestion, 0)];
    } else {
      throw new Error("Unexpected API response");
    }
  }

  // Update handleSubmit to use the new API
  const handleSubmit = async () => {
    if (!input.trim() && attachments.length === 0) return;

    const userMessageId = nanoid();
    const userMessage: ChatMessage = {
      id: userMessageId,
      type: "user",
      content: input.trim() || "Generate engaging content",
      attachments: [...attachments],
      timestamp: new Date(),
      level: selectedLevel,
    };

    setChatHistory((prev) => [...prev, userMessage]);

    setInput("");
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    setIsLoading(true);

    try {
      // For now, always treat as first request (no followup)
      const suggestions = await generateTweetSuggestionsApi(
        userMessage.content
      );
      const assistantMessageId = nanoid();
      const assistantMessage: ChatMessage = {
        id: assistantMessageId,
        type: "assistant",
        content: `Generated ${suggestions.length} tweet suggestions using ${selectedLevel} mode`,
        timestamp: new Date(),
        suggestions,
        level: selectedLevel,
      };
      setChatHistory((prev) => [...prev, assistantMessage]);
      setCurrentTemplates(suggestions);
      setSelectedMessageId(assistantMessageId);
    } catch (error: any) {
      toast.error(error.message || "Failed to generate tweet suggestions");
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter") {
      if (e.shiftKey) {
        // Allow newline with Shift + Enter
        return;
      }

      // Prevent default newline and submit the message
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleShowTemplates = (
    messageId: string,
    suggestions: TweetSuggestion[]
  ) => {
    setCurrentTemplates(suggestions);
    setSelectedMessageId(messageId);
  };

  const handlePreviewThread = (suggestion: TweetSuggestion) => {
    setPreviewThread(suggestion);
  };

  const createContentFromSuggestion = (
    suggestion: TweetSuggestion
  ): Content => {
    const currentSocialAccount = getCurrentSocialAccount?.();
    const socialAccountId = currentSocialAccount?.id || "preview";

    return {
      id: suggestion.id,
      socialAccountId,
      provider: "twitter",
      posts: suggestion.content.map((text, idx) => ({
        id: `${suggestion.id}-${idx}`,
        content: text.trim(),
        media: { mediaIds: [] },
        position: idx,
      })),
      status: "draft",
      tags: [suggestion.tone],
      teamId: currentTeamId || undefined,
      scheduledFor: undefined,
      requiresApproval: false,
      checklist: [],
      slotId: undefined,
      campaignId: undefined,
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  };

  const getMediaUrl = async (id: string): Promise<string | null> => {
    // Mock implementation for preview
    return null;
  };

  const rightPanelWidth = 100 - leftPanelWidth;
  const usesSingleColumn = rightPanelWidth < 50; // Use single column when right panel is less than 50%

  const selectedLevelData = levels.find((l) => l.name === selectedLevel)!;

  // Close preview thread on Escape key
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPreviewThread(null);
      }
    };

    if (previewThread) {
      document.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [previewThread]);

  // Add state for refine UI
  const [refineInput, setRefineInput] = useState<{
    [suggestionId: string]: string;
  }>({});
  const [refiningId, setRefiningId] = useState<string | null>(null);

  // Handler for refine button click
  const handleRefineClick = (suggestionId: string) => {
    setRefineInput((prev) => ({ ...prev, [suggestionId]: "" }));
    setRefiningId(suggestionId);
  };

  // Handler for refine input change
  const handleRefineInputChange = (suggestionId: string, value: string) => {
    setRefineInput((prev) => ({ ...prev, [suggestionId]: value }));
  };

  // Handler for refine submit
  const handleRefineSubmit = async (suggestion: TweetSuggestion) => {
    const feedback = refineInput[suggestion.id]?.trim();
    if (!feedback) return;
    setIsLoading(true);
    setRefiningId(suggestion.id);
    try {
      // Call as followup
      const refined = await generateTweetSuggestionsApi(
        feedback,
        {
          tone: suggestion.tone,
          potential: suggestion.engagement_potential,
          content: suggestion.content,
        },
        true
      );
      // Add to chat history as new assistant message
      const assistantMessageId = nanoid();
      const assistantMessage: ChatMessage = {
        id: assistantMessageId,
        type: "assistant",
        content: `Refined suggestion: ${feedback}`,
        timestamp: new Date(),
        suggestions: refined,
        level: selectedLevel,
      };
      setChatHistory((prev) => [...prev, assistantMessage]);
      setCurrentTemplates(refined);
      setSelectedMessageId(assistantMessageId);
      setRefineInput((prev) => ({ ...prev, [suggestion.id]: "" }));
      setRefiningId(null);
    } catch (error: any) {
      toast.error(error.message || "Failed to refine suggestion");
      setRefiningId(null);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <div ref={containerRef} className="flex h-screen relative">
        {/* Left Panel - Chat Interface */}
        <div
          className="border-r border-neutral-800 flex flex-col transition-all duration-200"
          style={{ width: `${leftPanelWidth}%` }}
        >
          {/* Chat Header */}
          <div className="border-b border-neutral-800 p-4">
            <div className="flex items-center gap-2">
              <span className="text-xl">✨</span>
              <h1 className="text-lg font-semibold text-neutral-300">
                Tweet Composer
              </h1>
            </div>
          </div>

          {/* Chat Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {chatHistory.length === 0 && !isLoading && (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-neutral-400">
                  <div className="text-4xl mb-4">💭</div>
                  <p className="mb-2">Start a conversation</p>
                  <p className="text-sm">
                    Ask me to generate some tweets for you!
                  </p>
                </div>
              </div>
            )}

            {chatHistory.map((message) => (
              <div key={message.id} className="space-y-3">
                {message.type === "user" ? (
                  <div className="flex justify-end">
                    <div className="bg-blue-500 rounded-2xl rounded-br-sm px-4 py-3 max-w-[80%]">
                      <p className="text-white whitespace-pre-line">
                        {message.content}
                      </p>
                      {message.attachments &&
                        message.attachments.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {message.attachments.map((att) => (
                              <div
                                key={att.id}
                                className="text-xs text-blue-100 bg-blue-600/30 rounded px-2 py-1"
                              >
                                📎 {att.title}
                              </div>
                            ))}
                          </div>
                        )}
                      <div className="text-xs text-blue-100 mt-1 opacity-70">
                        {message.level} mode
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-start">
                    <div className="bg-neutral-800 rounded-2xl rounded-bl-sm px-4 py-3 max-w-[80%]">
                      <p className="text-neutral-300 whitespace-pre-line">
                        {message.content}
                      </p>
                      {message.suggestions &&
                        message.suggestions.length > 0 && (
                          <button
                            onClick={() =>
                              handleShowTemplates(
                                message.id,
                                message.suggestions!
                              )
                            }
                            className={`mt-3 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                              selectedMessageId === message.id
                                ? "bg-blue-500 text-white"
                                : "bg-neutral-700 text-neutral-300 hover:bg-neutral-600"
                            }`}
                          >
                            {selectedMessageId === message.id
                              ? "Showing"
                              : "View"}{" "}
                            {message.suggestions.length} templates
                          </button>
                        )}
                      <div className="text-xs text-neutral-500 mt-1">
                        {message.timestamp.toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Loading Message */}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-neutral-800 rounded-2xl rounded-bl-sm px-4 py-3">
                  <div className="flex items-center gap-2 text-neutral-300">
                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                    Generating suggestions...
                  </div>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Input Area */}
          <div className="border-t border-neutral-800 p-4">
            <div className="bg-neutral-900 rounded-2xl p-4 border border-neutral-800">
              {/* Attachments Display */}
              {attachments.length > 0 && (
                <div className="mb-4 space-y-3">
                  {attachments.map((attachment) => (
                    <div
                      key={attachment.id}
                      className="bg-black rounded-xl p-4 border border-neutral-700 relative"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Paperclip className="w-4 h-4 text-neutral-400" />
                          <span className="text-sm font-medium text-neutral-300">
                            {attachment.title}
                          </span>
                        </div>
                        <button
                          onClick={() => removeAttachment(attachment.id)}
                          className="text-neutral-400 hover:text-white transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="text-xs text-neutral-500 bg-neutral-800 rounded p-2 max-h-20 overflow-y-auto">
                        {attachment.content.slice(0, 200)}
                        {attachment.content.length > 200 && "..."}
                      </div>
                    </div>
                  ))}

                  {attachments.length >= MAX_ATTACHMENTS && (
                    <div className="text-xs text-neutral-400 bg-neutral-800 rounded p-2 border border-neutral-700">
                      Maximum of {MAX_ATTACHMENTS} attachments reached
                    </div>
                  )}
                </div>
              )}

              {/* Text Input */}
              <div className="relative">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={handleInputChange}
                  onPaste={handlePaste}
                  onKeyDown={handleKeyPress}
                  placeholder="What would you like to tweet about?"
                  className="w-full bg-transparent text-white placeholder-neutral-400 border-none outline-none resize-none min-h-[60px] text-lg"
                  style={{ maxHeight: "150px" }}
                />
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-neutral-700">
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleFileSelect}
                    disabled={attachments.length >= MAX_ATTACHMENTS}
                    className="flex items-center justify-center w-9 h-9 bg-neutral-800 border border-neutral-700 rounded-full hover:bg-neutral-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    title="Add files"
                  >
                    <Plus className="w-4 h-4 text-neutral-400" />
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.csv,.md,.json,.log"
                    onChange={handleFileChange}
                    className="hidden"
                    multiple
                  />

                  <div className="relative" ref={dropdownRef}>
                    <button
                      onClick={() => setShowDropdown(!showDropdown)}
                      className="flex items-center gap-2 px-4 py-2 bg-neutral-800 border border-neutral-700 rounded-full hover:bg-neutral-700 transition-colors"
                    >
                      <selectedLevelData.icon
                        className={`w-4 h-4 ${selectedLevelData.color}`}
                      />
                      <span className="text-sm font-medium text-neutral-300">
                        {selectedLevel}
                      </span>
                      <ChevronDown className="w-4 h-4 text-neutral-400" />
                    </button>

                    {showDropdown && (
                      <div className="absolute bottom-full mb-2 left-0 bg-neutral-900 border border-neutral-700 rounded-xl shadow-xl z-10 min-w-[200px] overflow-hidden">
                        {levels.map((level) => (
                          <button
                            key={level.name}
                            onClick={() => {
                              setSelectedLevel(level.name);
                              setShowDropdown(false);
                            }}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-neutral-800 transition-colors"
                          >
                            <level.icon className={`w-4 h-4 ${level.color}`} />
                            <div className="text-left">
                              <div className="font-medium text-white">
                                {level.name}
                              </div>
                              <div className="text-xs text-neutral-400">
                                {level.description}
                              </div>
                            </div>
                            {selectedLevel === level.name && (
                              <div className="ml-auto w-2 h-2 bg-blue-500 rounded-full" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={handleSubmit}
                  disabled={
                    (!input.trim() && attachments.length === 0) || isLoading
                  }
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-500 hover:bg-blue-600 disabled:bg-neutral-600 disabled:cursor-not-allowed rounded-full transition-all font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-70"
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Draggable Divider */}
        <div
          className={`w-1 bg-neutral-700 hover:bg-blue-500 cursor-col-resize transition-colors relative ${
            isDragging ? "bg-blue-500" : ""
          }`}
          onMouseDown={handleMouseDown}
        >
          <div className="absolute inset-y-0 -left-1 -right-1 flex items-center justify-center">
            <GripVertical className="w-3 h-3 text-neutral-500" />
          </div>
        </div>

        {/* Right Panel - Templates Display */}
        <div
          className="flex flex-col transition-all duration-200"
          style={{ width: `${rightPanelWidth}%` }}
        >
          {/* Templates Header */}
          <div className="border-b border-neutral-800 p-4">
            <h2 className="text-lg font-semibold text-white">
              {currentTemplates.length > 0
                ? `Tweet Templates (${currentTemplates.length})`
                : "Templates"}
            </h2>
            {selectedMessageId && currentTemplates.length > 0 && (
              <p className="text-sm text-neutral-400 mt-1">
                Generated templates ready to use
              </p>
            )}
          </div>

          {/* Templates Content */}
          <div className="flex-1 overflow-y-auto p-4">
            {currentTemplates.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-neutral-400">
                  <div className="text-4xl mb-4">📝</div>
                  <p className="mb-2">No templates to show</p>
                  <p className="text-sm">
                    Generate some tweets to see templates here
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div
                  className={`gap-6 space-y-6 ${
                    usesSingleColumn
                      ? "columns-1 px-4"
                      : "columns-1 xl:columns-2"
                  }`}
                >
                  {currentTemplates.map((suggestion) => (
                    <div
                      key={suggestion.id}
                      className="break-inside-avoid relative overflow-hidden bg-gradient-to-br from-neutral-900 via-neutral-900 to-neutral-800 rounded-2xl p-6 border border-neutral-800 hover:border-blue-500/50 transition-all duration-300 hover:shadow-xl hover:shadow-blue-500/10 group"
                    >
                      {/* Header */}
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">
                            {suggestion.content.length > 1 ? "🧵" : "💭"}
                          </span>
                          <span className="text-sm font-medium text-neutral-300 capitalize">
                            {suggestion.content.length > 1 ? "Thread" : "Tweet"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-medium border ${
                              suggestion.engagement_potential === "high"
                                ? "bg-green-500/20 text-green-400 border-green-500/30"
                                : suggestion.engagement_potential === "medium"
                                  ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
                                  : "bg-neutral-500/20 text-neutral-400 border-neutral-500/30"
                            }`}
                          >
                            {suggestion.engagement_potential} engagement
                          </span>
                        </div>
                      </div>

                      {/* Content Preview */}
                      <div className="bg-black/50 rounded-xl p-4 mb-4 border border-neutral-700">
                        <div className="mb-3 flex items-center gap-3">
                          {profileImageUrl ? (
                            <img
                              src={profileImageUrl}
                              alt={displayName}
                              className="w-8 h-8 rounded-full object-cover flex-shrink-0 ring-2 ring-neutral-700"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-gray-800/50 border-2 border-gray-700 flex items-center justify-center flex-shrink-0">
                              <span className="text-xs text-gray-600">
                                {displayName
                                  ? displayName.charAt(0).toUpperCase()
                                  : "?"}
                              </span>
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1">
                              <p className="text-sm font-medium text-white truncate">
                                {userLoading ? "Loading..." : displayName}
                              </p>
                              {isVerified && (
                                <svg
                                  width="14"
                                  height="14"
                                  viewBox="0 0 24 24"
                                  fill={
                                    verifiedType === "blue"
                                      ? "#1DA1F2"
                                      : verifiedType === "business"
                                        ? "#F5B014"
                                        : verifiedType === "government"
                                          ? "#7856FF"
                                          : "#1DA1F2"
                                  }
                                  stroke="none"
                                  className="flex-shrink-0"
                                >
                                  <path d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484zm-6.616-3.334l-4.334 6.5c-.145.217-.382.334-.625.334-.143 0-.288-.04-.416-.126l-.115-.094-2.415-2.415c-.293-.293-.293-.768 0-1.06s.768-.294 1.06 0l1.77 1.767 3.825-5.74c.23-.345.696-.436 1.04-.207.346.23.44.696.21 1.04z" />
                                </svg>
                              )}
                            </div>
                            <p className="text-xs text-neutral-400 truncate">
                              {userLoading ? "Loading..." : handle}
                            </p>
                          </div>
                        </div>
                        <div>
                          <p className="text-neutral-300 whitespace-pre-line">
                            {suggestion.content[0]}
                          </p>
                          {suggestion.content.length > 1 && (
                            <button
                              onClick={() => handlePreviewThread(suggestion)}
                              className="mt-3 flex items-center gap-2 text-neutral-400 text-sm hover:text-blue-400 transition-colors cursor-pointer group"
                            >
                              <div className="flex gap-1">
                                <div className="w-1.5 h-1.5 bg-neutral-500 rounded-full group-hover:bg-blue-400 transition-colors"></div>
                                <div className="w-1.5 h-1.5 bg-neutral-500 rounded-full group-hover:bg-blue-400 transition-colors"></div>
                                <div className="w-1.5 h-1.5 bg-neutral-500 rounded-full group-hover:bg-blue-400 transition-colors"></div>
                              </div>
                              <span className="group-hover:underline">
                                Click to view all {suggestion.content.length}{" "}
                                tweet
                                {suggestion.content.length > 2 ? "s" : ""}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Footer */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-xs font-medium border border-blue-500/30">
                            {suggestion.tone}
                          </span>
                        </div>

                        <div className="relative flex shrink-0">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleUseSuggestion(suggestion);
                            }}
                            className={cn(
                              "inline-flex items-center gap-2 rounded-l-full bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-blue-600 hover:shadow-lg hover:shadow-blue-500/25 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black",
                              isSaving && "opacity-50 cursor-not-allowed"
                            )}
                          >
                            <Edit3 className="h-4 w-4" />
                            {isSaving
                              ? "Saving..."
                              : `Use ${suggestion.content.length > 1 ? "Thread" : "Tweet"}`}
                          </button>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDropdownOpen(
                                dropdownOpen === suggestion.id
                                  ? null
                                  : suggestion.id
                              );
                            }}
                            className={cn(
                              "inline-flex items-center rounded-r-full border-l border-blue-600 bg-blue-500 px-2 py-2 text-sm font-medium text-white transition-all hover:bg-blue-600 hover:shadow-lg hover:shadow-blue-500/25 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black",
                              isSaving && "opacity-50 cursor-not-allowed"
                            )}
                          >
                            <ChevronDown
                              className={cn(
                                "h-4 w-4 transition-transform duration-200",
                                dropdownOpen === suggestion.id
                                  ? "rotate-180"
                                  : ""
                              )}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Dropdown Menu */}
                      <div
                        className={cn(
                          "border-t border-neutral-800 transition-all duration-200 ease-in-out",
                          dropdownOpen === suggestion.id
                            ? "opacity-100"
                            : "opacity-0 hidden"
                        )}
                      >
                        <div className="p-2 flex justify-end">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleSaveAsDraft(suggestion);
                            }}
                            className={cn(
                              "flex items-center rounded-lg px-4 py-2 text-sm text-neutral-300 hover:bg-neutral-800 transition-colors cursor-pointer",
                              isSaving && "opacity-50 cursor-not-allowed"
                            )}
                          >
                            {isSaving ? "Saving..." : "Save as Draft"}
                          </button>
                        </div>
                      </div>

                      {/* Refine UI */}
                      <div className="mt-4">
                        {refiningId === suggestion.id ? (
                          <div className="flex gap-2 items-center">
                            <input
                              type="text"
                              className="flex-1 rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="How should I improve this? (e.g. Make it funnier)"
                              value={refineInput[suggestion.id] || ""}
                              onChange={(e) =>
                                handleRefineInputChange(
                                  suggestion.id,
                                  e.target.value
                                )
                              }
                              disabled={isLoading}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleRefineSubmit(suggestion);
                                }
                              }}
                            />
                            <button
                              className="px-4 py-2 rounded-lg bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-50"
                              onClick={() => handleRefineSubmit(suggestion)}
                              disabled={
                                isLoading || !refineInput[suggestion.id]?.trim()
                              }
                            >
                              {isLoading && refiningId === suggestion.id
                                ? "Refining..."
                                : "Send"}
                            </button>
                            <button
                              className="ml-2 text-neutral-400 hover:text-white"
                              onClick={() => setRefiningId(null)}
                              disabled={isLoading}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            className="text-xs text-blue-400 hover:underline mt-2"
                            onClick={() => handleRefineClick(suggestion.id)}
                            disabled={isLoading}
                          >
                            Refine this suggestion
                          </button>
                        )}
                      </div>

                      <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 pointer-events-none" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Thread Preview Modal */}
        {previewThread && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
            <div className="relative max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden">
              <ThreadPreview
                content={createContentFromSuggestion(previewThread)}
                status="draft"
                onClose={() => setPreviewThread(null)}
                getMediaUrl={getMediaUrl}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchPage;
