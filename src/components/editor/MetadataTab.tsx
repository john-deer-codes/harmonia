// src/components/editor/MetadataTab.tsx
import React, { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { useEditor } from "./context/Editor";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import {
  FileCheck,
  ChevronDown,
  ChevronRight,
  WandSparkles,
  Loader2,
} from "lucide-react";
import { ContentMetadata, Tag, Content } from "@/types/drafts";
import { UnifiedChecklist } from "./UnifiedChecklist";
import { cn } from "@/utils/ts-merge";
import { useTeam } from "./context/TeamContext";
import { useUserAccount } from "./context/account";
import { collapsibleSectionManager } from "@/utils/collapsibleSectionManager";
import CreatorSlots from "./CreatorSlots";
import BrandCampaignSlots from "./BrandCampaignSlot";
import { TagsInput } from "./TagsSection";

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

interface CollapsibleSectionProps {
  id: string;
  title: string;
  defaultExpanded?: boolean;
  className?: string;
  children: React.ReactNode;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  id,
  title,
  defaultExpanded = true,
  className,
  children,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadInitialState = async () => {
      if (typeof window !== "undefined") {
        try {
          const expanded = await collapsibleSectionManager.getSectionExpanded(
            id,
            defaultExpanded
          );
          setIsExpanded(expanded);
        } catch (error) {
          console.error("Error loading section state:", error);
          setIsExpanded(defaultExpanded);
        } finally {
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    };
    loadInitialState();
  }, [id, defaultExpanded]);

  const toggleExpanded = async () => {
    const newExpandedState = !isExpanded;
    setIsExpanded(newExpandedState);

    if (typeof window !== "undefined") {
      try {
        await collapsibleSectionManager.setSectionExpanded(
          id,
          newExpandedState
        );
      } catch (error) {
        console.error("Error saving section state:", error);
      }
    }
  };

  return (
    <div className={cn("border-b border-gray-800", className)}>
      <div
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-800/50 transition-colors group"
        onClick={toggleExpanded}
      >
        <h3 className="text-sm font-medium text-gray-400">{title}</h3>
        {isExpanded ? (
          <ChevronDown
            size={16}
            className="text-gray-400 transition-transform duration-300 group-hover:rotate-180"
          />
        ) : (
          <ChevronRight
            size={16}
            className="text-gray-400 transition-transform duration-300 group-hover:rotate-90"
          />
        )}
      </div>
      {isExpanded && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
};

interface MetadataTabProps {
  className?: string;
}

const MetadataTab: React.FC<MetadataTabProps> = ({ className }) => {
  const {
    editorState,
    loadDraft,
    loadScheduledItem,
    activeTab,
    setSubmitModalOpen,
    refreshCounter,
    hideEditor,
    refreshSidebar,
    saveDraft,
  } = useEditor();

  const { selectedTeamId, isTeamAdmin, teams } = useTeam();
  const { id: userId } = useUserAccount();
  const { syncStatus } = useDraftStorage();

  const [extraData, setExtraData] = useState<{
    campaignId: string | undefined;
    slotId: string | undefined;
  }>({
    campaignId: undefined,
    slotId: undefined,
  });

  const [draftData, setDraftData] = useState<ContentMetadata>({
    title: "Draft title...",
    createdAt: new Date(),
    lastEdited: new Date(),
    tags: [],
    stats: {
      wordCount: 0,
      characterCount: 0,
      readingTime: "0s",
      postCount: 0,
    },
  });

  const [currentContent, setCurrentContent] = useState<string>("");
  const [isGeneratingTitle, setIsGeneratingTitle] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const calculateStats = useCallback(
    (content: string, postCount: number = 1): ContentMetadata["stats"] => {
      const trimmedContent = content.trim();
      const words = trimmedContent ? trimmedContent.split(/\s+/).length : 0;
      const chars = content.length;
      const readingTimeMinutes = Math.ceil(words / 250);
      const readingTime =
        readingTimeMinutes < 1
          ? `${Math.ceil(words / 3)}s`
          : `${readingTimeMinutes}m`;

      return {
        wordCount: words,
        characterCount: chars,
        readingTime,
        postCount,
      };
    },
    []
  );

  const generateTitle = useCallback(async (content: string) => {
    if (!content.trim()) return;

    setIsGeneratingTitle(true);
    try {
      // TODO: Replace with actual AI title generation API call
      const response = await fetch("/api/ai/generate-title", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate title");
      }

      const { title } = await response.json();

      setDraftData((prev) => ({
        ...prev,
        title: title || "Generated Title",
      }));
    } catch (error) {
      console.error("Error generating title:", error);
      // Fallback: Use first few words of content
      const fallbackTitle = content.split(" ").slice(0, 5).join(" ") + "...";
      setDraftData((prev) => ({
        ...prev,
        title: fallbackTitle,
      }));
    } finally {
      setIsGeneratingTitle(false);
    }
  }, []);

  useEffect(() => {
    const getContentData = async () => {
      try {
        setIsLoading(true);

        const content: Content | null =
          activeTab === "scheduled" || activeTab === "published"
            ? await loadScheduledItem()
            : await loadDraft();

        if (!content) {
          setIsLoading(false);
          return;
        }

        let contentText = "";
        let postCount = 1;
        let tags: Tag[] = [];
        let campaignId: string | undefined;
        let slotId: string | undefined;

        // Extract content from posts
        contentText = content.posts.map((post) => post.content).join("\n");
        postCount = content.posts.length;
        tags =
          content.tags?.map((tag, idx) => {
            if (typeof tag === "string") {
              return { id: `tag-${idx}`, name: tag };
            }
            return tag as Tag;
          }) || [];
        campaignId = content.campaignId;
        slotId = content.slotId;

        // Store the current content for title generation
        setCurrentContent(contentText);

        // Set extra data for campaign/slot information
        setExtraData({
          campaignId,
          slotId,
        });

        const stats = calculateStats(contentText, postCount);

        // Use the content's own lastSaved field, fallback to createdAt
        const lastEditedTime = content.lastSaved
          ? new Date(content.lastSaved)
          : new Date(content.createdAt);

        setDraftData({
          title:
            contentText.split(" ").slice(0, 5).join(" ") + "..." ||
            "Untitled Draft",
          createdAt: new Date(content.createdAt),
          lastEdited: lastEditedTime,
          tags,
          stats,
        });
      } catch (error) {
        console.error("Error loading content data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    getContentData();
  }, [
    activeTab,
    loadDraft,
    loadScheduledItem,
    editorState.selectedDraftType,
    editorState.selectedDraftId,
    refreshCounter,
    calculateStats,
  ]);

  const handleTagsChange = useCallback(
    async (newTags: Tag[]) => {
      // Optimistically update UI
      setDraftData((prev) => ({ ...prev, tags: newTags }));
      try {
        const content: Content | null =
          activeTab === "scheduled" || activeTab === "published"
            ? await loadScheduledItem()
            : await loadDraft();

        if (!content) return;

        // Convert Tag objects to strings for storage
        const tagStrings = newTags.map((tag) => tag.name);

        const updatedContent: Content = {
          ...content,
          tags: tagStrings,
        };

        await saveDraft(updatedContent, true);

        refreshSidebar();
      } catch (error) {
        // Rollback if save fails
        console.error("Error saving tags:", error);
        toast.error("Failed to save tags");

        // Reload content to get current state
        try {
          const content =
            activeTab === "scheduled" || activeTab === "published"
              ? await loadScheduledItem()
              : await loadDraft();

          if (content) {
            const currentTags =
              content.tags?.map((tag, idx) => {
                if (typeof tag === "string") {
                  return { id: `tag-${idx}`, name: tag };
                }
                return tag as Tag;
              }) || [];

            setDraftData((prev) => ({ ...prev, tags: currentTags }));
          }
        } catch (reloadError) {
          console.error(
            "Error reloading content after tag save failure:",
            reloadError
          );
        }
      }
    },
    [activeTab, loadDraft, loadScheduledItem, saveDraft, refreshSidebar]
  );

  return (
    <div
      className={cn(
        "w-full bg-transparent overflow-y-auto max-h-screen",
        "md:border-l md:border-gray-800",
        className
      )}
    >
      {/* Title Section */}
      <CollapsibleSection
        id="metadata-details"
        title="Draft Details"
        defaultExpanded={true}
      >
        <div className="flex justify-between items-start gap-2 w-full">
          <input
            type="text"
            value={draftData.title}
            onChange={(e) =>
              setDraftData((prev) => ({ ...prev, title: e.target.value }))
            }
            placeholder="Draft title..."
            className="text-xl font-medium bg-transparent border-0 outline-none w-full focus:outline-none focus:ring-0 text-white placeholder-gray-500"
          />
          <button
            onClick={() => {
              if (currentContent.trim()) {
                generateTitle(currentContent);
              }
            }}
            disabled={isGeneratingTitle || !currentContent.trim()}
            className="p-1 hover:bg-gray-700 rounded transition-colors disabled:opacity-50"
            title="Generate title with AI"
          >
            {isGeneratingTitle ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <WandSparkles className="w-4 h-4 text-purple-400" />
            )}
          </button>
        </div>

        <div className="flex flex-col space-y-1 text-sm text-gray-500 mt-3">
          <div className="flex justify-between w-full">
            <span>Created</span>
            <span>{formatTimeAgo(draftData.createdAt)}</span>
          </div>
          <div className="flex justify-between w-full">
            <span>Last edited</span>
            <span className="flex items-center gap-2">
              {formatTimeAgo(draftData.lastEdited)}
              {syncStatus.pending > 0 && (
                <span
                  className="w-2 h-2 bg-orange-400 rounded-full animate-pulse"
                  title="Sync pending"
                />
              )}
              {syncStatus.failed > 0 && (
                <span
                  className="w-2 h-2 bg-red-400 rounded-full"
                  title="Sync failed"
                />
              )}
            </span>
          </div>
          {syncStatus.pending > 0 && (
            <div className="text-xs text-orange-400">Saving changes...</div>
          )}
        </div>
      </CollapsibleSection>

      {/* Stats Section */}
      <CollapsibleSection
        id="metadata-statistics"
        title="Statistics"
        defaultExpanded={true}
      >
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Words</span>
            <span className="font-medium text-gray-300">
              {draftData.stats.wordCount}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Characters</span>
            <span className="font-medium text-gray-300">
              {draftData.stats.characterCount}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Reading time</span>
            <span className="font-medium text-gray-300">
              {draftData.stats.readingTime}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">No. of Posts</span>
            <span className="font-medium text-gray-300">
              {draftData.stats.postCount}
            </span>
          </div>
        </div>
      </CollapsibleSection>

      {/* Tags Section */}
      <CollapsibleSection
        id="metadata-tags"
        title="Tags"
        defaultExpanded={true}
      >
        <TagsInput
          tags={draftData.tags}
          onChange={handleTagsChange}
          disabled={activeTab !== "drafts"}
        />
        {activeTab !== "drafts" && (
          <p className="text-xs text-gray-500 mt-2">
            Switch to draft mode to edit tags
          </p>
        )}
      </CollapsibleSection>

      {/* Team Information Section */}
      <CollapsibleSection
        id="metadata-team"
        title="Team"
        defaultExpanded={true}
      >
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-500">Selected Team</span>
            <span className="font-medium text-gray-300">
              {teams?.find((t) => t.id === selectedTeamId)?.name || "Personal"}
            </span>
          </div>
          {selectedTeamId && selectedTeamId !== userId && (
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Role</span>
              <span className="font-medium text-gray-300">
                {teams?.find((t) => t.id === selectedTeamId)?.role || "Member"}
              </span>
            </div>
          )}
        </div>
      </CollapsibleSection>

      {/* Checklist Section */}
      <CollapsibleSection
        id="metadata-checklist"
        title="Checklist"
        defaultExpanded={true}
      >
        <UnifiedChecklist />
      </CollapsibleSection>

      {/* Submit Button Section - Only show for team content (not personal) */}
      {selectedTeamId && selectedTeamId !== userId && (
        <CollapsibleSection
          id="metadata-review"
          title="Content Review"
          defaultExpanded={true}
        >
          {editorState.selectedItemStatus === "pending_approval" ? (
            <div className="p-3 bg-yellow-900/30 rounded-md">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></span>
                <span className="text-yellow-400 text-sm font-medium">
                  Pending Review
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                This content has been submitted for review and is awaiting
                approval.
              </p>
            </div>
          ) : editorState.selectedItemStatus === "approved" ? (
            <div className="p-3 bg-green-900/30 rounded-md">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-400 rounded-full"></span>
                <span className="text-green-400 text-sm font-medium">
                  Approved
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                This content has been approved for publishing.
              </p>
            </div>
          ) : editorState.selectedItemStatus === "rejected" ? (
            <div className="p-3 bg-red-900/30 rounded-md">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-red-400 rounded-full"></span>
                <span className="text-red-400 text-sm font-medium">
                  Rejected
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                This content was rejected. Please revise and resubmit.
              </p>
            </div>
          ) : (
            <button
              onClick={() => setSubmitModalOpen(true)}
              className="px-4 py-2 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition-colors flex items-center justify-center gap-2 w-full"
            >
              <FileCheck size={18} />
              Submit for review
            </button>
          )}
        </CollapsibleSection>
      )}

      {/* Approval Actions - Only shown for team admins on pending content */}
      {selectedTeamId &&
        isTeamAdmin(selectedTeamId) &&
        editorState.selectedItemStatus === "pending_approval" && (
          <CollapsibleSection
            id="metadata-admin-actions"
            title="Admin Actions"
            defaultExpanded={true}
          >
            <div className="flex gap-3">
              <button
                className="px-3 py-2 bg-green-600 text-white rounded-full hover:bg-green-700 transition-colors flex-1"
                onClick={async () => {
                  try {
                    const contentId = editorState.selectedDraftId;
                    const contentType = editorState.selectedDraftType;
                    if (!contentId || !contentType || !selectedTeamId) return;

                    const response = await fetch("/api/team/content/approval", {
                      method: "PATCH",
                      headers: {
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({
                        action: "approve",
                        contentId,
                        contentType,
                        teamId: selectedTeamId,
                      }),
                    });

                    if (!response.ok) {
                      throw new Error("Failed to approve content");
                    }

                    toast.success("Content approved successfully");
                    hideEditor();
                    refreshSidebar();
                  } catch (error) {
                    console.error("Error approving content:", error);
                    toast.error(
                      "Failed to approve content: " +
                        (error instanceof Error
                          ? error.message
                          : "Unknown error")
                    );
                  }
                }}
              >
                Approve
              </button>
              <button
                className="px-3 py-2 bg-red-600 text-white rounded-full hover:red-700 transition-colors flex-1"
                onClick={async () => {
                  try {
                    const reason = prompt(
                      "Please provide a reason for rejection:"
                    );
                    if (reason === null) return; // User cancelled
                    if (reason.trim() === "") {
                      toast.error("A rejection reason is required");
                      return;
                    }

                    const contentId = editorState.selectedDraftId;
                    const contentType = editorState.selectedDraftType;
                    if (!contentId || !contentType || !selectedTeamId) return;

                    const response = await fetch("/api/team/content/approval", {
                      method: "PATCH",
                      headers: {
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({
                        action: "reject",
                        contentId,
                        contentType,
                        teamId: selectedTeamId,
                        rejectionReason: reason,
                      }),
                    });

                    if (!response.ok) {
                      throw new Error("Failed to reject content");
                    }

                    toast.success("Content rejected successfully");
                    hideEditor();
                    refreshSidebar();
                  } catch (error) {
                    console.error("Error rejecting content:", error);
                    toast.error(
                      "Failed to reject content: " +
                        (error instanceof Error
                          ? error.message
                          : "Unknown error")
                    );
                  }
                }}
              >
                Reject
              </button>
            </div>
          </CollapsibleSection>
        )}

      {/* Creator Slots Section */}
      {extraData.slotId && (
        <CollapsibleSection
          id="metadata-creator-slots"
          title="Creator Slots"
          defaultExpanded={true}
        >
          <CreatorSlots />
        </CollapsibleSection>
      )}

      {/* Brand Slots Section */}
      {extraData.campaignId && (
        <CollapsibleSection
          id="metadata-brand-slots"
          title="Campaign Slots"
          defaultExpanded={true}
        >
          <BrandCampaignSlots />
        </CollapsibleSection>
      )}
    </div>
  );
};

export default MetadataTab;
