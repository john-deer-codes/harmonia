// src/components/ThreadPreview.tsx

import React, { useState, useEffect, useCallback } from "react";
import { DraftStatus, Content, ContentPost } from "@/types/drafts";
import Image from "next/image";
import { useUserAccount } from "./context/account";
import { useTeam } from "./context/TeamContext";
import VerificationBadge, { BadgeVariant } from "./VerificationBadge";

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
  const { selectedTeamId, teams } = useTeam();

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
    <div className="bg-gray-900 rounded-lg overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-gray-800">
        <h2 className="text-lg font-semibold text-white">Preview</h2>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-white transition-colors"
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

      <div className="p-4 max-h-[80vh] overflow-y-auto">
        {content.posts.map((post, index) => (
          <div key={post.id} className="relative rounded-lg p-4">
            <div className="flex gap-2 sm:gap-3">
              <div className="relative flex-shrink-0" style={{ width: 48 }}>
                {getTeamAvatar()}
                {index < content.posts.length - 1 && (
                  <div
                    className="absolute left-1/2 top-12 w-0.5 bg-gray-800"
                    style={{
                      height: "calc(100% + 16px)", // extend below avatar to next avatar
                      transform: "translateX(-50%)",
                      zIndex: 0,
                    }}
                  />
                )}
              </div>

              <div className="flex-1">
                <div className="flex justify-between space-x-2">
                  <div className="flex flex-col">
                    <div className="flex">
                      <span className="font-bold text-white">
                        {getTeamName()}
                      </span>
                      <VerificationBadge
                        variant={verifiedType as BadgeVariant}
                      />
                    </div>
                    <span className="text-gray-500">{getTeamHandle()}</span>
                  </div>
                  <span className="text-gray-500">{status}</span>
                </div>

                <div className="mt-2 whitespace-pre-wrap text-white">
                  {post.content || "Empty post"}
                </div>

                {post.media &&
                  post.media.mediaIds &&
                  post.media.mediaIds.length > 0 && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {post.media.mediaIds.map((mediaId, mediaIndex) => (
                        <div
                          key={mediaId}
                          className="relative aspect-square rounded-lg overflow-hidden bg-gray-800"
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
