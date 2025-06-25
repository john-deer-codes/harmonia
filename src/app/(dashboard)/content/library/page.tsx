"use client";

import { useState } from "react";
import { Edit3, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/utils/ts-merge";
import { useUserAccount } from "@/components/editor/context/account";

import { draftStorage } from "@/utils/localStorage";
import { draftSync } from "@/lib/sync/draftSync";
import { Content } from "@/types/drafts";
import { nanoid } from "nanoid";
import toast from "react-hot-toast";
import { useEffect } from "react";

interface TweetTemplate {
  id: string;
  title: string;
  content: string[];
  tags: string[];
  category: string;
}

// Sample tweet templates data
const tweetTemplates: TweetTemplate[] = [
  {
    id: "1",
    title: "Product Launch Announcement",
    content: [
      "🚀 Excited to announce the launch of our new product! After months of hard work, we're finally ready to share this with the world. What do you think? #ProductLaunch #Innovation",
    ],
    tags: ["product", "launch", "business"],
    category: "Business",
  },
  {
    id: "2",
    title: "Daily Motivation Thread",
    content: [
      "🧵 Thread: 5 habits that changed my life completely (1/6)\n\n1. Morning routine\n2. Reading daily\n3. Exercise\n4. Gratitude practice\n5. Consistent sleep schedule\n\nLet me break each one down... 👇",
      "2nd Tweet in the thread ",
    ],
    tags: ["motivation", "habits", "selfimprovement"],
    category: "Personal Development",
  },
  {
    id: "3",
    title: "Tech Stack Recommendation",
    content: [
      "Just finished building my latest project with Next.js 14, TypeScript, and Tailwind CSS. The developer experience is incredible! 🔥\n\nWhat's your go-to tech stack for 2024?",
    ],
    tags: ["tech", "development", "nextjs"],
    category: "Technology",
  },
  {
    id: "4",
    title: "Weekend Wisdom",
    content: [
      "Weekend reminder: Your worth isn't measured by your productivity. Sometimes the best thing you can do is rest, recharge, and enjoy the moment. 💙\n\n#WeekendVibes #SelfCare",
    ],
    tags: ["wellness", "mindfulness", "weekend"],
    category: "Lifestyle",
  },
  {
    id: "5",
    title: "Startup Journey Thread",
    content: [
      "🧵 The reality of building a startup (1/8)\n\nEveryone sees the success stories, but here's what really happens behind the scenes...\n\n• 90% rejection\n• Sleepless nights\n• Constant pivoting\n• Imposter syndrome\n\nBut also... 👇",
      "2nd Tweet in the thread ",
    ],
    tags: ["startup", "entrepreneurship", "business"],
    category: "Business",
  },
  {
    id: "6",
    title: "Design Inspiration",
    content: [
      "Beautiful UI doesn't happen by accident. It's the result of:\n\n✨ Attention to details\n🎨 Consistent design systems\n🔍 User-centered thinking\n⚡ Performance optimization\n\nWhat's your design philosophy?",
      "2nd Tweet in the thread ",
    ],
    tags: ["design", "ui", "ux"],
    category: "Design",
  },
  {
    id: "7",
    title: "Productivity Hack",
    content: [
      "The 2-minute rule changed everything for me:\n\nIf it takes less than 2 minutes, do it now.\n\nNo more task buildup. No more mental clutter. Just immediate action.",
    ],
    tags: ["productivity", "tips", "mindset"],
    category: "Personal Development",
  },
  {
    id: "8",
    title: "AI Revolution Thread",
    content: [
      "🧵 How AI is transforming industries (1/12)\n\nWe're witnessing the biggest technological shift since the internet. Here's what's happening in:\n\n• Healthcare\n• Education\n• Finance\n• Entertainment\n• Transportation\n\nLet's dive deep... 👇",
      "2nd Tweet in the thread ",
    ],
    tags: ["ai", "technology", "future"],
    category: "Technology",
  },
  {
    id: "9",
    title: "Coffee Shop Vibes",
    content: [
      "Currently writing code at my favorite coffee shop ☕\n\nThere's something magical about the ambient noise, the aroma of fresh coffee, and the creative energy.\n\nWhere do you do your best work?",
    ],
    tags: ["lifestyle", "work", "coffee"],
    category: "Lifestyle",
  },
  {
    id: "10",
    title: "Customer Success Story",
    content: [
      'Just received this message from a customer:\n\n"Your tool saved me 10 hours this week. I can finally focus on what matters."\n\nThis is why we build. This is why we care. 💙\n\n#CustomerLove #Impact',
    ],
    tags: ["customer", "success", "impact"],
    category: "Business",
  },
  {
    id: "11",
    title: "Learning in Public",
    content: [
      "Day 30 of learning React Native 📱\n\nWhat I've discovered:\n• The learning curve is steep but worth it\n• Community support is incredible\n• Building mobile apps is addictive\n• Documentation matters more than I thought\n\nNext: Publishing my first app!",
    ],
    tags: ["learning", "reactnative", "mobile"],
    category: "Technology",
  },
  {
    id: "12",
    title: "Mental Health Awareness",
    content: [
      "🧵 Let's talk about burnout (1/7)\n\nIt's not just being tired. It's:\n\n• Emotional exhaustion\n• Cynicism toward work\n• Feeling ineffective\n• Physical symptoms\n• Loss of motivation\n\nRecognizing the signs early is crucial... 👇",
      "2nd Tweet in the thread ",
    ],
    tags: ["mentalhealth", "burnout", "wellness"],
    category: "Personal Development",
  },
  {
    id: "13",
    title: "Quick Tip Tuesday",
    content: [
      "🔥 CSS Tip: Use 'clamp()' for responsive typography\n\nfont-size: clamp(1rem, 4vw, 2rem);\n\nThis creates fluid text that scales perfectly between minimum and maximum sizes. No more media queries for font sizes!",
    ],
    tags: ["css", "webdev", "tips"],
    category: "Technology",
  },
  {
    id: "14",
    title: "Travel Memories",
    content: [
      "Missing those sunrise walks on the beach in Bali 🌅\n\nSometimes the best ideas come when you're completely disconnected from work, just walking barefoot on sand, listening to waves.\n\nWhen was the last time you truly unplugged?",
    ],
    tags: ["travel", "mindfulness", "balance"],
    category: "Lifestyle",
  },
  {
    id: "15",
    title: "Sales Strategy Thread",
    content: [
      "🧵 How we increased conversion by 300% (1/10)\n\nIt wasn't about selling harder. It was about:\n\n• Understanding pain points\n• Simplifying our message\n• Building trust first\n• Following up consistently\n• Adding genuine value\n\nHere's the breakdown... 👇",
      "2nd Tweet in the thread ",
    ],
    tags: ["sales", "growth", "strategy"],
    category: "Business",
  },
  {
    id: "16",
    title: "Book Recommendation",
    content: [
      '📚 Just finished "Atomic Habits" by James Clear\n\nKey takeaway: You don\'t rise to the level of your goals, you fall to the level of your systems.\n\nThis book will change how you think about building habits. Highly recommend!',
    ],
    tags: ["books", "habits", "growth"],
    category: "Personal Development",
  },
  {
    id: "17",
    title: "Design Process Insight",
    content: [
      "The best designs are invisible.\n\nUsers shouldn't notice your interface – they should effortlessly accomplish their goals.\n\nGood design removes friction, bad design creates it.\n\nWhat's a piece of invisible design you love?",
    ],
    tags: ["design", "ux", "philosophy"],
    category: "Design",
  },
  {
    id: "18",
    title: "Side Project Update",
    content: [
      "🛠️ Side project update:\n\n✅ MVP built\n✅ 100 beta users\n✅ First paying customer\n❌ Still working nights and weekends\n❌ Burnout is real\n\nLearning: Consistency beats intensity. Small daily progress > weekend sprints.",
    ],
    tags: ["sideproject", "entrepreneurship", "lessons"],
    category: "Business",
  },
  {
    id: "19",
    title: "Remote Work Tips",
    content: [
      "🧵 Remote work lessons after 3 years (1/9)\n\nWorking from home isn't just about flexibility. Here's what I wish I knew from day one:\n\n• Boundaries are everything\n• Over-communicate by default\n• Invest in your setup\n• Schedule social time\n\nLet me explain... 👇",
      "this the second tweet in da thread",
    ],
    tags: ["remote", "work", "productivity"],
    category: "Lifestyle",
  },
  {
    id: "20",
    title: "Gratitude Moment",
    content: [
      "Grateful for:\n\n🙏 Supportive family\n💻 Work I love\n🌱 Opportunities to grow\n🤝 Amazing collaborators\n☕ Morning coffee rituals\n\nWhat are you grateful for today?",
    ],
    tags: ["gratitude", "mindfulness", "positive"],
    category: "Personal Development",
  },
];

const TweetTemplatesPage = () => {
  const router = useRouter();
  const {
    id,
    isLoading,
    socialAccounts,
    currentTeamId,
    getCurrentSocialAccount,
    getCurrentTeam,
    socialAccountTeamMemberships,
  } = useUserAccount();
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
  const [dropdownOpen, setDropdownOpen] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const categories = [
    "all",
    ...Array.from(new Set(tweetTemplates.map((t) => t.category))),
  ];

  const filteredTemplates =
    selectedFilter === "all"
      ? tweetTemplates
      : tweetTemplates.filter((t) => t.category === selectedFilter);

  // Color palette for tags - your pastel colors
  const tagColorPalette: string[] = [
    "#FFB6C1", // Light Pink
    "#ADD8E6", // Light Blue
    "#98FB98", // Pale Green
    "#FFFFE0", // Light Yellow
    "#E6E6FA", // Lavender
    "#FFDAB9", // Peach
    "#D8BFD8", // Thistle
    "#B0E0E6", // Powder Blue
    "#FFDEAD", // Navajo White
    "#FFE4E1", // Misty Rose
  ];

  const getRandomTagColor = () => {
    const color =
      tagColorPalette[Math.floor(Math.random() * tagColorPalette.length)];
    return {
      backgroundColor: `${color}40`,
      color: color,
      borderColor: `${color}80`,
    };
  };

  const createContentFromTemplate = (template: TweetTemplate) => {
    const contentId = nanoid();

    // Get current social account ID
    const currentSocialAccount = getCurrentSocialAccount?.();
    const socialAccountId = currentSocialAccount?.id;

    if (!socialAccountId) {
      throw new Error(
        "No social account available. Please connect a social account first."
      );
    }

    // Convert template to Content format
    const content: Content = {
      id: contentId,
      socialAccountId,
      provider: "twitter",
      posts: template.content.map((text, idx) => ({
        id: `${contentId}-${idx}`,
        content: text.trim(),
        media: { mediaIds: [] },
        position: idx,
      })),
      status: "draft",
      tags: template.tags,
      teamId: currentTeamId || undefined,
      scheduledFor: undefined,
      requiresApproval: false,
      checklist: [],
      slotId: undefined,
      campaignId: undefined,
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    return content;
  };

  const handleUseTemplate = async (template: TweetTemplate) => {
    try {
      setIsSaving(true);
      const content = createContentFromTemplate(template);

      // Debug logging to verify teamId is set correctly
      console.log(
        "Using template with teamId:",
        content.teamId,
        "currentTeamId:",
        currentTeamId
      );

      // Save to local storage and trigger immediate sync
      await draftStorage.saveContent(content, true);
      await draftSync.triggerImmediateSync();

      // Navigate to compose page with the content ID
      router.push(`/content/editor/twitter?content=${content.id}`);
    } catch (error) {
      console.error("Failed to save template:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Failed to save template";
      toast.error(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAsDraft = async (template: TweetTemplate) => {
    try {
      setIsSaving(true);
      const content = createContentFromTemplate(template);

      // Debug logging to verify teamId is set correctly
      console.log(
        "Saving template as draft with teamId:",
        content.teamId,
        "currentTeamId:",
        currentTeamId
      );

      // Save to local storage and trigger immediate sync
      await draftStorage.saveContent(content, true);
      await draftSync.triggerImmediateSync();

      // Close dropdown and show success message
      setDropdownOpen(null);
      toast.success("Template saved as draft");
    } catch (error) {
      console.error("Failed to save template:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Failed to save template";
      toast.error(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  // Get team-aware display info for the preview - using team owner's details when team is selected
  const currentSocialAccount = getCurrentSocialAccount?.();
  const currentTeam = getCurrentTeam?.();

  // Helper to get team owner's social account from socialAccountTeamMemberships
  const getTeamOwnerSocialAccount = () => {
    if (
      !currentTeamId ||
      !socialAccountTeamMemberships ||
      currentTeamId === id
    ) {
      return currentSocialAccount; // Personal team or no team selected
    }

    // Find the team in socialAccountTeamMemberships to get the owner's social account
    for (const membership of socialAccountTeamMemberships) {
      const team = membership.teams.find((t) => t.id === currentTeamId);
      if (team && team.ownerSocialAccount) {
        return team.ownerSocialAccount;
      }
    }

    return currentSocialAccount; // Fallback to current social account
  };

  const teamOwnerSocialAccount = getTeamOwnerSocialAccount();

  // Display logic: Use team owner's social account details when team is selected
  const displayName =
    teamOwnerSocialAccount?.displayName ||
    teamOwnerSocialAccount?.username ||
    "Your Name";
  const handle = teamOwnerSocialAccount?.username
    ? `@${teamOwnerSocialAccount.username}`
    : "@yourhandle";
  const profileImageUrl = teamOwnerSocialAccount?.profileImageUrl;

  // Get verification status from the team owner's social account
  const getVerificationStatus = () => {
    if (!teamOwnerSocialAccount?.metadata?.verified) {
      return { isVerified: false, verifiedType: null };
    }
    return {
      isVerified: true,
      verifiedType:
        teamOwnerSocialAccount.metadata.verifiedType ||
        teamOwnerSocialAccount.metadata.verified_type ||
        "blue",
    };
  };

  const { isVerified, verifiedType } = getVerificationStatus();

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <div className="sticky top-0 z-[20] border-b border-neutral-800 bg-black/80 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent">
                Tweet Templates
              </h1>
              <p className="mt-1 text-neutral-400">
                Ready-to-use templates to boost your Twitter engagement
              </p>
            </div>

            {/* Filter buttons */}
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedFilter(category)}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm font-medium transition-all",
                    selectedFilter === category
                      ? "bg-blue-500 text-white shadow-lg shadow-blue-500/25"
                      : "bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-300"
                  )}
                >
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Templates Masonry Grid */}
      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 xl:px-16">
        <div className="columns-1 gap-6 md:columns-2 lg:columns-3">
          {filteredTemplates.map((template) => (
            <div
              key={template.id}
              className="group relative mb-6 break-inside-avoid rounded-2xl border border-neutral-800 bg-gradient-to-br from-neutral-900 via-neutral-900 to-neutral-800 transition-all duration-300 hover:border-blue-500/50 hover:shadow-xl hover:shadow-blue-500/10"
            >
              <div className="p-6">
                {/* Header */}
                <div className="mb-4 flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-lg">
                      {template.content.length != 1 ? "🧵" : "💭"}
                    </span>
                    <h3 className="font-semibold text-white group-hover:text-blue-400 transition-colors">
                      {template.title}
                    </h3>
                  </div>
                </div>

                {/* Tweet Preview */}
                <div className="mb-6 rounded-xl border border-neutral-700 bg-black/50 p-4">
                  <div className="mb-3 flex items-center gap-3">
                    {profileImageUrl ? (
                      <img
                        src={profileImageUrl}
                        alt={displayName}
                        className="w-8 h-8 rounded-full object-cover flex-shrink-0 ring-2 ring-neutral-700"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-gray-800/50 border-2 border-gray-700 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs text-gray-600">
                          {displayName
                            ? displayName.charAt(0).toUpperCase()
                            : "?"}
                        </span>
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <p className="text-sm font-medium text-white truncate">
                          {isLoading ? "Loading..." : displayName}
                        </p>
                        {isVerified && (
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill={
                              verifiedType === "blue"
                                ? "#1DA1F2"
                                : verifiedType === "business"
                                  ? "#F5B014"
                                  : verifiedType === "government"
                                    ? "#7856FF"
                                    : "#1DA1F2" // Default blue for verified=true without type
                            }
                            stroke="none"
                            className="flex-shrink-0"
                          >
                            <path d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484zm-6.616-3.334l-4.334 6.5c-.145.217-.382.334-.625.334-.143 0-.288-.04-.416-.126l-.115-.094-2.415-2.415c-.293-.293-.293-.768 0-1.06s.768-.294 1.06 0l1.77 1.767 3.825-5.74c.23-.345.696-.436 1.04-.207.346.23.44.696.21 1.04z" />
                          </svg>
                        )}
                      </div>
                      <p className="text-xs text-neutral-400 truncate">
                        {isLoading ? "Loading..." : handle}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-neutral-300 whitespace-pre-line">
                    {template.content[0]}
                  </p>
                </div>

                {/* Footer */}
                <div className="flex items-start justify-between relative z-[1]">
                  {/* Tags */}
                  <div className="flex flex-wrap gap-1 pr-4">
                    {template.tags.slice(0, 3).map((tag, index) => {
                      const styles = getRandomTagColor();
                      return (
                        <span
                          key={tag}
                          className="inline-flex items-center rounded-full px-2 py-1 text-xs font-medium border"
                          style={styles}
                        >
                          {tag}
                        </span>
                      );
                    })}
                    {template.tags.length > 3 && (
                      <span className="inline-flex items-center rounded-full bg-neutral-800 px-2 py-1 text-xs text-neutral-400 font-medium">
                        +{template.tags.length - 3}
                      </span>
                    )}
                  </div>

                  {/* Split Button */}
                  <div className="relative flex shrink-0">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleUseTemplate(template);
                      }}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-l-full bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-blue-600 hover:shadow-lg hover:shadow-blue-500/25 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black",
                        isSaving && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <Edit3 className="h-4 w-4" />
                      {isSaving ? "Saving..." : "Use"}
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDropdownOpen(
                          dropdownOpen === template.id ? null : template.id
                        );
                      }}
                      className={cn(
                        "inline-flex items-center rounded-r-full border-l border-blue-600 bg-blue-500 px-2 py-2 text-sm font-medium text-white transition-all hover:bg-blue-600 hover:shadow-lg hover:shadow-blue-500/25 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black",
                        isSaving && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 transition-transform duration-200",
                          dropdownOpen === template.id ? "rotate-180" : ""
                        )}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* Dropdown Menu */}
              <div
                className={cn(
                  "border-t border-neutral-800 transition-all duration-200 ease-in-out",
                  dropdownOpen === template.id
                    ? "opacity-100"
                    : "opacity-0 hidden"
                )}
              >
                <div className="p-2 flex justify-end">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSaveAsDraft(template);
                    }}
                    className={cn(
                      "flex items-center rounded-lg px-4 py-2 text-sm text-neutral-300 hover:bg-neutral-800 transition-colors cursor-pointer",
                      isSaving && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    {isSaving ? "Saving..." : "Save as Draft"}
                  </button>
                </div>
              </div>

              {/* Gradient overlay */}
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 pointer-events-none" />
            </div>
          ))}
        </div>

        {/* Empty state */}
        {filteredTemplates.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <span className="mb-4 text-6xl">💭</span>
            <h3 className="mb-2 text-xl font-semibold text-neutral-400">
              No templates found
            </h3>
            <p className="text-neutral-500">
              Try adjusting your filter or check back later for new templates.
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-neutral-800 bg-neutral-900/50 px-4 py-8 text-center">
        <p className="text-neutral-400">
          Boost your Twitter presence with these carefully crafted templates
        </p>
      </div>
    </div>
  );
};

export default TweetTemplatesPage;
