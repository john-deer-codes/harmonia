"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  Twitter,
  Users,
  MessagesSquare,
  Heart,
  Repeat,
  Bookmark,
  Filter,
  RefreshCw,
  Settings,
  CheckCircle,
  X,
  Clock,
  MoreHorizontal,
  Pin,
  AlertCircle,
  UserPlus,
  AtSign,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit,
  FileText,
  PenTool,
  BarChart,
  CheckSquare,
  DollarSign,
  Award,
  Zap,
  Tag,
  Share2,
  ShoppingBag,
  Briefcase,
  Flag,
  FileEdit,
  GitPullRequest,
  TrendingUp,
  Gavel,
  Send,
  ThumbsUp,
  Slash,
  PackageCheck,
  PieChart,
  Shield,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/utils/ts-merge";
import { useRouter } from "next/navigation";

type NotificationIconType =
  | "content"
  | "submit"
  | "approve"
  | "reject"
  | "publish"
  | "metrics"
  | "cancel"
  | "account"
  | "verify"
  | "admin"
  | "creator"
  | "campaign"
  | "update"
  | "payment"
  | "bonus"
  | "funds"
  | "dispute"
  | "resolution"
  | "slot"
  | "auction"
  | "activate"
  | "bid"
  | "outbid"
  | "ended"
  | "won"
  | "deliver"
  | "confirm"
  | "revision"
  | "complete"
  | "default";

interface Notification {
  id: number;
  type: string;
  isRead: boolean;
  isPinned: boolean;
  isImportant: boolean;
  user?: {
    name: string;
    username: string;
    avatar: string;
    isVerified: boolean;
  };
  content: string;
  target?: string;
  time: string;
  engagement: number;
  iconType: NotificationIconType; // Use our defined type here
}

// Mock notification data reflecting the features in your app
const mockNotifications: Notification[] = [
  {
    id: 1,
    type: "campaign_created",
    isRead: false,
    isPinned: true,
    isImportant: true,
    user: {
      name: "Casey Wilson",
      username: "caseywilson472",
      avatar: "/api/placeholder/48/48",
      isVerified: true,
    },
    content: "Created a new campaign for your Twitter account",
    target:
      "DeFi Education Series (100K USDC) - The campaign has been successfully initialized with escrow funding and is ready for creator assignments.",
    time: "5m",
    engagement: 0,
    iconType: "campaign",
  },
  {
    id: 2,
    type: "content_approved",
    isRead: false,
    isPinned: false,
    isImportant: true,
    user: {
      name: "Jordan Smith",
      username: "jordansmith",
      avatar: "/api/placeholder/48/48",
      isVerified: true,
    },
    content: "Your thread about DeFi protocols was approved",
    target:
      "The admin team has approved your thread comparing lending protocols. It's reached the required approval threshold and is now ready for publishing.",
    time: "12m",
    engagement: 0,
    iconType: "approve",
  },
  {
    id: 3,
    type: "bid_placed",
    isRead: true,
    isPinned: false,
    isImportant: true,
    user: {
      name: "Taylor Johnson",
      username: "taylorj",
      avatar: "/api/placeholder/48/48",
      isVerified: false,
    },
    content: "Placed a bid on your content slot",
    target:
      "A bid of 250 USDC has been placed on your NFT marketplace thread slot scheduled for Friday. This is currently the highest bid.",
    time: "45m",
    engagement: 0,
    iconType: "bid",
  },
  {
    id: 4,
    type: "revision_requested",
    isRead: false,
    isPinned: false,
    isImportant: true,
    user: {
      name: "Alex Miller",
      username: "alexmiller",
      avatar: "/api/placeholder/48/48",
      isVerified: false,
    },
    content: "Requested a revision on your delivered content",
    target:
      "Could you please modify the thread to include more recent APY data and mention the new security features implemented by the protocol?",
    time: "1h",
    engagement: 0,
    iconType: "revision",
  },
  {
    id: 5,
    type: "payment_processed",
    isRead: true,
    isPinned: false,
    isImportant: false,
    user: {
      name: "Morgan Lee",
      username: "morganlee",
      avatar: "/api/placeholder/48/48",
      isVerified: true,
    },
    content: "Processed your base payment",
    target:
      "Your base payment of 120 USDC has been processed for the ETH scaling solutions thread. The funds have been transferred to your wallet.",
    time: "3h",
    engagement: 0,
    iconType: "payment",
  },
  {
    id: 6,
    type: "metrics_updated",
    isRead: true,
    isPinned: false,
    isImportant: false,
    content: "Thread engagement metrics updated",
    target:
      "Your thread on DeFi yield strategies has reached 156 likes, 42 retweets, and 8,500 impressions in the first 24 hours.",
    time: "5h",
    engagement: 156,
    iconType: "metrics",
  },
  {
    id: 7,
    type: "content_submitted",
    isRead: true,
    isPinned: false,
    isImportant: false,
    user: {
      name: "Riley Brown",
      username: "rileybrown",
      avatar: "/api/placeholder/48/48",
      isVerified: false,
    },
    content: "Submitted content for your review",
    target:
      "A new thread about the future of NFT marketplaces has been submitted for approval. 3 admin approvals required.",
    time: "6h",
    engagement: 0,
    iconType: "submit",
  },
  {
    id: 8,
    type: "auction_ended",
    isRead: true,
    isPinned: false,
    isImportant: false,
    user: {
      name: "Sam Davis",
      username: "samdavis",
      avatar: "/api/placeholder/48/48",
      isVerified: true,
    },
    content: "Your auction for the prime time slot has ended",
    target:
      "The auction ended with a winning bid of 350 USDC. The escrow funds have been transferred to your wallet.",
    time: "12h",
    engagement: 0,
    iconType: "ended",
  },
  {
    id: 9,
    type: "dispute_filed",
    isRead: true,
    isPinned: false,
    isImportant: true,
    user: {
      name: "Jordan Smith",
      username: "jordansmith",
      avatar: "/api/placeholder/48/48",
      isVerified: true,
    },
    content: "Filed a dispute on campaign payment",
    target:
      "A dispute has been filed regarding the delivered content not matching the original specifications. Please provide your response within 48 hours.",
    time: "1d",
    engagement: 0,
    iconType: "dispute",
  },
  {
    id: 10,
    type: "account_verified",
    isRead: true,
    isPinned: false,
    isImportant: false,
    content: "Your Twitter account was verified",
    target:
      "Congratulations! Your Twitter account has been verified on our platform. You can now access all creator features.",
    time: "2d",
    engagement: 0,
    iconType: "verify",
  },
];

