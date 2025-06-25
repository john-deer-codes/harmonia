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
import { draftStorage } from "@/utils/localStorage";
import { draftSync } from "@/lib/sync/draftSync";
import { Content } from "@/types/drafts";
import { nanoid } from "nanoid";
import toast from "react-hot-toast";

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

  // Get team-aware display info for the preview - using team owner's details when team is selected
  const currentSocialAccount = getCurrentSocialAccount?.();
  const currentTeam = getCurrentTeam?.();

  // Helper to get team owner's social account from socialAccountTeamMemberships
  const getTeamOwnerSocialAccount = () => {
    if (
      !currentTeamId ||
      !socialAccountTeamMemberships ||
      currentTeamId === id
    ) {
      return currentSocialAccount; // Personal team or no team selected
    }

    // Find the team in socialAccountTeamMemberships to get the owner's social account
    for (const membership of socialAccountTeamMemberships) {
      const team = membership.teams.find((t) => t.id === currentTeamId);
      if (team && team.ownerSocialAccount) {
        return team.ownerSocialAccount;
      }
    }

    return currentSocialAccount; // Fallback to current social account
  };

  const teamOwnerSocialAccount = getTeamOwnerSocialAccount();

  // Display logic: Use team owner's social account details when team is selected
  const displayName =
    teamOwnerSocialAccount?.displayName ||
    teamOwnerSocialAccount?.username ||
    "Your Name";
  const handle = teamOwnerSocialAccount?.username
    ? `@${teamOwnerSocialAccount.username}`
    : "@yourhandle";
  const profileImageUrl = teamOwnerSocialAccount?.profileImageUrl;

  // Get verification status from the team owner's social account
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
      toast.error(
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
      toast.error(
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
      toast.error("Error reading one or more files. Please try again.");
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
    const contentId = nanoid();

    // Get current social account ID
    const currentSocialAccount = getCurrentSocialAccount?.();
    const socialAccountId = currentSocialAccount?.id;

    if (!socialAccountId) {
      throw new Error(
        "No social account available. Please connect a social account first."
      );
    }

    // Content is already an array of strings
    const content = suggestion.content;

    // Convert to Content format directly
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

      // Debug logging to verify teamId is set correctly
      console.log(
        "Using suggestion with teamId:",
        content.teamId,
        "currentTeamId:",
        currentTeamId
      );

      // Save to local storage and trigger immediate sync
      await draftStorage.saveContent(content, true);
      await draftSync.triggerImmediateSync();

      // Navigate to compose page with the content ID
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

      // Debug logging to verify teamId is set correctly
      console.log(
        "Saving suggestion as draft with teamId:",
        content.teamId,
        "currentTeamId:",
        currentTeamId
      );

      // Save to local storage and trigger immediate sync
      await draftStorage.saveContent(content, true);
      await draftSync.triggerImmediateSync();

      // Close dropdown and show success message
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

  const generateTweetSuggestions = (
    prompt: string,
    contexts: string[],
    level: string
  ): TweetSuggestion[] => {
    // Mock suggestions based on level and content
    const baseSuggestions = [
      {
        id: "1",
        content: [`${prompt.slice(0, 100)}... What do you think? 🤔`],
        engagement_potential: "medium" as EngagementPotential,
        tone: "conversational",
      },
      {
        id: "2",
        content: [
          `🧵 Thread about ${prompt.toLowerCase()}`,
          "Let me break this down for you...",
          "The key insight is... \n\n Lets break it down",
          "Here's what this means for you 👇",
        ],
        engagement_potential: "high" as EngagementPotential,
        tone: "educational",
      },
      {
        id: "3",
        content: [`Hot take: ${prompt}\n\nAm I wrong? 🔥`],
        engagement_potential:
          level === "Expert" ? "high" : ("medium" as EngagementPotential),
        tone: "provocative",
      },
      {
        id: "suggestion_1",
        content: [
          "🧵 Thread: The Real Metrics of Success in Entrepreneurship",
          "1/ Let's talk about something taboo in startup culture: Our obsession with vanity metrics is killing our ability to build truly sustainable businesses. 🚀",
          "2/ We celebrate fundraising, user growth, and valuations, but ignore the hard truths: Burnout, unhappy customers, and unsustainable economics. When did we stop valuing profitability?",
          "3/ The real metric of success isn't your ability to raise money—it's your ability to solve a problem that matters. 💡",
          "4/ Let's redefine what it means to 'win' in entrepreneurship: 📈 Profitability over fundraising, 🤝 customer love over user acquisition, and 🛠️ resilience over rocket ships.",
          "5/ The future of entrepreneurship belongs to those who dare to challenge the status quo. What metric are you redefining in your business? Share your story 👇",
        ],
        engagement_potential: "high" as EngagementPotential,
        tone: "provocative",
      },
      {
        id: "founder_thread_1",
        content: [
          "🧵 Founder's Notebook: Lessons I Wish I Knew Earlier",
          "Building a company is 90% grind and 10% glory.\n\nBut the glory makes the grind worth it.\n\nHere's what I've learned along the way:",
          "1/ Resilience is a skill, not a trait.\n\nYou don't 'have' resilience.\nYou build it by surviving (and learning from) the things you thought would break you.",
          "2/ Hire for the person, not just the resume.\n\nSkills can be taught.\nBut attitude, grit, and alignment with your mission? Those are unteachable.",
          "3/ Focus is a superpower.\n\nEvery 'yes' is a 'no' to something else.\n\nProtect your focus like it's your most valuable asset. Because it is.",
          "4/ The biggest risk isn't starting too small.\nIt's thinking too small.\n\nDon't let fear dictate your vision.\nLet your vision guide your fear.",
          "5/ Cash flow is oxygen.\n\nManage it like your life depends on it.\nBecause, in business, it does.",
          "Final thought:\n\nThe best founders aren't the ones with the best ideas.\nThey're the ones who refuse to give up on their worst days.\n\nAnd celebrate their team on their best days.",
          "What's one lesson you've learned as a founder? Let's discuss! 👇",
        ],
        engagement_potential: "high" as EngagementPotential,
        tone: "thought_leadership",
      },
      {
        id: "web3_marketing_1",
        content: [
          "🚨 The future of marketing isn't about websites or social media.\n\nIt's about decentralized networks, community ownership, and tokenized incentives.\n\nWelcome to web3 marketing. 🌐",
          "1/ Web3 marketing is about more than just technology.\n\nIt's about empowering users, decentralizing value, and creating communities that thrive without central control.\n\nThe power shifts from brands to people.",
          "2/ Traditional marketing is one-way.\n\nWeb3 marketing is multi-dimensional.\n\nIt's not just about selling—it's about collaborating, co-creating, and sharing value in ways that feel native to the blockchain era.",
          "3/ The biggest misconception about web3?\n\nThat it's just for crypto enthusiasts.\n\nThe truth? It's for anyone who wants to reimagine how value is created, shared, and owned online.",
          '4/ Web3 marketing requires a mindset shift:\n\nFrom "customer journey" to "community journey."\n\nFrom "target audience" to "stakeholder network."\n\nFrom "campaigns" to "movements."\n\nThis is marketing reimagined.',
          "5/ The brands that thrive in web3?\n\nThose that embrace radical transparency, genuine decentralization, and shared ownership.\n\nNot because it's trendy.\n\nBecause it's the only way to build trust in a post-centralized world.",
          "6/ So, what does this mean for marketers?\n\nIt means learning to let go.\n\nLetting go of control.\n\nLetting go of traditional metrics.\n\nAnd embracing the messy, beautiful chaos of decentralized creativity.",
          "7/ The web3 marketing playbook is still being written.\n\nBut one thing is clear:\n\nThe brands that win will be those that don't just adapt to the future, but help shape it.\n\nJoin the conversation. What's your vision for web3 marketing? 🧠",
        ],
        engagement_potential: "high" as EngagementPotential,
        tone: "progressive",
      },
    ];

    if (level === "Pro" || level === "Expert") {
      baseSuggestions.push({
        id: "4",
        content: [
          `💡 ${prompt}`,
          "This reminded me of [personal story]. Sometimes the best insights come from unexpected places.",
          "What's taught you something recently?",
        ],
        engagement_potential: "high" as EngagementPotential,
        tone: "storytelling",
      });
    }

    if (level === "Expert") {
      baseSuggestions.push({
        id: "5",
        content: [
          "🚨 UNPOPULAR OPINION:",
          `${prompt}`,
          "I said what I said. Fight me in the comments 👇",
        ],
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
                                      : "#1DA1F2" // Default blue for verified=true without type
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
                        <div className="mt-3 flex items-center gap-2 text-neutral-400 text-sm">
                          <div className="flex gap-1">
                            <div className="w-1.5 h-1.5 bg-neutral-500 rounded-full"></div>
                            <div className="w-1.5 h-1.5 bg-neutral-500 rounded-full"></div>
                            <div className="w-1.5 h-1.5 bg-neutral-500 rounded-full"></div>
                          </div>
                          <span>
                            and {suggestion.content.length - 1} more tweet
                            {suggestion.content.length > 2 ? "s" : ""}
                          </span>
                        </div>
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
