"use client";
import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  Home,
  Compass,
  Bell,
  Mail,
  Bookmark,
  User,
  MoreHorizontal,
  MessageCircle,
  Repeat2,
  Heart,
  BarChart3,
  Share,
  Lock,
  Smartphone,
  Monitor,
} from "lucide-react";
import { useParams } from "next/navigation";
import TwitterInputBox from "@/components/editor/TwitterInputBox";
import { EmojiProvider } from "@/components/editor/context/EmojiContext";
import * as htmlToImage from "html-to-image";
import MediaPreview from "@/components/editor/media/MediaPreview";

// Monkey-patch to suppress 'cssRules' property errors for html-to-image
if (typeof window !== "undefined" && window.CSSStyleSheet) {
  const orig = Object.getOwnPropertyDescriptor(
    CSSStyleSheet.prototype,
    "cssRules"
  )?.get;
  if (orig) {
    Object.defineProperty(CSSStyleSheet.prototype, "cssRules", {
      get: function () {
        try {
          return orig.call(this);
        } catch (e) {
          return [];
        }
      },
    });
  }
}

interface ThreadPost {
  id: number;
  content: string;
  replies: number;
  retweets: number;
  likes: number;
  views: string;
  isConnected?: boolean;
  avatar: string;
  displayName: string;
  handle: string;
  verified: boolean;
  verifiedType: string;
  media?: {
    urls: string[];
  };
}

function generateThreadPosts({
  displayName,
  handle,
  avatar,
  contents,
  verified,
  verifiedType,
}: {
  displayName: string;
  handle: string;
  avatar: string;
  contents: string[];
  verified: boolean;
  verifiedType: string;
}): ThreadPost[] {
  const maxReplies = Math.floor(Math.random() * 100 + 100);
  const maxRetweets = Math.floor(Math.random() * 100 + 200);
  const maxLikes = Math.floor(Math.random() * 500 + 500);
  const maxViews = Math.floor(Math.random() * 900000 + 1000000); // 1M - 1.9M

  function formatViews(num: number) {
    if (num >= 1000000)
      return (num / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, "") + "K";
    return num.toString();
  }

  return contents.map((content, idx) => {
    const factor = 1 - idx * 0.3;
    return {
      id: idx + 1,
      content,
      replies: Math.max(1, Math.floor(maxReplies * factor)),
      retweets: Math.max(1, Math.floor(maxRetweets * factor)),
      likes: Math.max(1, Math.floor(maxLikes * factor)),
      views: formatViews(Math.max(1, Math.floor(maxViews * factor))),
      isConnected: idx < contents.length - 1,
      avatar,
      displayName,
      handle,
      verified,
      verifiedType,
      media: {
        urls: Array.from(
          { length: Math.floor(Math.random() * 3) + 1 },
          (_, i) => `media-${i}-${idx}`
        ),
      },
    };
  });
}

