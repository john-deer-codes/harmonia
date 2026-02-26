"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronDown,
  MessageCircle,
  Search,
  PlayCircle,
  BookOpen,
  Lightbulb,
  Coins,
} from "lucide-react";

interface FAQItem {
  question: string;
  answer: string;
  category: string;
}

const faqs: FAQItem[] = [
  // Auction Slots
  {
    question: "How do I create an auction slot?",
    answer: `To create an auction slot:
1. Navigate to the Auction Dashboard
2. Click "Create New Slot"
3. Set your slot parameters:
   - Duration (1-30 days)
   - Starting price
   - Reserve price (optional)
   - Automatic extension settings
4. Add media assets and description
5. Review and publish

Pro tip: Consider setting a reserve price to ensure minimum profitable returns.`,
    category: "Auction Slots",
  },
  {
    question: "What are the best practices for auction slot timing?",
    answer: `For optimal auction performance:
- 7-day auctions typically perform best
- Launch during peak hours (10 AM - 2 PM UTC)
- Enable automatic extension to prevent last-second sniping
- Consider your target audience's timezone
- Avoid holiday periods unless specifically targeted
- Set reminders for auction end monitoring`,
    category: "Auction Slots",
  },
  {
    question: "How do auction slot extensions work?",
    answer: `Auction extensions help prevent last-minute sniping:
1. When enabled, if a bid is placed in the last 5 minutes
2. The auction automatically extends by 5 minutes
3. This continues until no bids are placed in the extension period
4. Maximum of 10 extensions per auction

This ensures fair competition and maximum value realization.`,
    category: "Auction Slots",
  },
  // Campaigns
  {
    question: "How do I create a new campaign?",
    answer: `Creating a campaign is simple:
1. Go to Campaign Manager
2. Select "New Campaign"
3. Choose campaign type:
   - Fixed Price Sale
   - Dutch Auction
   - Limited Edition Release
4. Set campaign parameters:
   - Duration
   - Pricing strategy
   - Target audience
   - Marketing materials
5. Configure distribution channels
6. Set up tracking metrics
7. Launch and monitor

Remember to use our analytics dashboard to track performance.`,
    category: "Campaigns",
  },
  {
    question: "What are the different campaign types available?",
    answer: `Harmonia Suite supports multiple campaign types:

1. Fixed Price Sale
   - Set a fixed price for items
   - Best for established creators

2. Dutch Auction
   - Starts high, price decreases over time
   - Great for finding market value

3. Limited Edition Release
   - Fixed quantity, time-limited
   - Creates scarcity and urgency

4. Progressive Release
   - Staged release with increasing prices
   - Rewards early supporters

Choose based on your goals and audience type.`,
    category: "Campaigns",
  },
  {
    question: "How do I optimize my campaign performance?",
    answer: `Key optimization strategies:

1. Pre-launch:
   - Build anticipation with teasers
   - Engage community on social media
   - Set up email notifications

2. During campaign:
   - Monitor real-time analytics
   - Adjust pricing if needed
   - Engage with active participants

3. Post-campaign:
   - Analyze performance metrics
   - Gather community feedback
   - Plan follow-up engagement

Use our Analytics Dashboard for detailed insights.`,
    category: "Campaigns",
  },
  // Content Sharing
  {
    question: "How do I share content with my audience?",
    answer: `Content sharing options:

1. Direct Platform Share:
   - Use the Share button on any content
   - Choose distribution channels
   - Set visibility (Public/Private/Limited)

2. Social Media Integration:
   - Connect your social accounts
   - Auto-post to multiple platforms
   - Schedule posts in advance

3. Community Features:
   - Create collection showcases
   - Host virtual events
   - Use the community feed

Pro tip: Use our scheduling tool to maintain consistent posting.`,
    category: "Content Sharing",
  },
  {
    question: "What are the best practices for content distribution?",
    answer: `Effective content distribution strategies:

1. Content Preparation:
   - High-quality images/videos
   - Compelling descriptions
   - Proper tagging and categorization

2. Timing:
   - Post during peak engagement hours
   - Use our analytics to find your best times
   - Schedule content in advance

3. Cross-Platform Strategy:
   - Adapt content for each platform
   - Maintain consistent branding
   - Track performance across channels

4. Engagement:
   - Respond to comments promptly
   - Create interactive content
   - Build community discussions`,
    category: "Content Sharing",
  },
  {
    question: "How do I track my content's performance?",
    answer: `Use our comprehensive analytics:

1. Dashboard Metrics:
   - Views and engagement
   - Sharing statistics
   - Audience demographics
   - Revenue tracking

2. Performance Insights:
   - Best performing content
   - Peak engagement times
   - Audience behavior
   - ROI analysis

3. Custom Reports:
   - Create custom metrics
   - Schedule automated reports
   - Export data for analysis

Access these in the Analytics section.`,
    category: "Content Sharing",
  },
];

