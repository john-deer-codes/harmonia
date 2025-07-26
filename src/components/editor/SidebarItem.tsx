"use client";
// src/components/editor/SidebarItem.tsx
import React, { useState, useRef, useEffect, useMemo } from "react";
import { Content } from "@/types/drafts";
import ConfirmDialog from "./ConfirmDialog";
import { useEditor } from "./context/Editor";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import toast from "react-hot-toast";
import { useUserAccount } from "./context/account";
import { v4 as uuidv4 } from "uuid";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "../ui/tooltip";
import { Megaphone, Calendar, Gavel } from "lucide-react";
import { IconBrandLinkedin, IconBrandX } from "@tabler/icons-react";
import { IconBrandTiktok, IconBrandInstagram } from "@tabler/icons-react";
import * as htmlToImage from "html-to-image";
import { getMediaFile } from "@/lib/storage/indexedDB";
import TweetImageCard from "./TweetImageCard";
import { createRoot } from "react-dom/client";
import { SocialAccount } from "./context/account";

interface SidebarItemProps {
  item: Content;
  isSelected: boolean;
  onClick: () => void;
  onDelete: (id: string) => void;
  isSelectable?: boolean;
  isChecked?: boolean;
  onCheck?: () => void;
  selectionMode?: boolean;
  setSelectionMode?: (v: boolean) => void;
  selectedIds?: Set<string>;
  setSelectedIds?: (v: (prev: Set<string>) => Set<string>) => void;
}

