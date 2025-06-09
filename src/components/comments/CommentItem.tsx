// components/CommentItem.tsx
import { CheckCircle, Trash2 } from "lucide-react";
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
    className={
      `flex space-x-4 p-4 rounded-xl border border-neutral-800 bg-gradient-to-br from-neutral-900 to-neutral-800 shadow-sm ` +
      (comment.resolved ? "opacity-80" : "")
    }
  >
    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 border border-blue-700 bg-blue-900 overflow-hidden">
      {profileImageUrl ? (
        <img
          src={profileImageUrl}
          alt={comment.authorName}
          className="w-full h-full object-cover rounded-full"
        />
      ) : (
        <span className="text-lg text-blue-200 font-bold">
          {comment.authorName[0].toUpperCase()}
        </span>
      )}
    </div>
    <div className="flex-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="font-semibold text-neutral-100">
            {comment.authorName}
          </span>
          <span className="text-xs text-neutral-400">
            {new Date(comment.createdAt).toLocaleString()}
          </span>
        </div>
        {comment.resolved && !comment.parentCommentId && (
          <span className="text-xs px-2 py-1 bg-green-900/60 text-green-300 rounded-full border border-green-700">
            Resolved
          </span>
        )}
      </div>
      {!comment.parentCommentId && comment.metadata && (
        <div className="mt-2 text-xs border-l-4 border-blue-700 bg-blue-950/40 pl-4 py-2 rounded-md">
          <p className="text-blue-200 italic">
            "{comment.metadata.highlightedContent}"
          </p>
        </div>
      )}
      <p className="mt-2 text-neutral-200 text-sm">{comment.content}</p>
      {!comment.parentCommentId && canModify && (
        <div className="flex justify-end gap-2 mt-2">
          {!comment.resolved && (
            <button
              className="inline-flex items-center rounded-full border border-green-700 bg-green-900/60 px-3 py-1.5 text-xs font-medium text-green-200 hover:bg-green-800 transition-colors"
              onClick={() => onResolve(comment.id)}
            >
              <CheckCircle className="w-4 h-4 mr-1" />
              Resolve
            </button>
          )}
          <button
            className="inline-flex items-center rounded-full border border-red-700 bg-red-900/60 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-800 transition-colors"
            onClick={() => onDelete(comment.id)}
          >
            <Trash2 className="w-4 h-4 mr-1" />
            Delete
          </button>
        </div>
      )}
      {onReply && (
        <div className="flex justify-end mt-2">
          <button
            className="inline-flex items-center rounded-full border border-blue-700 bg-blue-900/60 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-800 transition-colors"
            onClick={() => onReply(comment)}
          >
            Reply
          </button>
        </div>
      )}
      {children}
    </div>
  </div>
);
