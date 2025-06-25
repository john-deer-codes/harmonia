"use client";

import { useState, useEffect } from "react";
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
  Eye,
  Edit,
  Trash2,
  Twitter,
  Linkedin,
  Instagram,
  Globe,
  User,
  Target,
} from "lucide-react";
import { cn } from "@/utils/ts-merge";
import { DraftStatus } from "@prisma/client";
import { useUserAccount } from "@/components/editor/context/account";

interface ContentPost {
  id: string;
  content: string;
  media?: any;
  metadata?: any;
  position: number;
}

interface ContentThread {
  id: string;
  postIds: string[];
  createdAt: string;
  updatedAt: string;
  status: DraftStatus;
  tags: string[];
  socialAccountId: string;
  teamId?: string;
  slotId?: string;
  campaignId?: string;
  provider?: string;
}

interface Author {
  name: string;
  username: string;
  profileImageUrl: string | null;
  provider: string;
  alias?: string;
}

interface Campaign {
  id: string;
  name: string;
  status: string;
}

interface ContentItem {
  thread: ContentThread;
  posts: ContentPost[];
  author?: Author;
  campaign?: Campaign;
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
  draft: "bg-neutral-700 text-neutral-300",
  pending_approval: "bg-yellow-600 text-yellow-100",
  approved: "bg-green-600 text-green-100",
  rejected: "bg-red-600 text-red-100",
  scheduled: "bg-blue-600 text-blue-100",
  published: "bg-emerald-600 text-emerald-100",
  published_failed: "bg-red-700 text-red-100",
};

const platformIcons = {
  twitter: Twitter,
  linkedin: Linkedin,
  instagram: Instagram,
  tiktok: Globe,
  default: Globe,
};

const platformColors = {
  twitter: "text-blue-400",
  linkedin: "text-blue-600",
  instagram: "text-pink-500",
  tiktok: "text-purple-500",
  default: "text-neutral-400",
};