export function SidebarItem({
  item,
  isSelected,
  onClick,
  onDelete,
  isSelectable = false,
  isChecked = false,
  onCheck,
  selectionMode,
  setSelectionMode,
  selectedIds,
  setSelectedIds,
}: SidebarItemProps) {
  const [showMenu, setShowMenu] = useState(false);
  const { hideEditor, showEditor, editorState } = useEditor();
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  // Dynamic preview based on selected platform
  const getPreviewContent = () => {
    const platform = editorState.selectedDraftType || "twitter";
    const postsByPlatform = item.posts as Record<
      string,
      import("@/types/drafts").ContentPost[]
    >;
    let posts = postsByPlatform[platform];
    if (!posts || posts.length === 0) {
      // Fallback to twitter
      posts = postsByPlatform["twitter"];
    }
    if (!posts || posts.length === 0) {
      // Fallback to first available platform
      const firstPlatform = Object.keys(postsByPlatform).find(
        (key) =>
          Array.isArray(postsByPlatform[key]) && postsByPlatform[key].length > 0
      );
      posts = firstPlatform ? postsByPlatform[firstPlatform] : [];
    }
    const firstPost = posts && posts[0];
    return firstPost?.content || "";
  };

  const preview = getPreviewContent();

  const truncatedPreview = useMemo(
    () => preview.slice(0, 50) + (preview.length > 50 ? "..." : ""),
    [preview]
  );
  const menuRef = useRef<HTMLDivElement>(null);

  // Use the new storage hook
  const { deleteContent, getContent, saveContent } = useDraftStorage();

  // Get teams from user account context (socialAccountTeamMemberships)
  const { socialAccountTeamMemberships } = useUserAccount();

  const teams = useMemo(() => {
    const list: { id: string; name: string }[] = [];
    socialAccountTeamMemberships?.forEach((membership) => {
      membership.teams.forEach((team) => {
        if (!list.find((t) => t.id === team.id)) {
          list.push({ id: team.id, name: team.name });
        }
      });
    });
    return list;
  }, [socialAccountTeamMemberships]);

  // Copy-to-team submenu state
  const [showCopyMenu, setShowCopyMenu] = useState(false);

  // Close menu when clicking outside (reset copy menu too)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
        setShowCopyMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleConfirmDelete = async () => {
    try {
      await deleteContent(item.id);

      // Close editor if this item was selected
      if (isSelected) {
        hideEditor();
      }

      setShowMenu(false);
      setShowConfirmDialog(false);
      onDelete(item.id);
    } catch (error) {
      console.error("Failed to delete:", error);
      // You might want to show an error message to the user here
    }
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);

    // Show the editor with this draft, which will enable the share button in Main.tsx
    if (!isSelected) {
      onClick(); // Select this item first
    }

    // Add a small delay to ensure the editor is loaded, then trigger share modal
    setTimeout(() => {
      // Dispatch a custom event to trigger the share modal in Main.tsx
      window.dispatchEvent(
        new CustomEvent("openShareModal", { detail: { draftId: item.id } })
      );
    }, 100);
  };

  const handleMenuToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Toggle main menu and always reset copy submenu
    const newState = !showMenu;
    setShowMenu(newState);
    if (!newState) {
      setShowCopyMenu(false);
    }
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);
    setShowCopyMenu(false);
    setShowConfirmDialog(true);
  };

  // Copy draft to another team
  const handleCopyToTeam = async (targetTeamId: string) => {
    try {
      const content = await getContent(item.id);
      if (!content) {
        toast.error("Content not found");
        return;
      }

      const newContent = {
        ...content,
        id: `content-${uuidv4()}`,
        teamId: targetTeamId,
        createdAt: new Date(),
        updatedAt: new Date(),
        status: "draft" as const,
      };

      await saveContent(newContent, true);

      toast.success("Copied to selected team!");

      // Close menus
      setShowCopyMenu(false);
      setShowMenu(false);
    } catch (error) {
      console.error("Failed to copy to team:", error);
      toast.error("Failed to copy draft");
    }
  };

  // Repurpose published content as a new draft
  const { getCurrentSocialAccount } = useUserAccount();
  const { saveDraft, refreshSidebar, setActiveTab } = useEditor();

  const handleRepurpose = async () => {
    try {
      const content = await getContent(item.id);
      if (!content) {
        toast.error("Content not found");
        return;
      }
      // Assign to current user's social account if available
      const newDraftId = `content-${uuidv4()}`;
      const repurposedContent = {
        ...content,
        id: newDraftId,
        socialAccountId: content.socialAccountId,
        status: "draft" as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        scheduledFor: undefined,
        requiresApproval: false,
      };
      await saveDraft(repurposedContent, true);
      toast.success("Draft created from published content!");
      setShowMenu(false);
      setActiveTab && setActiveTab("drafts");
      refreshSidebar && refreshSidebar();
      // Optionally open the new draft in the editor
      showEditor && showEditor(newDraftId);
    } catch (error) {
      console.error("Failed to repurpose content:", error);
      toast.error("Failed to repurpose draft");
    }
  };

  // Status indicator
  const getStatusIndicator = () => {
    switch (item.status) {
      case "pending_approval":
        return <span className="text-yellow-400 text-xs">⏳ Pending</span>;
      case "draft":
      default:
        return null;
    }
  };

  const formatDate = () => {
    if (item.status === "scheduled" && item.scheduledFor) {
      return new Date(item.scheduledFor).toLocaleString("en-US", {
        dateStyle: "short",
        timeStyle: "short",
      });
    }
    return new Date(item.createdAt).toLocaleDateString();
  };

  const handleSelect = () => {
    if (setSelectionMode) setSelectionMode(true);
    if (setSelectedIds)
      setSelectedIds((prev: Set<string>) => {
        const next = new Set(prev);
        next.add(item.id);
        return next;
      });
    setShowMenu(false);
  };

  const {
    name: accountName,
    handle: accountHandle,
    profileImageUrl: accountProfileImageUrl,
    getCurrentVerificationType,
  } = useUserAccount();

  // Helper to get team owner's social account (copied from Main.tsx)
  const getTeamOwnerSocialAccount = () => {
    if (!item.teamId || !socialAccountTeamMemberships) {
      return null;
    }
    for (const membership of socialAccountTeamMemberships) {
      const team = membership.teams.find((t) => t.id === item.teamId);
      if (team && team.ownerSocialAccount) {
        return team.ownerSocialAccount;
      }
    }
    return null;
  };

  async function handleDownloadTweets({
    draft,
    teamOwnerSocialAccount,
    accountName,
    accountHandle,
    accountProfileImageUrl,
    getCurrentVerificationType,
  }: {
    draft: Content;
    teamOwnerSocialAccount: Partial<SocialAccount> | null;
    accountName: string;
    accountHandle: string;
    accountProfileImageUrl: string;
    getCurrentVerificationType: (() => string | null) | undefined;
  }) {
    if (!draft || !draft.posts || !draft.posts.twitter) return;
    // Author info
    const authorName =
      teamOwnerSocialAccount?.displayName ||
      teamOwnerSocialAccount?.username ||
      accountName;
    const authorHandle = teamOwnerSocialAccount?.username
      ? `@${teamOwnerSocialAccount.username}`
      : accountHandle;
    const authorAvatar =
      teamOwnerSocialAccount?.profileImageUrl ||
      accountProfileImageUrl ||
      "/logo.png";
    let verifiedType =
      teamOwnerSocialAccount?.metadata?.verifiedType ||
      teamOwnerSocialAccount?.metadata?.verified_type ||
      getCurrentVerificationType?.() ||
      "blue";
    // Date/time
    const now = new Date();
    const dateStr = now.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    // Random metrics
    function formatK(num: number) {
      if (num >= 1000) {
        return (num / 1000).toFixed(num % 1000 === 0 ? 0 : 1) + "k";
      }
      return num.toString();
    }
    function getRandomMetrics() {
      const retweets = Math.floor(Math.random() * 1901) + 100; // 100-2000
      const likes = retweets + Math.floor(Math.random() * 4901) + 100; // likes > retweets
      return {
        likes: formatK(likes),
        retweets: formatK(retweets),
      };
    }
    // Create a hidden container
    const container = document.createElement("div");
    container.style.position = "fixed";
    container.style.left = "-9999px";
    container.style.top = "0";
    container.style.pointerEvents = "none";
    container.style.display = "none";
    document.body.appendChild(container);
    // Render each tweet card
    const tweetNodes = [];
    for (let i = 0; i < draft.posts.twitter.length; i++) {
      const post = draft.posts.twitter[i];
      let mediaUrl = null;
      let hasImage = false;
      if (
        post.media &&
        Array.isArray(post.media.mediaIds) &&
        post.media.mediaIds.length > 0
      ) {
        // eslint-disable-next-line no-await-in-loop
        mediaUrl = await getMediaFile(post.media.mediaIds[0]);
        // Check if it's an image (not video)
        if (mediaUrl && /\.(jpg|jpeg|png|gif|webp)$/i.test(mediaUrl)) {
          hasImage = true;
        }
      }
      const node = document.createElement("div");
      container.appendChild(node);
      // Render React component into node (React 18+)
      const root = createRoot(node);
      root.render(
        <TweetImageCard
          authorName={authorName}
          authorHandle={authorHandle}
          authorAvatar={authorAvatar}
          verifiedType={verifiedType}
          content={post.content}
          date={dateStr}
          metrics={getRandomMetrics()}
          mediaUrl={mediaUrl}
        />
      );
      tweetNodes.push({ node, root });
    }
    // Wait a tick for rendering
    await new Promise((r) => setTimeout(r, 100));
    // Export each as image
    for (let i = 0; i < tweetNodes.length; i++) {
      const { node, root } = tweetNodes[i];
      // Determine export size based on presence of image
      const hasImage = node.querySelector("img[src]") !== null;
      const size = hasImage ? 1500 : 1000;
      try {
        const dataUrl = await htmlToImage.toPng(node, {
          width: size,
          height: size,
          backgroundColor: "#fff",
        });
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = `tweet_${i + 1}.png`;
        link.click();
      } catch (e) {
        toast.error("Failed to export tweet image");
      } finally {
        root.unmount();
      }
    }
    // Cleanup
    document.body.removeChild(container);
  }

  return (
    <div
      className={`
        relative p-4 cursor-pointer transition-all duration-200 border-b border-gray-800
        ${
          isSelected
            ? "bg-gray-800 border-l-4 border-blue-500 border-b-gray-700"
            : "hover:bg-gray-800"
        }
      `}
    >
      <div className="flex items-start group">
        {/* Selection Checkbox */}
        {isSelectable && (
          <div className="flex items-center mr-3 mt-1">
            <button
              className={`w-5 h-5 flex items-center justify-center rounded border-2 transition-colors duration-150 focus:outline-none ${
                isChecked
                  ? "bg-blue-500 border-blue-500"
                  : "bg-gray-900 border-gray-700 hover:border-blue-400"
              }`}
              onClick={(e) => {
                e.stopPropagation();
                onCheck && onCheck();
              }}
              aria-label={isChecked ? "Deselect" : "Select"}
              tabIndex={0}
            >
              {isChecked && (
                <svg
                  className="w-3 h-3 text-white"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  viewBox="0 0 16 16"
                >
                  <polyline points="3.5 8.5 7 12 13 5" />
                </svg>
              )}
            </button>
          </div>
        )}
        <div className="flex-1 min-w-0" onClick={onClick}>
          {(() => {
            const posts =
              (
                item.posts as Record<
                  string,
                  import("@/types/drafts").ContentPost[]
                >
              ).twitter ?? [];
            return (
              <>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-400">
                      {posts.length > 1 ? "🧵 Thread" : "💭 Post"}
                    </span>
                    {getStatusIndicator()}
                    {item.campaignId && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="ml-1 text-yellow-400 align-middle inline-flex">
                              <Megaphone size={14} className="inline-block" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top">
                            Linked to campaign
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                    {item.slotId && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="ml-1 text-blue-400 align-middle inline-flex">
                              <Gavel size={14} className="inline-block" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top">
                            Linked to slot
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </div>
                  <span className="text-xs text-gray-500">{formatDate()}</span>
                </div>
                <p className="text-gray-300 text-sm leading-relaxed">
                  {truncatedPreview || (
                    <span className="text-gray-500 italic">
                      {posts.length > 1 ? "Empty thread" : "Empty post"}
                    </span>
                  )}
                </p>
                {/* Additional metadata */}
                <div className="mt-1 text-xs text-gray-500">
                  {posts.length} {posts.length === 1 ? "post" : "posts"}
                </div>
              </>
            );
          })()}
        </div>

        {/* Menu button */}
        <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={handleMenuToggle}
            className="p-1 hover:bg-gray-700 rounded-full"
            aria-label="More options"
          >
            <svg
              className="w-4 h-4 text-gray-400"
              viewBox="0 0 16 16"
              fill="currentColor"
            >
              <circle cx="8" cy="2" r="1.5" />
              <circle cx="8" cy="8" r="1.5" />
              <circle cx="8" cy="14" r="1.5" />
            </svg>
          </button>
        </div>

        {/* Dropdown menu */}
        {showMenu && (
          <div
            ref={menuRef}
            className="absolute right-4 top-8 z-50 w-56 bg-gray-900 rounded-lg shadow-lg border border-gray-700"
          >
            <div className="py-1 max-h-60 overflow-y-auto">
              {!showCopyMenu ? (
                <React.Fragment>
                  {/* Select option for bulk selection */}
                  <button
                    onClick={handleSelect}
                    className="w-full px-4 py-2 text-sm text-left text-gray-300 hover:bg-gray-800 flex items-center gap-2"
                  >
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <rect x="3" y="3" width="14" height="14" rx="3" />
                      <polyline points="6 10 9 13 14 7" />
                    </svg>
                    Select
                  </button>
                  <button
                    onClick={handleShare}
                    className="w-full px-4 py-2 text-sm text-left text-gray-300 hover:bg-gray-800 flex items-center gap-2"
                  >
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
                    </svg>
                    Share
                  </button>

                  <button
                    onClick={() => {
                      const otherTeams = teams.filter(
                        (t) => t.id !== item.teamId
                      );
                      if (otherTeams.length === 0) {
                        toast("No other teams available");
                        setShowMenu(false);
                        setShowCopyMenu(false);
                        return;
                      }
                      setShowCopyMenu(true);
                    }}
                    className="w-full px-4 py-2 text-sm text-left text-gray-300 hover:bg-gray-800 flex items-center gap-2"
                  >
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M16 4H8a2 2 0 00-2 2v14l4-4h6a2 2 0 002-2V6a2 2 0 00-2-2z" />
                    </svg>
                    Copy to Team
                  </button>

                  {/* Repurpose option for published items */}
                  {item.status === "published" && (
                    <button
                      onClick={handleRepurpose}
                      className="w-full px-4 py-2 text-sm text-left text-gray-300 hover:bg-gray-800 flex items-center gap-2"
                    >
                      <svg
                        className="w-4 h-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M12 20v-6m0 0l-3 3m3-3l3 3M6 8v8a2 2 0 002 2h8a2 2 0 002-2V8" />
                        <path d="M16 4h-1V2a1 1 0 00-1-1h-4a1 1 0 00-1 1v2H8a2 2 0 00-2 2v2h12V6a2 2 0 00-2-2z" />
                      </svg>
                      Repurpose
                    </button>
                  )}

                  <button
                    onClick={() => {
                      window.open(
                        `/content/preview/twitter/${item.id}`,
                        "_blank"
                      );
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2 text-sm text-left text-gray-300 hover:bg-gray-800 flex items-center gap-2"
                  >
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    Preview
                  </button>

                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            const draft = item;
                            const teamOwnerSocialAccount =
                              getTeamOwnerSocialAccount();
                            await handleDownloadTweets({
                              draft,
                              teamOwnerSocialAccount,
                              accountName,
                              accountHandle,
                              accountProfileImageUrl,
                              getCurrentVerificationType,
                            });
                          }}
                          className="w-full px-4 py-2 text-sm text-left text-gray-300 hover:bg-gray-800 flex items-center gap-2"
                        >
                          <svg
                            className="w-4 h-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            <polyline points="16 10 12 14 8 10" />
                          </svg>
                          Download as images
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="left">
                        Download tweets as images
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>

                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={handleDeleteClick}
                          className={`w-full px-4 py-2 text-sm text-left flex items-center gap-2 hover:bg-gray-800 rounded-lg transition-colors duration-150
                            ${item.status === "pending_approval" || item.campaignId || item.slotId ? "text-gray-500 cursor-not-allowed bg-gray-900" : "text-red-400"}
                          `}
                          disabled={
                            item.status === "pending_approval" ||
                            !!item.campaignId ||
                            !!item.slotId
                          }
                        >
                          <svg
                            className="w-4 h-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          {item.status === "pending_approval"
                            ? "Cannot Delete"
                            : item.campaignId || item.slotId
                              ? "Cannot Delete"
                              : "Delete"}
                        </button>
                      </TooltipTrigger>
                      {(item.status === "pending_approval" ||
                        item.campaignId ||
                        item.slotId) && (
                        <TooltipContent side="left">
                          {item.status === "pending_approval"
                            ? "Cannot delete drafts pending approval."
                            : "Cannot delete drafts linked to a campaign or slot."}
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </TooltipProvider>

                  <button
                    onClick={() => {
                      // Trigger schedule modal in editor
                      window.dispatchEvent(
                        new CustomEvent("openSidebarActionModal", {
                          detail: { draftId: item.id, action: "schedule" },
                        })
                      );
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2 text-sm text-left text-gray-300 hover:bg-gray-800 flex items-center gap-2"
                  >
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 6v6l4 2" />
                    </svg>
                    Schedule
                  </button>
                  <button
                    onClick={() => {
                      // Trigger publish modal in editor
                      window.dispatchEvent(
                        new CustomEvent("openSidebarActionModal", {
                          detail: { draftId: item.id, action: "publish" },
                        })
                      );
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2 text-sm text-left text-blue-400 hover:bg-blue-900 flex items-center gap-2"
                  >
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M22 2L11 13" />
                      <path d="M22 2l-7 20-4-9-9-4 20-7z" />
                    </svg>
                    Publish
                  </button>
                </React.Fragment>
              ) : (
                <>
                  {teams
                    .filter((t) => t.id !== item.teamId)
                    .map((team) => (
                      <button
                        key={team.id}
                        onClick={() => handleCopyToTeam(team.id)}
                        className="w-full px-4 py-2 text-sm text-left text-gray-300 hover:bg-gray-800 flex items-center gap-2"
                      >
                        {team.name}
                      </button>
                    ))}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Confirmation dialog */}
      <ConfirmDialog
        isOpen={showConfirmDialog}
        onClose={() => setShowConfirmDialog(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Content"
        message="Are you sure you want to delete this content? This action cannot be undone."
      />

      {/* Platform icons at bottom right */}
      <div className="absolute bottom-2 right-4 flex gap-2 items-center">
        {Object.entries(item.posts || {}).map(([platform, posts]) => {
          if (!Array.isArray(posts) || posts.length === 0) return null;
          // Only show if at least one post has non-empty content or non-empty media
          const hasContent = posts.some(
            (p) =>
              (p.content && p.content.trim().length > 0) ||
              (p.media?.mediaIds && p.media.mediaIds.length > 0)
          );
          if (!hasContent) return null;
          if (platform === "twitter")
            return (
              <IconBrandX key="twitter" title="Twitter/X" className="w-4 h-4" />
            );
          if (platform === "linkedIn")
            return (
              <IconBrandLinkedin
                key="linkedIn"
                title="LinkedIn"
                className="w-4 h-4"
              />
            );
          if (platform === "tiktok")
            return (
              <IconBrandTiktok
                key="tiktok"
                title="TikTok"
                className="w-4 h-4"
              />
            );
          // Add more platforms as needed
          return null;
        })}
      </div>
    </div>
  );
}
