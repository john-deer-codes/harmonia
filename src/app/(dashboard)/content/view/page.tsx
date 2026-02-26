"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  FileText,
  MessageSquare,
  Filter,
  Search,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Calendar,
  Users,
  MoreHorizontal,
  Megaphone,
  Gavel,
} from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { DraftStatus } from "@prisma/client";
import { useUserAccount } from "@/components/editor/context/account";
import SchedulePickerModal from "@/components/editor/SchedulePicker";
import PublishConfirmationModal from "@/components/editor/PublishConfirmationModal";
import {
  ContentPost,
  ContentProvider,
  platformColors,
  platformIcons,
} from "@/types/drafts";
import {
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandLinkedin,
  IconBrandTiktok,
  IconBrandX,
} from "@tabler/icons-react";

interface ContentThread {
  id: string;
  posts: ContentProvider;
  createdAt: string;
  updatedAt: string;
  status: DraftStatus;
  tags: string[];
  socialAccountId: string;
  teamId?: string;
  slotId?: string;
  provider?: string;
  checklist?: any;
  userId?: string;
  campaignId?: string;
  requiresApproval?: boolean;
}

interface Author {
  displayName: string;
  handle: string;
  profileImageUrl: string | null;
  provider: string;
}

interface ContentItem {
  thread: ContentThread;
  author?: Author;
}

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

interface SocialAccount {
  id: string;
  provider: string;
  username: string | null;
  displayName: string | null;
  alias: string | null;
  isDefault: boolean;
  profileImageUrl: string | null;
}

interface TeamMembership {
  id: string;
  name: string;
  role: string;
  joinedAt: string;
}

const statusColors = {
  draft: "bg-zinc-300 dark:bg-neutral-700 text-zinc-700 dark:text-muted-foreground",
  pending_approval: "bg-yellow-600 text-yellow-100",
  approved: "bg-green-600 text-green-100",
  rejected: "bg-red-600 text-red-100",
  scheduled: "bg-blue-600 text-blue-100",
  published: "bg-emerald-600 text-emerald-100",
  published_failed: "bg-red-700 text-red-100",
  deleted: "bg-zinc-300 dark:bg-neutral-700 text-zinc-700 dark:text-muted-foreground",
};

const platformLabels = {
  twitter: "X",
  linkedIn: "LinkedIn",
  instagram: "Instagram",
  tiktok: "TikTok",
  default: "Other",
};

// Backend role hierarchy (highest to lowest)
const TEAM_ROLE_HIERARCHY = [
  "owner",
  "manager",
  "admin",
  "editor",
  "reviewer",
  "creator",
  "viewer",
] as const;
type TeamRole = (typeof TEAM_ROLE_HIERARCHY)[number];

function hasAtLeastRole(userRole: string | undefined, requiredRole: TeamRole) {
  if (!userRole) return false;
  return (
    TEAM_ROLE_HIERARCHY.indexOf(userRole as TeamRole) <=
    TEAM_ROLE_HIERARCHY.indexOf(requiredRole)
  );
}

