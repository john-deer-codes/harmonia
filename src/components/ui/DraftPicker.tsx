import React, { useState, useMemo, useEffect, useRef } from "react";
import ReactDOM from "react-dom";
import {
  Calendar,
  Clock,
  User,
  MessageCircle,
  BarChart3,
  Hash,
  Edit,
  Book,
  Star,
  Briefcase,
  Heart,
  CheckCircle,
  TrendingUp,
  Smile,
  Sun,
  Moon,
  Globe,
  Users,
  Award,
  Layers,
  Target,
  Shield,
  Zap,
  Feather,
  FileText,
  MessageSquare,
  ThumbsUp,
  Activity,
  Loader2,
  X,
} from "lucide-react";
import Image from "next/image";
import { Content } from "@/types/drafts";
import { draftStorage } from "@/utils/localStorage";
import { useUserAccount } from "@/components/editor/context/account";
import { DraftStatus } from "@prisma/client";
import {
  IconBrandInstagram,
  IconBrandLinkedin,
  IconBrandTiktok,
  IconBrandX,
} from "@tabler/icons-react";
import { platformIcons, platformColors } from "@/app/(dashboard)/content/view/page";

interface SchedulePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect?: (content: Content) => void;
  title?: string; // New configurable title prop
  includeScheduledInApproved?: boolean; // New prop
}

// Icon mapping for tags
const tagIconMap: { [key: string]: React.ReactNode } = {
  "Personal Journey": <User size={14} className="mr-1" />,
  Education: <Book size={14} className="mr-1" />,
  Programming: <CodeIcon size={14} className="mr-1" />,
  Personal: <Smile size={14} className="mr-1" />,
  Psychology: <Heart size={14} className="mr-1" />,
  Productivity: <TrendingUp size={14} className="mr-1" />,
  Webdev: <Globe size={14} className="mr-1" />,
  Writing: <Feather size={14} className="mr-1" />,
  Habits: <RepeatIcon size={14} className="mr-1" />,
  Health: <Heart size={14} className="mr-1" />,
  Career: <Briefcase size={14} className="mr-1" />,
  Networking: <Users size={14} className="mr-1" />,
  Books: <Book size={14} className="mr-1" />,
  Goals: <Target size={14} className="mr-1" />,
  Feedback: <MessageSquare size={14} className="mr-1" />,
  Reflection: <Moon size={14} className="mr-1" />,
  Essay: <FileText size={14} className="mr-1" />,
  Fitness: <Activity size={14} className="mr-1" />,
  Tech: <Zap size={14} className="mr-1" />,
  Work: <Briefcase size={14} className="mr-1" />,
  Future: <Clock size={14} className="mr-1" />,
  AI: <BarChart3 size={14} className="mr-1" />,
  Opinion: <MessageCircle size={14} className="mr-1" />,
  Remote: <Globe size={14} className="mr-1" />,
  Team: <Users size={14} className="mr-1" />,
  Communication: <MessageCircle size={14} className="mr-1" />,
  Meetings: <Users size={14} className="mr-1" />,
  Docs: <FileText size={14} className="mr-1" />,
  Product: <BoxIcon size={14} className="mr-1" />,
  Strategy: <Layers size={14} className="mr-1" />,
  Engineering: <CodeIcon size={14} className="mr-1" />,
  Leadership: <Award size={14} className="mr-1" />,
  Launch: <RocketIcon size={14} className="mr-1" />,
  Retrospective: <Clock size={14} className="mr-1" />,
};

// Fallback icon components
function CodeIcon(props: any) {
  return <Hash {...props} />;
}
function BoxIcon(props: any) {
  return <BarChart3 {...props} />;
}
function RepeatIcon(props: any) {
  return <RefreshCw {...props} />;
}
function RocketIcon(props: any) {
  return <TrendingUp {...props} />;
}
function RefreshCw(props: any) {
  return (
    <svg
      {...props}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M23 4v6h-6" />
      <path d="M1 20v-6h6" />
      <path d="M3.51 9a9 9 0 0 1 14.13-3.36L23 10" />
      <path d="M20.49 15a9 9 0 0 1-14.13 3.36L1 14" />
    </svg>
  );
}

