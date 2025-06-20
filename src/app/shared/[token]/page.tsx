// /app/shared/[token]/page.tsx

"use client";
import React, { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import {
  Tweet,
  ThreadWithTweets,
  DraftResponse,
  CommentMetadata,
  Comment,
} from "@/types/drafts";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ReadOnlyTweetViewer from "../../../components/editor/ReadOnlyTweetViewer";
import { CommentList } from "@/components/comments/CommentList";
import { CommentForm } from "@/components/comments/CommentForm";
import DraftApproval from "./DraftApproval";
import { Loader2 } from "lucide-react";
import { TwitterUserData } from "@/types/twitter";
import { TeamMembership } from "@/components/editor/context/account";
import LoadingState from "@/components/ui/LoadingState";
import ErrorState from "@/components/ui/ErrorState";
import Header from "@/components/shared/Header";
import AccessRevokedModal from "@/components/ui/AccessRevokedModal";
import toast from "react-hot-toast";

export default function SharedDraftPage() {
  const params = useParams();
  const [draft, setDraft] = useState<ThreadWithTweets | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [filter, setFilter] = useState<"all" | "resolved" | "unresolved">(
    "all"
  );
  const [canComment, setCanComment] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userData, setUserData] = useState<TwitterUserData | null>(null);
  const [author, setAuthor] = useState<{
    id: string;
    name: string;
    handle: string;
    profileUrl?: string;
    verifiedType?: string;
  } | null>(null);
  const [selectedText, setSelectedText] = useState<CommentMetadata | null>(
    null
  );
  const [selectedTweetPosition, setSelectedTweetPosition] = useState<
    number | null
  >(null);
  const [showCommentForm, setShowCommentForm] = useState(false);
  const [activeView, setActiveView] = useState<"draft" | "comments">("draft");
  const [sharedDraftData, setSharedDraftData] = useState<any>();
  const [hasAuthority, setHasAuthority] = useState(false);
  const [isLoadingApprovalSection, setIsLoadingApprovalSection] =
    useState(true);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [contentRefs, setContentRefs] = useState<
    React.RefObject<HTMLDivElement>[]
  >([]);
  const draftContentRef = useRef<HTMLDivElement>(null);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [showAccessRevokedModal, setShowAccessRevokedModal] = useState(false);
  const [approvalAction, setApprovalAction] = useState<
    "approved" | "rejected" | null
  >(null);
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [creatorId, setCreatorId] = useState<string | null>(null);
  const [buyerId, setBuyerId] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [campaignOwnerId, setCampaignOwnerId] = useState<string | null>(null);
  const [campaignCreatorId, setCampaignCreatorId] = useState<string | null>(
    null
  );

  const filteredComments = comments.filter((comment) => {
    if (filter === "all") return true;
    if (filter === "resolved") return comment.resolved;
    return !comment.resolved;
  });

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const response = await fetch("/api/auth/twitter/user");
        if (response.ok) {
          const data = await response.json();
          setUserData(data);
        }
      } catch (err) {
        console.error("Error fetching user data:", err);
      }
    };

    fetchUserData();
  }, []);

  const fetchDraft = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/shared-draft/${params.token}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to load draft");
      }

      const data = await response.json();
      setSharedDraftData(data);

      const authorData = {
        id: data.draft.userId || data.draft.creatorId,
        name: data.draft.authorName,
        handle: data.draft.authorHandle,
        profileUrl: data.draft.authorProfileUrl || undefined,
        verifiedType: data.draft.authorVerifiedType || "none",
      };

      setAuthor(authorData);
      setDraft(data.draft);
      setComments(data.comments);
      setCanComment(data.canComment);
      setExpiresAt(new Date(data.expiresAt));
      setCreatorId(data.creatorId);
      setBuyerId(data.buyerId);
      setSlotId(data.slotId);
      setCampaignId(data.campaignId);
      setCampaignOwnerId(data.campaignOwnerId);
      setCampaignCreatorId(data.campaignCreatorId);
    } catch (error) {
      console.error("Error fetching draft:", error);
      setError(error instanceof Error ? error.message : "Failed to load draft");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (params.token) {
      fetchDraft();
    }
  }, []);

  useEffect(() => {
    let tweetCount = 1;
    if (draft && "tweets" in draft) {
      tweetCount = draft.tweets.length;
    }
    setContentRefs((refs) => {
      if (refs.length !== tweetCount) {
        return Array(tweetCount)
          .fill(null)
          .map(() => React.createRef<HTMLDivElement>());
      }
      return refs;
    });
  }, [draft]);

  useEffect(() => {
    const handleSelection = () => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      const text = range.toString().trim();

      // Find which tweet content area contains the selection
      let tweetPosition = -1;
      const containingRef = contentRefs.find((ref, index) => {
        if (ref.current && ref.current.contains(selection.anchorNode)) {
          tweetPosition = index;
          return true;
        }
        return false;
      });

      if (text && containingRef && tweetPosition !== -1) {
        setSelectedText({
          tweetId: draft?.id || "",
          highlightedContent: text,
          startOffset: range.startOffset,
          endOffset: range.endOffset,
        });
        setSelectedTweetPosition(tweetPosition);
        setShowCommentForm(true);
      }
    };

    document.addEventListener("mouseup", handleSelection);
    return () => document.removeEventListener("mouseup", handleSelection);
  }, [draft, contentRefs]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && showCommentForm) {
        setShowCommentForm(false);
        setSelectedText(null);
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [showCommentForm]);

  // Get team details for the content and check admin status
  useEffect(() => {
    if (!sharedDraftData) return;
    const checkTeamAndApprovalStatus = async () => {
      try {
        setIsLoadingApprovalSection(true);
        // setStatus(sharedDraftData.draft.status);

        if (!userData) {
          setHasAuthority(false);
          setIsLoadingApprovalSection(false);
          return;
        }

        // 1.  check if it's a Auctioned Slot Draft
        if (sharedDraftData.slotId) {
          if (sharedDraftData.creatorId == userData.id) {
            setHasAuthority(true);
          } else {
            setHasAuthority(false);
          }

          return;
        }

        // 2. check if it's a Brand Campaign Slot Draft
        if (sharedDraftData.campaignId) {
          if (sharedDraftData.campaignOwnerId == userData.id) {
            setHasAuthority(true);
          } else {
            setHasAuthority(false);
          }

          return;
        }

        // 3.  Check if it's a Team Draft
        if (sharedDraftData.draft.teamId) {
          // Extract creator ID
          const creatorId = sharedDraftData.draft.userId;

          // Extract the status and teamId based on content type
          setTeamId(sharedDraftData.draft.teamId);

          // Only set isAdmin to true if:
          // 1. The user is a team admin
          // 2. The user is NOT the creator of the draft
          const isUserAdmin = userData.id == sharedDraftData.draft.teamId;
          const isCreator = userData.id === creatorId;

          setHasAuthority(isUserAdmin && !isCreator);

          // console.log("Admin status check:", {
          //   isUserAdmin,
          //   isCreator,
          //   canApprove: isUserAdmin && !isCreator,
          // });

          return;
        }

        // 4. If it's a Normal Draft
        setHasAuthority(false);
      } catch (err) {
        console.error("Error checking team and approval status:", err);
        setHasAuthority(false);
      } finally {
        setIsLoadingApprovalSection(false);
      }
    };

    checkTeamAndApprovalStatus();
  }, [sharedDraftData]);

  const handleAddComment = async (
    userNewComment: string,
    parentCommentId?: string
  ) => {
    if (!userNewComment.trim()) return;

    const commentData: any = {
      content: userNewComment.trim(),
      metadata: selectedText,
      position: selectedTweetPosition, // Include the tweet position
    };
    if (parentCommentId) commentData.parentCommentId = parentCommentId;

    const optimisticComment: Comment = {
      id: crypto.randomUUID(),
      content: userNewComment,
      authorName: userData?.name || "Anonymous",
      authorId: userData?.id,
      authorProfileUrl: userData?.profile_image_url,
      createdAt: new Date().toISOString(),
      metadata: selectedText || undefined,
      position: selectedTweetPosition ?? undefined, // Include the tweet position
      parentCommentId: parentCommentId,
    };

    setComments((prev) => [optimisticComment, ...prev]);
    setNewComment("");
    setShowCommentForm(false);
    setSelectedText(null);
    setReplyTo(null);

    try {
      const response = await fetch(
        `/api/shared-draft/${params.token}/comment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(commentData),
        }
      );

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
      await fetch(`/api/shared-draft/comment/${commentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolved: true }),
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
      await fetch(`/api/shared-draft/comment/${commentId}`, {
        method: "DELETE",
      });

      setComments((prev) => prev.filter((c) => c.id !== commentId));

      toast.success("Comment deleted successfully");
    } catch (err) {
      console.error("Error deleting comment:", err);
      toast.error("Failed to delete comment");
    }
  };

  const canModifyComment = (comment: Comment) =>
    userData?.id === author?.id || comment.authorId === userData?.id;

  const handleReply = (parentComment: Comment) => {
    setReplyTo(parentComment);
    setShowCommentForm(true);
    setSelectedText({
      tweetId: draft?.id || "",
      highlightedContent: "",
      startOffset: 0,
      endOffset: 0,
    });
    setSelectedTweetPosition(parentComment.position ?? null); // Preserve the position from the parent comment
  };

  const handleApprovalComplete = (action: "approved" | "rejected") => {
    setApprovalAction(action);
    setShowAccessRevokedModal(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white">
        <Header />
        <LoadingState message="Loading shared draft..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-black text-white">
        <Header />
        <ErrorState error={error} onRetry={fetchDraft} />
      </div>
    );
  }

  const isThread = draft && "tweetIds" in draft;

  // TODO:
  /* 1.  / NOTE: We need to also check for "pending_approval"   */
  const showApprovalButtons =
    hasAuthority && draft?.status === "pending_approval";
  //
  const DraftContent = () => (
    <Card className="mb-8 lg:sticky lg:top-4">
      <div>
        <CardHeader>
          <h1 className="text-xl md:text-2xl font-bold">
            Shared {isThread ? "Thread" : "Tweet"} Draft
          </h1>
        </CardHeader>
        <CardContent>
          {draft && author && (
            <ReadOnlyTweetViewer
              tweets={
                isThread ? (draft as ThreadWithTweets).tweets : [draft as Tweet]
              }
              isThread={isThread!}
              author={author}
              contentRefs={contentRefs}
              hasExtendedCharacters={true} // For shared drafts, assume extended characters are allowed
            />
          )}
        </CardContent>
      </div>
      {isLoadingApprovalSection ? (
        <div className="flex flex-col items-center justify-center py-8 space-y-3">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground animate-pulse">
            Checking approval status...
          </span>
        </div>
      ) : (
        showApprovalButtons && (
          <CardContent>
            <div className="px-4 pb-4">
              <DraftApproval
                draftId={
                  isThread
                    ? (draft as ThreadWithTweets).id
                    : (draft as Tweet).id
                }
                contentType={isThread ? "thread" : "tweet"}
                teamId={teamId ?? undefined}
                slotId={sharedDraftData.slotId}
                campaignId={sharedDraftData.campaignId}
                onApprovalComplete={handleApprovalComplete}
              />
            </div>
          </CardContent>
        )
      )}
    </Card>
  );

  const CommentsSection = () => (
    <div className="w-full">
      <CommentList
        comments={[...filteredComments]}
        filter={filter}
        canComment={canComment}
        onFilterChange={setFilter}
        canModifyComment={canModifyComment}
        onResolveComment={handleResolveComment}
        onDeleteComment={handleDeleteComment}
        onReply={handleReply}
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white">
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

        {/* Comment Form Modal */}
        {showCommentForm && selectedText && !replyTo && (
          <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => {
                setShowCommentForm(false);
                setSelectedText(null);
              }}
            />
            <div className="relative w-full max-w-lg">
              <CommentForm
                selectedText={selectedText}
                onSubmit={handleAddComment}
                onCancel={() => {
                  setShowCommentForm(false);
                  setSelectedText(null);
                }}
              />
            </div>
          </div>
        )}
        {/* Reply Form Modal */}
        {showCommentForm && replyTo && (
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
                  tweetId: draft?.id || "",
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

        {/* Access Revoked Modal */}
        {showAccessRevokedModal && approvalAction && (
          <AccessRevokedModal
            isOpen={showAccessRevokedModal}
            onClose={() => setShowAccessRevokedModal(false)}
            action={approvalAction}
          />
        )}
      </div>
    </div>
  );
}
