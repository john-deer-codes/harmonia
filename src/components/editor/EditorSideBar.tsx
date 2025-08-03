// src/components/editor/EditorSideBar.tsx
import { useKeyboard } from "@/contexts/keyboard-context";
import { Content, ContentPost } from "@/types/drafts";
import {
  ChevronDown,
  Search,
  ChevronLeft,
  Calendar,
  ChevronRight,
  Loader2,
  MoreVertical,
  Trash2,
  X as CloseIcon,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useUserAccount } from "./context/account";
import { useEditor } from "./context/Editor";
import { SidebarItem } from "./SidebarItem";
import EditorSideBarBottomOverlay from "./EditorSideBarBottomOverlay";
import Link from "next/link";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "../ui/tooltip";
import Image from "next/image";
import {
  IconBrandTwitter,
  IconBrandLinkedin,
  IconBrandInstagram,
  IconBrandTiktok,
} from "@tabler/icons-react";

export default function EditorSidebar() {
  const {
    activeTab,
    setActiveTab,
    editorState,
    showEditor,
    hideEditor,
    isSidebarVisible,
    toggleSidebar,
    refreshCounter,
  } = useEditor();

  // Use our storage hook with pagination
  const {
    contents: threads,
    setTeamFilter,
    getContent: getThreadWithTweets,
    syncStatus,
    triggerSync,
    pagination,
    loadMore,
    deleteContent,
  } = useDraftStorage();

  const [searchQuery, setSearchQuery] = useState("");
  const {
    id: userId,
    getAvatar,
    getCurrentDisplayName,
    getCurrentHandle,
    socialAccounts,
    currentSocialAccountId,
    switchSocialAccount,
    getCurrentSocialAccount,
  } = useUserAccount();
  const { showSearch, setShowSearch } = useKeyboard();

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const dropdownTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Social account dropdown state
  const [isSocialAccountDropdownOpen, setIsSocialAccountDropdownOpen] =
    useState(false);
  const socialAccountDropdownRef = useRef<HTMLDivElement>(null);

  // Refs for infinite scroll
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef<HTMLDivElement>(null);

  const {
    teams,
    selectedTeamId,
    setSelectedTeamId,
    isTeamAdmin,
    isLoadingSelectedTeam,
  } = useUserAccount();

  // Multi-select state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDropdownOpen, setBulkDropdownOpen] = useState(false);
  const bulkDropdownRef = useRef<HTMLDivElement>(null);

  // ================== Social Account Helpers ==================

  // Filter out Google accounts (auth only)
  const contentAccounts =
    socialAccounts?.filter((account) => account.provider !== "google") || [];

  const getProviderIcon = (provider: string, size: "sm" | "md" = "md") => {
    const iconSize = size === "sm" ? "w-2 h-2" : "w-4 h-4";
    const colorClass = size === "sm" ? getProviderColor(provider) : "";

    switch (provider) {
      case "twitter":
        return <IconBrandTwitter className={`${iconSize} ${colorClass}`} />;
      case "linkedIn":
        return <IconBrandLinkedin className={`${iconSize} ${colorClass}`} />;
      case "instagram":
        return <IconBrandInstagram className={`${iconSize} ${colorClass}`} />;
      case "tiktok":
        return <IconBrandTiktok className={`${iconSize} ${colorClass}`} />;
      default:
        return <IconBrandTwitter className={`${iconSize} ${colorClass}`} />;
    }
  };

  const getProviderColor = (provider: string) => {
    switch (provider) {
      case "twitter":
        return "text-blue-400";
      case "linkedIn":
        return "text-blue-600";
      case "instagram":
        return "text-pink-400";
      case "tiktok":
        return "text-pink-500";
      default:
        return "text-muted-foreground";
    }
  };

  const getDisplayName = (account: any) => {
    return (
      account.alias ||
      account.displayName ||
      account.username ||
      `${account.provider} account`
    );
  };

  const handleSocialAccountClick = (accountId: string) => {
    switchSocialAccount?.(accountId);
    setIsSocialAccountDropdownOpen(false);
  };

  // ================== Data Processing ==================

  // Combine and filter items based on active tab and search
  const filteredItems = (() => {
    let items: Content[] = [];

    items = [...(threads || [])];

    // console.log("🔍 EditorSidebar filtering content:", {
    //   totalThreads: threads?.length || 0,
    //   activeTab,
    //   selectedTeamId,
    //   searchQuery: searchQuery.trim(),
    // });

    // Filter by status based on active tab
    switch (activeTab) {
      case "drafts":
        items = items.filter((item) => {
          // For drafts, show user's content and pending approval if admin
          if (item.status === "draft") return true;
          if (
            item.status === "pending_approval" &&
            selectedTeamId &&
            isTeamAdmin(selectedTeamId)
          ) {
            return item.teamId === selectedTeamId;
          }
          return false;
        });
        break;
      case "scheduled":
        items = items.filter((item) => item.status === "scheduled");
        break;
      case "published":
        items = items.filter((item) => item.status === "published");
        break;
    }

    // console.log("🔍 After status filter:", {
    //   activeTab,
    //   itemsCount: items.length,
    //   itemIds: items.map((item) => item.id),
    // });

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      items = items.filter((item) => {
        // Search in content and metadata
        const posts =
          (item.posts as Record<string, ContentPost[]>).twitter ?? [];
        const hasMatchingContent = posts.some((post: ContentPost) =>
          post.content.toLowerCase().includes(query)
        );

        // Search in metadata
        const hasMatchingMetadata = Object.values(item.metadata || {}).some(
          (value) => value?.toString().toLowerCase().includes(query)
        );

        return hasMatchingContent || hasMatchingMetadata;
      });
    }

    // Sort by creation date (newest first)
    const sortedItems = items.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    // console.log("🔍 Final filtered items:", {
    //   count: sortedItems.length,
    //   items: sortedItems.map((item) => ({
    //     id: item.id,
    //     status: item.status,
    //     teamId: item.teamId,
    //     postsCount: item.posts.length,
    //     firstPostPreview: item.posts[0]?.content?.substring(0, 20) || "empty",
    //     createdAt: item.createdAt,
    //   })),
    // });

    return sortedItems;
  })();

  // ================== Infinite Scroll ==================

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const loadingElement = loadingRef.current;
    if (!loadingElement) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (
          entry.isIntersecting &&
          pagination.hasMore &&
          !pagination.isLoading
        ) {
          // console.log("🔍 Loading trigger activated - loading more content");
          loadMore();
        }
      },
      {
        root: scrollContainerRef.current,
        rootMargin: "100px", // Start loading 100px before the element comes into view
        threshold: 0.1,
      }
    );

    observer.observe(loadingElement);

    return () => {
      observer.unobserve(loadingElement);
    };
  }, [pagination.hasMore, pagination.isLoading, loadMore]);

  // ================== Effects ==================

  // Update team filter when selectedTeamId changes
  useEffect(() => {
    setTeamFilter(selectedTeamId);
  }, [selectedTeamId, setTeamFilter]);

  // Initialize the selected team to the user's account by default
  useEffect(() => {
    if (
      !selectedTeamId &&
      userId &&
      teams.length > 0 &&
      !isLoadingSelectedTeam
    ) {
      // Check if there's a saved team preference first
      // If no preference, default to personal team (userId)
      const personalTeam = teams.find((t) => t.id === userId);
      if (personalTeam) {
        setSelectedTeamId(userId);
      } else if (teams.length > 0) {
        // Fallback to first available team if personal team not found
        setSelectedTeamId(teams[0].id);
      }
    }
  }, [userId, selectedTeamId, setSelectedTeamId, teams, isLoadingSelectedTeam]);

  // Refresh data when refreshCounter changes
  useEffect(() => {
    if (refreshCounter > 0) {
      triggerSync();
    }
  }, [refreshCounter, triggerSync]);

  // ================== Event Handlers ==================

  const createNewDraft = async () => {
    // Check if there's an empty draft we can reuse
    const findEmptyDraftThread = async () => {
      for (const thread of threads || []) {
        if (thread.status !== "draft") continue;

        // Check if all posts in all platforms are empty
        const postsByPlatform = thread.posts as Record<string, ContentPost[]>;
        const allPlatforms = Object.keys(postsByPlatform);
        const isEmpty = allPlatforms.every((platform) => {
          const posts = postsByPlatform[platform] ?? [];
          return posts.every(
            (post: ContentPost) =>
              !post.content?.trim() &&
              (!post.media?.mediaIds?.length ||
                post.media.mediaIds.length === 0)
          );
        });

        if (isEmpty) {
          return thread;
        }
      }
      return null;
    };

    const emptyDraft = await findEmptyDraftThread();

    if (emptyDraft) {
      showEditor(emptyDraft.id);
    } else {
      showEditor(); // Create new
    }
  };

  const handleItemClick = async (item: Content) => {
    // Prevent duplicate selections
    if (editorState.selectedDraftId === item.id) {
      return;
    }

    // Clear current selection first
    hideEditor();

    // Small delay to ensure state is cleared
    await new Promise((resolve) => setTimeout(resolve, 50));

    // Then show new selection
    showEditor(item.id);
  };

  const handleDropdownToggle = () => {
    setIsDropdownOpen((prev) => !prev);
  };

  const handleDropdownMouseEnter = () => {
    if (dropdownTimeoutRef.current) {
      clearTimeout(dropdownTimeoutRef.current);
      dropdownTimeoutRef.current = null;
    }
    setIsDropdownOpen(true);
  };

  const handleDropdownMouseLeave = () => {
    dropdownTimeoutRef.current = setTimeout(() => {
      setIsDropdownOpen(false);
    }, 200);
  };

  const handleTeamChange = (teamId: string) => {
    setSelectedTeamId(teamId);
    hideEditor(); // Close any open editor when switching teams
    setIsDropdownOpen(false);
  };

  // ================== Cleanup ==================

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
      if (
        socialAccountDropdownRef.current &&
        !socialAccountDropdownRef.current.contains(event.target as Node)
      ) {
        setIsSocialAccountDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      if (dropdownTimeoutRef.current) {
        clearTimeout(dropdownTimeoutRef.current);
      }
    };
  }, []);

  // ================== Bulk Actions ==================

  // Handle click outside for bulk dropdown
  useEffect(() => {
    if (!bulkDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (
        bulkDropdownRef.current &&
        !bulkDropdownRef.current.contains(e.target as Node)
      ) {
        setBulkDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [bulkDropdownOpen]);

  // Selection logic
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const selectAll = () =>
    setSelectedIds(new Set(filteredItems.map((i) => i.id)));
  const deselectAll = () => setSelectedIds(new Set());
  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  // Bulk delete logic
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const handleBulkDelete = () => setShowBulkDeleteConfirm(true);
  const confirmBulkDelete = async () => {
    // If the currently opened draft is being deleted, close the editor
    if (
      editorState.selectedDraftId &&
      selectedIds.has(editorState.selectedDraftId)
    ) {
      hideEditor();
    }
    for (const id of selectedIds) {
      await deleteContent(id);
    }
    exitSelectionMode();
    setShowBulkDeleteConfirm(false);
    triggerSync();
  };

  // Helper to check if any selected draft has campaignId or slotId
  const hasBulkDeleteRestriction = Array.from(selectedIds).some((id) => {
    const draft = filteredItems.find((item) => item.id === id);
    return draft && (draft.campaignId || draft.slotId);
  });

  // ================== Render ==================

  // Force re-render on refreshCounter change
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _forceRerender = refreshCounter;

  // Get current social account
  const currentSocialAccount = getCurrentSocialAccount?.();

  return (
    <div
      className={`transition-all duration-300 bg-black flex flex-col h-screen ${
        isSidebarVisible ? "w-72 border-r border-border" : "w-0"
      }`}
    >
      {isSidebarVisible && (
        <>
          {/* Header */}
          <div className="flex-shrink-0 p-4 border-b border-border">
            <div className="flex items-center justify-between">
              {/* Social Account Avatar Dropdown */}
              <div className="relative" ref={socialAccountDropdownRef}>
                <div
                  className="cursor-pointer hover:ring-2 hover:ring-blue-500 rounded-full transition-all"
                  onClick={() =>
                    setIsSocialAccountDropdownOpen(!isSocialAccountDropdownOpen)
                  }
                  title={`${getCurrentDisplayName?.()} (${getCurrentHandle?.()})`}
                >
                  {currentSocialAccount?.profileImageUrl ? (
                    <div className="relative">
                      <Image
                        src={currentSocialAccount.profileImageUrl}
                        alt={getCurrentDisplayName?.() || "Profile"}
                        width={40}
                        height={40}
                        className="w-10 h-10 rounded-full border-2 border-gray-700 hover:border-blue-500 transition-colors duration-200"
                      />
                      {/* Social Icon Overlay */}
                      <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-neutral-900 rounded-full flex items-center justify-center border border-neutral-700 shadow-lg">
                        {getProviderIcon(currentSocialAccount.provider, "sm")}
                      </div>
                    </div>
                  ) : (
                    getAvatar()
                  )}
                </div>

                {/* Social Account Dropdown */}
                {isSocialAccountDropdownOpen && contentAccounts.length > 1 && (
                  <div className="absolute left-0 top-full mt-2 w-48 bg-card border border-border rounded-md shadow-lg z-10">
                    <div className="py-1">
                      {contentAccounts.map((account) => {
                        const isSelected =
                          currentSocialAccountId === account.id;
                        return (
                          <div
                            key={account.id}
                            className={`px-3 py-2 text-sm cursor-pointer hover:bg-muted transition-colors ${
                              isSelected
                                ? "bg-blue-500/20 text-blue-400"
                                : "text-foreground"
                            }`}
                            onClick={() => handleSocialAccountClick(account.id)}
                          >
                            <div className="flex items-center gap-3">
                              <div className="relative">
                                {account.profileImageUrl ? (
                                  <Image
                                    src={account.profileImageUrl}
                                    alt={getDisplayName(account)}
                                    width={24}
                                    height={24}
                                    className="w-6 h-6 rounded-full"
                                  />
                                ) : (
                                  <div className="w-6 h-6 rounded-full bg-gray-800 flex items-center justify-center">
                                    {getProviderIcon(account.provider)}
                                  </div>
                                )}
                                {/* Social Icon Overlay */}
                                <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-neutral-800 rounded-full flex items-center justify-center border border-neutral-600 shadow-sm">
                                  {getProviderIcon(account.provider, "sm")}
                                </div>
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="font-medium truncate">
                                  {getDisplayName(account)}
                                </div>
                                <div className="text-xs text-muted-foreground truncate">
                                  @{account.username || account.provider}
                                </div>
                              </div>
                              {isSelected && (
                                <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Team/Account dropdown */}
              <div
                className="relative"
                ref={dropdownRef}
                onMouseEnter={handleDropdownMouseEnter}
                onMouseLeave={handleDropdownMouseLeave}
              >
                <button
                  className="flex items-center gap-1 text-white hover:text-blue-400 transition-colors"
                  onClick={handleDropdownToggle}
                  aria-expanded={isDropdownOpen}
                  aria-haspopup="true"
                >
                  <span
                    className="text-sm font-medium truncate max-w-28"
                    title={
                      teams.find((t) => t.id === selectedTeamId)?.name ||
                      "Your Account"
                    }
                  >
                    {selectedTeamId !== userId && (
                      <span className="text-blue-400 text-xs mr-1">•</span>
                    )}
                    {(
                      teams.find((t) => t.id === selectedTeamId)?.name ||
                      "Your Account"
                    ).length > 10
                      ? `${(teams.find((t) => t.id === selectedTeamId)?.name || "Your Account").substring(0, 10)}...`
                      : teams.find((t) => t.id === selectedTeamId)?.name ||
                        "Your Account"}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      isDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isDropdownOpen && (
                  <div
                    className="absolute left-0 top-full mt-2 w-48 bg-card border border-border rounded-md shadow-lg z-10"
                    role="menu"
                    aria-orientation="vertical"
                  >
                    <div className="py-1">
                      {teams.length > 0 ? (
                        teams.map((team) => {
                          const isSelected = selectedTeamId === team.id;
                          return (
                            <div
                              className={`px-4 py-2 text-sm ${
                                isSelected
                                  ? "text-blue-400 bg-gray-800"
                                  : "text-foreground hover:bg-muted"
                              } flex items-center gap-2 cursor-pointer`}
                              role="menuitem"
                              tabIndex={0}
                              key={team.id}
                              onClick={() => handleTeamChange(team.id)}
                              title={team.name}
                            >
                              {isSelected && (
                                <span className="w-2 h-2 bg-blue-400 rounded-full"></span>
                              )}
                              {team.id !== userId && !isSelected && (
                                <span className="w-2 h-2 border border-gray-500 rounded-full opacity-50"></span>
                              )}
                              {team.name}
                              {team.role === "admin" && (
                                <span className="ml-auto text-xs text-gray-500">
                                  Admin
                                </span>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div
                          className="px-4 py-2 text-sm text-muted-foreground cursor-default"
                          role="menuitem"
                        >
                          No teams available
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowSearch(true)}
                  className="p-2 hover:bg-muted rounded-full text-muted-foreground hover:text-white transition-colors"
                  title="Search (⌘/Ctrl + F)"
                >
                  <Search size={20} />
                </button>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex-shrink-0 flex border-b border-border">
            {(["drafts", "scheduled", "published"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  hideEditor();
                  setActiveTab(tab);
                }}
                className={`flex-1 py-2 font-medium text-center justify-evenly overflow-x-hidden ${
                  activeTab === tab
                    ? "text-blue-400 border-b-2 border-blue-400 rounded-none"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </nav>

          {/* Content Area */}
          <div className="flex flex-col flex-grow min-h-0">
            {/* New Draft + Bulk Actions */}
            {activeTab === "drafts" && (
              <section className="flex-shrink-0 flex justify-between items-center p-4 border-b border-border bg-black">
                <div
                  className="flex items-center space-x-2 cursor-pointer hover:bg-card transition-all duration-200 px-2 py-1 rounded"
                  onClick={createNewDraft}
                >
                  <div className="flex items-center justify-center w-6 h-6 rounded-full bg-gray-700 hover:bg-blue-500 transition-all duration-200">
                    <span className="text-white text-lg">+</span>
                  </div>
                  <span className="font-medium text-foreground hover:text-blue-500 transition-all duration-200">
                    New Draft
                  </span>
                </div>
                {/* Bulk Actions Dropdown */}
                <div className="relative" ref={bulkDropdownRef}>
                  <button
                    className="flex items-center gap-1 px-2 py-1 hover:bg-muted rounded text-muted-foreground hover:text-white transition-colors"
                    onClick={() => setBulkDropdownOpen((v) => !v)}
                    aria-label="More options"
                  >
                    <ChevronDown
                      size={16}
                      className={`transition-transform duration-200 ${bulkDropdownOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {bulkDropdownOpen && (
                    <div
                      className="absolute left-0 top-full mt-1 z-50 overflow-hidden shadow-lg"
                      style={{
                        width: 256, // w-64
                        background: "#17181c", // bg-neutral-900
                        border: "1px solid #27272a", // border-neutral-800
                        borderRadius: 10,
                        boxShadow: "0 4px 16px rgba(0,0,0,0.32)",
                        padding: "4px 0",
                        color: "#fff",
                        fontSize: 14,
                        maxHeight: 320,
                        overflowY: "auto",
                      }}
                      data-testid="bulk-actions-dropdown"
                    >
                      {/* Platform Section */}
                      <div className="p-2">
                        <div
                          className="text-xs font-medium mb-2 px-2 "
                          style={{ color: "#b3b8c5" }}
                        >
                          Platform
                        </div>

                        <div className="flex flex-col gap-y-2">
                          {/* Twitter/X Option */}
                          <button
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-colors group"
                            style={{
                              background: "#17181c",
                              color: "#fff",
                              borderRadius: 8,
                              fontSize: 13,
                              minHeight: 36,
                              textAlign: "left",
                              border: "1px solid #27272a",
                            }}
                          >
                            <div className="w-4 h-4 flex items-center justify-center">
                              <svg
                                className="w-3.5 h-3.5 text-white"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                              >
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                              </svg>
                            </div>
                            <span>Tweet, Long Form, or Thread</span>
                          </button>

                          {/* LinkedIn Option */}
                          <button
                            className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-colors group"
                            style={{
                              background: "#17181c",
                              color: "#60a5fa",
                              borderRadius: 8,
                              fontSize: 13,
                              minHeight: 36,
                              textAlign: "left",
                              border: "1px solid #27272a",
                            }}
                          >
                            <div className="w-4 h-4 flex items-center justify-center">
                              <svg
                                className="w-3.5 h-3.5 text-blue-400"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                              >
                                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                              </svg>
                            </div>
                            <span>LinkedIn</span>
                          </button>
                        </div>
                      </div>

                      {/* Divider */}
                      <div
                        style={{
                          borderTop: "1px solid #31343c",
                          margin: "0 8px",
                        }}
                      ></div>

                      {/* Manual Publishing Section */}
                      <div className="p-2">
                        <div
                          className="text-xs font-medium mb-2 px-2"
                          style={{ color: "#b3b8c5" }}
                        >
                          Manual publishing only
                        </div>
                        <button
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-colors group"
                          style={{
                            background: "#17181c",
                            color: "#fff",
                            borderRadius: 8,
                            fontSize: 13,
                            minHeight: 36,
                            textAlign: "left",
                            border: "1px solid #27272a",
                          }}
                        >
                          <div className="w-4 h-4 flex items-center justify-center">
                            <svg
                              className="w-3.5 h-3.5 text-white"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                            </svg>
                          </div>
                          <span>Long Form with formatting</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}
            {/* Bulk Actions Bar */}
            {selectionMode && (
              <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
                <div className="flex items-center gap-2">
                  <button
                    className="text-xs text-blue-400 hover:underline"
                    onClick={() => {
                      if (selectedIds.size === filteredItems.length) {
                        deselectAll();
                      } else {
                        selectAll();
                      }
                    }}
                  >
                    {selectedIds.size === filteredItems.length
                      ? "Deselect All"
                      : "Select All"}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {selectedIds.size > 0 && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span>
                            <button
                              className={`p-2 rounded ${hasBulkDeleteRestriction ? "bg-gray-700 text-muted-foreground cursor-not-allowed" : "bg-red-600 text-white hover:bg-red-700"}`}
                              onClick={
                                hasBulkDeleteRestriction
                                  ? undefined
                                  : handleBulkDelete
                              }
                              aria-label="Delete Selected"
                              disabled={hasBulkDeleteRestriction}
                            >
                              <Trash2 size={18} />
                            </button>
                          </span>
                        </TooltipTrigger>
                        {hasBulkDeleteRestriction && (
                          <TooltipContent side="top">
                            Cannot delete drafts linked to a campaign or slot.
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  <button
                    className="p-1 text-muted-foreground hover:text-white"
                    onClick={exitSelectionMode}
                    aria-label="Exit selection mode"
                  >
                    <CloseIcon size={18} />
                  </button>
                </div>
              </div>
            )}
            {/* Calendar link for scheduled */}
            {activeTab === "scheduled" && (
              <Link
                href="/content/calendar"
                className="flex-shrink-0 group flex justify-between items-center p-4 hover:bg-card transition-all duration-200 border-b border-border"
              >
                <div className="flex items-center space-x-2">
                  <Calendar className="w-5 h-5 text-muted-foreground" />
                  <span className="text-foreground">View Calendar</span>
                </div>
                <span className="text-gray-500 group-hover:translate-x-1 transition-transform duration-200">
                  →
                </span>
              </Link>
            )}

            {/* Items list with infinite scroll */}
            <div ref={scrollContainerRef} className="flex-grow overflow-y-auto">
              {filteredItems.length === 0 && !pagination.isLoading ? (
                <div className="text-center text-gray-500 py-8">
                  No {activeTab === "drafts" ? activeTab : `${activeTab} posts`}{" "}
                  available
                </div>
              ) : (
                <>
                  {filteredItems.map((item) => (
                    <SidebarItem
                      key={item.id}
                      item={item}
                      isSelected={editorState.selectedDraftId === item.id}
                      onClick={() => handleItemClick(item)}
                      onDelete={(id) => {
                        if (editorState.selectedDraftId === id) {
                          hideEditor();
                        }
                      }}
                      isSelectable={selectionMode}
                      isChecked={selectedIds.has(item.id)}
                      onCheck={() => toggleSelect(item.id)}
                      selectionMode={selectionMode}
                      setSelectionMode={setSelectionMode}
                      selectedIds={selectedIds}
                      setSelectedIds={setSelectedIds}
                    />
                  ))}

                  {/* Loading indicator for infinite scroll */}
                  {pagination.hasMore && (
                    <div
                      ref={loadingRef}
                      className="flex justify-center items-center py-4"
                    >
                      {pagination.isLoading ? (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="text-sm">Loading more...</span>
                        </div>
                      ) : (
                        <div className="text-gray-500 text-sm">
                          Scroll down to load more
                        </div>
                      )}
                    </div>
                  )}

                  {/* End indicator */}
                  {!pagination.hasMore && filteredItems.length > 0 && (
                    <div className="flex justify-center items-center py-4">
                      <div className="text-gray-500 text-sm">
                        You've reached the end
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
            {/* Bulk Delete Confirm Dialog */}
            {showBulkDeleteConfirm && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60">
                <div className="bg-card rounded-lg p-6 shadow-lg w-80">
                  <h2 className="text-lg font-bold text-white mb-2">
                    Delete drafts?
                  </h2>
                  <p className="text-foreground mb-4">
                    Are you sure you want to delete {selectedIds.size} draft
                    {selectedIds.size > 1 ? "s" : ""}? This action cannot be
                    undone.
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      className="px-4 py-1.5 bg-gray-700 text-gray-200 rounded hover:bg-gray-600"
                      onClick={() => setShowBulkDeleteConfirm(false)}
                    >
                      Cancel
                    </button>
                    <button
                      className="px-4 py-1.5 bg-red-600 text-white rounded hover:bg-red-700"
                      onClick={confirmBulkDelete}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <EditorSideBarBottomOverlay isVisible={isSidebarVisible} />

      {!isSidebarVisible && (
        <button
          onClick={toggleSidebar}
          className="fixed top-4 left-4 p-2 bg-gray-800 rounded-full text-muted-foreground hover:bg-gray-700 group"
          title="Show sidebar"
        >
          <ChevronRight className="w-5 h-5 transition-transform duration-200 group-hover:rotate-[30deg]" />
        </button>
      )}
    </div>
  );
}