const FAQAccordion = ({
  item,
  isOpen,
  onToggle,
}: {
  item: FAQItem;
  isOpen: boolean;
  onToggle: () => void;
}) => {
  return (
    <div className="border-b border-border">
      <button
        className="flex w-full items-center justify-between py-4 text-left"
        onClick={onToggle}
      >
        <span className="text-sm font-medium text-foreground">{item.question}</span>
        <ChevronDown
          className={`h-5 w-5 text-muted-foreground transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>
      <motion.div
        initial={false}
        animate={{ height: isOpen ? "auto" : 0 }}
        transition={{ duration: 0.3 }}
        className="overflow-hidden"
      >
        <div className="whitespace-pre-line pb-4 text-sm text-muted-foreground">
          {item.answer}
        </div>
      </motion.div>
    </div>
  );
};

const QuickStartCard = ({
  title,
  description,
  icon: Icon,
  link,
}: {
  title: string;
  description: string;
  icon: any;
  link: string;
}) => (
  <a
    href={link}
    className="group flex flex-col rounded-xl border border-border bg-card p-6 transition-all hover:border-blue-500/50 hover:bg-accent/50"
  >
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/10 text-blue-500 group-hover:bg-blue-500/20">
      <Icon className="h-6 w-6" />
    </div>
    <h3 className="mb-2 text-lg font-semibold text-foreground">{title}</h3>
    <p className="text-sm text-muted-foreground">{description}</p>
  </a>
);

export default function SupportPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [openItems, setOpenItems] = useState<number[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const categories = ["All", ...new Set(faqs.map((faq) => faq.category))];

  const filteredFaqs = faqs.filter((faq) => {
    const matchesSearch = faq.question
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === "All" || faq.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const toggleItem = (index: number) => {
    setOpenItems((current) =>
      current.includes(index)
        ? current.filter((i) => i !== index)
        : [...current, index]
    );
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-b from-blue-600/20 to-transparent pb-16 pt-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              Help Center
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              Get started with Harmonia Suite's features and learn how to make
              the most of auctions, campaigns, and content sharing.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Start Guides */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <QuickStartCard
            title="Video Tutorials"
            description="Watch step-by-step guides on creating auctions, campaigns, and more"
            icon={PlayCircle}
            link="/tutorials"
          />
          <QuickStartCard
            title="Documentation"
            description="Detailed guides and API references for developers"
            icon={BookOpen}
            link="/docs"
          />
          <QuickStartCard
            title="Best Practices"
            description="Learn from successful creators and optimize your strategy"
            icon={Lightbulb}
            link="/best-practices"
          />
          <QuickStartCard
            title="Pricing Guide"
            description="Understand fees, rewards, and monetization options"
            icon={Coins}
            link="/pricing"
          />
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Search Bar */}
        <div className="relative mb-8">
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search FAQ..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-full border border-border bg-card py-3 pl-10 pr-4 text-foreground placeholder-neutral-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Category Tabs */}
        <div className="mb-8 flex flex-wrap gap-2">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                selectedCategory === category
                  ? "bg-blue-500 text-white"
                  : "bg-card text-muted-foreground hover:bg-accent"
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* FAQ List */}
        <div className="rounded-xl border border-border bg-card p-6">
          {filteredFaqs.map((faq, index) => (
            <FAQAccordion
              key={index}
              item={faq}
              isOpen={openItems.includes(index)}
              onToggle={() => toggleItem(index)}
            />
          ))}
        </div>

        {/* Contact Support Section */}
        <div className="mt-12 rounded-xl border border-border bg-gradient-to-br from-blue-500/10 to-purple-500/10 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-500">
            <MessageCircle className="h-6 w-6 text-foreground" />
          </div>
          <h2 className="mt-4 text-2xl font-semibold text-foreground">
            Need more help?
          </h2>
          <p className="mt-2 text-muted-foreground">
            Our support team is available 24/7 to assist you with any questions
          </p>
          <button className="mt-6 inline-flex items-center justify-center rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background">
            Contact Support
          </button>
        </div>
      </div>
    </div>
  );
}
