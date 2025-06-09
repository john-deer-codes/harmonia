// components/CommentList.tsx
import { Lock } from "lucide-react";
import { Card, CardContent, CardHeader } from "../ui/card";
import { Button } from "../ui/button";
import { CommentItem } from "./CommentItem";
import { Comment } from "@/types/drafts";
import React, { useState } from "react";

interface CommentListProps {
  comments: Comment[];
  filter: "all" | "resolved" | "unresolved";
  canComment: boolean;
  onFilterChange: (filter: "all" | "resolved" | "unresolved") => void;
  canModifyComment: (comment: Comment) => boolean;
  onResolveComment: (id: string) => void;
  onDeleteComment: (id: string) => void;
  onReply?: (parentComment: Comment) => void;
}

export const CommentList: React.FC<CommentListProps> = ({
  comments,
  filter,
  canComment,
  onFilterChange,
  canModifyComment,
  onResolveComment,
  onDeleteComment,
  onReply,
}) => {
  const [expandedRootId, setExpandedRootId] = useState<string | null>(null);
  const [expandedChains, setExpandedChains] = useState<{
    [rootId: string]: number;
  }>({});

  const filteredComments = comments.filter((comment) => {
    if (filter === "all") return true;
    if (filter === "resolved") return comment.resolved;
    return !comment.resolved;
  });

  // Only show root comments (no parent)
  const rootComments = filteredComments.filter((c) => !c.parentCommentId);

  // Helper to build the full reply chain for a root comment
  function buildChain(root: any, allComments: any[]) {
    const chain = [];
    let current = root;
    while (true) {
      const reply = allComments.find((c) => c.parentCommentId === current.id);
      if (!reply) break;
      chain.push(reply);
      current = reply;
    }
    return chain;
  }

  // Handler to expand/collapse a root's replies
  function handleShowReplies(rootId: string) {
    setExpandedRootId(rootId);
    setExpandedChains((prev) => ({ ...prev, [rootId]: 5 }));
  }
  function handleHideReplies() {
    setExpandedRootId(null);
  }
  function handleReadMore(rootId: string, currentCount: number) {
    setExpandedChains((prev) => ({ ...prev, [rootId]: currentCount + 5 }));
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Comments</h2>
          {!canComment && (
            <div className="flex items-center text-gray-500 text-sm">
              <Lock className="w-4 h-4 mr-1" />
              Comments are disabled
            </div>
          )}
        </div>
        <div className="flex gap-2 mt-4">
          <Button
            variant={filter == "all" ? "default" : "outline"}
            onClick={() => onFilterChange("all")}
          >
            All
          </Button>
          <Button
            variant={filter == "resolved" ? "default" : "outline"}
            onClick={() => onFilterChange("resolved")}
          >
            Resolved
          </Button>
          <Button
            variant={filter == "unresolved" ? "default" : "outline"}
            onClick={() => onFilterChange("unresolved")}
          >
            Unresolved
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {canComment && (
            <p className="text-sm text-gray-500">
              Select text to add a comment
            </p>
          )}
          <div className="space-y-4">
            {rootComments.map((root) => {
              const chain = buildChain(root, filteredComments);
              const replyCount = chain.length;
              const expandedCount = expandedChains[root.id] || 5;
              const visibleChain = chain.slice(
                0,
                expandedRootId === root.id ? expandedCount : 0
              );
              const hasMore = chain.length > expandedCount;
              return (
                <div key={root.id}>
                  <CommentItem
                    comment={root}
                    canModify={canModifyComment(root)}
                    onResolve={onResolveComment}
                    onDelete={onDeleteComment}
                    onReply={
                      onReply &&
                      expandedRootId === root.id &&
                      visibleChain.length === 0
                        ? onReply
                        : undefined
                    }
                    profileImageUrl={root.authorProfileUrl}
                  />
                  {/* Show reply count badge if there are replies and not expanded */}
                  {replyCount > 0 && expandedRootId !== root.id && (
                    <button
                      className="ml-12 mt-2 text-xs text-blue-300 hover:underline bg-blue-900/30 rounded-full px-3 py-1 border border-blue-700"
                      onClick={() => handleShowReplies(root.id)}
                    >
                      Show replies ({replyCount})
                    </button>
                  )}
                  {/* Show replies if expanded */}
                  {expandedRootId === root.id && (
                    <div className="ml-8 mt-2 space-y-2">
                      {visibleChain.map((comment, idx) => {
                        const isLastVisible = idx === visibleChain.length - 1;
                        return (
                          <div key={comment.id}>
                            <div className={idx > 0 ? "ml-8 mt-2" : ""}>
                              <CommentItem
                                comment={comment}
                                canModify={canModifyComment(comment)}
                                onResolve={onResolveComment}
                                onDelete={onDeleteComment}
                                onReply={
                                  onReply && isLastVisible && !hasMore
                                    ? onReply
                                    : undefined
                                }
                                profileImageUrl={comment.authorProfileUrl}
                              />
                            </div>
                          </div>
                        );
                      })}
                      {hasMore && (
                        <button
                          className="ml-4 mt-2 text-xs text-blue-300 hover:underline bg-blue-900/30 rounded-full px-3 py-1 border border-blue-700"
                          onClick={() => handleReadMore(root.id, expandedCount)}
                        >
                          Read more
                        </button>
                      )}
                      <button
                        className="ml-4 mt-2 text-xs text-neutral-400 hover:underline"
                        onClick={handleHideReplies}
                      >
                        Hide replies
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
