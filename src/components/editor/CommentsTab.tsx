import React, { useEffect, useState } from "react";
import {
  MessageCircle,
  Clock,
  CheckCircle,
  User,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useEditor } from "./context/Editor";

interface CommentMetadata {
  tweetId: string;
  highlightedContent: string;
  startOffset: number;
  endOffset: number;
}

interface Comment {
  id: string;
  sharedDraftId: string;
  content: string;
  authorId: string | null;
  authorName: string;
  authorProfileUrl?: string;
  createdAt: string;
  position?: number;
  metadata: CommentMetadata;
  resolved: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
  parentCommentId?: string;
}

interface CommentThread {
  id: string;
  sharedDraftId: string;
  content: string;
  authorId: string | null;
  authorName: string;
  authorProfileUrl?: string;
  createdAt: string;
  position?: number;
  metadata: CommentMetadata;
  resolved: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
  parentCommentId?: string;
  replies: CommentThread[];
}

interface CommentsResponse {
  comments: Comment[];
  hasSharedDraft: boolean;
}

const REPLIES_PAGE_SIZE = 5;

export default function CommentsTab() {
  const { editorState } = useEditor();
  const [comments, setComments] = useState<Comment[]>([]);
  const [hasSharedDraft, setHasSharedDraft] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedReplies, setExpandedReplies] = useState<{
    [commentId: string]: boolean;
  }>({});
  const [visibleRepliesCount, setVisibleRepliesCount] = useState<{
    [commentId: string]: number;
  }>({});

  useEffect(() => {
    const fetchComments = async () => {
      if (!editorState.selectedDraftId) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError(null);

        const response = await fetch(
          `/api/drafts/${editorState.selectedDraftId}/comments`
        );

        if (!response.ok) {
          const errPayload = await response.json().catch(() => null);
          const message = errPayload?.error || "Failed to load comments";
          throw new Error(message);
        }

        const data: CommentsResponse = await response.json();
        setComments(data.comments);
        setHasSharedDraft(data.hasSharedDraft);
      } catch (err) {
        console.error("Error fetching comments:", err);
        setError(
          err instanceof Error ? err.message : "Failed to load comments"
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchComments();
  }, [editorState.selectedDraftId]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
        -Math.floor(diffInHours),
        "hour"
      );
    } else {
      return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
        -Math.floor(diffInHours / 24),
        "day"
      );
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Build the comment thread structure recursively
  const buildCommentThread = (
    comment: Comment,
    allComments: Comment[]
  ): CommentThread => {
    const directReplies = allComments.filter(
      (c) => c.parentCommentId === comment.id
    );

    return {
      ...comment,
      replies: directReplies.map((reply) =>
        buildCommentThread(reply, allComments)
      ),
    };
  };

  // Get all root comments (comments without parents) and build their threads
  const commentThreads = comments
    .filter((comment) => !comment.parentCommentId)
    .map((rootComment) => buildCommentThread(rootComment, comments));

  // Count total replies in a thread (including nested replies)
  const countAllReplies = (thread: CommentThread): number => {
    return (
      thread.replies.length +
      thread.replies.reduce((total, reply) => total + countAllReplies(reply), 0)
    );
  };

  // Flatten all replies in chronological order for display
  const flattenReplies = (thread: CommentThread): CommentThread[] => {
    const allReplies: CommentThread[] = [];

    const addReplies = (replies: CommentThread[]) => {
      replies.forEach((reply) => {
        allReplies.push(reply);
        if (reply.replies.length > 0) {
          addReplies(reply.replies);
        }
      });
    };

    addReplies(thread.replies);
    return allReplies.sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  };

  const toggleReplies = (commentId: string) => {
    setExpandedReplies((prev) => ({
      ...prev,
      [commentId]: !prev[commentId],
    }));
  };

  const showMoreReplies = (commentId: string) => {
    setVisibleRepliesCount((prev) => ({
      ...prev,
      [commentId]: (prev[commentId] || REPLIES_PAGE_SIZE) + REPLIES_PAGE_SIZE,
    }));
  };

  const collapseReplies = (commentId: string) => {
    setVisibleRepliesCount((prev) => ({
      ...prev,
      [commentId]: REPLIES_PAGE_SIZE,
    }));
    setExpandedReplies((prev) => ({
      ...prev,
      [commentId]: false,
    }));
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-muted-foreground text-sm">Loading comments...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <MessageCircle className="h-12 w-12 text-gray-600 mx-auto mb-4" />
          <p className="text-muted-foreground text-sm">Error loading comments</p>
          <p className="text-gray-500 text-xs mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!hasSharedDraft) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <MessageCircle className="h-12 w-12 text-gray-600 mx-auto mb-4" />
          <p className="text-muted-foreground text-sm">No shared draft available</p>
          <p className="text-gray-500 text-xs mt-2">
            This draft hasn't been shared for collaboration
          </p>
        </div>
      </div>
    );
  }

  if (comments.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <MessageCircle className="h-12 w-12 text-gray-600 mx-auto mb-4" />
          <p className="text-muted-foreground text-sm">No comments yet</p>
          <p className="text-gray-500 text-xs mt-2">
            Comments will appear here when collaborators add feedback
          </p>
        </div>
      </div>
    );
  }

  const renderComment = (comment: CommentThread, depth = 0) => {
    const totalReplies = countAllReplies(comment);
    const flatReplies = flattenReplies(comment);
    const isExpanded = expandedReplies[comment.id];
    const visibleCount = visibleRepliesCount[comment.id] || REPLIES_PAGE_SIZE;
    const visibleReplies = flatReplies.slice(0, visibleCount);
    const hasMoreReplies = flatReplies.length > visibleCount;

    return (
      <div
        key={comment.id}
        className={`${depth > 0 ? "ml-4 border-l-2 border-gray-700 pl-4" : ""} mb-6`}
      >
        <div
          className={`bg-muted rounded-lg p-4 ${comment.resolved ? "opacity-75" : ""}`}
        >
          {/* Comment Header */}
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              {comment.authorProfileUrl ? (
                <img
                  src={comment.authorProfileUrl}
                  alt={comment.authorName}
                  className="w-8 h-8 rounded-full"
                />
              ) : (
                <div className="w-8 h-8 bg-gray-700 rounded-full flex items-center justify-center">
                  <User className="h-4 w-4 text-muted-foreground" />
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-foreground">
                  {comment.authorName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatTime(comment.createdAt)}
                </p>
              </div>
            </div>

            {comment.resolved && (
              <div className="flex items-center gap-1 text-green-500">
                <CheckCircle className="h-4 w-4" />
                <span className="text-xs">Resolved</span>
              </div>
            )}
          </div>

          {/* Highlighted Content (if any) */}
          {comment.metadata.highlightedContent && (
            <div className="mb-3 p-3 bg-gray-700 rounded border-l-2 border-blue-500">
              <p className="text-sm text-muted-foreground italic">
                "{comment.metadata.highlightedContent}"
              </p>
            </div>
          )}

          {/* Comment Content */}
          <p className="text-sm text-gray-200 mb-3">{comment.content}</p>

          {/* Comment Footer */}
          <div className="flex items-center justify-between text-xs text-gray-500">
            <div className="flex items-center gap-4">
              {comment.position !== undefined && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Tweet {comment.position + 1}
                </span>
              )}

              {/* Reply count and toggle - Always visible */}
              {totalReplies > 0 && (
                <button
                  onClick={() => toggleReplies(comment.id)}
                  className="flex items-center gap-1 text-blue-400 hover:text-blue-300 transition-colors"
                >
                  {isExpanded ? (
                    <>
                      <ChevronUp className="h-3 w-3" />
                      <span className="hidden sm:inline">
                        Hide {totalReplies}{" "}
                        {totalReplies === 1 ? "reply" : "replies"}
                      </span>
                      <span className="sm:hidden">Hide {totalReplies}</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3 w-3" />
                      <span className="hidden sm:inline">
                        Show {totalReplies}{" "}
                        {totalReplies === 1 ? "reply" : "replies"}
                      </span>
                      <span className="sm:hidden">Show {totalReplies}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {comment.resolved && comment.resolvedAt && (
              <span className="hidden sm:inline">
                Resolved {formatDate(comment.resolvedAt)}
              </span>
            )}
          </div>
        </div>

        {/* Render replies */}
        {isExpanded && visibleReplies.length > 0 && (
          <div className="mt-4 ml-4 space-y-3">
            {visibleReplies.map((reply) => (
              <div
                key={reply.id}
                className="bg-muted rounded-lg p-3 border-l-2 border-gray-600"
              >
                {/* Reply Header */}
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {reply.authorProfileUrl ? (
                      <img
                        src={reply.authorProfileUrl}
                        alt={reply.authorName}
                        className="w-6 h-6 rounded-full"
                      />
                    ) : (
                      <div className="w-6 h-6 bg-gray-700 rounded-full flex items-center justify-center">
                        <User className="h-3 w-3 text-muted-foreground" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-medium text-foreground">
                        {reply.authorName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatTime(reply.createdAt)}
                      </p>
                    </div>
                  </div>

                  {reply.resolved && (
                    <div className="flex items-center gap-1 text-green-500">
                      <CheckCircle className="h-3 w-3" />
                      <span className="text-xs">Resolved</span>
                    </div>
                  )}
                </div>

                {/* Reply Highlighted Content (if any) */}
                {reply.metadata.highlightedContent && (
                  <div className="mb-2 p-2 bg-gray-700 rounded border-l-2 border-blue-500">
                    <p className="text-xs text-muted-foreground italic">
                      "{reply.metadata.highlightedContent}"
                    </p>
                  </div>
                )}

                {/* Reply Content */}
                <p className="text-xs text-gray-200 mb-2">{reply.content}</p>

                {/* Reply Footer */}
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <div className="flex items-center gap-2">
                    {reply.position !== undefined && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <span className="hidden sm:inline">
                          Tweet {reply.position + 1}
                        </span>
                        <span className="sm:hidden">T{reply.position + 1}</span>
                      </span>
                    )}
                  </div>

                  {reply.resolved && reply.resolvedAt && (
                    <span className="hidden sm:inline">
                      Resolved {formatDate(reply.resolvedAt)}
                    </span>
                  )}
                </div>
              </div>
            ))}

            {/* Show More / Collapse Controls */}
            {totalReplies > REPLIES_PAGE_SIZE && (
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                {hasMoreReplies && (
                  <button
                    onClick={() => showMoreReplies(comment.id)}
                    className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    <span className="hidden sm:inline">
                      Show{" "}
                      {Math.min(
                        REPLIES_PAGE_SIZE,
                        flatReplies.length - visibleCount
                      )}{" "}
                      more replies
                    </span>
                    <span className="sm:hidden">
                      Show{" "}
                      {Math.min(
                        REPLIES_PAGE_SIZE,
                        flatReplies.length - visibleCount
                      )}{" "}
                      more
                    </span>
                  </button>
                )}

                {visibleCount > REPLIES_PAGE_SIZE && (
                  <button
                    onClick={() => collapseReplies(comment.id)}
                    className="text-xs text-muted-foreground hover:text-muted-foreground transition-colors"
                  >
                    Collapse replies
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-2 p-4 border-b border-border">
        <MessageCircle className="h-5 w-5 text-blue-500" />
        <h2 className="text-lg font-semibold text-foreground">Comments</h2>
        <span className="bg-muted text-muted-foreground text-xs px-2 py-1 rounded-full">
          {comments.length}
        </span>
      </div>

      {/* Comments List */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-4">
          {commentThreads.map((thread) => renderComment(thread))}
        </div>
      </div>
    </div>
  );
}