const DraftPicker: React.FC<SchedulePostModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  title = "Pick a draft to schedule", // Default title with configurable prop
  includeScheduledInApproved = true, // Default true
}) => {
  const { darkMode } = useUserAccount();
  const [activeTab, setActiveTab] = useState<
    "drafts" | "approved" | "published"
  >("drafts");
  const [contents, setContents] = useState<Content[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Ref for modal content to handle click outside
  const modalRef = useRef<HTMLDivElement>(null);

  // Get current team from user context
  const {
    currentTeamId,
    id: userId,
    socialAccountTeamMemberships,
    socialAccounts,
  } = useUserAccount();

  // Fetch contents when modal opens or teamId changes
  useEffect(() => {
    const fetchContents = async () => {
      setIsLoading(true);
      try {
        const allContents = await draftStorage.getContents(currentTeamId);
        setContents(allContents);
        // Try to get userId from draftStorage as fallback
        let uid = userId;
        if (!uid && allContents.length > 0) {
          uid = allContents[0].socialAccountId;
        }
        setCurrentUserId(uid || null);
      } catch (e) {
        setContents([]);
        setCurrentUserId(null);
      } finally {
        setIsLoading(false);
      }
    };
    if (isOpen) {
      fetchContents();
    }
  }, [isOpen, currentTeamId, userId]);

  // Filter content based on status for each tab
  const filteredContent = useMemo(() => {
    const draftStatuses: DraftStatus[] = ["draft"];
    const approvedStatuses: DraftStatus[] = includeScheduledInApproved
      ? ["approved", "scheduled"]
      : ["approved"];
    const publishedStatuses: DraftStatus[] = ["published"];

    return {
      drafts: contents.filter((content) =>
        draftStatuses.includes(content.status)
      ),
      approved: contents.filter((content) =>
        approvedStatuses.includes(content.status)
      ),
      published: contents.filter((content) =>
        publishedStatuses.includes(content.status)
      ),
    };
  }, [contents, includeScheduledInApproved]);

  // Update handleTabChange to update activeTab immediately
  const handleTabChange = (tab: "drafts" | "approved" | "published") => {
    if (tab !== activeTab) {
      setActiveTab(tab);
    }
  };

  // Swap the order: drafts, approved, published
  const tabOrder = ["drafts", "approved", "published"];

  const handleContentSelect = (content: Content) => {
    if (onSelect) {
      onSelect(content);
    }
    onClose();
  };

  const formatDate = (date: Date | string) => {
    const dateObj = typeof date === "string" ? new Date(date) : date;
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    if (dateObj.toDateString() === today.toDateString()) {
      return "Today";
    } else if (dateObj.toDateString() === yesterday.toDateString()) {
      return "Yesterday";
    } else {
      return dateObj.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    }
  };

  const groupContentByDate = (content: Content[]) => {
    const grouped: { [date: string]: Content[] } = {};
    content.forEach((item: Content) => {
      const dateObj =
        typeof item.createdAt === "string"
          ? new Date(item.createdAt)
          : item.createdAt;
      const dateKey = dateObj.toDateString();
      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }
      grouped[dateKey].push(item);
    });

    // Sort dates in descending order
    const sortedDates = Object.keys(grouped).sort(
      (a, b) => new Date(b).getTime() - new Date(a).getTime()
    );

    return sortedDates.map((date) => ({
      date: new Date(date),
      content: grouped[date],
    }));
  };

  const getEstimatedDuration = (content: Content) => {
    const totalLength = content.posts["twitter"]!.reduce(
      (sum, post) => sum + post.content.length,
      0
    );
    const wordsEstimate = totalLength / 5; // rough estimate
    const minutes = Math.max(1, Math.round(wordsEstimate / 200)); // 200 words per minute reading speed
    return `${minutes}m`;
  };

  const getTagColor = (tag: string) => {
    // Use nice pastel-inspired colors with proper Tailwind classes
    const colorClasses = [
      "bg-pink-500/20 text-pink-300 border border-pink-500/40", // Light Pink
      "bg-blue-500/20 text-blue-300 border border-blue-500/40", // Light Blue
      "bg-green-500/20 text-green-300 border border-green-500/40", // Pale Green
      "bg-yellow-500/20 text-yellow-300 border border-yellow-500/40", // Light Yellow
      "bg-purple-500/20 text-purple-300 border border-purple-500/40", // Lavender
      "bg-orange-500/20 text-orange-300 border border-orange-500/40", // Peach
      "bg-violet-500/20 text-violet-300 border border-violet-500/40", // Thistle
      "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40", // Powder Blue
      "bg-amber-500/20 text-amber-300 border border-amber-500/40", // Navajo White
      "bg-rose-500/20 text-rose-300 border border-rose-500/40", // Misty Rose
    ];

    let hash = 0;
    for (let i = 0; i < tag.length; i++) {
      hash = tag.charCodeAt(i) + ((hash << 5) - hash);
    }

    return colorClasses[Math.abs(hash) % colorClasses.length];
  };

  // Helper to get team owner social account for a given teamId
  const getTeamOwnerSocialAccount = (teamId?: string) => {
    if (!teamId || !socialAccountTeamMemberships) return null;
    for (const membership of socialAccountTeamMemberships) {
      const team = membership.teams.find((t) => t.id === teamId);
      if (team && team.ownerSocialAccount) {
        return team.ownerSocialAccount;
      }
    }
    return null;
  };
  // Helper to get a social account by id
  const getSocialAccountById = (id?: string) => {
    if (!id || !socialAccounts) return null;
    return socialAccounts.find((acc) => acc.id === id) || null;
  };

  const renderContent = (content: Content[]) => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center h-32">
          <Loader2
            size={24}
            className={`animate-spin ${darkMode ? "text-neutral-400" : "text-gray-400"}`}
          />
          <span
            className={`ml-2 ${darkMode ? "text-neutral-400" : "text-gray-500"}`}
          >
            Loading content...
          </span>
        </div>
      );
    }

    if (!currentUserId) {
      return (
        <div className="flex items-center justify-center h-32">
          <span
            className={`${darkMode ? "text-neutral-400" : "text-gray-500"}`}
          >
            Please log in to view your content
          </span>
        </div>
      );
    }

    if (content.length === 0) {
      return (
        <div className="flex items-center justify-center h-32">
          <span
            className={`${darkMode ? "text-neutral-400" : "text-gray-500"}`}
          >
            No {activeTab} content found for current team
          </span>
        </div>
      );
    }

    const groupedContent = groupContentByDate(content);

    return (
      <div className="space-y-6 pb-6">
        {groupedContent.map(({ date, content }) => (
          <div key={date.toISOString()}>
            <h3
              className={`text-lg font-semibold ${darkMode ? "text-white" : "text-gray-900"} mb-4`}
            >
              {formatDate(date)}
            </h3>
            <div className="grid grid-cols-2 gap-4">
              {content.map((item: Content) => {
                const firstPost = item.posts["twitter"]![0];
                const contentText = firstPost?.content || "";
                const duration = getEstimatedDuration(item);

                let owner = null;
                if (item.teamId) {
                  owner = getTeamOwnerSocialAccount(item.teamId);
                }
                if (!owner && item.socialAccountId) {
                  owner = getSocialAccountById(item.socialAccountId);
                }
                const ownerDisplayName =
                  owner?.displayName || owner?.username || "Unknown";
                const ownerHandle = owner?.username ? `@${owner.username}` : "";
                const ownerProfileImageUrl = owner?.profileImageUrl;

                // Infer the platform keys from the posts object (e.g., "twitter", "linkedin", etc.)
                const postPlatforms = Object.keys(item.posts).filter(
                  (key) =>
                    Array.isArray(item.posts[key as keyof typeof item.posts]) &&
                    (item.posts[key as keyof typeof item.posts]?.length ?? 0) >
                      0
                );

                return (
                  <div
                    key={item.id}
                    onClick={() => handleContentSelect(item)}
                    className={`border ${darkMode ? "border-neutral-700 bg-neutral-800 hover:border-neutral-600" : "border-gray-100 hover:border-gray-300"} rounded-lg overflow-hidden cursor-pointer transition-colors shadow-sm ${darkMode ? "hover:shadow-lg hover:shadow-blue-500/10" : ""}`}
                  >
                    {/* Content area with fixed height */}
                    <div className="p-4 h-36 overflow-hidden">
                      {/* Team owner info */}
                      <div className="flex items-center gap-2 mb-2">
                        {ownerProfileImageUrl ? (
                          <img
                            src={ownerProfileImageUrl}
                            alt={ownerDisplayName}
                            className={
                              darkMode
                                ? "w-8 h-8 rounded-full border border-neutral-700 object-cover"
                                : "w-8 h-8 rounded-full border border-gray-200 object-cover"
                            }
                          />
                        ) : (
                          <div
                            className={
                              darkMode
                                ? "w-8 h-8 rounded-full bg-neutral-700 flex items-center justify-center"
                                : "w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center"
                            }
                          >
                            <span
                              className={
                                darkMode
                                  ? "text-base text-neutral-300"
                                  : "text-base text-gray-700"
                              }
                            >
                              {ownerDisplayName.charAt(0)}
                            </span>
                          </div>
                        )}
                        <div className="flex flex-col justify-center">
                          <span
                            className={
                              darkMode
                                ? "text-sm font-medium text-neutral-100 leading-tight"
                                : "text-sm font-medium text-gray-900 leading-tight"
                            }
                          >
                            {ownerDisplayName}
                          </span>
                          <span
                            className={
                              darkMode
                                ? "text-xs text-neutral-400 leading-tight"
                                : "text-xs text-gray-500 leading-tight"
                            }
                          >
                            {ownerHandle}
                          </span>
                        </div>
                      </div>
                      <p
                        className={`text-sm ${darkMode ? "text-neutral-100" : "text-gray-900"} line-clamp-4 whitespace-pre-wrap`}
                      >
                        {contentText}
                      </p>
                    </div>

                    {/* Metadata area with fixed height */}
                    <div
                      className={`px-4 py-3 ${darkMode ? "bg-neutral-900 border-t border-t-neutral-700" : "bg-gray-50 border-t border-t-gray-100"}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          {/* Render all platform icons for this draft */}
                          {postPlatforms.length > 0 ? (
                            postPlatforms.map((platformKey) => {
                              const PlatformIcon =
                                platformIcons[
                                  platformKey as keyof typeof platformIcons
                                ] || platformIcons.default;
                              const platformColor =
                                platformColors[
                                  platformKey as keyof typeof platformColors
                                ] || platformColors.default;
                              return (
                                <PlatformIcon
                                  key={platformKey}
                                  className={`w-4 h-4 ${platformColor}`}
                                  title={platformKey}
                                />
                              );
                            })
                          ) : (
                            <platformIcons.default className="w-4 h-4 text-neutral-400" />
                          )}
                          <span
                            className={`text-sm ${darkMode ? "text-neutral-400" : "text-gray-500"}`}
                          >
                            {duration}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 overflow-hidden">
                        {item.tags
                          .slice(0, 2)
                          .map((tag: string, index: number) => {
                            // Pastel color palette (same as slot manager)
                            const pastelPalette = [
                              "bg-pink-400/20 text-pink-400",
                              "bg-blue-400/20 text-blue-400",
                              "bg-green-400/20 text-green-400",
                              "bg-yellow-400/20 text-yellow-400",
                              "bg-purple-400/20 text-purple-400",
                              "bg-orange-400/20 text-orange-400",
                              "bg-emerald-400/20 text-emerald-400",
                              "bg-cyan-400/20 text-cyan-400",
                              "bg-indigo-400/20 text-indigo-400",
                              "bg-amber-400/20 text-amber-400",
                            ];
                            // Pick color by tag hash
                            let hash = 0;
                            for (let i = 0; i < tag.length; i++) {
                              hash = tag.charCodeAt(i) + ((hash << 5) - hash);
                            }
                            const colorClass =
                              pastelPalette[
                                Math.abs(hash) % pastelPalette.length
                              ];
                            return (
                              <span
                                key={index}
                                className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium gap-1 ${colorClass} flex-shrink-0`}
                              >
                                {tagIconMap[tag]} {tag}
                              </span>
                            );
                          })}
                        {item.tags.length > 2 && (
                          <span
                            className={`text-xs ${darkMode ? "text-neutral-400" : "text-gray-500"} flex-shrink-0`}
                          >
                            +{item.tags.length - 2} more
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const getCurrentContent = () => {
    switch (activeTab) {
      case "drafts":
        return filteredContent.drafts;
      case "approved":
        return filteredContent.approved;
      case "published":
        return filteredContent.published;
      default:
        return filteredContent.drafts;
    }
  };

  if (!isOpen) return null;

  // Use portal to render modal at document.body
  if (typeof window === "undefined") return null;

  return ReactDOM.createPortal(
    <div
      className={`fixed inset-0 ${darkMode ? "bg-black bg-opacity-80" : "bg-black bg-opacity-50"} flex items-center justify-center z-[9999]`}
    >
      <div
        ref={modalRef}
        className={`${darkMode ? "bg-black border border-neutral-800" : "bg-white border border-gray-200"} rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden p-4 ${darkMode ? "shadow-2xl" : "shadow-lg"}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4">
          <h2
            className={`text-xl font-semibold ${darkMode ? "text-white" : "text-black"}`}
          >
            {title}
          </h2>
          <button
            onClick={onClose}
            className={`${darkMode ? "text-neutral-400 hover:text-neutral-200" : "text-gray-400 hover:text-gray-600"} transition-colors`}
          >
            <X size={24} />
          </button>
        </div>

        {/* Tabs */}
        <div
          className={`${darkMode ? "bg-neutral-900 border border-neutral-800" : "bg-gray-50 border border-gray-200"} px-1 rounded-xl mb-4 relative overflow-hidden`}
        >
          <nav className="flex relative">
            {/* Animated active tab indicator */}
            <div
              className={`absolute top-1 left-0 h-[calc(100%-0.5rem)] w-1/3 transition-all duration-300 z-0 rounded-lg ${darkMode ? "bg-blue-500 shadow-lg shadow-blue-500/25" : "bg-white shadow-sm"}`}
              style={{
                transform: `translateX(${tabOrder.indexOf(activeTab) * 100}%)`,
              }}
            />
            <button
              onClick={() => handleTabChange("drafts")}
              className={`flex-1 py-3 px-4 rounded-lg font-medium text-sm transition-all duration-200 relative z-10 ${
                activeTab === "drafts"
                  ? darkMode
                    ? "text-white"
                    : "text-gray-900"
                  : darkMode
                    ? "text-neutral-400 hover:text-neutral-200"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
              }`}
            >
              Pick from your drafts ({filteredContent.drafts.length})
            </button>
            <button
              onClick={() => handleTabChange("approved")}
              className={`flex-1 py-3 px-4 rounded-lg font-medium text-sm transition-all duration-200 relative z-10 ${
                activeTab === "approved"
                  ? darkMode
                    ? "text-white"
                    : "text-gray-900"
                  : darkMode
                    ? "text-neutral-400 hover:text-neutral-200"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
              }`}
            >
              Pick from Approved Posts ({filteredContent.approved.length})
            </button>
            <button
              onClick={() => handleTabChange("published")}
              className={`flex-1 py-3 px-4 rounded-lg font-medium text-sm transition-all duration-200 relative z-10 ${
                activeTab === "published"
                  ? darkMode
                    ? "text-white"
                    : "text-gray-900"
                  : darkMode
                    ? "text-neutral-400 hover:text-neutral-200"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
              }`}
            >
              Repurpose published posts ({filteredContent.published.length})
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="p-1">
          <div
            className={`p-4 ${darkMode ? "bg-neutral-900 border border-neutral-800" : "bg-gray-50 border border-gray-200"} rounded-2xl ${darkMode ? "" : "shadow-inner"} overflow-y-auto max-h-96 relative h-[420px]`}
          >
            <div className="relative w-full h-full">
              <div
                className="absolute w-full h-full top-0 left-0 transition-transform duration-300 translate-x-0 opacity-100"
                style={{ zIndex: 1 }}
              >
                {renderContent(getCurrentContent())}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default DraftPicker;