const TwitterPreview = () => {
  const [activeTab, setActiveTab] = useState<"foryou" | "following">("foryou");
  const [isMobile, setIsMobile] = useState(false);
  const params = useParams();
  const contentId = params?.contentId;

  const [loading, setLoading] = useState(true);
  const [threadPosts, setThreadPosts] = useState<ThreadPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const threadRef = useRef<HTMLDivElement>(null);
  const tweetRefs = useRef<(HTMLDivElement | null)[]>([]);

  const handleDownloadAllTweets = async () => {
    if (!threadPosts) return;
    for (let i = 0; i < threadPosts.length; i++) {
      const node = tweetRefs.current[i];
      if (node) {
        try {
          const dataUrl = await htmlToImage.toPng(node, {
            backgroundColor: "#000",
          });
          if (!dataUrl || !dataUrl.startsWith("data:image")) {
            alert(`Screenshot failed for tweet ${i + 1}`);
            console.error("html-to-image returned:", dataUrl);
            continue;
          }
          const link = document.createElement("a");
          link.download = `tweet-${i + 1}.png`;
          link.href = dataUrl;
          link.click();
        } catch (err) {
          alert(`Screenshot failed for tweet ${i + 1}`);
          console.error("Screenshot failed", err);
        }
      }
    }
  };

  useEffect(() => {
    const fetchThread = async () => {
      setLoading(true);
      setError(null);
      try {
        // First try the direct draft API
        let res = await fetch(`/api/content/preview/${contentId}`);
        let data;

        if (res.ok) {
          // Success with direct draft API
          data = await res.json();
        }

        console.dir(data, { depth: null });
        const { draft, author } = data;
        // Use the real posts from the backend, including their media
        const posts = Array.isArray(draft.content.twitter)
          ? draft.content.twitter
          : [];

        // Generate random stats for each post
        const randomStats = generateThreadPosts({
          displayName: author.displayName || author.name || "",
          handle: author.username
            ? `@${author.username}`
            : author.handle
              ? `@${author.handle}`
              : "",
          avatar: author.profileImageUrl || author.profileUrl || "",
          contents: posts.map((post: any) => post.content),
          verified: author.verified || false,
          verifiedType: author.verifiedType || "",
        });

        // Merge random stats into real posts, only for stat fields
        const mergedPosts = posts.map((post: any, idx: number) => ({
          ...post,
          replies: randomStats[idx].replies,
          retweets: randomStats[idx].retweets,
          likes: randomStats[idx].likes,
          views: randomStats[idx].views,
          avatar: author.profileImageUrl || author.profileUrl || "",
          displayName: author.displayName || author.name || "",
          handle: author.username
            ? `@${author.username}`
            : author.handle
              ? `@${author.handle}`
              : "",
          verified: author.verified || false,
          verifiedType: author.verifiedType || "",
        }));

        setThreadPosts(mergedPosts);
      } catch (err: any) {
        setThreadPosts(null);
        setError("Failed to load thread: " + (err?.message || "Unknown error"));
      } finally {
        setLoading(false);
      }
    };
    fetchThread();
  }, [contentId]);

  const suggestedUsers = [
    {
      id: 1,
      name: "Harmonia",
      username: "@useHarmonia",
      avatar:
        "https://pbs.twimg.com/profile_images/1923064809769078785/8ESm8uPf_normal.jpg",
      isVerified: false,
    },
    {
      id: 2,
      name: "the enigma",
      username: "@DisturbedCoin",
      avatar:
        "https://pbs.twimg.com/profile_images/1903786100490928130/83nVrIfV_normal.jpg",
      isVerified: true,
    },
  ];

  const sidebarItems = [
    { icon: Home, label: "Home", active: true },
    { icon: Compass, label: "Explore", active: false },
    { icon: Bell, label: "Notifications", active: false },
    { icon: Mail, label: "Messages", active: false },
    { icon: Bookmark, label: "Bookmarks", active: false },
    { icon: User, label: "Profile", active: false },
    { icon: MoreHorizontal, label: "More", active: false },
  ];

  const ThreadPostCard = ({
    post,
    isFirst,
    isLast,
    showConnector,
  }: {
    post: ThreadPost;
    isFirst: boolean;
    isLast: boolean;
    showConnector: boolean;
  }) => (
    <div className="relative">
      {/* Thread connector line */}
      {showConnector && !isLast && (
        <div className="absolute left-[28px] top-[50px] w-0.5 h-full bg-muted z-0"></div>
      )}

      <div
        className={`p-2 pb-1 transition-colors relative ${!isMobile ? "hover:bg-gray-950 hover:bg-opacity-50" : ""}`}
      >
        <div className="flex space-x-3 relative z-10">
          <div className="flex-shrink-0">
            <img
              src={post.avatar}
              alt="Profile"
              className="w-10 h-10 rounded-full object-cover"
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2">
              <span className="font-bold text-foreground">{post.displayName}</span>
              {/* Show verification badge if verified */}
              {post.verified && (
                <span className="ml-0.5 align-middle inline-block">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill={
                      post.verifiedType === "business"
                        ? "#F5B014"
                        : post.verifiedType === "government"
                          ? "#7856FF"
                          : "#1DA1F2"
                    }
                    style={{
                      borderRadius: "50%",
                      boxShadow: "0 1px 4px rgba(0,0,0,0.12)",
                      verticalAlign: "middle",
                    }}
                  >
                    <path d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484zm-6.616-3.334l-4.334 6.5c-.145.217-.382.334-.625.334-.143 0-.288-.04-.416-.126l-.115-.094-2.415-2.415c-.293-.293-.293-.768 0-1.06s.768-.294 1.06 0l1.77 1.767 3.825-5.74c.23-.345.696-.436 1.04-.207.346.23.44.696.21 1.04z" />
                  </svg>
                </span>
              )}
              <span className="text-gray-500">{post.handle}</span>
            </div>
            {post.content && (
              <div className="mt-2 text-foreground text-[15px] leading-5">
                <TwitterInputBox
                  value={post.content}
                  onChange={() => {}}
                  className="text-foreground text-[15px] leading-5"
                  displayOnly
                  readOnly
                  isVerified={true}
                />
              </div>
            )}
            {/* Media Preview for resolved URLs */}
            {Array.isArray(post.media?.urls) && post.media.urls.length > 0 && (
              <div className="mt-2 w-full">
                <MediaPreview
                  mediaIds={post.media.urls}
                  isDraft={false}
                  getMediaUrl={async (id: string) => {
                    console.log("url is", id);
                    return id;
                  }}
                  onRemove={() => {}}
                />
              </div>
            )}
            <div className="flex items-center justify-between mt-3 max-w-md text-gray-500">
              <div className="flex items-center space-x-2 hover:text-blue-400 cursor-pointer group">
                <div className="p-2 rounded-full group-hover:bg-blue-900 group-hover:bg-opacity-20 transition-colors">
                  <MessageCircle size={18} />
                </div>
                <span className="text-sm">{post.replies}</span>
              </div>
              <div className="flex items-center space-x-2 hover:text-green-400 cursor-pointer group">
                <div className="p-2 rounded-full group-hover:bg-green-900 group-hover:bg-opacity-20 transition-colors">
                  <Repeat2 size={18} />
                </div>
                <span className="text-sm">{post.retweets}</span>
              </div>
              <div className="flex items-center space-x-2 hover:text-red-400 cursor-pointer group">
                <div className="p-2 rounded-full group-hover:bg-red-900 group-hover:bg-opacity-20 transition-colors">
                  <Heart size={18} />
                </div>
                <span className="text-sm">{post.likes}</span>
              </div>
              <div className="flex items-center space-x-2 hover:text-blue-400 cursor-pointer group">
                <div className="p-2 rounded-full group-hover:bg-blue-900 group-hover:bg-opacity-20 transition-colors">
                  <BarChart3 size={18} />
                </div>
                <span className="text-sm">{post.views}</span>
              </div>
              <div className="hover:text-blue-400 cursor-pointer group">
                <div className="p-2 rounded-full group-hover:bg-blue-900 group-hover:bg-opacity-20 transition-colors">
                  <Share size={18} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <span className="text-lg">Loading thread...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <span className="text-lg text-red-400">{error}</span>
      </div>
    );
  }

  if (!threadPosts) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <span className="text-lg text-red-400">No thread found.</span>
      </div>
    );
  }

  // Mobile Layout
  if (isMobile) {
    return (
      <div className="min-h-screen bg-background text-foreground max-w-md mx-auto border-x border-border">
        {/* Mobile Header */}
        <div className="sticky top-0 bg-background bg-opacity-90 backdrop-blur-md z-50">
          <div className="flex items-center justify-between p-4 border-b border-border">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <img
                  src="/logo.png"
                  alt="Harmonia Logo"
                  className="w-8 h-8 rounded-full object-cover"
                />
                <span className="font-bold text-blue-500">Harmonia</span>
              </div>
            </div>
            <div className="flex items-center space-x-2 text-muted-foreground">
              <Lock size={16} />
              <span className="text-sm">Preview</span>
            </div>
            {/* Mobile/Desktop Toggle */}
            <div className="flex items-center space-x-2 bg-muted rounded-full p-1 ml-2">
              <button
                onClick={() => setIsMobile(false)}
                className={`p-2 rounded-full transition-colors ${
                  !isMobile
                    ? "bg-blue-600 text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                aria-label="Desktop view"
              >
                <Monitor size={20} />
              </button>
              <button
                onClick={() => setIsMobile(true)}
                className={`p-2 rounded-full transition-colors ${
                  isMobile
                    ? "bg-blue-600 text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                aria-label="Mobile view"
              >
                <Smartphone size={20} />
              </button>
            </div>
          </div>
          {/* X logo above tabs (MOBILE ONLY) */}
          <div className="flex justify-center items-center py-2">
            <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center">
              <span className="text-black font-bold text-lg">𝕏</span>
            </div>
          </div>
          {/* Tab Navigation */}
          <div className="flex">
            <button
              onClick={() => setActiveTab("foryou")}
              className={`flex-1 p-4 text-center font-medium transition-colors relative ${
                activeTab === "foryou"
                  ? "text-foreground"
                  : "text-gray-500 hover:text-foreground"
              }`}
            >
              For you
              {activeTab === "foryou" && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500 rounded-full"></div>
              )}
            </button>
            <button
              onClick={() => setActiveTab("following")}
              className={`flex-1 p-4 text-center font-medium transition-colors relative ${
                activeTab === "following"
                  ? "text-foreground"
                  : "text-gray-500 hover:text-foreground"
              }`}
            >
              Following
              {activeTab === "following" && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500 rounded-full"></div>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Thread */}
        <div
          className="bg-muted mx-4 my-4 rounded-2xl overflow-hidden"
          ref={threadRef}
        >
          <EmojiProvider>
            {threadPosts.map((post, index) => (
              <div
                key={post.id}
                ref={(el) => {
                  tweetRefs.current[index] = el;
                }}
              >
                <ThreadPostCard
                  post={post}
                  isFirst={index === 0}
                  isLast={index === threadPosts.length - 1}
                  showConnector={index !== threadPosts.length - 1}
                />
              </div>
            ))}
          </EmojiProvider>
        </div>

        {/* Download All Tweets Button */}
        <div className="flex justify-end mx-4 mt-2">
          <button
            onClick={handleDownloadAllTweets}
            className="bg-blue-600 text-white px-4 py-2 rounded-full shadow hover:bg-blue-700 transition-colors"
          >
            Download All Tweets
          </button>
        </div>
      </div>
    );
  }

  // Desktop Layout
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Bar */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center space-x-4">
          <img
            src="/logo.png"
            alt="Harmonia Logo"
            className="w-8 h-8 rounded-full object-cover"
          />
          <span className="font-bold text-blue-500">Harmonia</span>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-muted-foreground">
            <Lock size={16} />
            <span className="text-sm">Preview</span>
          </div>
          <div className="flex items-center space-x-2 bg-muted rounded-full p-1">
            <button
              onClick={() => setIsMobile(false)}
              className={`p-2 rounded-full transition-colors ${
                !isMobile
                  ? "bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Monitor size={20} />
            </button>
            <button
              onClick={() => setIsMobile(true)}
              className={`p-2 rounded-full transition-colors ${
                isMobile
                  ? "bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Smartphone size={20} />
            </button>
          </div>
        </div>
      </div>
      <div className="flex max-w-6xl mx-auto">
        {/* Desktop Sidebar */}
        <div className="w-64 p-4 border-r border-border min-h-screen flex flex-col items-start">
          {/* X logo in sidebar (DESKTOP ONLY) */}
          <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center mb-8 mt-4">
            <span className="text-black font-bold text-lg">𝕏</span>
          </div>
          <nav className="space-y-2 w-full flex flex-col items-start">
            {sidebarItems.map((item, index) => (
              <div
                key={index}
                className="flex items-center space-x-4 p-3 rounded-full hover:bg-muted cursor-pointer w-11/12"
              >
                <item.icon
                  size={26}
                  className={item.active ? "text-foreground" : "text-muted-foreground"}
                />
                <span
                  className={`text-xl ${item.active ? "text-foreground font-bold" : "text-muted-foreground"}`}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </nav>
        </div>
        {/* Main Content */}
        <div className="flex-1 max-w-2xl border-r border-border">
          {/* Header */}
          <div className="sticky top-0 bg-background bg-opacity-90 backdrop-blur-md border-b border-border z-40">
            <div className="p-4">
              <h1 className="text-xl font-bold">Home</h1>
            </div>
            <div className="flex">
              <button
                onClick={() => setActiveTab("foryou")}
                className={`flex-1 p-4 text-center font-medium transition-colors relative ${
                  activeTab === "foryou"
                    ? "text-foreground"
                    : "text-gray-500 hover:text-foreground"
                }`}
              >
                For you
                {activeTab === "foryou" && (
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500 rounded-full"></div>
                )}
              </button>
              <button
                onClick={() => setActiveTab("following")}
                className={`flex-1 p-4 text-center font-medium transition-colors relative ${
                  activeTab === "following"
                    ? "text-foreground"
                    : "text-gray-500 hover:text-foreground"
                }`}
              >
                Following
                {activeTab === "following" && (
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500 rounded-full"></div>
                )}
              </button>
            </div>
          </div>

          {/* Thread Posts */}
          <div className="relative">
            <EmojiProvider>
              {threadPosts.map((post, index) => (
                <div
                  key={post.id}
                  ref={(el) => {
                    tweetRefs.current[index] = el;
                  }}
                >
                  <ThreadPostCard
                    post={post}
                    isFirst={index === 0}
                    isLast={index === threadPosts.length - 1}
                    showConnector={index !== threadPosts.length - 1}
                  />
                </div>
              ))}
            </EmojiProvider>
          </div>

          {/* Download All Tweets Button */}
          <div className="flex justify-end px-4 pt-4">
            <button
              onClick={handleDownloadAllTweets}
              className="bg-blue-600 text-white px-4 py-2 rounded-full shadow hover:bg-blue-700 transition-colors"
            >
              Download All Tweets
            </button>
          </div>
        </div>
        {/* Right Sidebar */}
        <div className="w-96 p-4">
          <div className="mb-4">
            <div className="relative">
              <Search
                className="absolute left-3 top-3 text-gray-500"
                size={20}
              />
              <input
                type="text"
                placeholder="Search"
                className="w-full bg-muted text-foreground rounded-full py-3 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="bg-muted rounded-2xl p-4 mb-4 flex justify-center items-center">
            <div className="flex flex-col items-center justify-center w-full">
              <img
                src="/logo.png"
                alt="Harmonia Logo"
                className="w-16 h-16 rounded-full object-cover mb-2"
              />
              <span className="font-bold text-blue-500 text-lg">Harmonia</span>
            </div>
          </div>

          <div className="bg-muted rounded-2xl p-4">
            <h3 className="text-xl font-bold mb-4">Who to follow</h3>
            {suggestedUsers.map((user, idx) => (
              <div
                key={user.id}
                className="flex items-center justify-between mb-4 last:mb-0"
              >
                <div className="flex items-center space-x-3">
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <div>
                    <div className="flex items-center space-x-1">
                      <span className="font-bold">{user.name}</span>
                      {user.isVerified && (
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="#1DA1F2"
                          style={{
                            borderRadius: "50%",
                            boxShadow: "0 1px 4px rgba(0,0,0,0.12)",
                            verticalAlign: "middle",
                          }}
                        >
                          <path d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484zm-6.616-3.334l-4.334 6.5c-.145.217-.382.334-.625.334-.143 0-.288-.04-.416-.126l-.115-.094-2.415-2.415c-.293-.293-.293-.768 0-1.06s.768-.294 1.06 0l1.77 1.767 3.825-5.74c.23-.345.696-.436 1.04-.207.346.23.44.696.21 1.04z" />
                        </svg>
                      )}
                    </div>
                    <div className="text-gray-500 text-sm">{user.username}</div>
                  </div>
                </div>
                {/* Custom styled Follow button with Twitter intent */}
                <button
                  className="bg-white text-black px-4 py-2 rounded-full font-bold hover:bg-gray-200 transition-colors"
                  onClick={() => {
                    window.open(
                      `https://twitter.com/intent/follow?screen_name=${user.username.replace(/^@/, "")}`,
                      "_blank",
                      "noopener,noreferrer"
                    );
                  }}
                >
                  Follow
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TwitterPreview;
