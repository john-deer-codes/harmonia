// /content/page.tsx
"use client";

import React from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Twitter,
  MessageCircle,
  Calendar,
  Clock,
  TrendingUp,
  CheckCircle,
  AlertCircle,
  Plus,
  LucideIcon,
  Menu,
  Signature,
  BadgeCheck,
  Send,
  CalendarRange,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ActivityPage from "@/components/activity/ActivityPage";

// Type definitions
interface PendingPost {
  id: string;
  type: "twitter" | "telegram";
  content: string;
  scheduledFor: string;
  status: "pending" | "approved";
}

interface TwitterAnalytics {
  impressions: number;
  engagement: number;
  topPost: string;
}

interface TelegramAnalytics {
  responses: number;
  avgResponseTime: string;
  activeTemplates: number;
}

interface Analytics {
  twitter: TwitterAnalytics;
  telegram: TelegramAnalytics;
}

interface QuickAction {
  title: string;
  description: string;
  icon: LucideIcon;
  color: string;
  href: string;
}

interface MetricDisplay {
  label: string;
  value: string | number;
  type: "number" | "percentage" | "text" | "time";
}

interface PlatformAnalytics {
  platform: string;
  icon: LucideIcon;
  color: string;
  metrics: MetricDisplay[];
}

export default function ContentStudioPage() {
  const router = useRouter();
  const pendingPosts: PendingPost[] = [
    {
      id: "1",
      type: "twitter",
      content: "Exciting news! Join our upcoming...",
      scheduledFor: "2024-01-15 14:00",
      status: "pending",
    },
    {
      id: "2",
      type: "telegram",
      content: "Welcome to all new members...",
      scheduledFor: "2024-01-15 15:30",
      status: "approved",
    },
  ];

  const analytics: Analytics = {
    twitter: {
      impressions: 12500,
      engagement: 3.2,
      topPost: "Announcement: New bounty program...",
    },
    telegram: {
      responses: 245,
      avgResponseTime: "2.5m",
      activeTemplates: 12,
    },
  };

  const quickActions: QuickAction[] = [
    {
      title: "Content Editor",
      description: "Create and schedule tweets",
      icon: Twitter,
      color: "text-blue-500",
      href: "/content/editor",
    },
    {
      title: "Manage Content",
      description: "Track and Manage your Content",
      icon: BadgeCheck,
      color: "text-purple-500",
      href: "/content/view",
    },
    {
      title: "Content Calendar",
      description: "View scheduled content",
      icon: Calendar,
      color: "text-green-500",
      href: "/content/calendar",
    },
  ];

  const platformAnalytics: PlatformAnalytics[] = [
    {
      platform: "Twitter",
      icon: Twitter,
      color: "text-blue-500",
      metrics: [
        {
          label: "Impressions",
          value: analytics.twitter.impressions.toLocaleString(),
          type: "number",
        },
        {
          label: "Engagement",
          value: `${analytics.twitter.engagement}%`,
          type: "percentage",
        },
        { label: "Top Post", value: analytics.twitter.topPost, type: "text" },
      ],
    },
    {
      platform: "Telegram",
      icon: MessageCircle,
      color: "text-purple-500",
      metrics: [
        {
          label: "Responses",
          value: analytics.telegram.responses,
          type: "number",
        },
        {
          label: "Avg Response Time",
          value: analytics.telegram.avgResponseTime,
          type: "time",
        },
        {
          label: "Active Templates",
          value: analytics.telegram.activeTemplates,
          type: "number",
        },
      ],
    },
  ];

  const getMetricClassName = (type: MetricDisplay["type"]): string => {
    switch (type) {
      case "text":
        return "text-sm truncate";
      default:
        return "text-lg";
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6 md:space-y-8">
      {/* Header Section with responsive adjustments */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 md:mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-zinc-900 dark:text-zinc-50">
            Content Studio
          </h1>
          <p className="mt-1 md:mt-2 text-sm md:text-base text-zinc-500 dark:text-zinc-400">
            Manage and schedule your social media content
          </p>
        </div>
        <div className="flex flex-wrap gap-2 md:gap-3 w-full sm:w-auto">
          <Button
            variant="outline"
            className="flex items-center gap-2 text-xs md:text-sm flex-1 sm:flex-auto justify-center"
            onClick={() => router.push("/content/calendar/slot")}
          >
            <CalendarRange className="w-3 h-3 md:w-4 md:h-4" />
            <span className="hidden xs:inline">Posting Slot</span>
            <span className="xs:hidden">Posting Slot</span>
          </Button>
          <Button
            onClick={() => router.push("/content/editor")}
            className="flex items-center gap-2 text-xs md:text-sm flex-1 sm:flex-auto justify-center"
          >
            <Twitter className="w-3 h-3 md:w-4 md:h-4" />
            <span className="hidden xs:inline">New Tweet</span>
            <span className="xs:hidden">Tweet</span>
          </Button>
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
        {quickActions.map((action) => (
          <a href={action.href} key={action.title}>
            <Card className="transition-all duration-200 hover:scale-[1.02] border-[0.5px]">
              <CardContent className="p-4 md:p-6">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-base md:text-lg font-semibold text-zinc-900 dark:text-zinc-50 mb-1">
                      {action.title}
                    </h3>
                    <p className="text-xs md:text-sm text-zinc-500 dark:text-zinc-400">
                      {action.description}
                    </p>
                  </div>
                  <action.icon
                    className={`w-6 h-6 md:w-8 md:h-8 ${action.color}`}
                  />
                </div>
              </CardContent>
            </Card>
          </a>
        ))}
      </div>

      {/* Content Management & Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-[0.5px]">
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="flex items-center gap-2 text-zinc-900 dark:text-zinc-50 text-base md:text-lg">
              <Plus className="w-4 h-4 md:w-5 md:h-5 text-zinc-500" />
              Content Library
            </CardTitle>
            <CardDescription className="text-xs md:text-sm">
              Generate ideas, refine content, and build your creative arsenal
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 md:p-6 pt-0 md:pt-0">
            <div className="space-y-3">
              {/* Idea Generator */}
              <div
                className="flex items-center justify-between p-3 md:p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
                onClick={() => router.push("/content/composer")}
              >
                <div className="flex items-center gap-2 md:gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-400 to-pink-400 flex items-center justify-center">
                    <Plus className="w-3 h-3 md:w-4 md:h-4 text-foreground" />
                  </div>
                  <div>
                    <p className="text-xs md:text-sm font-medium text-zinc-900 dark:text-zinc-50">
                      AI Idea Generator
                    </p>
                    <p className="text-xs text-zinc-500">
                      Get fresh content ideas for any topic
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" className="text-xs">
                  Generate
                </Button>
              </div>

              {/* Template Library */}
              <div
                className="flex items-center justify-between p-3 md:p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
                onClick={() => router.push("/content/library")}
              >
                <div className="flex items-center gap-2 md:gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-green-400 to-emerald-400 flex items-center justify-center">
                    <Menu className="w-3 h-3 md:w-4 md:h-4 text-foreground" />
                  </div>
                  <div>
                    <p className="text-xs md:text-sm font-medium text-zinc-900 dark:text-zinc-50">
                      Template Library
                    </p>
                    <p className="text-xs text-zinc-500">
                      Browse proven content formats
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" className="text-xs">
                  Browse
                </Button>
              </div>

              {/* Video Templates */}
              <div
                className="flex items-center justify-between p-3 md:p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
                onClick={() => router.push("/content/template")}
              >
                <div className="flex items-center gap-2 md:gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-400 to-cyan-400 flex items-center justify-center">
                    <Signature className="w-3 h-3 md:w-4 md:h-4 text-foreground" />
                  </div>
                  <div>
                    <p className="text-xs md:text-sm font-medium text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                      Viral Video Templates
                      <span className="text-green-500 dark:text-green-400 text-[10px] px-2 py-0.5 rounded-full bg-green-100/50 dark:bg-green-900/50 font-semibold">
                        New
                      </span>
                    </p>
                    <p className="text-xs text-zinc-500">
                      Browse trending templates
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" className="text-xs">
                  Browse
                </Button>
              </div>

              {/* Video Editor */}
              <div className="flex items-center justify-between p-3 md:p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer">
                <div className="flex items-center gap-2 md:gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-400 to-cyan-400 flex items-center justify-center">
                    <Signature className="w-3 h-3 md:w-4 md:h-4 text-foreground" />
                  </div>
                  <div>
                    <p className="text-xs md:text-sm font-medium text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                      Video Editor
                      <span className="text-blue-500 dark:text-blue-400 text-[10px] px-2 py-0.5 rounded-full bg-blue-100/50 dark:bg-blue-900/50 font-semibold">
                        Coming Soon
                      </span>
                    </p>
                    <p className="text-xs text-zinc-500">
                      Edit, Caption and Publish your Video for various Platforms
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" className="text-xs">
                  Refine
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Analytics Overview */}
        <Card className="border-[0.5px]">
          <CardHeader className="p-6 md:p-8">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-blue-500/10 rounded-xl">
                <Twitter className="w-6 h-6 text-blue-500" />
              </div>
              <div className="flex justify-between items-start w-full">
                <div>
                  <CardTitle className="text-xl md:text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                    Twitter Analytics
                  </CardTitle>
                  <CardDescription className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                    Performance insights
                  </CardDescription>
                </div>
                <span className="text-red-500 dark:text-red-400 text-[10px] px-2 py-0.5 rounded-full bg-red-100/50 dark:bg-red-900/50 font-semibold">
                  Coming Soon
                </span>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-6 md:p-8 pt-0">
            <div className="grid grid-cols-2 gap-8">
              {/* Impressions */}
              <div className="text-center">
                <p className="text-3xl md:text-4xl font-black text-zinc-900 dark:text-zinc-50 mb-2">
                  0K
                </p>
                <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  Impressions
                </p>
              </div>

              {/* Engagement */}
              <div className="text-center">
                <p className="text-3xl md:text-4xl font-black text-green-600 dark:text-green-400 mb-2">
                  0%
                </p>
                <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  Engagement
                </p>
              </div>

              {/* New Followers */}
              <div className="text-center">
                <p className="text-3xl md:text-4xl font-black text-blue-600 dark:text-blue-400 mb-2">
                  +0
                </p>
                <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  New Followers
                </p>
              </div>

              {/* Link Clicks */}
              <div className="text-center">
                <p className="text-3xl md:text-4xl font-black text-purple-600 dark:text-purple-400 mb-2">
                  0
                </p>
                <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                  Link Clicks
                </p>
              </div>
            </div>
          </CardContent>

          <CardFooter className="p-6 md:p-8 pt-0">
            <Button
              variant="outline"
              className="w-full font-semibold"
              onClick={() => router.push("/content/analytics")}
            >
              <TrendingUp className="w-4 h-4 mr-2" />
              View Full Analytics
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Divider and Activity Calendar Section */}
      <div className="border-t border-neutral-200 dark:border-border my-8" />
      <Card className="rounded-2xl shadow-xl overflow-hidden border border-neutral-200 dark:border-border bg-white dark:bg-background">
        <CardHeader className="p-6 bg-gradient-to-r from-orange-100/40 to-orange-200/10 dark:from-orange-400/20 dark:to-orange-600/10">
          <CardTitle className="text-xl font-bold flex items-center gap-2 text-zinc-900 dark:text-orange-400">
            <Calendar className="h-6 w-6 text-orange-400" />
            Your Activity Calendar
          </CardTitle>
          <CardDescription className="mt-1 text-zinc-500 dark:text-muted-foreground">
            Track your posts, drafts, and streaks. Stay consistent and celebrate
            your progress!
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {/* Optionally, you could show a mini version or a summary here, or just the button */}
          {/* <ActivityPage /> */}
        </CardContent>
        <CardFooter className="flex justify-end bg-gradient-to-r from-orange-100/10 to-orange-200/10 dark:from-orange-400/10 dark:to-orange-600/10">
          <Link href="/content/activity" passHref>
            <Button
              variant="outline"
              className="group relative overflow-hidden border-orange-400 text-orange-400 hover:bg-orange-500 hover:text-foreground transition-all duration-300 rounded-full px-6 py-2 shadow-lg flex items-center gap-2"
            >
              <span className="absolute left-0 top-0 w-full h-full bg-gradient-to-r from-orange-400 via-orange-500 to-orange-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-0" />
              <Calendar className="h-5 w-5 z-10" />
              <span className="z-10 font-semibold">View Full Activity</span>
            </Button>
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
