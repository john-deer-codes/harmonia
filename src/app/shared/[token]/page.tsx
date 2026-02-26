// /app/shared/[token]/page.tsx

"use client";
import React, { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import { Content, CommentMetadata, Comment } from "@/types/drafts";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ReadOnlyTweetViewer from "../../../components/editor/ReadOnlyTweetViewer";
import { CommentList } from "@/components/comments/CommentList";
import { CommentForm } from "@/components/comments/CommentForm";
import DraftApproval from "./DraftApproval";
import { Loader2 } from "lucide-react";
import { useUserAccount } from "@/components/editor/context/account";
import LoadingState from "@/components/ui/LoadingState";
import ErrorState from "@/components/ui/ErrorState";
import Header from "@/components/shared/Header";
import toast from "react-hot-toast";
import { EmojiProvider } from "@/components/editor/context/EmojiContext";
import VerificationBadge, {
  BadgeVariant,
} from "@/components/editor/VerificationBadge";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";

export default function SharedDraftPage() {
  const params = useParams();
  const [draft, setDraft] = useState<Content | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [filter, setFilter] = useState<"all" | "resolved" | "unresolved">(
    "all"
  );
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [author, setAuthor] = useState<{
    name: string;
    handle: string;
    profileUrl?: string;
    verifiedType?: string;
  } | null>(null);
  const [teamOwner, setTeamOwner] = useState<{
    name: string;
    handle: string;
    profileUrl?: string;
    verifiedType?: string;
  } | null>(null);
  const [selectedText, setSelectedText] = useState<CommentMetadata | null>(
    null
  );
  const [selectedPostPosition, setSelectedPostPosition] = useState<
    number | null
  >(null);
  const [showCommentForm, setShowCommentForm] = useState(false);
  const [activeView, setActiveView] = useState<"draft" | "comments">("draft");
  const [sharedDraftData, setSharedDraftData] = useState<any>();
  const [permissions, setPermissions] = useState({
    canView: false,
    canComment: false,
    canEdit: false,
    canApprove: false,
  });
  const [contentRefs, setContentRefs] = useState<
    React.RefObject<HTMLDivElement>[]
  >([]);
  const draftContentRef = useRef<HTMLDivElement>(null);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  // Remove AccessRevokedModal state
  // Use router for redirect
  const router = useRouter();
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [creatorId, setCreatorId] = useState<string | null>(null);
  const [buyerId, setBuyerId] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [campaignOwnerId, setCampaignOwnerId] = useState<string | null>(null);
  const [campaignCreatorId, setCampaignCreatorId] = useState<string | null>(
    null
  );
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [contextMenuPosition, setContextMenuPosition] = useState<{
    x: number;
    y: number;
  }>({
    x: 0,
    y: 0,
  });

  // Add revision state
  const [revisionInfo, setRevisionInfo] = useState<{
    revisionsUsed: number;
    maxRevisions: number;
  } | null>(null);

  // Platform selection state
  const [selectedPlatform, setSelectedPlatform] = useState<string>("twitter");
  const [availablePlatforms, setAvailablePlatforms] = useState<string[]>([
    "twitter",
  ]);

  // Grab current user & social-account details from the global context
  const userAccount = useUserAccount();
  const currentSocialAccount = userAccount.getCurrentSocialAccount?.();
  const currentTeam = userAccount.getCurrentTeam?.();

  // Derived helpers (used in comment authoring & permission checks)
  const currentAccountId = currentSocialAccount?.id || userAccount.id;
  const currentAccountDisplayName =
    userAccount.getCurrentDisplayName?.() || userAccount.name || "Anonymous";
  const currentAccountProfileUrl = currentSocialAccount?.profileImageUrl;

  const filteredComments = comments.filter((comment) => {
    if (filter === "all") return true;
    if (filter === "resolved") return comment.resolved;
    return !comment.resolved;
  });

  // Use revisionInfo from API response
  useEffect(() => {
    if (sharedDraftData?.revisionInfo) {
      setRevisionInfo(sharedDraftData.revisionInfo);
    }
  }, [sharedDraftData]);

  const fetchDraft = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/shared/${params.token}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to load draft");
      }

      const data = await response.json();
      setSharedDraftData(data);
      setPermissions(
        data.permissions || {
          canView: false,
          canComment: false,
          canEdit: false,
          canApprove: false,
        }
      );

      // Use the new API response shape for author
      setAuthor({
        name: data.author?.displayName || data.author?.name || "",
        handle: data.author?.username || "",
        profileUrl: data.author?.profileImageUrl || undefined,
        verifiedType: data.author?.verifiedType || undefined,
      });

      // Set team owner data if available
      if (data.team?.owner) {
        setTeamOwner({
          name: data.team.owner.displayName || data.team.owner.name || "",
          handle: data.team.owner.username || "",
          profileUrl: data.team.owner.profileImageUrl || undefined,
          verifiedType: data.team.owner.verifiedType || undefined,
        });
      }
      setDraft(data.draft);
      setComments(data.comments);
      setExpiresAt(new Date(data.expiresAt));
      setCreatorId(data.creatorId);
      setBuyerId(data.buyerId);
      setSlotId(
        data.slotId || data.draft?.slotId || data.draft?.slot?.id || null
      );
      const extractedCampaignId =
        data.campaignId ||
        data.draft?.campaignId ||
        data.draft?.campaign?.id ||
        null;
      setCampaignId(extractedCampaignId);
      setCampaignOwnerId(data.campaignOwnerId);
      setCampaignCreatorId(data.campaignCreatorId);

      // Determine available platforms from content provider keys
      const platforms = Object.keys(data.draft.content || {});
      const platformsWithContent = platforms.filter(
        (platform) => (data.draft.content[platform] || []).length > 0
      );
      setAvailablePlatforms(
        platformsWithContent.length > 0 ? platformsWithContent : ["twitter"]
      );

      // Auto-select the first platform with content
      const autoSelectedPlatform =
        platformsWithContent.length > 0 ? platformsWithContent[0] : "twitter";
      setSelectedPlatform(autoSelectedPlatform);

      /*
       * Transform backend draft response into the unified `Content` shape expected by
       * the rest of the editor & viewer components. Backend currently returns the
       * posts array under `draft.content`, so we remap it to `posts` as an object keyed by platform.
       * Also, filter out empty posts for the selected platform.
       */
      const filteredContent: Record<string, any[]> = {};
      for (const platform of Object.keys(data.draft.content || {})) {
        filteredContent[platform] = (data.draft.content[platform] || []).filter(
          (post: any) => post.content && post.content.trim() !== ""
        );
      }
      const unifiedDraft: Content = {
        id: data.draft.id,
        socialAccountId: data.author?.id || "",
        provider: data.draft.provider,
        posts: filteredContent, // posts is an object with platform keys
        status: data.draft.status,
        slotId: data.draft.slot?.id,
        tags: data.draft.tags || [],
        campaignId: data.draft.campaign?.id,
        teamId: data.draft.teamId,
        scheduledFor: undefined,
        requiresApproval: false,
        checklist: [],
        metadata: {},
        createdAt: new Date(data.draft.createdAt),
        updatedAt: new Date(data.draft.updatedAt),
      } as unknown as Content;

      setDraft(unifiedDraft);
    } catch (error) {
      console.error("Error fetching draft:", error);
      setError(error instanceof Error ? error.message : "Failed to load draft");
    } finally {
      setLoading(false);
    }
  };

  // When selectedPlatform changes, update draft.posts
  // useEffect(() => {
  //   if (
  //     sharedDraftData &&
  //     sharedDraftData.draft &&
  //     sharedDraftData.draft.content
  //   ) {
  //     setDraft((prev) =>
  //       prev
  //         ? {
  //             ...prev,
  //             posts: sharedDraftData.draft.content[selectedPlatform] || [],
  //           }
  //         : prev
  //     );
  //   }
  // }, [selectedPlatform, sharedDraftData]);

  // Update contentRefs to match the number of posts for the selected platform
  useEffect(() => {
    let postCount = 1;
    if (
      draft &&
      draft.posts &&
      (draft.posts as Record<string, any[]>)[selectedPlatform]
    ) {
      postCount = (draft.posts as Record<string, any[]>)[selectedPlatform]
        .length;
    }
    setContentRefs((refs) => {
      if (refs.length !== postCount) {
        return Array.from({ length: postCount }, () =>
          React.createRef<HTMLDivElement>()
        ) as React.RefObject<HTMLDivElement>[];
      }
      return refs;
    });
  }, [draft, selectedPlatform]);

  // Fetch draft when component mounts
  useEffect(() => {
    if (params.token) {
      fetchDraft();
    }
  }, []);

  useEffect(() => {
    const handleSelection = () => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      const text = range.toString().trim();

      // Find which post content area contains the selection
      let postPosition = -1;
      const containingRef = contentRefs.find((ref, index) => {
        if (ref.current && ref.current.contains(selection.anchorNode)) {
          postPosition = index;
          return true;
        }
        return false;
      });

      if (text && containingRef && postPosition !== -1) {
        const postId =
          draft && Array.isArray(draft.posts)
            ? draft.posts[postPosition]?.id || ""
            : "";
        setSelectedText({
          postId,
          highlightedContent: text,
          startOffset: range.startOffset,
          endOffset: range.endOffset,
        });
        setSelectedPostPosition(postPosition);

        // Show context menu near the selected text instead of the full comment form
        const rect = range.getBoundingClientRect();
        setContextMenuPosition({
          x: rect.left + rect.width / 2 + window.scrollX,
          y: rect.bottom + window.scrollY,
        });
        setShowContextMenu(true);
        setShowCommentForm(false);
      } else {
        setShowContextMenu(false);
      }
    };

    document.addEventListener("mouseup", handleSelection);
    return () => document.removeEventListener("mouseup", handleSelection);
  }, [draft, contentRefs]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showCommentForm) {
          setShowCommentForm(false);
          setSelectedText(null);
        }
        if (showContextMenu) {
          setShowContextMenu(false);
        }
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [showCommentForm]);

  const handleAddComment = async (
    userNewComment: string,
    parentCommentId?: string
  ) => {
    if (!userNewComment.trim()) return;

    const commentData: any = {
      content: userNewComment.trim(),
      metadata: selectedText,
      position: selectedPostPosition, // Include the post position
      socialAccountId: currentAccountId, // Include the specific social account ID
    };
    if (parentCommentId) commentData.parentCommentId = parentCommentId;

    const optimisticComment: Comment = {
      id: crypto.randomUUID(),
      content: userNewComment,
      authorName: currentAccountDisplayName,
      authorId: currentAccountId ?? undefined,
      authorProfileUrl: currentAccountProfileUrl ?? undefined,
      createdAt: new Date().toISOString(),
      metadata: selectedText || undefined,
      position: selectedPostPosition ?? undefined, // Include the post position
      parentCommentId: parentCommentId,
    };

    setComments((prev) => [optimisticComment, ...prev]);
    setNewComment("");
    setShowCommentForm(false);
    setSelectedText(null);
    setReplyTo(null);

    try {
      const response = await fetch(`/api/shared/${params.token}/comment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...commentData,
          authorName: currentAccountDisplayName,
        }),
      });

      if (!response.ok) throw new Error("Failed to add comment");

      const { comment } = await response.json();
      setComments((prev) =>
        prev.map((c) => (c.id === optimisticComment.id ? comment : c))
      );
    } catch (err) {
      setComments((prev) => prev.filter((c) => c.id !== optimisticComment.id));
      console.error("Error adding comment:", err);
    }
  };

  const handleResolveComment = async (commentId: string) => {
    try {
      await fetch(`/api/shared/${params.token}/comment/${commentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resolved: true,
          socialAccountId: currentAccountId,
        }),
      });

      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, resolved: true } : c))
      );

      toast.success("Comment resolved successfully");
    } catch (err) {
      console.error("Error resolving comment:", err);
      toast.error("Failed to resolve comment");
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await fetch(`/api/shared/${params.token}/comment/${commentId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          socialAccountId: currentAccountId,
        }),
      });

      setComments((prev) => prev.filter((c) => c.id !== commentId));

      toast.success("Comment deleted successfully");
    } catch (err) {
      console.error("Error deleting comment:", err);
      toast.error("Failed to delete comment");
    }
  };

  const canModifyComment = (comment: Comment) =>
    currentAccountId === comment.authorId;

  const handleReply = (parentComment: Comment) => {
    setReplyTo(parentComment);
    setShowCommentForm(true);
    setSelectedText({
      postId: draft?.id || "",
      highlightedContent: "Replying to: " + parentComment.content,
      startOffset: 0,
      endOffset: 0,
    });
    setSelectedPostPosition(parentComment.position ?? null);
  };

  const handleApprovalComplete = (action: "approved" | "rejected") => {
    if (action === "approved") {
      toast.success("Draft approved successfully!");
    } else if (action === "rejected") {
      toast.error("Draft rejected and sent back for revisions.");
    }
    setTimeout(() => {
      router.push("/content");
    }, 1200);
  };

  const handleApprovalError = (error: string) => {
    toast.error(error);
  };

  // Opens the full comment form after clicking the context menu option
  const handleOpenCommentForm = () => {
    setShowContextMenu(false);
    setShowCommentForm(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Header />
        <LoadingState message="Loading shared draft..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Header />
        <ErrorState error={error} onRetry={fetchDraft} />
      </div>
    );
  }

  const isThread =
    draft && Array.isArray(draft.posts) && draft.posts.length > 1;

  const showApprovalButtons =
    permissions.canApprove && draft?.status === "pending_approval";

  const DraftContent = () => (
    <Card className="mb-8 lg:sticky lg:top-4">
      {/* Platform Dropdown */}
      {availablePlatforms.length > 1 && (
        <div className="p-4">
          <label
            htmlFor="platform-select"
            className="mr-2 text-sm text-muted-foreground"
          >
            Platform:
          </label>
          <select
            id="platform-select"
            value={selectedPlatform}
            onChange={(e) => setSelectedPlatform(e.target.value)}
            className="bg-muted border border-gray-700 rounded px-2 py-1 text-foreground"
          >
            {availablePlatforms.map((platform) => (
              <option key={platform} value={platform}>
                {platform.charAt(0).toUpperCase() + platform.slice(1)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <CardHeader>
          <h1 className="text-xl md:text-2xl font-bold">
            Shared {isThread ? "Thread" : "Post"} Draft
          </h1>

          {/* Revision Info for Campaigns, Slots, and Teams */}
          {revisionInfo && (
            <div className="mt-2 p-2 bg-blue-950/20 border border-blue-800/30 rounded-lg">
              <div className="flex items-center gap-2 text-sm text-blue-300">
                <RefreshCw className="w-4 h-4" />
                <span>
                  Revisions:{" "}
                  {revisionInfo.maxRevisions - revisionInfo.revisionsUsed} of{" "}
                  {revisionInfo.maxRevisions} remaining
                </span>
              </div>
            </div>
          )}

          {/* Author Info Section */}
          {author && (
            <div className="mt-4 p-3 bg-muted/50 rounded-lg border border-gray-700">
              <div className="flex items-center gap-3">
                {author.profileUrl ? (
                  <img
                    src={author.profileUrl}
                    alt={author.name}
                    className="w-10 h-10 rounded-full"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-gray-700" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {author.name}
                    </span>
                    {author.verifiedType && (
                      <VerificationBadge
                        variant={author.verifiedType as BadgeVariant}
                      />
                    )}
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {teamOwner ? "Content Creator" : "Author"} • @
                    {author.handle}
                  </span>
                </div>
              </div>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {draft && (teamOwner || author) && (
            <EmojiProvider>
              <ReadOnlyTweetViewer
                content={draft as Content}
                author={teamOwner || author!}
                contentRefs={contentRefs}
                hasExtendedCharacters={true}
                platform={selectedPlatform}
              />
            </EmojiProvider>
          )}
        </CardContent>
      </div>
      {showApprovalButtons && (
        <CardContent>
          <div className="px-4 pb-4">
            <DraftApproval
              accessToken={params.token as string}
              slotId={slotId ?? undefined}
              campaignId={campaignId ?? undefined}
              teamId={userAccount.currentTeamId ?? undefined}
              participantTeamId={draft?.teamId ?? undefined}
              actorSocialAccountId={currentSocialAccount?.id} // Pass the acting team member's socialAccountId
              onApprovalComplete={handleApprovalComplete}
              onError={handleApprovalError}
            />
          </div>
        </CardContent>
      )}
    </Card>
  );

  const CommentsSection = () => (
    <div className="w-full">
      <CommentList
        comments={[...filteredComments]}
        filter={filter}
        canComment={permissions.canComment}
        onFilterChange={setFilter}
        canModifyComment={canModifyComment}
        onResolveComment={handleResolveComment}
        onDeleteComment={handleDeleteComment}
        onReply={handleReply}
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <Header />

      {/* Main Content */}
      <div className="container mx-auto px-4 py-4 md:py-8">
        {/* Mobile View: Tab Navigation */}
        <div className="lg:hidden mb-4">
          <Tabs
            defaultValue="draft"
            onValueChange={(value) =>
              setActiveView(value as "draft" | "comments")
            }
          >
            <TabsList className="w-full">
              <TabsTrigger value="draft" className="w-1/2">
                Draft
              </TabsTrigger>
              <TabsTrigger value="comments" className="w-1/2">
                Comments ({filteredComments.length})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="draft">
              <DraftContent />
            </TabsContent>
            <TabsContent value="comments">
              <CommentsSection />
            </TabsContent>
          </Tabs>
        </div>

        {/* Desktop View: Side-by-side Layout */}
        <div className="hidden lg:flex gap-6">
          <div className="w-7/12">
            <DraftContent />
          </div>
          <div className="w-5/12">
            <CommentsSection />
          </div>
        </div>

        {/* Context menu for adding a comment (appears after selecting text) */}
        {showContextMenu && selectedText && permissions.canComment && (
          <div
            id="context-menu-add-comment"
            className="fixed z-50"
            style={{ top: contextMenuPosition.y, left: contextMenuPosition.x }}
          >
            <div className="bg-muted border border-gray-700 rounded shadow-lg p-1">
              <Button
                size="sm"
                variant="secondary"
                onMouseDown={(e) => {
                  e.preventDefault(); // Prevent selection change
                  e.stopPropagation();
                  handleOpenCommentForm();
                }}
              >
                Add comment
              </Button>
            </div>
          </div>
        )}

        {/* Comment Form Modal */}
        {showCommentForm &&
          selectedText &&
          !replyTo &&
          permissions.canComment && (
            <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => {
                  setShowCommentForm(false);
                  setSelectedText(null);
                  setShowContextMenu(false);
                }}
              />
              <div className="relative w-full max-w-lg">
                <CommentForm
                  selectedText={selectedText}
                  onSubmit={handleAddComment}
                  onCancel={() => {
                    setShowCommentForm(false);
                    setSelectedText(null);
                    setShowContextMenu(false);
                  }}
                />
              </div>
            </div>
          )}

        {/* Reply Form Modal */}
        {showCommentForm && replyTo && permissions.canComment && (
          <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => {
                setShowCommentForm(false);
                setReplyTo(null);
              }}
            />
            <div className="relative w-full max-w-lg">
              <CommentForm
                selectedText={{
                  postId: draft?.id || "",
                  highlightedContent: "Replying to: " + replyTo.content,
                  startOffset: 0,
                  endOffset: 0,
                }}
                onSubmit={(content) => handleAddComment(content, replyTo.id)}
                onCancel={() => {
                  setShowCommentForm(false);
                  setReplyTo(null);
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
