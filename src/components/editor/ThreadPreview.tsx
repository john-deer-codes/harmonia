// src/components/ThreadPreview.tsx

import React, { useState, useEffect, useCallback } from "react";
import { Content, ContentPost } from "@/types/drafts";
import Image from "next/image";
import { useUserAccount } from "./context/account";
import VerificationBadge, { BadgeVariant } from "./VerificationBadge";
import { DraftStatus } from "@prisma/client";

interface ThreadPreviewProps {
  content: Content;
  status: DraftStatus;
  onClose: () => void;
  getMediaUrl: (id: string) => Promise<string | null>;
}

export default function ThreadPreview({
  content,
  status,
  onClose,
  getMediaUrl,
}: ThreadPreviewProps) {
  const { getCurrentDisplayName, getCurrentHandle, getAvatar, verifiedType } =
    useUserAccount();
  const { selectedTeamId, teams } = useUserAccount();
  const [isMobileView, setIsMobileView] = useState(false);

  const getTeamName = () => {
    if (!selectedTeamId) return getCurrentDisplayName?.();
    const team = teams.find((t) => t.id === selectedTeamId);
    return team?.name || getCurrentDisplayName?.();
  };

  const getTeamHandle = () => {
    if (!selectedTeamId) return getCurrentHandle?.();
    const team = teams.find((t) => t.id === selectedTeamId);
    // Team might not have a handle property, fallback to current user's handle
    return getCurrentHandle?.();
  };

  const getTeamAvatar = () => {
    if (!selectedTeamId) return getAvatar?.();
    const team = teams.find((t) => t.id === selectedTeamId);
    // Team might not have an avatar property, fallback to current user's avatar
    return getAvatar?.();
  };

  return (
    <div
      className="bg-card rounded-lg overflow-hidden border border-border"
      style={{
        width: isMobileView ? 375 : 600,
        margin: "0 auto",
        maxWidth: isMobileView ? 375 : 600,
        minHeight: 200,
        transition: "width 0.2s",
      }}
    >
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsMobileView((v) => !v)}
            className="text-muted-foreground hover:text-foreground transition-colors focus:outline-none"
            aria-label={
              isMobileView ? "Switch to desktop view" : "Switch to mobile view"
            }
          >
            {isMobileView ? (
              // Desktop icon
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <rect
                  x="3"
                  y="4"
                  width="18"
                  height="14"
                  rx="2"
                  strokeWidth="2"
                  stroke="currentColor"
                />
                <path
                  d="M8 20h8"
                  strokeWidth="2"
                  stroke="currentColor"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              // Mobile icon
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <rect
                  x="7"
                  y="2"
                  width="10"
                  height="20"
                  rx="2"
                  strokeWidth="2"
                  stroke="currentColor"
                />
                <circle cx="12" cy="18" r="1" fill="currentColor" />
              </svg>
            )}
          </button>
          <h2 className="text-lg font-semibold text-foreground">Preview</h2>
        </div>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <div className="px-4 max-h-[80vh] overflow-y-auto">
        {content.posts.twitter?.map((post, index) => (
          <div key={post.id} className="relative rounded-lg py-3">
            <div className="flex gap-3">
              <div
                className="relative flex-shrink-0 pl-0"
                style={{ width: 48 }}
              >
                {getTeamAvatar()}
                {/* TODO: look into this */}
                {index < (content.posts.twitter?.length ?? 0) - 1 && (
                  <div
                    className="absolute w-0.5 bg-muted"
                    style={{
                      left: "calc(50% - 4px)",
                      top: 40,
                      height: "calc(100% + 16px)",
                      transform: undefined,
                      zIndex: 0,
                    }}
                  />
                )}
              </div>

              <div className="flex-1 pr-3">
                <div className="flex justify-between space-x-2">
                  <div className="flex flex-col">
                    <div className="flex">
                      <span className="font-bold text-foreground">
                        {getTeamName()}
                      </span>
                      <VerificationBadge
                        variant={verifiedType as BadgeVariant}
                      />
                    </div>
                    <span className="text-muted-foreground">{getTeamHandle()}</span>
                  </div>
                  <span className="text-muted-foreground">{status}</span>
                </div>

                <div className="mt-2 whitespace-pre-wrap text-foreground">
                  {post.content || "Empty post"}
                </div>

                {post.media &&
                  post.media.mediaIds &&
                  post.media.mediaIds.length > 0 && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {post.media.mediaIds.map((mediaId, mediaIndex) => (
                        <div
                          key={mediaId}
                          className="relative aspect-square rounded-lg overflow-hidden bg-muted"
                        >
                          <Image
                            src={mediaId}
                            alt={`Media ${mediaIndex + 1}`}
                            layout="fill"
                            objectFit="cover"
                          />
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
