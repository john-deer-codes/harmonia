// src/components/editor/EditorSideBar.tsx
import { useKeyboard } from "@/contexts/keyboard-context";
import { Tweet, Thread } from "@/types/drafts";
import {
  ChevronDown,
  Search,
  ChevronLeft,
  Calendar,
  ChevronRight,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useUserAccount } from "./context/account";
import { useEditor } from "./context/Editor";
import { SidebarItem } from "./SidebarItem";
import Image from "next/image";
import EditorSideBarBottomOverlay from "./EditorSideBarBottomOverlay";
import Link from "next/link";
import { useTeam } from "./context/TeamContext";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { SyncStatus } from "../ui/SyncStatus";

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

  // Use our new storage hook
  const {
    tweets,
    threads,
    isLoading,
    currentUserId,
    syncStatus,
    triggerSync,
    setTeamFilter,
    getThreadWithTweets,
  } = useDraftStorage();

  const [searchQuery, setSearchQuery] = useState("");
  const { name, handle, profileImageUrl, id: userId } = useUserAccount();
  const { showSearch, setShowSearch } = useKeyboard();

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const dropdownTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { teams, selectedTeamId, setSelectedTeamId, isTeamAdmin } = useTeam();

  // ================== Data Processing ==================

  // Combine and filter items based on active tab and search
  const filteredItems = (() => {
    let items: Thread[] = [];

    items = [...threads];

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

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      items = items.filter((item) => {
        // It's a thread - we'd need to check the first tweet's content
        // For now, just check if we have tweetIds
        return item.tweetIds.length > 0;
        // .content.toLowerCase().includes(query)
      });
    }

    // Sort by creation date (newest first)
    return items.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  })();

  // ================== Effects ==================

  // Update team filter when selectedTeamId changes
  useEffect(() => {
    setTeamFilter(selectedTeamId);
  }, [selectedTeamId, setTeamFilter]);

  // Initialize the selected team to the user's account by default
  useEffect(() => {
    if (!selectedTeamId && userId) {
      setSelectedTeamId(userId);
    }
  }, [userId, selectedTeamId, setSelectedTeamId]);

  // ================== Event Handlers ==================

  const createNewDraft = async () => {
    // Check if there's an empty draft we can reuse

    const findEmptyDraftThread = async () => {
      for (const thread of threads) {
        if (thread.status !== "draft") continue;

        const threadWithTweets = await getThreadWithTweets(thread.id);

        // Check if all tweets in the thread are empty
        const isEmpty = threadWithTweets?.tweets.every(
          (tweet) =>
            !tweet.content?.trim() && tweet.media?.mediaIds.length === 0
        );

        if (isEmpty) {
          return threadWithTweets;
        }
      }
      return null;
    };

    const emptyDraft = await findEmptyDraftThread();

    console.log(" is it empty? ", emptyDraft);

    if (emptyDraft) {
      showEditor(emptyDraft.id);
    } else {
      showEditor(); // Create new
    }
  };

  const handleItemClick = async (item: Tweet | Thread) => {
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
    }, 300);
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
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      if (dropdownTimeoutRef.current) {
        clearTimeout(dropdownTimeoutRef.current);
      }
    };
  }, []);

  // ================== Render ==================

  // Force re-render on refreshCounter change
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _forceRerender = refreshCounter;

  return (
    <div
      className={`transition-all duration-300 bg-black max-h-full ${
        isSidebarVisible ? "w-72 border-r border-gray-800" : "w-0"
      }`}
    >
      {isSidebarVisible && (
        <>
          {/* Header */}
          <div className="p-4 border-b border-gray-800">
            <div className="flex items-center justify-between">
              {/* User Avatar */}
              <div className="w-10 h-10 rounded-full">
                {profileImageUrl ? (
                  <Image
                    src={profileImageUrl}
                    alt={name}
                    className="w-full h-full rounded-full cursor-pointer hover:ring-2 hover:ring-blue-500"
                    title={`${name} (${handle})`}
                    width={24}
                    height={24}
                  />
                ) : (
                  <div className="w-full h-full bg-gray-800 rounded-full" />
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
                    className="absolute left-0 top-full mt-2 w-48 bg-gray-900 border border-gray-800 rounded-md shadow-lg z-10"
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
                                  : "text-gray-300 hover:bg-gray-800"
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
                          className="px-4 py-2 text-sm text-gray-400 cursor-default"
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
                  className="p-2 hover:bg-gray-800 rounded-full text-gray-400 hover:text-white transition-colors"
                  title="Search (⌘/Ctrl + F)"
                >
                  <Search size={20} />
                </button>
                <button
                  onClick={toggleSidebar}
                  className="p-2 hover:bg-gray-800 rounded-full text-gray-400 group"
                  title="Toggle sidebar"
                >
                  <ChevronLeft className="w-5 h-5 transition-transform duration-200 group-hover:-rotate-[30deg]" />
                </button>
              </div>
            </div>

            {/* Sync Status */}
            {/* <div className="mt-3">
              <SyncStatus
                {...syncStatus}
                onRetrySync={triggerSync}
                className="justify-start"
              />
            </div> */}
          </div>

          {/* Navigation Tabs */}
          <nav className="flex border-b border-gray-800">
            {(["drafts", "scheduled", "published"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2 font-medium text-center justify-evenly overflow-x-hidden ${
                  activeTab === tab
                    ? "text-blue-400 border-b-2 border-blue-400 rounded-none"
                    : "text-gray-400 hover:text-gray-300"
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </nav>

          {/* Content Area */}
          <div className="flex flex-col h-screen">
            {/* New Draft button (only for drafts tab) */}
            {activeTab === "drafts" && (
              <section
                className="flex-shrink-0 flex justify-between items-center p-4 cursor-pointer hover:bg-gray-900 transition-all duration-200 border-b border-gray-800"
                onClick={createNewDraft}
              >
                <div className="flex items-center space-x-2">
                  <div className="flex items-center justify-center w-6 h-6 rounded-full bg-gray-700 hover:bg-blue-500 transition-all duration-200">
                    <span className="text-white text-lg">+</span>
                  </div>
                  <span className="font-medium text-gray-300 hover:text-blue-500 transition-all duration-200">
                    New Draft
                  </span>
                </div>
              </section>
            )}

            {/* Calendar link for scheduled */}
            {activeTab === "scheduled" && (
              <Link
                href="/content/calendar"
                className="group flex justify-between items-center p-4 hover:bg-gray-900 transition-all duration-200 border-b border-gray-800"
              >
                <div className="flex items-center space-x-2">
                  <Calendar className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-300">View Calendar</span>
                </div>
                <span className="text-gray-500 group-hover:translate-x-1 transition-transform duration-200">
                  →
                </span>
              </Link>
            )}

            {/* Items list */}
            <div className="flex-1 overflow-y-auto pb-96">
              {filteredItems.length === 0 ? (
                <div className="text-center text-gray-500 py-8">
                  No {activeTab === "drafts" ? activeTab : `${activeTab} posts`}{" "}
                  available
                </div>
              ) : (
                filteredItems.map((item) => (
                  <SidebarItem
                    key={item.id}
                    item={item}
                    isSelected={editorState.selectedDraftId === item.id}
                    onClick={() => handleItemClick(item)}
                    onDelete={(id) => {
                      if (editorState.selectedDraftId === id) {
                        hideEditor();
                      }
                      // The deletion will be handled by the SidebarItem component
                      // and the storage hook will automatically refresh the data
                    }}
                  />
                ))
              )}
            </div>
          </div>
        </>
      )}

      <EditorSideBarBottomOverlay isVisible={isSidebarVisible} />

      {!isSidebarVisible && (
        <button
          onClick={toggleSidebar}
          className="fixed top-4 left-4 p-2 bg-gray-800 rounded-full text-gray-400 hover:bg-gray-700 group"
          title="Show sidebar"
        >
          <ChevronRight className="w-5 h-5 transition-transform duration-200 group-hover:rotate-[30deg]" />
        </button>
      )}
    </div>
  );
}