const ContentManagementPage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    id: currentUserId,
    socialAccounts,
    socialAccountTeamMemberships,
    currentSocialAccountId,
    currentTeamId,
  } = useUserAccount();

  // State
  const [content, setContent] = useState<PaginatedResponse<ContentItem> | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters - will be set from URL params or user context once data loads
  const [provider, setProvider] = useState(searchParams.get("provider") || "");
  const [socialAccountId, setSocialAccountId] = useState(
    searchParams.get("socialAccountId") || ""
  );
  const [teamId, setTeamId] = useState(searchParams.get("teamId") || "");
  const [scope, setScope] = useState(searchParams.get("scope") || "all"); // "personal" or "all" or "others"
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [searchQuery, setSearchQuery] = useState("");

  // Track if user has explicitly cleared filters to prevent auto-defaults
  const [hasExplicitlyCleared, setHasExplicitlyCleared] = useState(false);

  // Pagination
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));
  const [limit, setLimit] = useState(
    parseInt(searchParams.get("limit") || "10")
  );

  // Get connected platforms (exclude Google auth accounts)
  const connectedPlatforms =
    socialAccounts
      ?.filter((account) => account.provider !== "google")
      ?.map((account) => account.provider) || [];
  const uniqueConnectedPlatforms = [...new Set(connectedPlatforms)];

  // Get social accounts for selected platform
  const getSocialAccountsForPlatform = (
    platformProvider: string
  ): SocialAccount[] => {
    if (!socialAccounts) return [];
    return socialAccounts.filter(
      (account) =>
        account.provider === platformProvider && account.provider !== "google"
    );
  };

  const platformSocialAccounts = provider
    ? getSocialAccountsForPlatform(provider)
    : socialAccounts?.filter((account) => account.provider !== "google") || [];

  // Get teams for selected social account
  const getTeamsForSocialAccount = (accountId: string): TeamMembership[] => {
    if (!socialAccountTeamMemberships) return [];

    for (const membership of socialAccountTeamMemberships) {
      if (membership.socialAccount.id === accountId) {
        return membership.teams;
      }
    }
    return [];
  };

  const selectedAccountTeams = socialAccountId
    ? getTeamsForSocialAccount(socialAccountId)
    : [];

  // Get current team role if a team is selected
  const currentTeam = selectedAccountTeams.find((team) => team.id === teamId);
  const isTeamAdmin =
    currentTeam?.role === "admin" || currentTeam?.role === "owner";

  // Get selected social account details
  const selectedSocialAccount = socialAccounts?.find(
    (account) => account.id === socialAccountId
  );

  // Get scope display text
  const scopeDisplayText =
    scope === "personal"
      ? "Personal"
      : scope === "others"
        ? "Others"
        : scope === "campaigns"
          ? "Team Campaigns"
          : scope === "auctions"
            ? "Team Auctions"
            : scope === "campaign-content"
              ? "Campaign Submissions"
              : scope === "auction-content"
                ? "Auction Submissions"
                : "All Content";

  // Function to check if user can edit content
  const canEditContent = (thread: ContentThread) => {
    // Only allow editing if the user is the writer (socialAccountId matches)
    return (
      thread.socialAccountId === socialAccountId && thread.status === "draft"
    );
  };

  // Function to check if user can delete content
  const canDeleteContent = (thread: ContentThread) => {
    if (!socialAccountId) return false;
    // Can't delete content that's pending approval
    if (thread.status === "pending_approval") {
      return false;
    }
    // Can delete your own content if it's a draft
    if (
      thread.socialAccountId === socialAccountId ||
      (!socialAccountId &&
        socialAccounts?.some((acc) => acc.id === thread.socialAccountId))
    ) {
      return thread.status === "draft";
    }
    // Can delete team content if it's a draft and you're an admin
    if (thread.teamId && isTeamAdmin && thread.status === "draft") {
      return true;
    }
    return false;
  };

  // Function to check if user can view content details
  const canViewContent = (thread: ContentThread) => {
    if (!socialAccountId) return false;
    // Can always view your own content
    if (socialAccounts?.some((acc) => acc.id === thread.socialAccountId))
      return true;
    // Can view team content if you're an admin
    if (thread.teamId && isTeamAdmin) return true;
    // Can view team content if it's not a draft
    if (thread.teamId && thread.status !== "draft") return true;
    return false;
  };

  // Function to get social account display name with proper null checks
  const getSocialAccountDisplayName = (account?: SocialAccount | null) => {
    if (!account) return "Unknown Account";

    return (
      account.alias ||
      account.displayName ||
      account.username ||
      `${platformLabels[account.provider as keyof typeof platformLabels] || account.provider} account`
    );
  };

  // Track if we've already initialized defaults
  const didInit = useRef(false);

  // Fetch content
  const fetchContent = async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (provider) params.set("provider", provider);

      // Handle scope-specific filtering
      if (scope === "personal" && socialAccountId) {
        params.set("socialAccountId", socialAccountId);
      } else if (scope === "others" && socialAccountId) {
        params.set("excludeSocialAccountId", socialAccountId);
      } else if (
        scope === "campaigns" ||
        scope === "auctions" ||
        scope === "campaign-content" ||
        scope === "auction-content"
      ) {
        // For campaigns and auctions, just send the scope - backend will handle the filtering
        params.set("scope", scope);
      }

      if (teamId) {
        params.set("teamId", teamId);
        if (isTeamAdmin) {
          params.set("isTeamAdmin", "true");
        }
      }
      if (status) params.set("status", status);
      params.set("page", page.toString());
      params.set("limit", limit.toString());
      params.set("orderBy", "updatedAt");
      params.set("orderDirection", "desc");

      const response = await fetch(`/api/content?${params.toString()}`);

      if (!response.ok) {
        throw new Error("Failed to fetch content");
      }

      const data = await response.json();
      setContent(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  // Set default values from user context when data loads (only if not already set by URL params or explicitly cleared)
  useEffect(() => {
    if (didInit.current) return;
    if (hasExplicitlyCleared) return;

    if (socialAccounts && currentSocialAccountId) {
      if (!searchParams.get("provider") && !provider) {
        const currentAccount = socialAccounts.find(
          (acc) => acc.id === currentSocialAccountId
        );
        if (currentAccount?.provider) {
          setProvider(currentAccount.provider);
        }
      }
      if (!searchParams.get("socialAccountId") && !socialAccountId) {
        setSocialAccountId(currentSocialAccountId);
      }
    }
    if (currentTeamId && !searchParams.get("teamId") && !teamId) {
      setTeamId(currentTeamId);
    }
    didInit.current = true;
  }, [
    socialAccounts,
    currentSocialAccountId,
    currentTeamId,
    searchParams,
    hasExplicitlyCleared,
  ]);

  // Reset didInit if user context changes (e.g., user switches accounts)
  useEffect(() => {
    didInit.current = false;
  }, [currentUserId, currentSocialAccountId, currentTeamId]);

  useEffect(() => {
    fetchContent();
  }, [
    provider,
    socialAccountId,
    teamId,
    scope,
    status,
    page,
    limit,
    isTeamAdmin,
  ]);

  // Reset dependent filters when platform changes
  useEffect(() => {
    if (provider) {
      // Reset social account filter when platform changes (unless it's a valid account for this platform)
      const currentAccountValidForPlatform =
        selectedSocialAccount?.provider === provider;
      if (!currentAccountValidForPlatform) {
        setSocialAccountId("");
        setTeamId("");
      }
      // Reset explicitly cleared flag when user selects a filter
      setHasExplicitlyCleared(false);
    }
  }, [provider, selectedSocialAccount]);

  // Reset dependent filters when social account changes
  useEffect(() => {
    if (socialAccountId) {
      // Reset team filter when social account changes (unless current team is valid for this account)
      const currentTeamValidForAccount = selectedAccountTeams.some(
        (team) => team.id === teamId
      );
      if (teamId && !currentTeamValidForAccount) {
        setTeamId("");
      }
      // Reset explicitly cleared flag when user selects a filter
      setHasExplicitlyCleared(false);
    } else {
      // Clear team filter when no social account is selected
      if (teamId) {
        setTeamId("");
      }
    }
  }, [socialAccountId, selectedAccountTeams, teamId]);

  // Reset explicitly cleared flag when user changes other filters
  useEffect(() => {
    if (teamId) setHasExplicitlyCleared(false);
  }, [teamId]);

  useEffect(() => {
    if (scope) setHasExplicitlyCleared(false);
  }, [scope]);

  useEffect(() => {
    if (status) setHasExplicitlyCleared(false);
  }, [status]);

  // Update URL params
  const updateURL = () => {
    const params = new URLSearchParams();
    if (provider) params.set("provider", provider);
    if (socialAccountId) params.set("socialAccountId", socialAccountId);
    if (teamId) params.set("teamId", teamId);
    if (scope !== "all") params.set("scope", scope); // Only set if not default
    if (status) params.set("status", status);
    if (page !== 1) params.set("page", page.toString());
    if (limit !== 10) params.set("limit", limit.toString());

    router.push(`?${params.toString()}`, { scroll: false });
  };

  useEffect(() => {
    updateURL();
  }, [provider, socialAccountId, teamId, scope, status, page, limit]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const truncateContent = (content: string, maxLength = 80) => {
    return content.length > maxLength
      ? content.substring(0, maxLength) + "..."
      : content;
  };

  const getPlatformIcon = (provider: string) => {
    const IconComponent =
      platformIcons[provider as keyof typeof platformIcons] ||
      platformIcons.default;
    return IconComponent;
  };

  const getPlatformColor = (provider: string) => {
    return (
      platformColors[provider as keyof typeof platformColors] ||
      platformColors.default
    );
  };

  const [contextMenu, setContextMenu] = useState<{
    anchorEl: HTMLElement | null;
    item: ContentItem | null;
  }>({ anchorEl: null, item: null });
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleItem, setScheduleItem] = useState<ContentItem | null>(null);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishItem, setPublishItem] = useState<ContentItem | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Find team role for a thread (if any)
  const getTeamRole = (thread: ContentThread): TeamRole | undefined => {
    if (!thread.teamId) return undefined;
    const team = selectedAccountTeams.find((t) => t.id === thread.teamId);
    return team?.role as TeamRole | undefined;
  };

  // Permission: at least editor
  const canPublishOrSchedule = (thread: ContentThread) => {
    if (!socialAccountId) return false;
    const role = getTeamRole(thread);
    return role && hasAtLeastRole(role, "editor");
  };

  // Publish stub
  const handlePublish = useCallback((item: ContentItem) => {
    setPublishItem(item);
    setShowPublishModal(true);
    setContextMenu({ anchorEl: null, item: null });
  }, []);

  // Schedule stub
  const handleSchedule = useCallback((item: ContentItem) => {
    setScheduleItem(item);
    setShowScheduleModal(true);
    setContextMenu({ anchorEl: null, item: null });
  }, []);

  // Handle schedule modal close
  const handleScheduleModalClose = useCallback(() => {
    setShowScheduleModal(false);
    setScheduleItem(null);
  }, []);

  // Handle schedule modal confirm
  const handleScheduleConfirm = useCallback(
    (date: Date) => {
      // TODO: Implement schedule logic
      alert(
        `Scheduled for: ${date.toISOString()} (thread: ${scheduleItem?.thread.id})`
      );
      setShowScheduleModal(false);
      setScheduleItem(null);
    },
    [scheduleItem]
  );

  // Close context menu on outside click
  useEffect(() => {
    if (!contextMenu.anchorEl) return;
    function handleClickOutside(event: MouseEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node) &&
        contextMenu.anchorEl &&
        !contextMenu.anchorEl.contains(event.target as Node)
      ) {
        setContextMenu({ anchorEl: null, item: null });
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [contextMenu.anchorEl]);

  // Approve/Reject stubs
  const handleApprove = useCallback((item: ContentItem) => {
    alert(`Approve: ${item.thread.id}`);
    setContextMenu({ anchorEl: null, item: null });
  }, []);
  const handleReject = useCallback((item: ContentItem) => {
    alert(`Reject: ${item.thread.id}`);
    setContextMenu({ anchorEl: null, item: null });
  }, []);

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

  // Helper to safely get posts for a platform from ContentProvider
  function getPostsForPlatform(
    posts: ContentProvider,
    platform?: string
  ): ContentPost[] {
    if (!posts) return [];
    if (
      platform &&
      (Object.keys(posts) as Array<keyof ContentProvider>).includes(
        platform as keyof ContentProvider
      )
    ) {
      const arr = posts[platform as keyof ContentProvider];
      if (Array.isArray(arr)) return arr;
    }
    if (
      (Object.keys(posts) as Array<keyof ContentProvider>).includes("twitter")
    ) {
      const arr = posts["twitter"];
      if (Array.isArray(arr)) return arr;
    }
    const first = Object.values(posts).find(Array.isArray);
    if (Array.isArray(first)) return first as ContentPost[];
    return [];
  }

  return (
    <div className="min-h-screen bg-white dark:bg-background text-zinc-900 dark:text-foreground">
      {/* Header */}
      <div className="border-b border-zinc-200 dark:border-border bg-white/80 dark:bg-black/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-zinc-900 dark:text-foreground">
                Content Management
              </h1>
              <p className="text-zinc-600 dark:text-muted-foreground mt-1">
                Manage your content across all platforms and accounts
              </p>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-zinc-500 dark:text-neutral-500" />
              <input
                type="text"
                placeholder="Search content..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-80 pl-10 pr-4 py-2 bg-zinc-50 dark:bg-card border border-zinc-300 dark:border-border rounded-full text-zinc-900 dark:text-foreground placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="bg-zinc-50 dark:bg-card border border-zinc-200 dark:border-border rounded-xl p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="h-5 w-5 text-blue-500 dark:text-blue-400" />
            <h2 className="text-lg font-semibold">Filters</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Platform Filter - Primary */}
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-muted-foreground mb-2">
                Platform
              </label>
              <select
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 bg-white dark:bg-background border border-zinc-300 dark:border-border rounded-lg text-zinc-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Platforms</option>
                {/* Show connected platforms */}
                {uniqueConnectedPlatforms.map((platform) => (
                  <option key={platform} value={platform}>
                    {platformLabels[platform as keyof typeof platformLabels] ||
                      platform}
                  </option>
                ))}
                {/* Show disabled options for non-connected platforms */}
                {["twitter", "linkedIn", "instagram", "tiktok"]
                  .filter(
                    (platform) => !uniqueConnectedPlatforms.includes(platform)
                  )
                  .map((platform) => (
                    <option
                      key={platform}
                      value=""
                      disabled
                      className="text-zinc-500 dark:text-neutral-500"
                    >
                      {platformLabels[platform as keyof typeof platformLabels]}{" "}
                      (Not Connected)
                    </option>
                  ))}
              </select>
            </div>

            {/* Social Account Filter - Dependent on Platform */}
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-muted-foreground mb-2">
                Social Account
              </label>
              <select
                value={socialAccountId}
                onChange={(e) => {
                  setSocialAccountId(e.target.value);
                  setPage(1);
                }}
                disabled={
                  provider ? platformSocialAccounts.length === 0 : false
                }
                className="w-full px-3 py-2 bg-white dark:bg-background border border-zinc-300 dark:border-border rounded-lg text-zinc-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="">
                  {provider
                    ? `All ${platformLabels[provider as keyof typeof platformLabels] || provider} Accounts`
                    : "All Accounts"}
                </option>
                {platformSocialAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {getSocialAccountDisplayName(account)}
                  </option>
                ))}
              </select>
              {provider && platformSocialAccounts.length === 0 && (
                <p className="text-xs text-zinc-500 dark:text-neutral-500 mt-1">
                  No {platformLabels[provider as keyof typeof platformLabels]}{" "}
                  accounts connected
                </p>
              )}
            </div>

            {/* Team Context Filter - Dependent on Selected Social Account */}
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-muted-foreground mb-2">
                Team Context
              </label>
              {!socialAccountId ? (
                <div className="w-full px-3 py-2 bg-zinc-800 dark:bg-muted border border-zinc-300 dark:border-border rounded-lg text-zinc-500 dark:text-neutral-500 text-center">
                  Select an account
                </div>
              ) : (
                <select
                  value={teamId}
                  onChange={(e) => {
                    setTeamId(e.target.value);
                    setPage(1);
                    if (e.target.value === "") setHasExplicitlyCleared(true);
                  }}
                  className="w-full px-3 py-2 bg-white dark:bg-background border border-zinc-300 dark:border-border rounded-lg text-zinc-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Teams</option>
                  {selectedAccountTeams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name} ({team.role})
                    </option>
                  ))}
                </select>
              )}
              {!socialAccountId && (
                <p className="text-xs text-zinc-500 dark:text-neutral-500 mt-1">
                  Select a social account to see available teams
                </p>
              )}
            </div>

            {/* Scope Filter */}
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-muted-foreground mb-2">
                Content Scope
              </label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-background border border-zinc-300 dark:border-border rounded-lg text-zinc-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Content</option>
                <option value="personal">Personal</option>
                <option value="others">Others</option>
                <option value="campaign-content">Team Campaigns</option>
                <option value="auction-content">Team Auctions</option>
                <option value="campaigns">Campaign Submissions</option>
                <option value="auctions">Auction Submissions</option>
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-muted-foreground mb-2">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-background border border-zinc-300 dark:border-border rounded-lg text-zinc-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="pending_approval">Pending Approval</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
                <option value="published_failed">Failed</option>
              </select>
            </div>
          </div>

          {/* Filter Summary */}
          {(provider ||
            socialAccountId ||
            teamId ||
            scope === "personal" ||
            scope === "others" ||
            scope === "campaigns" ||
            scope === "auctions" ||
            scope === "campaign-content" ||
            scope === "auction-content" ||
            status) && (
            <div className="mt-4 pt-4 border-t border-zinc-200 dark:border-border">
              <div className="flex items-center gap-2 text-sm text-zinc-600 dark:text-muted-foreground">
                <span>Active filters:</span>
                {provider && (
                  <span className="relative group px-2 py-1 bg-purple-600/20 text-purple-300 rounded flex items-center gap-1">
                    {platformLabels[provider as keyof typeof platformLabels] ||
                      provider}
                    <button
                      className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-purple-300 dark:hover:text-foreground focus:outline-none"
                      onClick={() => {
                        setProvider("");
                        setHasExplicitlyCleared(true);
                      }}
                      title="Remove platform filter"
                      tabIndex={-1}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                )}
                {socialAccountId && (
                  <span className="relative group px-2 py-1 bg-blue-600/20 text-blue-300 rounded flex items-center gap-1">
                    {getSocialAccountDisplayName(selectedSocialAccount)}
                    <button
                      className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-blue-300 dark:hover:text-foreground focus:outline-none"
                      onClick={() => {
                        setSocialAccountId("");
                        setHasExplicitlyCleared(true);
                      }}
                      title="Remove social account filter"
                      tabIndex={-1}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                )}
                {teamId && (
                  <span className="relative group px-2 py-1 bg-orange-600/20 text-orange-300 rounded flex items-center gap-1">
                    {currentTeam?.name}
                    <button
                      className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-orange-300 dark:hover:text-foreground focus:outline-none"
                      onClick={() => {
                        setTeamId("");
                        setHasExplicitlyCleared(true);
                      }}
                      title="Remove team filter"
                      tabIndex={-1}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                )}
                {scope === "personal" && (
                  <span className="relative group px-2 py-1 bg-cyan-600/20 text-cyan-300 rounded flex items-center gap-1">
                    Personal
                    <button
                      className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-cyan-300 dark:hover:text-foreground focus:outline-none"
                      onClick={() => {
                        setScope("all");
                        setHasExplicitlyCleared(true);
                      }}
                      title="Remove personal scope filter"
                      tabIndex={-1}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                )}
                {scope === "others" && (
                  <span className="relative group px-2 py-1 bg-cyan-600/20 text-cyan-300 rounded flex items-center gap-1">
                    Others
                    <button
                      className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-cyan-300 dark:hover:text-foreground focus:outline-none"
                      onClick={() => {
                        setScope("all");
                        setHasExplicitlyCleared(true);
                      }}
                      title="Remove others scope filter"
                      tabIndex={-1}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                )}
                {scope === "campaigns" && (
                  <span className="relative group px-2 py-1 bg-indigo-600/20 text-indigo-300 rounded flex items-center gap-1">
                    Team Campaigns
                    <button
                      className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-indigo-300 dark:hover:text-foreground focus:outline-none"
                      onClick={() => {
                        setScope("all");
                        setHasExplicitlyCleared(true);
                      }}
                      title="Remove team campaigns scope filter"
                      tabIndex={-1}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                )}
                {scope === "auctions" && (
                  <span className="relative group px-2 py-1 bg-yellow-600/20 text-yellow-300 rounded flex items-center gap-1">
                    Team Auctions
                    <button
                      className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-yellow-300 dark:hover:text-foreground focus:outline-none"
                      onClick={() => {
                        setScope("all");
                        setHasExplicitlyCleared(true);
                      }}
                      title="Remove team auctions scope filter"
                      tabIndex={-1}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                )}
                {scope === "campaign-content" && (
                  <span className="relative group px-2 py-1 bg-purple-600/20 text-purple-300 rounded flex items-center gap-1">
                    Campaign Submissions
                    <button
                      className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-purple-300 dark:hover:text-foreground focus:outline-none"
                      onClick={() => {
                        setScope("all");
                        setHasExplicitlyCleared(true);
                      }}
                      title="Remove campaign submissions scope filter"
                      tabIndex={-1}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                )}
                {scope === "auction-content" && (
                  <span className="relative group px-2 py-1 bg-amber-600/20 text-amber-300 rounded flex items-center gap-1">
                    Auction Submissions
                    <button
                      className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-amber-300 dark:hover:text-foreground focus:outline-none"
                      onClick={() => {
                        setScope("all");
                        setHasExplicitlyCleared(true);
                      }}
                      title="Remove auction submissions scope filter"
                      tabIndex={-1}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                )}
                {status && (
                  <span className="relative group px-2 py-1 bg-green-600/20 text-green-300 rounded flex items-center gap-1">
                    {status}
                    <button
                      className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity text-green-300 dark:hover:text-foreground focus:outline-none"
                      onClick={() => {
                        setStatus("");
                        setHasExplicitlyCleared(true);
                      }}
                      title="Remove status filter"
                      tabIndex={-1}
                      type="button"
                    >
                      ×
                    </button>
                  </span>
                )}
                <button
                  onClick={() => {
                    setProvider("");
                    setSocialAccountId("");
                    setTeamId("");
                    setScope("all");
                    setStatus("");
                    setPage(1);
                    setHasExplicitlyCleared(true);
                  }}
                  className="text-xs text-zinc-500 dark:text-neutral-500 hover:text-zinc-900 dark:hover:text-foreground underline"
                >
                  Clear all
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Content List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-blue-500 dark:text-blue-400" />
            <span className="ml-2 text-zinc-600 dark:text-muted-foreground">Loading content...</span>
          </div>
        ) : error ? (
          <div className="bg-red-100 dark:bg-red-900/20 border border-red-300 dark:border-red-700 rounded-xl p-6 text-center">
            <p className="text-red-700 dark:text-red-400">{error}</p>
            <button
              onClick={fetchContent}
              className="mt-4 px-4 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-zinc-900 dark:text-foreground font-medium transition-colors"
            >
              Retry
            </button>
          </div>
        ) : !content?.data.length ? (
          <div className="bg-zinc-50 dark:bg-card border border-zinc-200 dark:border-border rounded-xl p-12 text-center">
            <FileText className="h-12 w-12 text-zinc-400 dark:text-neutral-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-zinc-700 dark:text-muted-foreground mb-2">
              No content found
            </h3>
            <p className="text-zinc-500 dark:text-neutral-500">
              Try adjusting your filters or create some content.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {content.data.map((item, index) => {
              const postPlatforms = Object.keys(item.thread.posts);
              const mainPlatform = postPlatforms[0] || "default";
              const PlatformIcon = getPlatformIcon(mainPlatform);
              const posts = getPostsForPlatform(
                item.thread.posts,
                mainPlatform
              );
              // Get team owner info if teamId exists, else fallback to current social account
              let owner = null;
              if (item.thread.teamId) {
                owner = getTeamOwnerSocialAccount(item.thread.teamId);
              }
              if (!owner && selectedSocialAccount) {
                owner = selectedSocialAccount;
              }
              const ownerDisplayName =
                owner?.displayName || owner?.username || "Unknown";
              const ownerHandle = owner?.username ? `@${owner.username}` : "";
              const ownerProfileImageUrl = owner?.profileImageUrl;
              return (
                <div
                  key={item.thread.id}
                  className="bg-zinc-50 dark:bg-card border border-zinc-200 dark:border-border rounded-2xl p-8 hover:border-zinc-300 dark:border-border transition-colors flex flex-col justify-between min-h-[320px] shadow-lg"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-2">
                      {postPlatforms.map((platform) => {
                        const PlatformIcon = getPlatformIcon(platform);
                        return (
                          <PlatformIcon
                            key={platform}
                            className={cn(
                              "h-5 w-5",
                              getPlatformColor(platform)
                            )}
                          />
                        );
                      })}
                      {/* Only show thread/post indicator for twitter */}
                      {(() => {
                        const twitterPosts = getPostsForPlatform(
                          item.thread.posts,
                          "twitter"
                        );
                        if (twitterPosts.length > 0) {
                          return (
                            <span className="text-base font-semibold text-zinc-200 dark:text-foreground">
                              {twitterPosts.length > 1 ? "🧵" : "💭"}
                            </span>
                          );
                        }
                        return null;
                      })()}
                      <span
                        className={cn(
                          "px-2 py-1 rounded-full text-xs font-medium",
                          statusColors[item.thread.status]
                        )}
                      >
                        {item.thread.status}
                      </span>
                      {item.thread.slotId && (
                        <span
                          className={cn(
                            "px-2 py-1 rounded-full text-xs font-medium bg-zinc-300 dark:bg-neutral-700 text-zinc-700 dark:text-muted-foreground flex items-center gap-1"
                          )}
                        >
                          <span title="Slot">
                            <Gavel className="h-4 w-4" />
                          </span>
                        </span>
                      )}
                      {item.thread.campaignId && (
                        <span
                          className={cn(
                            "px-2 py-1 rounded-full text-xs font-medium bg-zinc-300 dark:bg-neutral-700 text-zinc-700 dark:text-muted-foreground flex items-center gap-1"
                          )}
                        >
                          <span title="Campaign">
                            <Megaphone className="h-4 w-4" />
                          </span>
                        </span>
                      )}
                    </div>
                    {/* Actions */}
                    <div className="flex items-center gap-2 ml-4 relative">
                      {/* Only context menu here, no Eye icon */}
                      <button
                        className="p-2 text-zinc-600 dark:text-muted-foreground hover:text-zinc-900 dark:hover:text-foreground hover:bg-zinc-100 dark:hover:bg-accent rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed relative group"
                        onClick={(e) => {
                          if (!socialAccountId) return;
                          setContextMenu({ anchorEl: e.currentTarget, item });
                        }}
                        disabled={!socialAccountId}
                        tabIndex={socialAccountId ? 0 : -1}
                        title={
                          !socialAccountId
                            ? "Select a social account to manage content actions"
                            : undefined
                        }
                      >
                        <MoreHorizontal className="h-4 w-4" />
                        {!socialAccountId && (
                          <span className="absolute left-1/2 -translate-x-1/2 top-10 z-50 bg-zinc-800 dark:bg-muted text-xs text-zinc-200 dark:text-foreground px-2 py-1 rounded shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap">
                            Select a social account to manage content actions
                          </span>
                        )}
                      </button>
                      {/* Context Menu */}
                      {contextMenu.anchorEl &&
                        contextMenu.item?.thread.id === item.thread.id && (
                          <div
                            ref={menuRef}
                            className="absolute right-0 top-10 z-50 w-44 bg-zinc-50 dark:bg-card border border-zinc-300 dark:border-border rounded-lg shadow-lg max-h-64 overflow-y-auto"
                            style={{ minWidth: 160 }}
                          >
                            <button
                              className={
                                `w-full text-left px-4 py-2 text-sm text-zinc-200 dark:text-foreground hover:bg-zinc-100 dark:hover:bg-accent ` +
                                (!canViewContent(item.thread)
                                  ? "opacity-50 cursor-not-allowed"
                                  : "")
                              }
                              onClick={
                                canViewContent(item.thread)
                                  ? () => {
                                      setContextMenu({
                                        anchorEl: null,
                                        item: null,
                                      });
                                      window.open(
                                        `/content/preview/${mainPlatform}/${item.thread.id}`,
                                        "_blank"
                                      );
                                    }
                                  : undefined
                              }
                              disabled={!canViewContent(item.thread)}
                            >
                              Preview
                            </button>
                            {/* Publish/Schedule: Only enabled for draft/approved, not for published, scheduled, rejected, published_failed */}
                            {canPublishOrSchedule(item.thread) &&
                              ![
                                "published",
                                "scheduled",
                                "rejected",
                                "published_failed",
                              ].includes(item.thread.status) && (
                                <>
                                  <button
                                    className="w-full text-left px-4 py-2 text-sm text-green-600 dark:text-green-400 hover:bg-zinc-100 dark:hover:bg-accent"
                                    onClick={() => handlePublish(item)}
                                  >
                                    Publish
                                  </button>
                                  <button
                                    className="w-full text-left px-4 py-2 text-sm text-blue-500 dark:text-blue-400 hover:bg-zinc-100 dark:hover:bg-accent"
                                    onClick={() => handleSchedule(item)}
                                  >
                                    Schedule
                                  </button>
                                </>
                              )}
                            {/* Approve/Reject: Only enabled for pending_approval */}
                            <button
                              className={
                                `w-full text-left px-4 py-2 text-sm text-emerald-600 dark:text-emerald-400 hover:bg-zinc-100 dark:hover:bg-accent ` +
                                (item.thread.status !== "pending_approval"
                                  ? "opacity-50 cursor-not-allowed"
                                  : "")
                              }
                              onClick={
                                item.thread.status === "pending_approval"
                                  ? () => handleApprove(item)
                                  : undefined
                              }
                              disabled={
                                item.thread.status !== "pending_approval"
                              }
                              title={
                                item.thread.status !== "pending_approval"
                                  ? "Can only approve content that is pending approval"
                                  : undefined
                              }
                            >
                              Approve
                            </button>
                            <button
                              className={
                                `w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-zinc-100 dark:hover:bg-accent ` +
                                (item.thread.status !== "pending_approval"
                                  ? "opacity-50 cursor-not-allowed"
                                  : "")
                              }
                              onClick={
                                item.thread.status === "pending_approval"
                                  ? () => handleReject(item)
                                  : undefined
                              }
                              disabled={
                                item.thread.status !== "pending_approval"
                              }
                              title={
                                item.thread.status !== "pending_approval"
                                  ? "Can only reject content that is pending approval"
                                  : undefined
                              }
                            >
                              Reject
                            </button>
                            {/* Edit: Only enabled for draft and if canEditContent */}
                            <button
                              className={
                                `w-full text-left px-4 py-2 text-sm text-yellow-600 dark:text-yellow-400 hover:bg-zinc-100 dark:hover:bg-accent ` +
                                (!canEditContent(item.thread)
                                  ? "opacity-50 cursor-not-allowed"
                                  : "")
                              }
                              onClick={
                                canEditContent(item.thread)
                                  ? () => {
                                      window.open(
                                        `/content/editor/${mainPlatform}?content=${item.thread.id}`,
                                        "_blank"
                                      );
                                      setContextMenu({
                                        anchorEl: null,
                                        item: null,
                                      });
                                    }
                                  : undefined
                              }
                              disabled={!canEditContent(item.thread)}
                              title={
                                !canEditContent(item.thread)
                                  ? "You can only edit content you wrote (your social account) and in draft status"
                                  : undefined
                              }
                            >
                              Edit
                            </button>
                            {/* Delete: Always disabled */}
                            <button
                              className={`w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-500 hover:bg-zinc-100 dark:hover:bg-accent opacity-50 cursor-not-allowed`}
                              onClick={undefined}
                              disabled={true}
                              title="Delete is disabled for all statuses"
                            >
                              Delete
                            </button>
                            <button
                              className="w-full text-left px-4 py-2 text-sm text-zinc-600 dark:text-muted-foreground hover:bg-zinc-100 dark:hover:bg-accent"
                              onClick={() =>
                                setContextMenu({ anchorEl: null, item: null })
                              }
                            >
                              Close
                            </button>
                          </div>
                        )}
                    </div>
                  </div>
                  {/* Team indicator above content container */}
                  {item.thread.teamId && (
                    <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-neutral-500 mb-2">
                      <Users className="h-4 w-4" />
                      <span className="font-medium">
                        {selectedAccountTeams.find(
                          (t) => t.id === item.thread.teamId
                        )?.name || "Team"}
                      </span>
                    </div>
                  )}
                  {/* Content container with compact team owner info and smaller content */}
                  <div
                    className="mb-4 p-3 bg-zinc-100/80 dark:bg-background/80 border border-zinc-200 dark:border-border rounded-lg text-sm text-zinc-200 dark:text-foreground font-normal leading-snug w-full box-border"
                    style={{
                      wordBreak: "break-word",
                      paddingTop: "0.75em",
                      maxWidth: "100%",
                    }}
                  >
                    {/* Compact team owner info header */}
                    <div className="flex items-center gap-2 mb-2">
                      {ownerProfileImageUrl ? (
                        <img
                          src={ownerProfileImageUrl}
                          alt={ownerDisplayName}
                          className="w-8 h-8 rounded-full border border-zinc-300 dark:border-border object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-zinc-300 dark:bg-neutral-700 flex items-center justify-center">
                          <span className="text-base text-zinc-700 dark:text-muted-foreground">
                            {ownerDisplayName.charAt(0)}
                          </span>
                        </div>
                      )}
                      <div className="flex flex-col justify-center">
                        <span className="text-sm font-medium text-zinc-900 dark:text-neutral-100 leading-tight">
                          {ownerDisplayName}
                        </span>
                        <span className="text-xs text-zinc-600 dark:text-muted-foreground leading-tight">
                          {ownerHandle}
                        </span>
                      </div>
                    </div>
                    {/* Content text, now smaller */}
                    <div className="whitespace-pre-line text-sm text-zinc-200 dark:text-foreground">
                      {posts &&
                      posts.length > 0 &&
                      typeof posts[0]?.content === "string"
                        ? posts[0].content
                        : ""}
                    </div>
                  </div>
                  <div className="flex-1 flex flex-col gap-4">
                    <div className="flex items-start gap-4">
                      {/* +x more posts indicator on the left */}
                      {posts.length > 1 ? (
                        <p className="text-zinc-600 dark:text-muted-foreground text-sm flex items-center">
                          +{posts.length - 1} more post
                          {posts.length > 2 ? "s" : ""}
                        </p>
                      ) : null}
                      {/* Author information (right, small) */}
                      {/* This block is moved to the bottom right of the card */}
                    </div>
                  </div>
                  {/* At the bottom of the card, add a flex row with justify-between */}
                  <div className="flex items-center justify-between mt-8 text-sm text-zinc-500 dark:text-neutral-500">
                    <span
                      className="flex items-center gap-1"
                      title="Created at"
                    >
                      <Calendar className="w-4 h-4" />
                      {formatDate(item.thread.createdAt)}
                    </span>
                    {item.author && (
                      <div className="flex-shrink-0 flex items-center gap-1">
                        <span className="text-xs text-zinc-500 dark:text-neutral-500 mr-1">
                          by:
                        </span>
                        {item.author.profileImageUrl ? (
                          <img
                            src={item.author.profileImageUrl}
                            alt={item.author.displayName}
                            className="w-6 h-6 rounded-full"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-zinc-300 dark:bg-neutral-700 flex items-center justify-center">
                            <span className="text-xs text-zinc-700 dark:text-muted-foreground">
                              {item.author.displayName.charAt(0)}
                            </span>
                          </div>
                        )}
                        <div className="flex flex-col justify-center">
                          <span className="text-xs font-normal text-zinc-700 dark:text-muted-foreground leading-tight">
                            {item.author.displayName}
                          </span>
                          <span className="text-xs text-zinc-500 dark:text-neutral-500 leading-tight">
                            @{item.author.handle}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {content && content.pagination.totalPages > 1 && (
          <div className="flex items-center justify-between mt-8 px-4 py-3 bg-zinc-50 dark:bg-card border border-zinc-200 dark:border-border rounded-xl">
            <div className="flex items-center gap-4">
              <span className="text-sm text-zinc-600 dark:text-muted-foreground">
                Showing{" "}
                {(content.pagination.page - 1) * content.pagination.limit + 1}{" "}
                to{" "}
                {Math.min(
                  content.pagination.page * content.pagination.limit,
                  content.pagination.total
                )}{" "}
                of {content.pagination.total} results
              </span>

              <select
                value={limit}
                onChange={(e) => {
                  setLimit(parseInt(e.target.value));
                  setPage(1);
                }}
                className="px-3 py-1 bg-white dark:bg-background border border-zinc-300 dark:border-border rounded text-zinc-900 dark:text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value={10}>10 per page</option>
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
                <option value={100}>100 per page</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(page - 1)}
                disabled={!content.pagination.hasPrev}
                className="p-2 text-zinc-600 dark:text-muted-foreground hover:text-zinc-900 dark:hover:text-foreground hover:bg-zinc-100 dark:hover:bg-accent rounded-lg transition-colors disabled:opacity-50 disabled:hover:text-zinc-500 dark:disabled:hover:text-muted-foreground disabled:hover:bg-transparent"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span className="px-3 py-1 bg-white dark:bg-background border border-zinc-300 dark:border-border rounded text-sm">
                {content.pagination.page} / {content.pagination.totalPages}
              </span>

              <button
                onClick={() => setPage(page + 1)}
                disabled={!content.pagination.hasNext}
                className="p-2 text-zinc-600 dark:text-muted-foreground hover:text-zinc-900 dark:hover:text-foreground hover:bg-zinc-100 dark:hover:bg-accent rounded-lg transition-colors disabled:opacity-50 disabled:hover:text-zinc-500 dark:disabled:hover:text-muted-foreground disabled:hover:bg-transparent"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
      {/* SchedulePicker Modal */}
      {showScheduleModal && scheduleItem && (
        <SchedulePickerModal
          isOpen={showScheduleModal}
          onClose={handleScheduleModalClose}
          onSchedule={handleScheduleConfirm}
          teamId={scheduleItem.thread.teamId}
          socialAccountId={scheduleItem.thread.socialAccountId}
        />
      )}
      {/* PublishConfirmation Modal */}
      {showPublishModal && publishItem && (
        <PublishConfirmationModal
          isOpen={showPublishModal}
          onClose={() => {
            setShowPublishModal(false);
            setPublishItem(null);
          }}
          onConfirm={() => {
            // TODO: Implement actual publish logic here
            setShowPublishModal(false);
            setPublishItem(null);
          }}
          // content={{
          //   ...publishItem.thread,
          //   posts: {
          //     [provider || "twitter"]: getPostsForPlatform(
          //       publishItem.thread.posts,
          //       provider
          //     ),
          //   },
          //   requiresApproval: publishItem.thread.requiresApproval ?? false,
          //   status: publishItem.thread.status as DraftStatus,
          //   createdAt:
          //     typeof publishItem.thread.createdAt === "string"
          //       ? new Date(publishItem.thread.createdAt)
          //       : publishItem.thread.createdAt,
          //   updatedAt:
          //     typeof publishItem.thread.updatedAt === "string"
          //       ? new Date(publishItem.thread.updatedAt)
          //       : publishItem.thread.updatedAt,
          // }}
          isLoading={false}
          platform={""}
        />
      )}
    </div>
  );
};

export default ContentManagementPage;
