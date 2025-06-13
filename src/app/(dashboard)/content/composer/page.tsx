"use client";

import React, { useState, useRef, useEffect } from "react";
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
} from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/utils/ts-merge";
import { useUserAccount } from "@/components/editor/context/account";
import { useTeam } from "@/components/editor/context/TeamContext";
import { draftStorage } from "@/utils/localStorage";
import { draftSync } from "@/lib/sync/draftSync";
import { Thread, Tweet } from "@/types/drafts";
import { nanoid } from "nanoid";
import toast from "react-hot-toast";

type EngagementPotential = "high" | "medium" | "low";

interface TweetSuggestion {
  id: string;
  content: string;
  type: "tweet" | "thread";
  engagement_potential: EngagementPotential;
  tone: string;
}

interface Attachment {
  id: string;
  content: string;
  wordCount: number;
  title: string;
}

const SearchPage = () => {
  const router = useRouter();
  const { name, handle, getAvatar, isLoading: userLoading } = useUserAccount();
  const { selectedTeamId } = useTeam();
  const [input, setInput] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("Basic");
  const [showDropdown, setShowDropdown] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [tweetSuggestions, setTweetSuggestions] = useState<TweetSuggestion[]>(
    []
  );
  const [showResults, setShowResults] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const MAX_ATTACHMENTS = 5;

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

    // Check if adding these files would exceed the limit
    if (attachments.length + files.length > MAX_ATTACHMENTS) {
      alert(
        `Can only add ${MAX_ATTACHMENTS - attachments.length} more attachment(s). Maximum of ${MAX_ATTACHMENTS} total.`
      );
      return;
    }

    const allowedExtensions = [".txt", ".csv", ".md", ".json", ".log"];
    const validFiles: File[] = [];
    const invalidFiles: string[] = [];

    // Validate all files first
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

    // Show errors for invalid files
    if (invalidFiles.length > 0) {
      alert(
        `Invalid files:\n${invalidFiles.join("\n")}\n\nOnly text-based files under 1MB are allowed (txt, csv, md, json, log)`
      );
    }

    // Process valid files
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

      // Add all valid attachments at once
      setAttachments((prev) => [...prev, ...newAttachments]);

      if (newAttachments.length > 0) {
        console.log(`Successfully added ${newAttachments.length} file(s)`);
      }
    } catch (error) {
      alert("Error reading one or more files. Please try again.");
    }

    // Reset file input
    e.target.value = "";
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setInput(value);

    // Auto-resize textarea
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }

    // Check if content should become attachment
    const wordCount = countWords(value);
    if (wordCount > 150 && attachments.length < MAX_ATTACHMENTS) {
      createAttachmentFromText(value);
      setInput(""); // Clear input after creating attachment

      // Reset textarea height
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
    const threadId = nanoid();
    const isThread = suggestion.type === "thread";

    // For threads, split content by newlines to create multiple tweets
    const content = isThread
      ? suggestion.content.split("\n\n").filter((part) => part.trim())
      : [suggestion.content];

    // Convert to Thread and Tweet format
    const thread: Thread = {
      id: threadId,
      userId: "", // Will be set by storage
      tweetIds: content.map((_, idx) => `${threadId}-${idx}`),
      createdAt: new Date(),
      status: "draft",
      tags: [{ id: suggestion.tone, name: suggestion.tone }],
      teamId: selectedTeamId || undefined,
    };

    const tweets: Tweet[] = content.map((text, idx) => ({
      id: `${threadId}-${idx}`,
      content: text.trim(),
      createdAt: new Date(),
      threadId,
      position: idx,
    }));

    return { thread, tweets };
  };

  const handleUseSuggestion = async (suggestion: TweetSuggestion) => {
    try {
      setIsSaving(true);
      const { thread, tweets } = createThreadFromSuggestion(suggestion);

      // Debug logging
      console.log(
        "Using suggestion with teamId:",
        thread.teamId,
        "selectedTeamId:",
        selectedTeamId
      );

      // Save to local storage and trigger immediate sync
      await draftStorage.saveThread(thread, tweets, true);
      await draftSync.triggerImmediateSync();

      // Navigate to compose page with the thread ID
      router.push(`/content/compose/twitter?content=${thread.id}`);
    } catch (error) {
      console.error("Failed to save suggestion:", error);
      toast.error("Failed to save suggestion");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAsDraft = async (suggestion: TweetSuggestion) => {
    try {
      setIsSaving(true);
      const { thread, tweets } = createThreadFromSuggestion(suggestion);

      // Debug logging
      console.log(
        "Saving suggestion as draft with teamId:",
        thread.teamId,
        "selectedTeamId:",
        selectedTeamId
      );

      // Save to local storage and trigger immediate sync
      await draftStorage.saveThread(thread, tweets, true);
      await draftSync.triggerImmediateSync();

      // Close dropdown and show success message
      setDropdownOpen(null);
      toast.success("Suggestion saved as draft");
    } catch (error) {
      console.error("Failed to save suggestion:", error);
      toast.error("Failed to save suggestion");
    } finally {
      setIsSaving(false);
    }
  };

  const generateTweetSuggestions = (
    prompt: string,
    contexts: string[],
    level: string
  ): TweetSuggestion[] => {
    // Mock suggestions based on level and content
    const baseSuggestions = [
      {
        id: "1",
        content: `${prompt.slice(0, 100)}... What do you think? 🤔`,
        type: "tweet" as const,
        engagement_potential: "medium" as EngagementPotential,
        tone: "conversational",
      },
      {
        id: "2",
        content: `🧵 Thread about ${prompt.toLowerCase()}\n\n1/ Let me break this down for you...\n\n2/ The key insight is...\n\n3/ Here's what this means for you 👇`,
        type: "thread" as const,
        engagement_potential: "high" as EngagementPotential,
        tone: "educational",
      },
      {
        id: "3",
        content: `Hot take: ${prompt}\n\nAm I wrong? 🔥`,
        type: "tweet" as const,
        engagement_potential:
          level === "Expert" ? "high" : ("medium" as EngagementPotential),
        tone: "provocative",
      },
    ];

    if (level === "Pro" || level === "Expert") {
      baseSuggestions.push({
        id: "4",
        content: `💡 ${prompt}\n\nThis reminded me of [personal story]. Sometimes the best insights come from unexpected places.\n\nWhat's taught you something recently?`,
        type: "tweet" as const,
        engagement_potential: "high" as EngagementPotential,
        tone: "storytelling",
      });
    }

    if (level === "Expert") {
      baseSuggestions.push({
        id: "5",
        content: `🚨 UNPOPULAR OPINION:\n\n${prompt}\n\nI said what I said. Fight me in the comments 👇`,
        type: "tweet" as const,
        engagement_potential: "high",
        tone: "controversial",
      });
    }

    return baseSuggestions;
  };

  const handleSubmit = async () => {
    if (!input.trim() && attachments.length === 0) return;

    setIsLoading(true);
    setShowResults(false);

    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1200));

    const prompt = input.trim() || "Generate engaging content";
    const contexts = attachments.map((att) => att.content);
    const suggestions = generateTweetSuggestions(
      prompt,
      contexts,
      selectedLevel
    );

    setTweetSuggestions(suggestions);
    setIsLoading(false);
    setShowResults(true);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      handleSubmit();
    }
  };

  const selectedLevelData = levels.find((l) => l.name === selectedLevel)!;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <div className="flex-1 flex flex-col justify-end max-w-4xl mx-auto w-full px-4">
        {/* Header - only show when there are results */}
        {showResults && (
          <div className="text-center mb-8 pt-8">
            <div className="flex items-center justify-center gap-2 mb-4">
              <span className="text-2xl">✨</span>
              <h1 className="text-2xl font-bold text-neutral-300">
                Hey there, let's create some tweets
              </h1>
            </div>
          </div>
        )}

        {/* Initial centered header when no results */}
        {!showResults && !isLoading && (
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-2 mb-4">
              <span className="text-2xl">✨</span>
              <h1 className="text-2xl font-bold text-neutral-300">
                Hey there, let's create some tweets
              </h1>
            </div>
          </div>
        )}

        {/* Main Input Area */}
        <div className="bg-neutral-900 rounded-2xl p-6 mb-8 border border-neutral-800">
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

              {/* Attachment limit warning */}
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
              className="w-full bg-transparent text-white placeholder-neutral-400 border-none outline-none resize-none min-h-[100px] text-lg"
              style={{ maxHeight: "300px" }}
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-neutral-700">
            {/* Left side - File upload and Level Selector */}
            <div className="flex items-center gap-3">
              {/* File Upload Button */}
              <button
                onClick={handleFileSelect}
                disabled={attachments.length >= MAX_ATTACHMENTS}
                className="flex items-center justify-center w-9 h-9 bg-neutral-800 border border-neutral-700 rounded-full hover:bg-neutral-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                title="Add files (txt, csv, md, json, log)"
              >
                <Plus className="w-4 h-4 text-neutral-400" />
              </button>

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,.md,.json,.log"
                onChange={handleFileChange}
                className="hidden"
                multiple
              />

              {/* Level Selector */}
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

            {/* Send Button */}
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

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-4">
            <div className="text-center text-neutral-400 mb-6">
              <div className="inline-flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                Generating tweet suggestions...
              </div>
            </div>
            {/* Loading Shimmer Cards */}
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-neutral-900 rounded-2xl p-6 border border-neutral-800 animate-pulse"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-6 h-6 bg-neutral-700 rounded" />
                  <div className="w-32 h-4 bg-neutral-700 rounded" />
                </div>
                <div className="space-y-2">
                  <div className="w-full h-4 bg-neutral-700 rounded" />
                  <div className="w-3/4 h-4 bg-neutral-700 rounded" />
                  <div className="w-1/2 h-4 bg-neutral-700 rounded" />
                </div>
                <div className="flex items-center justify-between mt-4">
                  <div className="flex gap-2">
                    <div className="w-16 h-6 bg-neutral-700 rounded-full" />
                    <div className="w-20 h-6 bg-neutral-700 rounded-full" />
                  </div>
                  <div className="w-16 h-8 bg-neutral-700 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Results */}
        {showResults && !isLoading && tweetSuggestions.length > 0 && (
          <div className="space-y-6 pb-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-semibold text-white mb-2">
                Tweet Suggestions
              </h2>
              <p className="text-neutral-400">
                Generated {tweetSuggestions.length} suggestions using{" "}
                {selectedLevel} mode
              </p>
            </div>

            {/* Masonry Grid - Two columns with interlocking blocks */}
            <div className="columns-1 md:columns-2 gap-6 space-y-6">
              {tweetSuggestions.map((suggestion) => (
                <div
                  key={suggestion.id}
                  className="break-inside-avoid relative overflow-hidden bg-gradient-to-br from-neutral-900 via-neutral-900 to-neutral-800 rounded-2xl p-6 border border-neutral-800 hover:border-blue-500/50 transition-all duration-300 hover:shadow-xl hover:shadow-blue-500/10 group"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">
                        {suggestion.type === "thread" ? "🧵" : "💭"}
                      </span>
                      <span className="text-sm font-medium text-neutral-300 capitalize">
                        {suggestion.type}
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
                      {getAvatar()}
                      <div>
                        <p className="text-sm font-medium text-white">{name}</p>
                        <p className="text-xs text-neutral-400">{handle}</p>
                      </div>
                    </div>
                    <p className="text-neutral-300 whitespace-pre-line">
                      {suggestion.content}
                    </p>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-xs font-medium border border-blue-500/30">
                        {suggestion.tone}
                      </span>
                    </div>

                    {/* Split Button */}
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
                          : `Use ${suggestion.type === "thread" ? "Thread" : "Tweet"}`}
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
                            dropdownOpen === suggestion.id ? "rotate-180" : ""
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

                  {/* Gradient overlay on hover */}
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 pointer-events-none" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="py-8 flex items-center justify-center gap-6 text-sm text-neutral-400">
          <button className="flex items-center gap-2 hover:text-white transition-colors">
            <span>📝</span> Write
          </button>
          <button className="flex items-center gap-2 hover:text-white transition-colors">
            <span>🎓</span> Learn
          </button>
          <button className="flex items-center gap-2 hover:text-white transition-colors">
            <span>💻</span> Code
          </button>
          <button className="flex items-center gap-2 hover:text-white transition-colors">
            <span>🎯</span> Life stuff
          </button>
        </div>
      </div>
    </div>
  );
};

export default SearchPage;
