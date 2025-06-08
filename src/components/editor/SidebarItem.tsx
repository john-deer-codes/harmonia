// src/components/editor/SidebarItem.tsx
import React, { useState, useRef, useEffect, useMemo } from "react";
import { Tweet, Thread } from "@/types/drafts";
import ConfirmDialog from "./ConfirmDialog";
import SharedDraftModal from "./SharedDraftModal";
import { useEditor } from "./context/Editor";
import { useDraftStorage } from "@/hooks/useDraftStorage";

interface SidebarItemProps {
  item: Tweet | Thread;
  isSelected: boolean;
  onClick: () => void;
  onDelete: (id: string) => void;
}

export function SidebarItem({
  item,
  isSelected,
  onClick,
  onDelete,
}: SidebarItemProps) {
  const [showMenu, setShowMenu] = useState(false);
  const { hideEditor } = useEditor();
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [preview, setPreview] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  const isThread = "tweetIds" in item;

  // Use the new storage hook
  const { deleteTweet, deleteThread, getTweet, getThreadWithTweets } =
    useDraftStorage();

  // Load preview content
  const loadPreview = async () => {
    try {
      if (isThread) {
        // For threads, get the first tweet's content
        const threadWithTweets = await getThreadWithTweets(item.id);
        const firstTweet = threadWithTweets?.tweets[0];
        setPreview(firstTweet?.content || "");
      } else {
        // For standalone tweets, use the content directly
        setPreview((item as Tweet).content || "");
      }
    } catch (error) {
      console.error("Failed to load preview:", error);
      setPreview("");
    }
  };

  useEffect(() => {
    loadPreview();
  }, [item.id, isThread, item]);

  const truncatedPreview = useMemo(
    () => preview.slice(0, 50) + (preview.length > 50 ? "..." : ""),
    [preview]
  );

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleConfirmDelete = async () => {
    try {
      if (isThread) {
        await deleteThread(item.id);
      } else {
        await deleteTweet(item.id);
      }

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
    setShowShareModal(true);
  };

  const handleMenuToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(!showMenu);
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);
    setShowConfirmDialog(true);
  };

  // Status indicator
  const getStatusIndicator = () => {
    switch (item.status) {
      case "pending_approval":
        return <span className="text-yellow-400 text-xs">⏳ Pending</span>;
      case "scheduled":
        return <span className="text-blue-400 text-xs">📅 Scheduled</span>;
      case "published":
        return <span className="text-green-400 text-xs">✅ Published</span>;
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
      <div className="flex justify-between items-start group" onClick={onClick}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-400">
                {isThread ? "🧵 Thread" : "💭 Tweet"}
              </span>
              {getStatusIndicator()}
            </div>
            <span className="text-xs text-gray-500">{formatDate()}</span>
          </div>

          <p className="text-gray-300 text-sm leading-relaxed">
            {truncatedPreview || (
              <span className="text-gray-500 italic">
                {isThread ? "Empty thread" : "Empty tweet"}
              </span>
            )}
          </p>

          {/* Additional metadata for threads */}
          {isThread && (
            <div className="mt-1 text-xs text-gray-500">
              {(item as Thread).tweetIds?.length || 0} tweets
            </div>
          )}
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
            className="absolute right-4 top-8 z-50 w-48 bg-gray-900 rounded-lg shadow-lg border border-gray-700"
          >
            <div className="py-1">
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
                onClick={handleDeleteClick}
                className="w-full px-4 py-2 text-sm text-left text-red-400 hover:bg-gray-800 flex items-center gap-2"
                disabled={item.status === "pending_approval"}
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
                  : "Delete"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation dialog */}
      <ConfirmDialog
        isOpen={showConfirmDialog}
        onClose={() => setShowConfirmDialog(false)}
        onConfirm={handleConfirmDelete}
        title="Confirm Deletion"
        message={`Are you sure you want to delete this ${
          isThread ? "thread" : "tweet"
        }? This action cannot be undone.`}
      />

      {/* Share modal */}
      <SharedDraftModal
        isOpen={showShareModal}
        draftId={item.id}
        draftType={isThread ? "thread" : "tweet"}
        onClose={() => setShowShareModal(false)}
      />
    </div>
  );
}
