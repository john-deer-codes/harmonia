// components/CommentForm.tsx
import React from "react";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CommentMetadata } from "@/types/drafts";
import { MessageCircle } from "lucide-react";

interface CommentFormProps {
  selectedText: CommentMetadata;
  onSubmit: (content: string) => Promise<void>;
  onCancel: () => void;
}

export const CommentForm: React.FC<CommentFormProps> = ({
  selectedText,
  onSubmit,
  onCancel,
}) => {
  const [newComment, setNewComment] = React.useState("");

  const handleSubmit = () => {
    onSubmit(newComment.trim());
    setNewComment("");
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onCancel}
      />
      <Card className="w-full max-w-lg relative bg-background shadow-2xl border border-border rounded-xl">
        <CardHeader className="space-y-3">
          <div className="flex items-center">
            <MessageCircle className="mr-2 h-5 w-5 text-blue-400" />
            <h3 className="text-xl font-semibold text-foreground">New Comment</h3>
          </div>
          {selectedText.highlightedContent && (
            <div className="relative overflow-hidden rounded-lg bg-card p-4 border border-border">
              <p className="text-sm text-muted-foreground italic">
                "{selectedText.highlightedContent}"
              </p>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-4 pb-6">
          <div className="relative">
            <textarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Share your thoughts..."
              className="w-full min-h-[100px] p-4 bg-card border border-border rounded-xl text-foreground placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={onCancel}
              className="inline-flex items-center justify-center rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!newComment.trim()}
              className="inline-flex items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background disabled:opacity-70"
            >
              Comment
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