const platformLabels = {
  twitter: "Twitter/X",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  tiktok: "TikTok",
  default: "Other",
};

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
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  // Filters - will be set from URL params or user context once data loads
  const [provider, setProvider] = useState(searchParams.get("provider") || "");
  const [socialAccountId, setSocialAccountId] = useState(
    searchParams.get("socialAccountId") || ""
  );
  const [teamId, setTeamId] = useState(searchParams.get("teamId") || "");
  const [campaignId, setCampaignId] = useState(
    searchParams.get("campaignId") || ""
  );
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

  // Get selected campaign details
  const selectedCampaign = campaigns.find(
    (campaign) => campaign.id === campaignId
  );

  // Function to check if user can edit content
  const canEditContent = (thread: ContentThread) => {
    // Can't edit content that's pending approval
    if (thread.status === "pending_approval") {
      return false;
    }
    // Can edit your own content if it's a draft
    if (
      thread.socialAccountId === socialAccountId ||
      (!socialAccountId &&
        socialAccounts?.some((acc) => acc.id === thread.socialAccountId))
    ) {
      return thread.status === "draft";
    }
    // Can edit team content if it's a draft and you're an admin
    if (thread.teamId && isTeamAdmin && thread.status === "draft") {
      return true;
    }
    return false;
  };

  // Function to check if user can delete content
  const canDeleteContent = (thread: ContentThread) => {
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

  // Fetch campaigns
  const fetchCampaigns = async () => {
    try {
      const response = await fetch("/api/campaigns");
      if (response.ok) {
        const data = await response.json();
        setCampaigns(data.campaigns || []);
      }
    } catch (error) {
      console.error("Error fetching campaigns:", error);
    }
  };

  // Fetch content
  const fetchContent = async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (provider) params.set("provider", provider);
      if (socialAccountId) params.set("socialAccountId", socialAccountId);
      if (teamId) {
        params.set("teamId", teamId);
        // Only send isTeamAdmin if we're viewing a specific team and user is admin
        if (isTeamAdmin) {
          params.set("isTeamAdmin", "true");
        }
      }
      if (campaignId) params.set("campaignId", campaignId);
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
    if (hasExplicitlyCleared) return; // Don't set defaults if user has explicitly cleared

    if (socialAccounts && currentSocialAccountId) {
      // Only set defaults if no URL params were provided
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
  }, [
    socialAccounts,
    currentSocialAccountId,
    currentTeamId,
    searchParams,
    hasExplicitlyCleared,
  ]);

  useEffect(() => {
    fetchCampaigns();
  }, []);

  useEffect(() => {
    fetchContent();
  }, [
    provider,
    socialAccountId,
    teamId,
    campaignId,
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
    if (campaignId) setHasExplicitlyCleared(false);
  }, [campaignId]);

  useEffect(() => {
    if (status) setHasExplicitlyCleared(false);
  }, [status]);

  // Update URL params
  const updateURL = () => {
    const params = new URLSearchParams();
    if (provider) params.set("provider", provider);
    if (socialAccountId) params.set("socialAccountId", socialAccountId);
    if (teamId) params.set("teamId", teamId);
    if (campaignId) params.set("campaignId", campaignId);
    if (status) params.set("status", status);
    if (page !== 1) params.set("page", page.toString());
    if (limit !== 10) params.set("limit", limit.toString());

    router.push(`?${params.toString()}`, { scroll: false });
  };

  useEffect(() => {
    updateURL();
  }, [provider, socialAccountId, teamId, campaignId, status, page, limit]);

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

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <div className="border-b border-neutral-800 bg-black/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">
                Content Management
              </h1>
              <p className="text-neutral-400 mt-1">
                Manage your content across all platforms and accounts
              </p>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-neutral-500" />
              <input
                type="text"
                placeholder="Search content..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-80 pl-10 pr-4 py-2 bg-neutral-900 border border-neutral-700 rounded-full text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="h-5 w-5 text-blue-400" />
            <h2 className="text-lg font-semibold">Filters</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Platform Filter - Primary */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2">
                Platform
              </label>
              <select
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                {["twitter", "linkedin", "instagram", "tiktok"]
                  .filter(
                    (platform) => !uniqueConnectedPlatforms.includes(platform)
                  )
                  .map((platform) => (
                    <option
                      key={platform}
                      value=""
                      disabled
                      className="text-neutral-500"
                    >
                      {platformLabels[platform as keyof typeof platformLabels]}{" "}
                      (Not Connected)
                    </option>
                  ))}
              </select>
            </div>

            {/* Social Account Filter - Dependent on Platform */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2">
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
                className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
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
                <p className="text-xs text-neutral-500 mt-1">
                  No {platformLabels[provider as keyof typeof platformLabels]}{" "}
                  accounts connected
                </p>
              )}
            </div>

            {/* Team Context Filter - Dependent on Selected Social Account */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2">
                Team Context
              </label>
              {!socialAccountId ? (
                <div className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-neutral-500 text-center">
                  Select a social account first
                </div>
              ) : (
                <select
                  value={teamId}
                  onChange={(e) => {
                    setTeamId(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                <p className="text-xs text-neutral-500 mt-1">
                  Select a social account to see available teams
                </p>
              )}
            </div>

            {/* Campaign Filter */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2">
                Campaign
              </label>
              <select
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
                className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Campaigns</option>
                {campaigns.map((campaign) => (
                  <option key={campaign.id} value={campaign.id}>
                    {campaign.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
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
          {(provider || socialAccountId || teamId || campaignId || status) && (
            <div className="mt-4 pt-4 border-t border-neutral-800">
              <div className="flex items-center gap-2 text-sm text-neutral-400">
                <span>Active filters:</span>
                {provider && (
                  <span className="px-2 py-1 bg-purple-600/20 text-purple-300 rounded">
                    {platformLabels[provider as keyof typeof platformLabels] ||
                      provider}
                  </span>
                )}
                {socialAccountId && (
                  <span className="px-2 py-1 bg-blue-600/20 text-blue-300 rounded">
                    {getSocialAccountDisplayName(selectedSocialAccount)}
                  </span>
                )}
                {teamId && (
                  <span className="px-2 py-1 bg-orange-600/20 text-orange-300 rounded">
                    {currentTeam?.name}
                  </span>
                )}
                {campaignId && (
                  <span className="px-2 py-1 bg-cyan-600/20 text-cyan-300 rounded">
                    {selectedCampaign?.name || "Campaign"}
                  </span>
                )}
                {status && (
                  <span className="px-2 py-1 bg-green-600/20 text-green-300 rounded">
                    {status}
                  </span>
                )}
                <button
                  onClick={() => {
                    setProvider("");
                    setSocialAccountId("");
                    setTeamId("");
                    setCampaignId("");
                    setStatus("");
                    setPage(1);
                    setHasExplicitlyCleared(true);
                  }}
                  className="text-xs text-neutral-500 hover:text-white underline"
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
            <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
            <span className="ml-2 text-neutral-400">Loading content...</span>
          </div>
        ) : error ? (
          <div className="bg-red-900/20 border border-red-700 rounded-xl p-6 text-center">
            <p className="text-red-400">{error}</p>
            <button
              onClick={fetchContent}
              className="mt-4 px-4 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-white font-medium transition-colors"
            >
              Retry
            </button>
          </div>
        ) : !content?.data.length ? (
          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-12 text-center">
            <FileText className="h-12 w-12 text-neutral-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-neutral-300 mb-2">
              No content found
            </h3>
            <p className="text-neutral-500">
              Try adjusting your filters or create some content.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {content.data.map((item, index) => {
              const PlatformIcon = getPlatformIcon(item.thread.provider || "");
              return (
                <div
                  key={item.thread.id}
                  className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 hover:border-neutral-700 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="flex items-center gap-2">
                          <PlatformIcon
                            className={cn(
                              "h-4 w-4",
                              getPlatformColor(item.thread.provider || "")
                            )}
                          />
                          <span className="text-sm font-medium text-neutral-300">
                            {item.posts.length > 1 ? "🧵 Thread" : "💭 Post"}
                          </span>
                        </div>

                        <span
                          className={cn(
                            "px-2 py-1 rounded-full text-xs font-medium",
                            statusColors[item.thread.status]
                          )}
                        >
                          {item.thread.status}
                        </span>

                        {item.campaign && (
                          <div className="flex items-center gap-1 text-xs text-neutral-500">
                            <Target className="h-3 w-3" />
                            {item.campaign.name}
                          </div>
                        )}

                        {item.thread.teamId && (
                          <div className="flex items-center gap-1 text-xs text-neutral-500">
                            <Users className="h-3 w-3" />
                            {selectedAccountTeams.find(
                              (t) => t.id === item.thread.teamId
                            )?.name || "Team"}
                          </div>
                        )}

                        {item.thread.slotId && (
                          <div className="flex items-center gap-1 text-xs text-neutral-500">
                            <Calendar className="h-3 w-3" />
                            Slot
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-start gap-3">
                          {/* Author information */}
                          {item.author && (
                            <div className="flex-shrink-0">
                              {item.author.profileImageUrl ? (
                                <img
                                  src={item.author.profileImageUrl}
                                  alt={item.author.name}
                                  className="w-8 h-8 rounded-full"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-neutral-700 flex items-center justify-center">
                                  <span className="text-sm text-neutral-300">
                                    {item.author.name.charAt(0)}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                          <div className="flex-1">
                            {item.author && (
                              <div className="mb-1">
                                <span className="text-sm font-medium text-neutral-200">
                                  {item.author.name}
                                </span>
                                <span className="text-sm text-neutral-500 ml-1">
                                  @{item.author.username}
                                </span>
                                {item.author.alias && (
                                  <span className="text-xs text-neutral-600 ml-1">
                                    ({item.author.alias})
                                  </span>
                                )}
                              </div>
                            )}
                            <p className="text-white font-medium mb-2">
                              {truncateContent(
                                item.posts[0]?.content || "",
                                100
                              )}
                            </p>
                            {item.posts.length > 1 && (
                              <p className="text-neutral-400 text-sm">
                                +{item.posts.length - 1} more post
                                {item.posts.length > 2 ? "s" : ""}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 mt-4 text-sm text-neutral-500">
                        <span>
                          Created: {formatDate(item.thread.createdAt)}
                        </span>
                        <span>
                          Updated: {formatDate(item.thread.updatedAt)}
                        </span>
                        <span>ID: {item.thread.id.slice(0, 8)}...</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 ml-4">
                      {canViewContent(item.thread) && (
                        <button
                          className="p-2 text-neutral-400 hover:text-blue-400 hover:bg-neutral-800 rounded-lg transition-colors"
                          title="View details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      )}
                      {canEditContent(item.thread) && (
                        <button
                          className="p-2 text-neutral-400 hover:text-green-400 hover:bg-neutral-800 rounded-lg transition-colors"
                          title={
                            item.thread.status === "pending_approval"
                              ? "Content pending approval cannot be edited"
                              : "Edit content"
                          }
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                      )}
                      {canDeleteContent(item.thread) && (
                        <button
                          className="p-2 text-neutral-400 hover:text-red-400 hover:bg-neutral-800 rounded-lg transition-colors"
                          title={
                            item.thread.status === "pending_approval"
                              ? "Content pending approval cannot be deleted"
                              : "Delete content"
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      <button className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors">
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {content && content.pagination.totalPages > 1 && (
          <div className="flex items-center justify-between mt-8 px-4 py-3 bg-neutral-900 border border-neutral-800 rounded-xl">
            <div className="flex items-center gap-4">
              <span className="text-sm text-neutral-400">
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
                className="px-3 py-1 bg-black border border-neutral-700 rounded text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors disabled:opacity-50 disabled:hover:text-neutral-400 disabled:hover:bg-transparent"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span className="px-3 py-1 bg-black border border-neutral-700 rounded text-sm">
                {content.pagination.page} / {content.pagination.totalPages}
              </span>

              <button
                onClick={() => setPage(page + 1)}
                disabled={!content.pagination.hasNext}
                className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors disabled:opacity-50 disabled:hover:text-neutral-400 disabled:hover:bg-transparent"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ContentManagementPage;
