"use client";
import React, { useState, useRef, useEffect } from "react";
import { X, Eye, Settings, Users, ChevronDown } from "lucide-react";
import { Pencil } from "lucide-react";

interface Platform {
  id: string;
  name: string;
  icon: React.ReactNode;
  available: boolean;
  hasDropdown?: boolean;
  dropdownValue?: string;
  disabled?: boolean;
}

interface PlatformSelectorProps {
  isOpen: boolean;
  onClose: () => void;
  onPlatformsChange: (platforms: Platform[]) => void;
  onPlatformEdit?: (platformId: string) => void;
  initialPlatforms?: Platform[];
}

const PlatformSelector: React.FC<PlatformSelectorProps> = ({
  isOpen,
  onClose,
  onPlatformsChange,
  onPlatformEdit,
  initialPlatforms,
}) => {
  // List of all supported platforms with their default properties
  const ALL_PLATFORMS: Platform[] = [
    {
      id: "twitter",
      name: "X/Twitter",
      icon: <span className="font-bold text-white">𝕏</span>,
      available: true,
      hasDropdown: false,
      dropdownValue: "Everyone",
    },
    {
      id: "linkedIn",
      name: "LinkedIn",
      icon: <span className="text-blue-600 font-bold">in</span>,
      available: false,
    },
    {
      id: "tiktok",
      name: "TikTok",
      icon: <span className="text-pink-500 font-bold">🎵</span>,
      available: false,
    },
    {
      id: "threads",
      name: "Threads",
      icon: <span className="text-white">@</span>,
      available: false,
      disabled: true,
    },
    {
      id: "bluesky",
      name: "Bluesky",
      icon: <span className="text-blue-400">🦋</span>,
      available: false,
      disabled: true,
    },
    {
      id: "mastodon",
      name: "Mastodon",
      icon: <span className="text-purple-400">🐘</span>,
      available: false,
      disabled: true,
    },
  ];

  // Merge initialPlatforms with ALL_PLATFORMS, deduplicate by id, and enforce disabled state
  function mergePlatforms(initial?: Platform[]): Platform[] {
    const byId: Record<string, Platform> = {};
    // Start with ALL_PLATFORMS as base
    for (const p of ALL_PLATFORMS) {
      byId[p.id] = { ...p };
    }
    // Merge/override with initialPlatforms if present
    if (initial) {
      for (const p of initial) {
        // Always enforce disabled for threads, bluesky, mastodon
        if (["threads", "bluesky", "mastodon"].includes(p.id)) {
          byId[p.id] = {
            ...byId[p.id],
            ...p,
            disabled: true,
            available: false,
          };
        } else {
          byId[p.id] = { ...byId[p.id], ...p };
        }
      }
    }
    // Only Twitter, LinkedIn, TikTok are toggleable
    for (const id of ["threads", "bluesky", "mastodon"]) {
      byId[id].disabled = true;
      byId[id].available = false;
    }
    return Object.values(byId);
  }

  const [platforms, setPlatforms] = useState<Platform[]>(
    mergePlatforms(initialPlatforms)
  );

  React.useEffect(() => {
    setPlatforms(mergePlatforms(initialPlatforms));
  }, [initialPlatforms]);

  const togglePlatform = (id: string) => {
    const updatedPlatforms = platforms.map((platform) =>
      platform.id === id && !platform.disabled
        ? { ...platform, available: !platform.available }
        : platform
    );
    setPlatforms(updatedPlatforms);
    onPlatformsChange(updatedPlatforms);
  };

  const modalRef = useRef<HTMLDivElement>(null);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div
        className="bg-gray-900 rounded-lg p-6 w-full max-w-xl mx-4"
        ref={modalRef}
        title="Platforms"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white">Platforms</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Subtitle */}
        <p className="text-gray-400 mb-6">
          Choose the platforms on which to post your draft.
        </p>

        {/* Platform List */}
        <div className="space-y-4 mb-6">
          {platforms.map((platform) => (
            <div
              key={platform.id}
              className="flex items-center justify-between opacity-100"
            >
              <div className="flex items-center space-x-3">
                {/* Toggle Switch */}
                <button
                  onClick={() => togglePlatform(platform.id)}
                  className={`w-12 h-6 rounded-full relative transition-colors ${
                    platform.available ? "bg-blue-600" : "bg-gray-600"
                  } ${platform.disabled ? "opacity-50 cursor-not-allowed" : ""}`}
                  disabled={!!platform.disabled}
                >
                  <div
                    className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${
                      platform.available ? "translate-x-6" : "translate-x-0.5"
                    }`}
                  />
                </button>

                {/* Platform Icon */}
                <div className="w-8 h-8 bg-gray-800 rounded flex items-center justify-center">
                  {platform.icon}
                </div>

                {/* Platform Name */}
                <span className="text-white font-medium">{platform.name}</span>

                {/* Dropdown for X/Twitter */}
                {platform.hasDropdown && platform.available && (
                  <div className="flex items-center space-x-2 ml-auto">
                    <button className="flex items-center space-x-1 text-gray-400 hover:text-white">
                      <span className="text-sm">{platform.dropdownValue}</span>
                      <ChevronDown size={16} />
                    </button>
                  </div>
                )}
              </div>

              {/* Preview and Edit Buttons */}
              {!platform.disabled && (
                <div className="flex items-center space-x-2 ml-auto">
                  <button
                    className="text-gray-400 hover:text-white"
                    onClick={() =>
                      onPlatformEdit && onPlatformEdit(platform.id)
                    }
                  >
                    <Pencil size={16} />
                  </button>
                  {platform.available && (
                    <button className="text-gray-400 hover:text-white">
                      <Eye size={20} />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Bottom Actions */}
        <div className="space-y-4">
          <div className="flex space-x-4">
            <button className="flex-1 bg-gray-800 text-white py-3 px-4 rounded-lg hover:bg-gray-700 transition-colors flex items-center justify-center space-x-2">
              <Settings size={18} />
              <span>Edit default platforms</span>
            </button>
            <button className="flex-1 bg-gray-800 text-white py-3 px-4 rounded-lg hover:bg-gray-700 transition-colors flex items-center justify-center space-x-2">
              <Users size={18} />
              <span>Manage teams & accounts</span>
            </button>
          </div>

          {/* Profile Section */}
          <div className="flex items-center justify-between pt-4 border-t border-gray-700">
            <span className="text-gray-400">
              Disabled platforms will be supported over the coming weeks.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PlatformSelector;