const NotificationsPage = () => {
  const [notifications, setNotifications] = useState(mockNotifications);
  const [activeTab, setActiveTab] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState({
    showUnreadOnly: false,
    prioritizeImportant: true,
    showEngagementStats: true,
  });
  const router = useRouter();

  // Filter notifications based on active tab and settings
  const filteredNotifications = notifications
    .filter((notification) => {
      // Filter by tab
      if (activeTab === "all") return true;
      if (
        activeTab === "campaigns" &&
        [
          "campaign_created",
          "campaign_updated",
          "campaign_verified",
          "creator_joined",
          "payment_processed",
          "bonus_paid",
          "funds_reclaimed",
          "dispute_filed",
          "dispute_resolved",
        ].includes(notification.type)
      )
        return true;
      if (
        activeTab === "content" &&
        [
          "content_created",
          "content_submitted",
          "content_approved",
          "content_rejected",
          "content_published",
          "metrics_updated",
          "content_canceled",
        ].includes(notification.type)
      )
        return true;
      if (
        activeTab === "auctions" &&
        [
          "slot_created",
          "auction_created",
          "auction_activated",
          "bid_placed",
          "outbid",
          "auction_ended",
          "auction_won",
          "auction_canceled",
          "content_delivered",
          "delivery_confirmed",
          "revision_requested",
          "revision_completed",
        ].includes(notification.type)
      )
        return true;

      // Return false if it doesn't match any tab criteria
      return false;
    })
    .filter((notification) => {
      // Apply "unread only" filter if enabled
      return notificationSettings.showUnreadOnly ? !notification.isRead : true;
    });

  // Sort notifications: pinned first, then by importance if that setting is on, then by time
  const sortedNotifications = [...filteredNotifications].sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;

    if (notificationSettings.prioritizeImportant) {
      if (a.isImportant && !b.isImportant) return -1;
      if (!a.isImportant && b.isImportant) return 1;
    }

    // Time is stored as strings like "2m", "1h", etc.
    // Convert to approximate minutes for sorting
    const getTimeInMinutes = (timeStr: string) => {
      if (timeStr.includes("m")) return parseInt(timeStr);
      if (timeStr.includes("h")) return parseInt(timeStr) * 60;
      if (timeStr.includes("d")) return parseInt(timeStr) * 60 * 24;
      return 0;
    };

    const timeA = getTimeInMinutes(a.time);
    const timeB = getTimeInMinutes(b.time);
    return timeA - timeB;
  });

  const refreshNotifications = () => {
    setIsLoading(true);
    // Simulate API call
    setTimeout(() => {
      setIsLoading(false);
    }, 1000);
  };

  const markAllAsRead = () => {
    setNotifications(
      notifications.map((notification) => ({ ...notification, isRead: true }))
    );
  };

  const toggleNotificationRead = (id: number) => {
    setNotifications(
      notifications.map((notification) =>
        notification.id === id
          ? { ...notification, isRead: !notification.isRead }
          : notification
      )
    );
  };

  const toggleNotificationPin = (id: number) => {
    setNotifications(
      notifications.map((notification) =>
        notification.id === id
          ? { ...notification, isPinned: !notification.isPinned }
          : notification
      )
    );
  };

  const toggleNotificationImportant = (id: number) => {
    setNotifications(
      notifications.map((notification) =>
        notification.id === id
          ? { ...notification, isImportant: !notification.isImportant }
          : notification
      )
    );
  };

  const deleteNotification = (id: number) => {
    setNotifications(
      notifications.filter((notification) => notification.id !== id)
    );
  };

  // Get notification icon based on type
  const getNotificationIcon = (type: NotificationIconType) => {
    // Mapping iconType to Lucide icons
    const iconMap: Record<NotificationIconType, React.ReactNode> = {
      // Content related
      content: <FileText className="h-5 w-5 text-blue-500" />,
      submit: <Send className="h-5 w-5 text-teal-500" />,
      approve: <CheckSquare className="h-5 w-5 text-green-500" />,
      reject: <Slash className="h-5 w-5 text-red-500" />,
      publish: <Share2 className="h-5 w-5 text-blue-400" />,
      metrics: <TrendingUp className="h-5 w-5 text-purple-500" />,
      cancel: <X className="h-5 w-5 text-red-500" />,
      // Account related
      account: <Twitter className="h-5 w-5 text-blue-400" />,
      verify: <CheckCircle className="h-5 w-5 text-green-500" />,
      admin: <Shield className="h-5 w-5 text-purple-500" />,
      creator: <Users className="h-5 w-5 text-blue-500" />,
      // Campaign related
      campaign: <Briefcase className="h-5 w-5 text-indigo-500" />,
      update: <RefreshCw className="h-5 w-5 text-blue-500" />,
      payment: <DollarSign className="h-5 w-5 text-green-500" />,
      bonus: <Award className="h-5 w-5 text-yellow-500" />,
      funds: <PieChart className="h-5 w-5 text-blue-400" />,
      dispute: <Gavel className="h-5 w-5 text-red-500" />,
      resolution: <Bookmark className="h-5 w-5 text-green-500" />,
      // Auction related
      slot: <Calendar className="h-5 w-5 text-blue-500" />,
      auction: <ShoppingBag className="h-5 w-5 text-purple-500" />,
      activate: <Zap className="h-5 w-5 text-yellow-500" />,
      bid: <Tag className="h-5 w-5 text-green-500" />,
      outbid: <AlertCircle className="h-5 w-5 text-orange-500" />,
      ended: <Clock className="h-5 w-5 text-red-500" />,
      won: <Award className="h-5 w-5 text-yellow-500" />,
      deliver: <PackageCheck className="h-5 w-5 text-blue-500" />,
      confirm: <ThumbsUp className="h-5 w-5 text-green-500" />,
      revision: <GitPullRequest className="h-5 w-5 text-purple-500" />,
      complete: <CheckCircle className="h-5 w-5 text-green-500" />,
      // Default
      default: <Bell className="h-5 w-5 text-blue-400" />,
    };

    return iconMap[type] || iconMap.default;
  };

  const tabs = [
    { id: "all", label: "All", icon: Bell },
    { id: "campaigns", label: "Campaigns", icon: Briefcase },
    { id: "content", label: "Content", icon: FileText },
    { id: "auctions", label: "Auctions", icon: ShoppingBag },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      {/* Background Gradient Animation */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-900/10 via-blue-800/5 to-blue-700/5 pointer-events-none" />

      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-neutral-800 bg-black bg-opacity-80 backdrop-blur-md">
        <div className="mx-auto max-w-3xl px-4">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center">
              <button
                onClick={() => router.back()}
                className="mr-4 rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-blue-400 transition-colors"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <motion.h1
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
                className="text-xl font-bold text-white"
              >
                Notifications
              </motion.h1>
            </div>
            <div className="flex items-center space-x-3">
              <motion.button
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
                onClick={() => setFilterOpen(!filterOpen)}
                className={cn(
                  "rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-blue-400 transition-colors",
                  filterOpen && "bg-neutral-800 text-blue-400"
                )}
                aria-label="Filter notifications"
              >
                <Filter className="h-5 w-5" />
              </motion.button>
              <motion.button
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.2 }}
                onClick={refreshNotifications}
                className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-blue-400 transition-colors"
                disabled={isLoading}
                aria-label="Refresh notifications"
              >
                <RefreshCw
                  className={cn("h-5 w-5", isLoading && "animate-spin")}
                />
              </motion.button>
              <motion.button
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.3 }}
                className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-blue-400 transition-colors"
                aria-label="Notification settings"
              >
                <Settings className="h-5 w-5" />
              </motion.button>
            </div>
          </div>

          {/* Filter Panel */}
          {filterOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-neutral-800 py-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="text-neutral-300 text-sm">
                    Show unread only
                  </div>
                </div>
                <Switch
                  checked={notificationSettings.showUnreadOnly}
                  onCheckedChange={(checked) =>
                    setNotificationSettings({
                      ...notificationSettings,
                      showUnreadOnly: checked,
                    })
                  }
                  className="data-[state=checked]:bg-blue-500"
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="text-neutral-300 text-sm">
                    Prioritize important
                  </div>
                </div>
                <Switch
                  checked={notificationSettings.prioritizeImportant}
                  onCheckedChange={(checked) =>
                    setNotificationSettings({
                      ...notificationSettings,
                      prioritizeImportant: checked,
                    })
                  }
                  className="data-[state=checked]:bg-blue-500"
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="text-neutral-300 text-sm">
                    Show engagement stats
                  </div>
                </div>
                <Switch
                  checked={notificationSettings.showEngagementStats}
                  onCheckedChange={(checked) =>
                    setNotificationSettings({
                      ...notificationSettings,
                      showEngagementStats: checked,
                    })
                  }
                  className="data-[state=checked]:bg-blue-500"
                />
              </div>
            </motion.div>
          )}

          {/* Tabs */}
          <div className="flex border-b border-neutral-800 ">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex-1 py-3 text-sm font-medium hover:bg-neutral-900/50 flex items-center justify-center gap-2 transition-all ",
                  activeTab === tab.id
                    ? "border-b-2 border-blue-500 text-white rounded-none"
                    : "text-neutral-400"
                )}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 relative">
        <div className="mx-auto max-w-3xl divide-y divide-neutral-800">
          {/* Action buttons */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="flex items-center justify-between px-4 py-3 bg-black/40 backdrop-blur-sm"
          >
            <Button
              onClick={markAllAsRead}
              variant="ghost"
              className="text-xs font-medium text-blue-400 hover:bg-blue-900/20 hover:text-blue-300"
              size="sm"
            >
              <CheckCircle className="mr-1 h-3 w-3" />
              Mark all as read
            </Button>

            <div className="text-xs text-neutral-500">
              {filteredNotifications.length} notification
              {filteredNotifications.length !== 1 ? "s" : ""}
            </div>
          </motion.div>

          {/* Notifications list */}
          {filteredNotifications.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="flex flex-col items-center justify-center py-16 text-center px-4"
            >
              <div className="rounded-full bg-neutral-900/70 p-6 mb-4">
                <Bell className="h-8 w-8 text-neutral-600" />
              </div>
              <h2 className="mb-2 text-xl font-bold text-white">
                No notifications
              </h2>
              <p className="text-sm text-neutral-400 max-w-md">
                {activeTab === "all"
                  ? "When you have notifications, they'll show up here."
                  : `No ${activeTab} notifications found. Try checking the All tab.`}
              </p>
              {notificationSettings.showUnreadOnly && (
                <Button
                  onClick={() =>
                    setNotificationSettings({
                      ...notificationSettings,
                      showUnreadOnly: false,
                    })
                  }
                  variant="outline"
                  className="mt-4 text-sm border-neutral-700 hover:border-blue-500 hover:bg-blue-900/20"
                  size="sm"
                >
                  Show all notifications
                </Button>
              )}
            </motion.div>
          ) : (
            <ul className="divide-y divide-neutral-800">
              {sortedNotifications.map((notification, index) => (
                <motion.li
                  key={notification.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                  className={cn(
                    "relative px-4 py-4 hover:bg-neutral-900/50 transition-colors group",
                    !notification.isRead && "bg-neutral-900/40",
                    notification.isPinned && "border-l-2 border-blue-500"
                  )}
                >
                  {notification.isImportant && (
                    <div className="absolute top-0 right-0 w-0 h-0 border-t-8 border-r-8 border-t-blue-500 border-r-transparent transform -translate-y-0"></div>
                  )}

                  <div className="flex">
                    {/* Left column with avatar and icon */}
                    <div className="mr-4 flex flex-col items-center">
                      <div className="relative">
                        {notification.user ? (
                          <img
                            src={notification.user.avatar}
                            alt={notification.user.name || "User"}
                            className="h-12 w-12 rounded-full object-cover border border-neutral-800"
                          />
                        ) : (
                          <div className="h-12 w-12 rounded-full bg-neutral-800 flex items-center justify-center">
                            <Bell className="h-6 w-6 text-neutral-400" />
                          </div>
                        )}
                        <div className="absolute -bottom-1 -right-1 rounded-full bg-black p-1 border border-neutral-800">
                          {getNotificationIcon(notification.iconType)}
                        </div>
                      </div>
                    </div>

                    {/* Right column with notification content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center">
                          {notification.user && (
                            <>
                              <span className="font-bold text-white">
                                {notification.user.name}
                              </span>
                              {notification.user.isVerified && (
                                <div className="ml-1 rounded-full bg-blue-500 p-0.5">
                                  <CheckCircle className="h-3 w-3 text-white" />
                                </div>
                              )}
                              <span className="ml-1 text-sm text-neutral-500">
                                @{notification.user.username}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center text-neutral-500">
                          <span className="text-xs">{notification.time}</span>
                          {!notification.isRead && (
                            <div className="ml-2 h-2 w-2 rounded-full bg-blue-500"></div>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-neutral-300">
                        {notification.content}
                      </p>

                      {notification.target && (
                        <div className="mt-2 rounded-lg border border-neutral-800 bg-neutral-900/80 backdrop-blur-sm p-3 text-sm text-neutral-400">
                          {notification.target}
                        </div>
                      )}

                      {/* Engagement stats */}
                      {notificationSettings.showEngagementStats &&
                        notification.engagement > 0 && (
                          <div className="mt-2 text-xs text-neutral-500 flex items-center">
                            <Chart className="h-3 w-3 mr-1" />
                            {notification.engagement} engagement
                            {notification.engagement !== 1 ? "s" : ""}
                          </div>
                        )}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="mt-3 flex justify-end space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => toggleNotificationRead(notification.id)}
                      className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-blue-400 transition-colors"
                      aria-label={
                        notification.isRead ? "Mark as unread" : "Mark as read"
                      }
                    >
                      {notification.isRead ? (
                        <MessageSquare className="h-4 w-4" />
                      ) : (
                        <CheckCircle className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      onClick={() => toggleNotificationPin(notification.id)}
                      className={cn(
                        "rounded-full p-1.5 hover:bg-neutral-800 transition-colors",
                        notification.isPinned
                          ? "text-blue-400"
                          : "text-neutral-500 hover:text-blue-400"
                      )}
                      aria-label={notification.isPinned ? "Unpin" : "Pin"}
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() =>
                        toggleNotificationImportant(notification.id)
                      }
                      className={cn(
                        "rounded-full p-1.5 hover:bg-neutral-800 transition-colors",
                        notification.isImportant
                          ? "text-yellow-400"
                          : "text-neutral-500 hover:text-yellow-400"
                      )}
                      aria-label={
                        notification.isImportant
                          ? "Remove importance"
                          : "Mark as important"
                      }
                    >
                      <AlertCircle className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => deleteNotification(notification.id)}
                      className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-800 hover:text-red-500 transition-colors"
                      aria-label="Delete notification"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </motion.li>
              ))}
            </ul>
          )}

          {/* Pagination (if needed) */}
          {filteredNotifications.length > 0 && (
            <div className="flex items-center justify-center py-4 px-4">
              <Button
                variant="outline"
                className="rounded-l-md border-neutral-800 hover:bg-neutral-900 hover:border-neutral-700"
                size="sm"
                disabled
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="px-4 text-sm text-neutral-400">Page 1 of 1</div>
              <Button
                variant="outline"
                className="rounded-r-md border-neutral-800 hover:bg-neutral-900 hover:border-neutral-700"
                size="sm"
                disabled
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

// Chart icon component for engagement metrics
const Chart = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <line x1="18" y1="20" x2="18" y2="10"></line>
    <line x1="12" y1="20" x2="12" y2="4"></line>
    <line x1="6" y1="20" x2="6" y2="14"></line>
  </svg>
);

export default NotificationsPage;
