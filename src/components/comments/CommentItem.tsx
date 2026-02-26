// components/CommentItem.tsx
import { CheckCircle, Trash2, MessageCircle } from "lucide-react";
import { Button } from "../ui/button";
import { Comment } from "@/types/drafts";

interface CommentItemProps {
  comment: Comment;
  canModify: boolean;
  onResolve: (id: string) => void;
  onDelete: (id: string) => void;
  onReply?: (parentComment: Comment) => void;
  children?: React.ReactNode;
  profileImageUrl?: string;
}

// Function to parse and render comment content with clickable @ mentions and links
const renderCommentContent = (content: string) => {
  // Regular expressions for @ mentions and URLs
  const mentionRegex = /@(\w+)/g;
  // Match URLs with or without protocol
  const urlRegex =
    /(https?:\/\/[^\s]+)|(?<![:/])(\b(?:www\.|(?!www))[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|www\.[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,})/g;

  // Split content into parts that match either regex
  const parts = content.split(
    /(@\w+|(?:https?:\/\/[^\s]+)|(?<![:/])(?:\b(?:www\.|(?!www))[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|www\.[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}))/g
  );

  return parts.map((part, index) => {
    if (part?.match(mentionRegex)) {
      // It's an @ mention
      const username = part.slice(1); // Remove the @ symbol
      return (
        <a
          key={index}
          href={`/profile/${username}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-400 hover:text-blue-300 hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    } else if (part?.match(urlRegex)) {
      // It's a URL - ensure it has a protocol
      const href = part.startsWith("http") ? part : `https://${part}`;
      return (
        <a
          key={index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-400 hover:text-blue-300 hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    }
    // Regular text
    return part;
  });
};

export const CommentItem: React.FC<CommentItemProps> = ({
  comment,
  canModify,
  onResolve,
  onDelete,
  onReply,
  children,
  profileImageUrl,
}) => (
  <div
    className={`relative overflow-hidden rounded-xl border border-border bg-background shadow-lg transition-opacity ${
      comment.resolved ? "opacity-80" : ""
    }`}
  >
    <div className="flex gap-4 p-4">
      {/* Avatar */}
      <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 border border-border bg-card overflow-hidden">
        {profileImageUrl ? (
          <img
            src={profileImageUrl}
            alt={comment.authorName}
            className="w-full h-full object-cover rounded-full"
          />
        ) : (
          <span className="text-lg text-muted-foreground font-semibold">
            {comment.authorName[0].toUpperCase()}
          </span>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 space-y-2">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-foreground">
              {comment.authorName}
            </span>
            <span className="text-xs text-neutral-500">
              {new Date(comment.createdAt).toLocaleString()}
            </span>
          </div>
          {comment.resolved && !comment.parentCommentId && (
            <span className="text-xs px-2.5 py-1 bg-green-500/10 text-green-400 rounded-full border border-green-500/20">
              Resolved
            </span>
          )}
        </div>

        {/* Highlighted Text (if any) */}
        {!comment.parentCommentId && comment.metadata && (
          <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 p-3">
            <p className="text-sm text-blue-200 italic">
              "{comment.metadata.highlightedContent}"
            </p>
          </div>
        )}

        {/* Comment Text */}
        <p className="text-muted-foreground text-sm leading-relaxed">
          {renderCommentContent(comment.content)}
        </p>

        {/* Actions */}
        <div className="flex items-center justify-between pt-2">
          {/* Reply Button - Left Side */}
          {onReply && (
            <button
              onClick={() => onReply(comment)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Reply
            </button>
          )}

          {/* Resolve & Delete - Right Side */}
          {!comment.parentCommentId && canModify && (
            <div className="flex items-center gap-2">
              {!comment.resolved && (
                <button
                  onClick={() => onResolve(comment.id)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-green-400 hover:text-green-300 hover:bg-green-500/10 transition-colors"
                >
                  <CheckCircle className="w-4 h-4" />
                  Resolve
                </button>
              )}
              <button
                onClick={() => onDelete(comment.id)}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
    {children}
  </div>
);
