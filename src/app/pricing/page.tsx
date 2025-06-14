"use client";

import { useState } from "react";
import {
  Check,
  X,
  Zap,
  Users,
  BarChart3,
  Calendar,
  Share2,
  Target,
  Edit3,
  Image,
  Hash,
  Video,
  BarChart2,
  MessageCircle,
  Repeat2,
  Plug,
  Send,
  Quote,
  Link,
  User,
} from "lucide-react";
import { cn } from "@/utils/ts-merge";
import Header from "@/components/shared/Header";

interface PricingTier {
  name: string;
  price: string;
  period: string;
  buttonText: string;
  buttonStyle: "primary" | "secondary";
  yearlyDiscount?: boolean;
  features: {
    category: string;
    items: Array<{
      name: string;
      icon: React.ComponentType<any>;
      value: string | number | boolean;
    }>;
  }[];
}

const PricingPage = () => {
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly">(
    "monthly"
  );

  const pricingTiers: PricingTier[] = [
    {
      name: "Free",
      price: "Free",
      period: "",
      buttonText: "Get Started",
      buttonStyle: "secondary",
      features: [
        {
          category: "Core Features",
          items: [
            { name: "Drafts", icon: Edit3, value: 5 },
            { name: "Publishing", icon: Send, value: "15 posts/month" },
            { name: "Scheduling", icon: Calendar, value: false },
            { name: "Calendar", icon: Calendar, value: false },
            // { name: "Connected accounts", icon: Link, value: "1 account" },
          ],
        },
        {
          category: "Platforms",
          items: [
            { name: "X/Twitter", icon: Share2, value: true },
            // { name: "Mastodon", icon: Share2, value: true },
          ],
        },
        {
          category: "Collaboration",
          items: [
            {
              name: "Share & Comment Drafts",
              icon: MessageCircle,
              value: true,
            },
            { name: "Teams", icon: Users, value: false },
            { name: "Total Members", icon: User, value: false },
            { name: "Set Members Permissions", icon: Users, value: false },
          ],
        },
        {
          category: "Analytics",
          items: [
            { name: "Detailed Metrics", icon: BarChart3, value: false },
            { name: "Profile Conversion Rate", icon: Target, value: false },
            { name: "Tweeting Streaks", icon: Zap, value: false },
            { name: "Download as CSV", icon: BarChart2, value: false },
          ],
        },
        {
          category: "Harmonia AI",
          items: [
            { name: "Rewrite & Improve", icon: Edit3, value: false },
            { name: "Personalized Ideas", icon: Target, value: false },
          ],
        },
        {
          category: "Integrations",
          items: [
            { name: "API", icon: Plug, value: true },
            { name: "Zapier", icon: Plug, value: false },
          ],
        },
        {
          category: "Editing",
          items: [
            { name: "High Fidelity Editor", icon: Edit3, value: true },
            { name: "High Quality Images", icon: Image, value: false },
            { name: "Auto-numbering", icon: Hash, value: false },
            { name: "Long Form Posts", icon: Edit3, value: false },
            { name: "Tagging & Filtering", icon: Hash, value: false },
            { name: "Writing Prompts", icon: Edit3, value: false },
            { name: "Upload Videos", icon: Video, value: false },
            { name: "Polls", icon: BarChart2, value: false },
          ],
        },
        {
          category: "Engagement",
          items: [
            { name: "Reply to tweets", icon: MessageCircle, value: false },
            { name: "Schedule Retweets", icon: Repeat2, value: false },
            { name: "Automatic Plug", icon: Plug, value: false },
            { name: "Auto-DMs & Giveaways", icon: Send, value: false },
            { name: "Thread Finisher Quote", icon: Quote, value: false },
            { name: "X Communities", icon: Users, value: false },
            // {
            //   name: "LinkedIn First Comment",
            //   icon: MessageCircle,
            //   value: false,
            // },
          ],
        },
      ],
    },
    {
      name: "Creator",
      price: billingPeriod === "monthly" ? "$10" : "$7",
      period: "/m",
      buttonText: "Try for free",
      buttonStyle: "primary",
      yearlyDiscount: billingPeriod === "yearly",
      features: [
        {
          category: "Core Features",
          items: [
            { name: "Drafts", icon: Edit3, value: "Unlimited" },
            { name: "Publishing", icon: Send, value: "Unlimited" },
            { name: "Scheduling", icon: Calendar, value: true },
            { name: "Calendar", icon: Calendar, value: true },
            // { name: "Connected accounts", icon: Link, value: "20 accounts" },
          ],
        },
        {
          category: "Platforms",
          items: [
            { name: "X/Twitter", icon: Share2, value: true },
            // { name: "Mastodon", icon: Share2, value: true },
          ],
        },
        {
          category: "Collaboration",
          items: [
            {
              name: "Share & Comment Drafts",
              icon: MessageCircle,
              value: true,
            },
            { name: "Teams", icon: Users, value: false },
            { name: "Total Members", icon: User, value: false },
            { name: "Set Members Permissions", icon: Users, value: false },
          ],
        },
        {
          category: "Analytics",
          items: [
            { name: "Detailed Metrics", icon: BarChart3, value: true },
            { name: "Profile Conversion Rate", icon: Target, value: true },
            { name: "Tweeting Streaks", icon: Zap, value: true },
            { name: "Download as CSV", icon: BarChart2, value: true },
          ],
        },
        {
          category: "Harmonia AI",
          items: [
            { name: "Rewrite & Improve", icon: Edit3, value: "Unlimited *" },
            { name: "Personalized Ideas", icon: Target, value: true },
          ],
        },
        {
          category: "Integrations",
          items: [
            { name: "API", icon: Plug, value: true },
            { name: "Zapier", icon: Plug, value: true },
          ],
        },
        {
          category: "Editing",
          items: [
            { name: "High Fidelity Editor", icon: Edit3, value: true },
            { name: "High Quality Images", icon: Image, value: true },
            { name: "Auto-numbering", icon: Hash, value: true },
            { name: "Long Form Posts", icon: Edit3, value: true },
            { name: "Tagging & Filtering", icon: Hash, value: true },
            { name: "Writing Prompts", icon: Edit3, value: true },
            { name: "Upload Videos", icon: Video, value: true },
            { name: "Polls", icon: BarChart2, value: true },
          ],
        },
        {
          category: "Engagement",
          items: [
            { name: "Reply to tweets", icon: MessageCircle, value: true },
            { name: "Schedule Retweets", icon: Repeat2, value: true },
            { name: "Automatic Plug", icon: Plug, value: true },
            { name: "Auto-DMs & Giveaways", icon: Send, value: true },
            { name: "Thread Finisher Quote", icon: Quote, value: true },
            { name: "X Communities", icon: Users, value: true },
            // {
            //   name: "LinkedIn First Comment",
            //   icon: MessageCircle,
            //   value: true,
            // },
          ],
        },
      ],
    },
    {
      name: "Team",
      price: billingPeriod === "monthly" ? "$25" : "$20",
      period: "/m",
      buttonText: "Try for free",
      buttonStyle: "primary",
      yearlyDiscount: billingPeriod === "yearly",
      features: [
        {
          category: "Core Features",
          items: [
            { name: "Drafts", icon: Edit3, value: "Unlimited" },
            { name: "Publishing", icon: Send, value: "Unlimited" },
            { name: "Scheduling", icon: Calendar, value: true },
            { name: "Calendar", icon: Calendar, value: true },
            // { name: "Connected accounts", icon: Link, value: "20 accounts" },
          ],
        },
        {
          category: "Platforms",
          items: [
            { name: "X/Twitter", icon: Share2, value: true },
            // { name: "Mastodon", icon: Share2, value: true },
          ],
        },
        {
          category: "Collaboration",
          items: [
            {
              name: "Share & Comment Drafts",
              icon: MessageCircle,
              value: true,
            },
            { name: "Teams", icon: Users, value: 2 },
            { name: "Total Members", icon: User, value: "Unlimited" },
            { name: "Set Members Permissions", icon: Users, value: true },
          ],
        },
        {
          category: "Analytics",
          items: [
            { name: "Detailed Metrics", icon: BarChart3, value: true },
            { name: "Profile Conversion Rate", icon: Target, value: true },
            { name: "Tweeting Streaks", icon: Zap, value: true },
            { name: "Download as CSV", icon: BarChart2, value: true },
          ],
        },
        {
          category: "Harmonia AI",
          items: [
            { name: "Rewrite & Improve", icon: Edit3, value: "Unlimited *" },
            { name: "Personalized Ideas", icon: Target, value: true },
          ],
        },
        {
          category: "Integrations",
          items: [
            { name: "API", icon: Plug, value: true },
            { name: "Zapier", icon: Plug, value: true },
          ],
        },
        {
          category: "Editing",
          items: [
            { name: "High Fidelity Editor", icon: Edit3, value: true },
            { name: "High Quality Images", icon: Image, value: true },
            { name: "Auto-numbering", icon: Hash, value: true },
            { name: "Long Form Posts", icon: Edit3, value: true },
            { name: "Tagging & Filtering", icon: Hash, value: true },
            { name: "Writing Prompts", icon: Edit3, value: true },
            { name: "Upload Videos", icon: Video, value: true },
            { name: "Polls", icon: BarChart2, value: true },
          ],
        },
        {
          category: "Engagement",
          items: [
            { name: "Reply to tweets", icon: MessageCircle, value: true },
            { name: "Schedule Retweets", icon: Repeat2, value: true },
            { name: "Automatic Plug", icon: Plug, value: true },
            { name: "Auto-DMs & Giveaways", icon: Send, value: true },
            { name: "Thread Finisher Quote", icon: Quote, value: true },
            { name: "X Communities", icon: Users, value: true },
            // {
            //   name: "LinkedIn First Comment",
            //   icon: MessageCircle,
            //   value: true,
            // },
          ],
        },
      ],
    },
    {
      name: "Agency",
      price: billingPeriod === "monthly" ? "$70" : "$50",
      period: "/m",
      buttonText: "Try for free",
      buttonStyle: "primary",
      yearlyDiscount: billingPeriod === "yearly",
      features: [
        {
          category: "Core Features",
          items: [
            { name: "Drafts", icon: Edit3, value: "Unlimited" },
            { name: "Publishing", icon: Send, value: "Unlimited" },
            { name: "Scheduling", icon: Calendar, value: true },
            { name: "Calendar", icon: Calendar, value: true },
            // { name: "Connected accounts", icon: Link, value: "50 accounts" },
          ],
        },
        {
          category: "Platforms",
          items: [
            { name: "X/Twitter", icon: Share2, value: true },
            // { name: "Mastodon", icon: Share2, value: true },
          ],
        },
        {
          category: "Collaboration",
          items: [
            {
              name: "Share & Comment Drafts",
              icon: MessageCircle,
              value: true,
            },
            { name: "Teams", icon: Users, value: 50 },
            { name: "Total Members", icon: User, value: "Unlimited" },
            { name: "Set Members Permissions", icon: Users, value: true },
          ],
        },
        {
          category: "Analytics",
          items: [
            { name: "Detailed Metrics", icon: BarChart3, value: true },
            { name: "Profile Conversion Rate", icon: Target, value: true },
            { name: "Tweeting Streaks", icon: Zap, value: true },
            { name: "Download as CSV", icon: BarChart2, value: true },
          ],
        },
        {
          category: "Harmonia AI",
          items: [
            { name: "Rewrite & Improve", icon: Edit3, value: "Unlimited *" },
            { name: "Personalized Ideas", icon: Target, value: true },
          ],
        },
        {
          category: "Integrations",
          items: [
            { name: "API", icon: Plug, value: true },
            { name: "Zapier", icon: Plug, value: true },
          ],
        },
        {
          category: "Editing",
          items: [
            { name: "High Fidelity Editor", icon: Edit3, value: true },
            { name: "High Quality Images", icon: Image, value: true },
            { name: "Auto-numbering", icon: Hash, value: true },
            { name: "Long Form Posts", icon: Edit3, value: true },
            { name: "Tagging & Filtering", icon: Hash, value: true },
            { name: "Writing Prompts", icon: Edit3, value: true },
            { name: "Upload Videos", icon: Video, value: true },
            { name: "Polls", icon: BarChart2, value: true },
          ],
        },
        {
          category: "Engagement",
          items: [
            { name: "Reply to tweets", icon: MessageCircle, value: true },
            { name: "Schedule Retweets", icon: Repeat2, value: true },
            { name: "Automatic Plug", icon: Plug, value: true },
            { name: "Auto-DMs & Giveaways", icon: Send, value: true },
            { name: "Thread Finisher Quote", icon: Quote, value: true },
            { name: "X Communities", icon: Users, value: true },
            // {
            //   name: "LinkedIn First Comment",
            //   icon: MessageCircle,
            //   value: true,
            // },
          ],
        },
      ],
    },
  ];

  const renderFeatureValue = (value: string | number | boolean) => {
    if (typeof value === "boolean") {
      return value ? (
        <Check className="h-4 w-4 text-blue-400" />
      ) : (
        <X className="h-4 w-4 text-neutral-600" />
      );
    }
    return <span className="text-neutral-300 text-sm">{value}</span>;
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <Header />

      {/* Main Content */}
      <main className="container mx-auto px-4 py-12">
        {/* Title */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Pricing</h1>
        </div>

        {/* Billing Toggle */}
        <div className="flex justify-center mb-12">
          <div className="flex items-center bg-neutral-900 rounded-full p-1 border border-neutral-800">
            <button
              onClick={() => setBillingPeriod("monthly")}
              className={cn(
                "px-4 py-2 rounded-full text-sm font-medium transition-all",
                billingPeriod === "monthly"
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:text-white"
              )}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingPeriod("yearly")}
              className={cn(
                "px-4 py-2 rounded-full text-sm font-medium transition-all",
                billingPeriod === "yearly"
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:text-white"
              )}
            >
              Yearly
            </button>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {pricingTiers.map((tier, index) => (
            <div
              key={tier.name}
              className="relative border border-neutral-800 rounded-xl bg-neutral-900/50 p-6 hover:border-neutral-700 transition-colors"
            >
              {/* Header */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-neutral-400 mb-2">
                  {tier.name}
                </h3>
                <div className="flex items-baseline mb-4">
                  <span className="text-3xl font-bold">{tier.price}</span>
                  {tier.period && (
                    <span className="text-neutral-400 ml-1">{tier.period}</span>
                  )}
                </div>

                {tier.yearlyDiscount && (
                  <div className="flex items-center text-sm text-blue-400 mb-4">
                    <span className="inline-block w-2 h-2 bg-blue-400 rounded-full mr-2"></span>
                    Save with yearly billing
                  </div>
                )}

                <button
                  className={cn(
                    "w-full rounded-full px-4 py-2.5 text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black",
                    tier.buttonStyle === "primary"
                      ? "bg-blue-500 text-white hover:bg-blue-600"
                      : "border border-neutral-700 bg-black text-neutral-300 hover:bg-neutral-900"
                  )}
                >
                  {tier.buttonText}
                </button>
              </div>

              {/* Feature Categories - show first few for mobile, all for desktop */}
              <div className="space-y-6">
                {tier.features.slice(0, 2).map((category) => (
                  <div key={category.category}>
                    <h4 className="text-sm font-medium text-neutral-200 mb-3">
                      {category.category}
                    </h4>
                    <div className="space-y-2">
                      {category.items.map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between"
                        >
                          <div className="flex items-center space-x-2">
                            <item.icon className="h-4 w-4 text-neutral-500" />
                            <span className="text-sm text-neutral-300">
                              {item.name}
                            </span>
                          </div>
                          {renderFeatureValue(item.value)}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Full Feature Comparison Table - Desktop Only */}
        <div className="hidden lg:block">
          <div className="border border-neutral-800 rounded-xl bg-neutral-900/30 overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-5 border-b border-neutral-800 bg-neutral-900/50">
              <div className="p-4"></div>
              {pricingTiers.map((tier) => (
                <div key={tier.name} className="p-4 text-center">
                  <h3 className="font-semibold text-neutral-200">
                    {tier.name}
                  </h3>
                </div>
              ))}
            </div>

            {/* Feature Rows */}
            {pricingTiers[0].features.map((category) => (
              <div key={category.category}>
                {/* Category Header */}
                <div className="grid grid-cols-5 border-b border-neutral-800 bg-neutral-900/70">
                  <div className="p-4 col-span-5">
                    <h4 className="font-medium text-neutral-200">
                      {category.category}
                    </h4>
                    {category.category === "Platforms" && (
                      <p className="text-sm text-neutral-400 mt-1">
                        Post to more platforms easily to expand your audience.
                      </p>
                    )}
                    {category.category === "Collaboration" && (
                      <p className="text-sm text-neutral-400 mt-1">
                        Write, get feedback, and publish together with your team
                        or clients.
                      </p>
                    )}
                    {category.category === "Analytics" && (
                      <p className="text-sm text-neutral-400 mt-1">
                        Get detailed insights and track your growth.
                      </p>
                    )}
                    {category.category === "Harmonia AI" && (
                      <p className="text-sm text-neutral-400 mt-1">
                        Level up your content with our specialized AI.
                      </p>
                    )}
                    {category.category === "Integrations" && (
                      <p className="text-sm text-neutral-400 mt-1">
                        Connect Harmonia to your favorite tools and automate
                        your workflows.
                      </p>
                    )}
                    {category.category === "Editing" && (
                      <p className="text-sm text-neutral-400 mt-1">
                        Powerful editing tools to make your content stand out.
                      </p>
                    )}
                    {category.category === "Engagement" && (
                      <p className="text-sm text-neutral-400 mt-1">
                        Automate your engagement and start growing faster.
                      </p>
                    )}
                  </div>
                </div>

                {/* Feature Items */}
                {category.items.map((item, itemIndex) => (
                  <div
                    key={item.name}
                    className={cn(
                      "grid grid-cols-5 border-b border-neutral-800/50",
                      itemIndex % 2 === 0
                        ? "bg-neutral-900/20"
                        : "bg-transparent"
                    )}
                  >
                    <div className="p-4 flex items-center space-x-2">
                      <item.icon className="h-4 w-4 text-neutral-500" />
                      <span className="text-sm text-neutral-300">
                        {item.name}
                      </span>
                    </div>
                    {pricingTiers.map((tier) => {
                      const featureValue = tier.features
                        .find((cat) => cat.category === category.category)
                        ?.items.find((f) => f.name === item.name)?.value;

                      return (
                        <div
                          key={tier.name}
                          className="p-4 flex items-center justify-center"
                        >
                          {renderFeatureValue(featureValue || false)}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Additional Info */}
        <div className="mt-12 text-center">
          <p className="text-sm text-neutral-400">
            * Subject to fair usage policy. All plans include unlimited basic
            features.
          </p>
        </div>
      </main>
    </div>
  );
};

export default PricingPage;
