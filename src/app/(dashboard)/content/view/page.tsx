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
} from "lucide-react";
import { cn } from "@/utils/ts-merge";
import { DraftStatus } from "@prisma/client";
import { useUserAccount } from "@/components/editor/context/account";
import { useTeam } from "@/components/editor/context/TeamContext";

interface DraftTweet {
  id: string;
  content: string;
  media?: any;
  createdAt: string;
  updatedAt: string;
  status: DraftStatus;
  threadId?: string;
  position?: number;
  tags: string[];
  userId: string;
  teamId?: string;
  slotId?: string;
  campaignId?: string;
}

interface DraftThread {
  id: string;
  tweetIds: string[];
  createdAt: string;
  updatedAt: string;
  status: DraftStatus;
  tags: string[];
  userId: string;
  teamId?: string;
  slotId?: string;
  campaignId?: string;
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

const statusColors = {
  draft: "bg-neutral-700 text-neutral-300",
  pending_approval: "bg-yellow-600 text-yellow-100",
  approved: "bg-green-600 text-green-100",
  rejected: "bg-red-600 text-red-100",
  scheduled: "bg-blue-600 text-blue-100",
  published: "bg-emerald-600 text-emerald-100",
  published_failed: "bg-red-700 text-red-100",
};

const ContentManagementPage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { id: currentUserId } = useUserAccount();
  const { teams } = useTeam();

  // State
  const [content, setContent] = useState<PaginatedResponse<
    DraftTweet | { thread: DraftThread; tweets: DraftTweet[] }
  > | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [contentType, setContentType] = useState(
    searchParams.get("type") || "all"
  );
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [userFilter, setUserFilter] = useState(
    searchParams.get("userId") ? "specific" : "personal"
  );
  const [teamId, setTeamId] = useState(searchParams.get("teamId") || "");
  const [searchQuery, setSearchQuery] = useState("");

  // Pagination
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));
  const [limit, setLimit] = useState(
    parseInt(searchParams.get("limit") || "10")
  );

  // Determine actual userId based on filter
  const userId = userFilter === "personal" ? currentUserId : "";

  // Fetch content
  const fetchContent = async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (contentType !== "all") params.set("type", contentType);
      if (status) params.set("status", status);
      if (userId) params.set("userId", userId);
      if (teamId) params.set("teamId", teamId);
      params.set("page", page.toString());
      params.set("limit", limit.toString());
      params.set("orderBy", "updatedAt");
      params.set("orderDirection", "desc");

      const response = await fetch(`/api/drafts/content?${params.toString()}`);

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

  useEffect(() => {
    fetchContent();
  }, [contentType, status, userId, teamId, page, limit]);

  // Update URL params
  const updateURL = () => {
    const params = new URLSearchParams();
    if (contentType !== "all") params.set("type", contentType);
    if (status) params.set("status", status);
    if (userFilter === "specific") params.set("userId", userId);
    if (teamId) params.set("teamId", teamId);
    if (page !== 1) params.set("page", page.toString());
    if (limit !== 10) params.set("limit", limit.toString());

    router.push(`?${params.toString()}`, { scroll: false });
  };

  useEffect(() => {
    updateURL();
  }, [contentType, status, userFilter, teamId, page, limit]);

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

  const isThread = (
    item: any
  ): item is { thread: DraftThread; tweets: DraftTweet[] } => {
    return "thread" in item;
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
                Manage your tweets and threads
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

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Content Type */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2">
                Content Type
              </label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value)}
                className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Content</option>
                <option value="tweets">Tweets Only</option>
                <option value="threads">Threads Only</option>
              </select>
            </div>

            {/* Status */}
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

            {/* User Filter */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2">
                User
              </label>
              <select
                value={userFilter}
                onChange={(e) => {
                  setUserFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="personal">Personal</option>
                <option value="all">All Users</option>
              </select>
            </div>

            {/* Team Filter */}
            <div>
              <label className="block text-sm font-medium text-neutral-300 mb-2">
                Team
              </label>
              <select
                value={teamId}
                onChange={(e) => {
                  setTeamId(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 bg-black border border-neutral-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Teams</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}{" "}
                    {team.id === currentUserId
                      ? "(Personal)"
                      : `(${team.role})`}
                  </option>
                ))}
              </select>
            </div>
          </div>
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
            {content.data.map((item, index) => (
              <div
                key={isThread(item) ? item.thread.id : item.id}
                className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 hover:border-neutral-700 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                      {isThread(item) ? (
                        <MessageSquare className="h-5 w-5 text-blue-400" />
                      ) : (
                        <FileText className="h-5 w-5 text-blue-400" />
                      )}

                      <span className="text-sm font-medium text-neutral-300">
                        {isThread(item)
                          ? `Thread (${item.tweets.length} tweets)`
                          : "Tweet"}
                      </span>

                      <span
                        className={cn(
                          "px-2 py-1 rounded-full text-xs font-medium",
                          statusColors[
                            isThread(item) ? item.thread.status : item.status
                          ]
                        )}
                      >
                        {isThread(item) ? item.thread.status : item.status}
                      </span>

                      {(isThread(item) ? item.thread.teamId : item.teamId) && (
                        <div className="flex items-center gap-1 text-xs text-neutral-500">
                          <Users className="h-3 w-3" />
                          Team
                        </div>
                      )}

                      {(isThread(item) ? item.thread.slotId : item.slotId) && (
                        <div className="flex items-center gap-1 text-xs text-neutral-500">
                          <Calendar className="h-3 w-3" />
                          Slot
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      {isThread(item) ? (
                        <div>
                          <p className="text-white font-medium mb-2">
                            {truncateContent(
                              item.tweets[0]?.content || "",
                              100
                            )}
                          </p>
                          {item.tweets.length > 1 && (
                            <p className="text-neutral-400 text-sm">
                              +{item.tweets.length - 1} more tweet
                              {item.tweets.length > 2 ? "s" : ""}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-white">
                          {truncateContent(item.content)}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-4 mt-4 text-sm text-neutral-500">
                      <span>
                        Created:{" "}
                        {formatDate(
                          isThread(item)
                            ? item.thread.createdAt
                            : item.createdAt
                        )}
                      </span>
                      <span>
                        Updated:{" "}
                        {formatDate(
                          isThread(item)
                            ? item.thread.updatedAt
                            : item.updatedAt
                        )}
                      </span>
                      <span>
                        ID:{" "}
                        {(isThread(item) ? item.thread.id : item.id).slice(
                          0,
                          8
                        )}
                        ...
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 ml-4">
                    <button className="p-2 text-neutral-400 hover:text-blue-400 hover:bg-neutral-800 rounded-lg transition-colors">
                      <Eye className="h-4 w-4" />
                    </button>
                    <button className="p-2 text-neutral-400 hover:text-green-400 hover:bg-neutral-800 rounded-lg transition-colors">
                      <Edit className="h-4 w-4" />
                    </button>
                    <button className="p-2 text-neutral-400 hover:text-red-400 hover:bg-neutral-800 rounded-lg transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors">
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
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
