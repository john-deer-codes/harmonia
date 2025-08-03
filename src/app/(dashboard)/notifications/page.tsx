// app/(dashboard)/notifications/page.tsx
"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  Filter,
  RefreshCw,
  Settings,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  Search,
  X,
  MoreHorizontal,
  ArrowUpDown,
  Calendar,
  Target,
  Users,
  Star,
  Pin,
  Eye,
  MessageSquare,
  Heart,
  Share,
  UserPlus,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NotificationItem } from "@/components/NotificationItem";
import { useNotifications } from "@/hooks/useNotifications";
import {
  NotificationCategory,
  NotificationProvider,
  providerConfig,
} from "@/types/notifications";
import { useUserAccount } from "@/components/editor/context/account";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

const NotificationsPage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();

  const {
    notifications,
    loading,
    error,
    pagination,
    stats,
    count,
    connected,
    toggleRead,
    markAllAsRead,
    togglePin,
    toggleImportant,
    deleteNotification,
    refresh,
  } = useNotifications();

  const {
    socialAccounts,
    socialAccountTeamMemberships,
    currentSocialAccountId,
    currentTeamId,
  } = useUserAccount();

  // URL-synced filters (like content page pattern)
  const [provider, setProvider] = useState(searchParams.get("provider") || "");
  const [socialAccountId, setSocialAccountId] = useState(
    searchParams.get("socialAccountId") || ""
  );
  const [teamId, setTeamId] = useState(searchParams.get("teamId") || "");
  const [campaignId, setCampaignId] = useState(
    searchParams.get("campaignId") || ""
  );
  const [category, setCategory] = useState<NotificationCategory>(
    (searchParams.get("category") as NotificationCategory) || "all"
  );
  const [unreadOnly, setUnreadOnly] = useState(
    searchParams.get("unreadOnly") === "true"
  );
  const [important, setImportant] = useState(
    searchParams.get("important") === "true"
  );

  // UI state
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);

  // Pagination
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));
  const [limit, setLimit] = useState(
    parseInt(searchParams.get("limit") || "20")
  );

  // Track explicit filter clearing
  const [hasExplicitlyCleared, setHasExplicitlyCleared] = useState(false);

  // Multi-select state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const handleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };
  const handleSelectAll = () => {
    if (selectedIds.length === notifications.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(notifications.map((n) => n.id));
    }
  };
  const handleBulkDeleteSelected = () => {
    if (selectedIds.length > 0 && confirm("Delete selected notifications?")) {
      deleteNotification(selectedIds);
      setSelectedIds([]);
      setSelectMode(false);
    }
  };
  const handleBulkMarkReadSelected = () => {
    if (selectedIds.length > 0) {
      toggleRead(selectedIds);
      setSelectedIds([]);
      setSelectMode(false);
    }
  };

  // Auto-select the user's current social account/platform/team when no filters present
  // useEffect(() => {
  //   // Determine whether any filter has been set via the URL
  //   const urlHasFilters = Array.from(searchParams.keys()).length > 0;
  //
  //   // Only run if there are no URL filters and we haven't already selected defaults
  //   if (
  //     !urlHasFilters &&
  //     !provider &&
  //     !socialAccountId &&
  //     !hasExplicitlyCleared
  //   ) {
  //     // Try to pre-select the currently active social account
  //     const currentAccount = socialAccounts?.find(
  //       (acc) => acc.id === currentSocialAccountId && acc.provider !== "google"
  //     );
  //
  //     if (currentAccount) {
  //       setProvider(currentAccount.provider);
  //       setSocialAccountId(currentAccount.id);
  //
  //       // If the user also has a current team, set that too
  //       if (currentTeamId) {
  //         setTeamId(currentTeamId);
  //       }
  //     }
  //   }
  // }, [
  //   searchParams,
  //   provider,
  //   socialAccountId,
  //   socialAccounts,
  //   currentSocialAccountId,
  //   currentTeamId,
  //   hasExplicitlyCleared,
  // ]);

  // Category options
  const categoryOptions = [
    { value: "all", label: "All", icon: Bell },
    { value: "social", label: "Social", icon: MessageSquare },
    { value: "mentions", label: "Mentions", icon: MessageSquare },
    { value: "campaigns", label: "Campaigns", icon: Target },
    { value: "content", label: "Content", icon: Eye },
    { value: "system", label: "System", icon: AlertCircle },
  ];

  // Get connected platforms (exclude Google auth accounts)
  const connectedPlatforms =
    socialAccounts
      ?.filter((acc) => acc.provider !== "google")
      .map((acc) => acc.provider) || [];
  const uniqueConnectedPlatforms = [...new Set(connectedPlatforms)];

  const providerOptions = [
    { value: "", label: "All Platforms" },
    ...uniqueConnectedPlatforms.map((provider) => ({
      value: provider,
      label: providerConfig[provider as NotificationProvider]?.name || provider,
      icon: providerConfig[provider as NotificationProvider]?.icon,
      color: providerConfig[provider as NotificationProvider]?.color,
    })),
  ];

  // Helper functions for social accounts & teams
  const getSocialAccountsForPlatform = (platformProvider: string) => {
    if (!socialAccounts) return [] as typeof socialAccounts;
    return socialAccounts.filter(
      (account) =>
        account.provider === platformProvider && account.provider !== "google"
    );
  };

  const getTeamsForSocialAccount = (accountId: string) => {
    if (!socialAccountTeamMemberships) return [] as any[];
    const membership = socialAccountTeamMemberships.find(
      (m) => m.socialAccount.id === accountId
    );
    return membership?.teams || [];
  };

  // Derived lists
  const platformSocialAccounts = provider
    ? getSocialAccountsForPlatform(provider)
    : socialAccounts?.filter((acc) => acc.provider !== "google") || [];

  const selectedAccountTeams = socialAccountId
    ? getTeamsForSocialAccount(socialAccountId)
    : [];

  // Reset dependent filters when provider changes
  useEffect(() => {
    if (provider) {
      const currentAccountValid = platformSocialAccounts.some(
        (acc) => acc.id === socialAccountId
      );
      if (!currentAccountValid) {
        setSocialAccountId("");
        setTeamId("");
      }
    }
  }, [provider]);

  // Reset team filter when social account changes
  useEffect(() => {
    if (socialAccountId) {
      const currentTeamValid = selectedAccountTeams.some(
        (t) => t.id === teamId
      );
      if (!currentTeamValid) setTeamId("");
    } else {
      if (teamId) setTeamId("");
    }
  }, [socialAccountId]);

  // Update URL params (like content page)
  const updateURL = () => {
    const params = new URLSearchParams();
    if (provider) params.set("provider", provider);
    if (socialAccountId) params.set("socialAccountId", socialAccountId);
    if (teamId) params.set("teamId", teamId);
    if (campaignId) params.set("campaignId", campaignId);
    if (category !== "all") params.set("category", category);
    if (unreadOnly) params.set("unreadOnly", "true");
    if (important) params.set("important", "true");
    if (page !== 1) params.set("page", page.toString());
    if (limit !== 20) params.set("limit", limit.toString());

    router.push(`?${params.toString()}`, { scroll: false });
  };

  // Update URL when filters change
  useEffect(() => {
    updateURL();
  }, [
    provider,
    socialAccountId,
    teamId,
    campaignId,
    category,
    unreadOnly,
    important,
    page,
    limit,
  ]);

  // Clear all filters
  const clearAllFilters = () => {
    setProvider("");
    setSocialAccountId("");
    setTeamId("");
    setCampaignId("");
    setCategory("all");
    setUnreadOnly(false);
    setImportant(false);
    setPage(1);
    setHasExplicitlyCleared(true);
  };

  // Handle bulk actions
  const handleBulkMarkRead = () => {
    const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);
    if (unreadIds.length > 0) {
      toggleRead(unreadIds);
    }
  };

  const handleBulkDelete = () => {
    const allIds = notifications.map((n) => n.id);
    if (allIds.length > 0 && confirm("Delete all visible notifications?")) {
      deleteNotification(allIds);
    }
  };

  // Filter notifications by search query
  const filteredNotifications = notifications; // no free-text search filtering

  // Get active filter count
  const activeFilterCount = [
    provider,
    socialAccountId,
    teamId,
    category !== "all",
    unreadOnly,
    important,
  ].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.back()}
                className="p-2 text-muted-foreground hover:text-blue-400 hover:bg-card rounded-full transition-colors"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <div>
                <h1 className="text-2xl font-bold text-foreground">Notifications</h1>
                <div className="flex items-center gap-3 mt-1">
                  {count > 0 && (
                    <span className="text-sm text-blue-400 font-medium">
                      {count} unread
                    </span>
                  )}
                  {!connected && (
                    <span className="text-xs text-orange-400 px-2 py-1 bg-orange-900/20 rounded-full">
                      Offline
                    </span>
                  )}
                  {activeFilterCount > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {activeFilterCount} filter
                      {activeFilterCount !== 1 ? "s" : ""} active
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Header Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setStatsOpen(!statsOpen)}
                className={cn(
                  "p-2 rounded-full transition-colors",
                  statsOpen
                    ? "text-blue-400 bg-blue-900/20"
                    : "text-muted-foreground hover:text-blue-400 hover:bg-card"
                )}
              >
                <BarChart3 className="h-5 w-5" />
              </button>

              <button
                onClick={() => setFiltersOpen(!filtersOpen)}
                className={cn(
                  "p-2 rounded-full transition-colors relative",
                  filtersOpen
                    ? "text-blue-400 bg-blue-900/20"
                    : "text-muted-foreground hover:text-blue-400 hover:bg-card"
                )}
              >
                <Filter className="h-5 w-5" />
                {activeFilterCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-3 w-3 bg-blue-500 rounded-full text-xs"></span>
                )}
              </button>

              <button
                onClick={refresh}
                disabled={loading}
                className="p-2 text-muted-foreground hover:text-blue-400 hover:bg-card rounded-full transition-colors"
              >
                <RefreshCw
                  className={cn("h-5 w-5", loading && "animate-spin")}
                />
              </button>

              <button
                onClick={() => router.push("/settings#notifications")}
                className="p-2 text-muted-foreground hover:text-blue-400 hover:bg-card rounded-full transition-colors"
              >
                <Settings className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <AnimatePresence>
        {statsOpen && stats && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-b border-border bg-card/50"
          >
            <div className="max-w-6xl mx-auto px-4 py-4">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="bg-background/50 border border-border rounded-xl p-3 text-center">
                  <div className="text-xl font-bold text-blue-400">
                    {stats.total}
                  </div>
                  <div className="text-xs text-muted-foreground">Total</div>
                </div>
                <div className="bg-background/50 border border-border rounded-xl p-3 text-center">
                  <div className="text-xl font-bold text-green-400">
                    {stats.unread}
                  </div>
                  <div className="text-xs text-muted-foreground">Unread</div>
                </div>
                <div className="bg-background/50 border border-border rounded-xl p-3 text-center">
                  <div className="text-xl font-bold text-orange-400">
                    {stats.important}
                  </div>
                  <div className="text-xs text-muted-foreground">Important</div>
                </div>
                <div className="bg-background/50 border border-border rounded-xl p-3 text-center">
                  <div className="text-xl font-bold text-purple-400">
                    {stats.pinned}
                  </div>
                  <div className="text-xs text-muted-foreground">Pinned</div>
                </div>
                <div className="bg-background/50 border border-border rounded-xl p-3 text-center">
                  <div className="text-xl font-bold text-cyan-400">
                    {stats.recentActivity?.today ?? 0}
                  </div>
                  <div className="text-xs text-muted-foreground">Today</div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters */}
      <AnimatePresence>
        {filtersOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-b border-border bg-card/50"
          >
            <div className="max-w-6xl mx-auto px-4 py-6">
              <div className="bg-background/50 border border-border rounded-xl p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Filter className="h-5 w-5 text-blue-400" />
                  <h2 className="text-lg font-semibold">Filters</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                  {/* Category Filter */}
                  <div>
                    <label className="block text-sm font-medium text-muted-foreground mb-2">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value as NotificationCategory);
                        setPage(1);
                        setHasExplicitlyCleared(false);
                      }}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {categoryOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Platform Filter */}
                  <div>
                    <label className="block text-sm font-medium text-muted-foreground mb-2">
                      Platform
                    </label>
                    <select
                      value={provider}
                      onChange={(e) => {
                        setProvider(e.target.value);
                        setPage(1);
                        setHasExplicitlyCleared(false);
                      }}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {providerOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Social Account Filter (dependent) */}
                  <div>
                    <label className="block text-sm font-medium text-muted-foreground mb-2">
                      Social Account
                    </label>
                    <select
                      value={socialAccountId}
                      onChange={(e) => {
                        setSocialAccountId(e.target.value);
                        setPage(1);
                        setHasExplicitlyCleared(false);
                      }}
                      disabled={
                        provider ? platformSocialAccounts.length === 0 : false
                      }
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="">
                        {provider
                          ? `All ${providerConfig[provider as NotificationProvider]?.name || provider} Accounts`
                          : "All Accounts"}
                      </option>
                      {platformSocialAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.alias ||
                            acc.displayName ||
                            acc.username ||
                            `${acc.provider} account`}
                        </option>
                      ))}
                    </select>
                    {provider && platformSocialAccounts.length === 0 && (
                      <p className="text-xs text-neutral-500 mt-1">
                        No connected accounts
                      </p>
                    )}
                  </div>

                  {/* Team Filter (dependent) */}
                  <div>
                    <label className="block text-sm font-medium text-muted-foreground mb-2">
                      Team
                    </label>
                    {!socialAccountId ? (
                      <div className="w-full px-3 py-2 bg-muted border border-border rounded-lg text-neutral-500 text-center">
                        Select account first
                      </div>
                    ) : (
                      <select
                        value={teamId}
                        onChange={(e) => {
                          setTeamId(e.target.value);
                          setPage(1);
                          setHasExplicitlyCleared(false);
                        }}
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">All Teams</option>
                        {selectedAccountTeams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.role})
                          </option>
                        ))}
                      </select>
                    )}
                    {!socialAccountId && (
                      <p className="text-xs text-neutral-500 mt-1">
                        Select account to see teams
                      </p>
                    )}
                  </div>
                </div>

                {/* Quick Filters Row */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 border-t border-border pt-4">
                  {/* Quick Filters */}
                  <div className="flex items-center gap-6 flex-wrap">
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={unreadOnly}
                        onChange={(e) => {
                          setUnreadOnly(e.target.checked);
                          setPage(1);
                          setHasExplicitlyCleared(false);
                        }}
                        className="rounded border-neutral-600 bg-background text-blue-500 focus:ring-blue-500"
                      />
                      Unread only
                    </label>
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={important}
                        onChange={(e) => {
                          setImportant(e.target.checked);
                          setPage(1);
                          setHasExplicitlyCleared(false);
                        }}
                        className="rounded border-neutral-600 bg-background text-orange-500 focus:ring-orange-500"
                      />
                      Important only
                    </label>
                  </div>
                </div>
                {/* Add Clear Filters button below quick filters row */}
                {activeFilterCount > 0 && (
                  <div className="flex justify-end mt-6">
                    <Button
                      onClick={clearAllFilters}
                      variant="outline"
                      className="border-blue-500 text-blue-400 hover:bg-blue-900/20"
                    >
                      Clear Filters
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Action Bar */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Button
              onClick={handleBulkMarkRead}
              variant="ghost"
              size="sm"
              className="text-blue-400 hover:bg-blue-900/20 hover:text-blue-300"
              disabled={!notifications.some((n) => !n.isRead)}
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              Mark all read
            </Button>
            <Button
              onClick={() => setSelectMode((v) => !v)}
              variant={selectMode ? "default" : "outline"}
              size="sm"
              className={
                selectMode
                  ? "bg-blue-500 text-white"
                  : "text-blue-400 border-blue-500"
              }
            >
              {selectMode ? "Cancel" : "Select"}
            </Button>
            {selectMode && (
              <div className="flex items-center gap-2 ml-2">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={selectedIds.length === notifications.length}
                  onChange={handleSelectAll}
                  className="accent-blue-500 w-5 h-5 rounded border border-border bg-background"
                  aria-label="Select all notifications"
                />
                <span className="text-xs text-muted-foreground">All</span>
              </div>
            )}
          </div>
        </div>

        {/* Notifications List */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <RefreshCw className="h-8 w-8 animate-spin text-blue-400" />
            <span className="ml-3 text-muted-foreground">
              Loading notifications...
            </span>
          </div>
        ) : error ? (
          <div className="bg-red-900/20 border border-red-800 rounded-xl p-8 text-center">
            <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              Error loading notifications
            </h3>
            <p className="text-muted-foreground mb-4">{error}</p>
            <Button onClick={refresh} className="bg-blue-500 hover:bg-blue-600">
              Try again
            </Button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="bg-card/50 border border-border rounded-xl p-12 text-center">
            <Bell className="h-12 w-12 text-neutral-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No notifications
            </h3>
            {activeFilterCount > 0 && (
              <Button onClick={clearAllFilters} variant="outline">
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-2">
            <AnimatePresence>
              {notifications.map((notification, index) => (
                <motion.div
                  key={notification.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.2, delay: index * 0.02 }}
                >
                  <div className="relative">
                    {selectMode && (
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(notification.id)}
                        onChange={() => handleSelect(notification.id)}
                        className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-5 h-5 accent-blue-500 border border-border bg-background rounded focus:ring-2 focus:ring-blue-500"
                        style={{ marginLeft: "-2.5rem" }}
                        aria-label="Select notification"
                      />
                    )}
                    <div className={selectMode ? "pl-8" : ""}>
                      <NotificationItem
                        notification={notification}
                        onToggleRead={toggleRead}
                        onTogglePin={togglePin}
                        onToggleImportant={toggleImportant}
                        onDelete={deleteNotification}
                        showEngagementStats={true}
                      />
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* Bulk actions bar for selected notifications */}
        {selectMode && selectedIds.length > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex gap-4 bg-background/80 border border-border rounded-xl px-6 py-3 shadow-xl backdrop-blur-md">
            <span className="text-sm text-neutral-200 font-medium">
              {selectedIds.length} selected
            </span>
            <Button
              onClick={handleBulkMarkReadSelected}
              size="sm"
              className="bg-blue-500 hover:bg-blue-600 text-white"
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              Mark as read
            </Button>
            <Button
              onClick={handleBulkDeleteSelected}
              size="sm"
              className="bg-red-500 hover:bg-red-600 text-foreground"
            >
              <X className="mr-2 h-4 w-4" />
              Delete
            </Button>
          </div>
        )}

        {/* Pagination */}
        {!loading &&
          !error &&
          notifications.length > 0 &&
          pagination.pages > 1 && (
            <div className="flex items-center justify-between mt-6 p-4 bg-background/50 border border-border rounded-xl">
              <div className="flex items-center gap-4">
                <span className="text-sm text-muted-foreground">
                  Page {pagination.page} of {pagination.pages} (
                  {pagination.total} total)
                </span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(parseInt(e.target.value));
                    setPage(1);
                  }}
                  className="px-3 py-1 bg-background border border-border rounded text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={10}>10 per page</option>
                  <option value={20}>20 per page</option>
                  <option value={50}>50 per page</option>
                  <option value={100}>100 per page</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setPage(page - 1)}
                  disabled={page <= 1}
                  variant="ghost"
                  size="sm"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  onClick={() => setPage(page + 1)}
                  disabled={page >= pagination.pages}
                  variant="ghost"
                  size="sm"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
      </div>
    </div>
  );
};

export default NotificationsPage;
