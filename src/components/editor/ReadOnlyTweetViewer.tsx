import React from "react";
import { Content, ContentPost } from "@/types/drafts";
import MediaPreview from "./media/MediaPreview";
import TwitterInputBox from "./TwitterInputBox";
import VerificationBadge, { BadgeVariant } from "./VerificationBadge";
import { ThreadPosition } from "./extras";

interface ReadOnlyTweetViewerProps {
  content: Content;
  author: {
    name: string;
    handle: string;
    profileUrl?: string;
    verifiedType?: string;
  };
  contentRefs?: React.RefObject<HTMLDivElement>[];
  hasExtendedCharacters?: boolean;
  platform?: string; // Add platform prop
}

// LOOk into the whole component explicitly

export default function ReadOnlyTweetViewer({
  content,
  author,
  contentRefs,
  hasExtendedCharacters = true,
  platform = "twitter", // Default to twitter
}: ReadOnlyTweetViewerProps) {
  const posts = (content.posts as Record<string, any[]>)[platform] || [];
  const isThread = posts.length > 1;

  return (
    <div className="bg-card rounded-lg border border-border">
      {posts.map((post, index) => (
        <div key={post.id} className="relative p-2 sm:p-4">
          {/* Thread line - only show if more than one post */}
          {isThread && index < posts.length - 1 && (
            <div
              className="absolute left-8 sm:left-10 w-0.5 bg-muted"
              style={{
                top: "4rem",
                bottom: "-1rem",
              }}
            />
          )}

          <div className="flex gap-2 sm:gap-3">
            {/* Avatar */}
            <div className="flex-shrink-0">
              {author.profileUrl ? (
                <img
                  src={author.profileUrl}
                  alt={author.name}
                  className="w-8 h-8 sm:w-10 sm:h-10 rounded-full"
                />
              ) : (
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-muted" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              {/* User info header */}
              <div className="flex flex-col sm:flex-row sm:items-center text-muted-foreground">
                <div className="flex items-center">
                  <span className="font-bold text-sm sm:text-base text-foreground">
                    {author.name}
                  </span>
                  <VerificationBadge
                    variant={(author.verifiedType || "none") as BadgeVariant}
                  />
                </div>
                <span className="text-xs sm:text-sm sm:ml-2">
                  {author.handle ? `@${author.handle}` : ""}
                </span>
              </div>

              {/* Post content */}
              <div ref={contentRefs?.[index]}>
                <TwitterInputBox
                  value={post.content}
                  onChange={() => {}} // No-op function for displayOnly mode
                  className="text-foreground text-sm sm:text-base min-h-[60px] mt-2 w-full"
                  displayOnly
                  readOnly
                  isVerified={hasExtendedCharacters}
                />
              </div>

              {/* Media Preview */}
              {post.media && (post.media.mediaIds?.length ?? 0) > 0 && (
                <div className="mt-2 w-full">
                  <MediaPreview
                    mediaIds={post.media.mediaIds ?? []}
                    taggedUsers={post.media.taggedUsers || {}}
                    descriptions={post.media.descriptions || {}}
                    isDraft={false}
                    getMediaUrl={async (id: string) => {
                      console.log("url is", id);
                      return id;
                    }} // Return the URL as-is since it's already a signed URL
                    onRemove={function (index: number): void {
                      throw new Error("Function not implemented.");
                    }}
                  />
                </div>
              )}

              {/* Extra Options */}
              <div className="mt-3 sm:mt-4 flex items-center justify-end">
                <div className="flex justify-end items-center gap-1 sm:gap-3">
                  <ThreadPosition
                    position={index + 1}
                    totalTweets={posts.length}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
