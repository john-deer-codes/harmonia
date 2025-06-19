import React from "react";
import { Tweet } from "@/types/drafts";
import MediaPreview from "./media/MediaPreview";
import MentionInput from "./MentionInput";
import VerificationBadge, { BadgeVariant } from "./VerificationBadge";
import { ThreadPosition } from "./extras";

interface ReadOnlyTweetViewerProps {
  tweets: Tweet[];
  isThread: boolean;
  author: {
    name: string;
    handle: string;
    profileUrl?: string;
    verifiedType?: string;
  };
  contentRefs?: React.RefObject<HTMLDivElement>[];
}

export default function ReadOnlyTweetViewer({
  tweets,
  isThread,
  author,
  contentRefs,
}: ReadOnlyTweetViewerProps) {
  const isUserVerified =
    author.verifiedType !== "none" &&
    author.verifiedType !== null &&
    author.verifiedType !== undefined;

  return (
    <div className="bg-gray-900 rounded-lg">
      {tweets.map((tweet, index) => (
        <div key={tweet.id} className="relative p-2 sm:p-4">
          {/* Thread line - only show if more than one tweet */}
          {isThread && index < tweets.length - 1 && (
            <div
              className="absolute left-8 sm:left-10 w-0.5 bg-gray-800"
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
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gray-800" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              {/* User info header */}
              <div className="flex flex-col sm:flex-row sm:items-center text-gray-400">
                <div className="flex items-center">
                  <span className="font-bold text-sm sm:text-base text-white">
                    {author.name}
                  </span>
                  <VerificationBadge
                    variant={(author.verifiedType || "none") as BadgeVariant}
                  />
                </div>
                <span className="text-xs sm:text-sm sm:ml-2">
                  {author.handle}
                </span>
              </div>

              {/* Tweet content */}
              <div ref={contentRefs?.[index]}>
                <MentionInput
                  value={tweet.content}
                  onChange={() => {}} // No-op function for displayOnly mode
                  className="text-white text-sm sm:text-base min-h-[60px] mt-2 w-full"
                  displayOnly
                  readOnly
                  isVerified={isUserVerified}
                />
              </div>

              {/* Media Preview */}
              {tweet.media && tweet.media.mediaIds?.length > 0 && (
                <div className="mt-2 w-full">
                  <MediaPreview
                    mediaIds={tweet.media.mediaIds}
                    taggedUsers={tweet.media.taggedUsers || {}}
                    descriptions={tweet.media.descriptions || {}}
                    isDraft={false}
                    getMediaUrl={async (id: string) => id} // Return the URL as-is since it's already a signed URL
                    onRemove={function (index: number): void {
                      throw new Error("Function not implemented.");
                    } }                  />
                </div>
              )}

              {/* Extra Options */}
              <div className="mt-3 sm:mt-4 flex items-center justify-end">
                <div className="flex justify-end items-center gap-1 sm:gap-3">
                  <ThreadPosition
                    position={index + 1}
                    totalTweets={tweets.length}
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
