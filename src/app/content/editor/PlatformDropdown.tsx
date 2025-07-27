import { useEditor } from "@/components/editor/context/Editor";
import { useUserAccount } from "@/components/editor/context/account";
import {
  IconBrandX,
  IconBrandLinkedin,
  IconBrandTiktok,
  IconChevronDown,
} from "@tabler/icons-react";
import { useState, useEffect, useRef } from "react";

const PlatformDropdown = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { editorState, setDraftType, selectedDraftType } = useEditor();
  const { selectedTeamId, getTeamSocialAccount } = useUserAccount();
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const platforms = [
    {
      id: "twitter",
      name: "X/Twitter",
      icon: <IconBrandX />,
    },
    {
      id: "linkedIn",
      name: "LinkedIn",
      icon: <IconBrandLinkedin />,
    },
    {
      id: "tiktok",
      name: "TikTok",
      icon: <IconBrandTiktok />,
    },
  ];

  // Get the current team's social account provider to determine default platform
  const getCurrentTeamProvider = () => {
    if (!selectedTeamId) {
      return "twitter"; // fallback to twitter if no team selected
    }

    const teamSocialAccount = getTeamSocialAccount(selectedTeamId);

    if (!teamSocialAccount) {
      return "twitter"; // fallback to twitter if no social account
    }

    // Map provider to platform ID (handle case variations)
    const provider = teamSocialAccount.provider.toLowerCase();
    let result = "twitter"; // default fallback

    if (provider === "twitter") {
      result = "twitter";
    } else if (provider === "linkedin") {
      result = "linkedIn";
    } else if (provider === "tiktok") {
      result = "tiktok";
    }
    return result;
  };

  // Use current team's provider as default if no draft type is selected
  const defaultPlatform = getCurrentTeamProvider();

  const selectedPlatform =
    platforms.find((p) => p.id === editorState.selectedDraftType) ||
    platforms.find((p) => p.id === defaultPlatform) ||
    platforms[0];

  console.log("🔍 PlatformDropdown - selectedPlatform:", selectedPlatform);

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Unified container combining platform button and dropdown indicator */}
      <button
        className="flex items-center bg-neutral-800 hover:bg-neutral-700 rounded-lg transition-colors cursor-pointer ring-2 ring-inset ring-neutral-700 focus:ring-1 focus:ring-inset focus:ring-blue-500 group"
        style={{ height: "36px" }}
        onClick={() => setIsOpen(!isOpen)}
        type="button"
        aria-label={`Current platform: ${selectedPlatform.name}. Click to change.`}
      >
        {/* Platform button section */}
        <div
          className="flex items-center justify-center p-1.5 rounded-l-lg transition-colors"
          style={{ width: "36px", height: "36px" }}
        >
          <span className="relative flex items-center justify-center w-full h-full">
            <span className="absolute inset-0 rounded-full ring-2 ring-inset ring-neutral-800 pointer-events-none" />
            <span className="w-6 h-6 flex items-center justify-center relative z-10">
              {selectedPlatform.icon}
            </span>
          </span>
        </div>

        {/* Dropdown indicator section */}
        <div className="flex items-center justify-center px-2 border-l border-neutral-700">
          <IconChevronDown
            size={14}
            className={`text-neutral-400 transition-transform duration-200 group-hover:text-neutral-300 ${isOpen ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 bg-neutral-900 rounded-lg p-0.5 shadow-lg border border-neutral-800 z-50">
          {platforms.map((platform) => {
            const isSelected = editorState.selectedDraftType === platform.id;
            return (
              <button
                key={platform.id}
                className={`
                    flex items-center justify-center
                    p-1.5
                    bg-neutral-800
                    hover:bg-neutral-700
                    rounded-lg
                    transition-colors
                    cursor-pointer
                    ring-2 ring-inset ring-neutral-700
                    focus:ring-4 focus:ring-inset focus:ring-blue-500
                    mb-1 last:mb-0
                    ${isSelected ? "ring-blue-500 bg-neutral-700" : ""}
                  `}
                style={{ width: "30px", height: "30px" }}
                onClick={() => {
                  setDraftType(platform.id as any);
                  setIsOpen(false);
                }}
                type="button"
                aria-label={`Switch to ${platform.name}`}
              >
                <span className="relative flex items-center justify-center w-full h-full">
                  <span className="absolute inset-0 rounded-full ring-2 ring-inset ring-neutral-800 pointer-events-none" />
                  <span
                    className={`
                        w-5 h-5 flex items-center justify-center relative z-10 transition-transform duration-300
                        ${isSelected ? "scale-110" : "scale-100"}
                      `}
                    style={
                      isSelected
                        ? {
                            animation:
                              "slideInPlatform 0.35s cubic-bezier(0.4,0,0.2,1)",
                          }
                        : {}
                    }
                  >
                    {platform.icon}
                  </span>
                </span>
                <style jsx>{`
                  @keyframes slideInPlatform {
                    0% {
                      transform: translateY(10px) scale(0.95);
                      opacity: 0.5;
                    }
                    60% {
                      transform: translateY(-4px) scale(1.08);
                      opacity: 1;
                    }
                    100% {
                      transform: translateY(0) scale(1.1);
                      opacity: 1;
                    }
                  }
                `}</style>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PlatformDropdown;
