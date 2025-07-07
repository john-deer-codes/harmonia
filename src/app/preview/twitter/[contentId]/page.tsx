"use client";
import React, { useState, useEffect } from "react";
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
}

function generateThreadPosts({
  displayName,
  handle,
  avatar,
  contents,
}: {
  displayName: string;
  handle: string;
  avatar: string;
  contents: string[];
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
    };
  });
}

const TypefullyPreview = () => {
  const [activeTab, setActiveTab] = useState<"foryou" | "following">("foryou");
  const [isMobile, setIsMobile] = useState(false);
  const params = useParams();
  const contentId = params?.contentId;

  const [loading, setLoading] = useState(true);
  const [threadPosts, setThreadPosts] = useState<ThreadPost[] | null>(null);

  useEffect(() => {
    setLoading(true);
    // Simulate fetching from server
    setTimeout(() => {
      // You can customize this mock data per contentId if desired
      const creatorDisplayName = "the enigma";
      const creatorHandle = "@DisturbedCoin";
      const creatorAvatar =
        "https://pbs.twimg.com/profile_images/1903786100490928130/83nVrIfV_normal.jpg";
      const threadContents = [
        `Thread for contentId: ${contentId}\nThis is the first tweet!`,
        "What is the best way to learn to code? \n\n come on ",
        "PS: I wrote this thread with @Harmonia.",
      ];
      setThreadPosts(
        generateThreadPosts({
          displayName: creatorDisplayName,
          handle: creatorHandle,
          avatar: creatorAvatar,
          contents: threadContents,
        })
      );
      setLoading(false);
    }, 1000);
  }, [contentId]);

  const suggestedUsers = [
    {
      id: 1,
      name: "Harmonia",
      username: "@useHarmonia",
      avatar:
        "https://pbs.twimg.com/profile_images/1923064809769078785/8ESm8uPf_normal.jpg",
      isVerified: true,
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
        <div className="absolute left-[28px] top-[50px] w-0.5 h-full bg-gray-800 z-0"></div>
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
              <span className="font-bold text-white">{post.displayName}</span>
              <span className="text-gray-500">{post.handle}</span>
            </div>
            {post.content && (
              <p className="mt-2 text-white text-[15px] leading-5 whitespace-pre-line">
                {post.content.split("\n").map((line, idx, arr) => (
                  <React.Fragment key={idx}>
                    {line}
                    {idx < arr.length - 1 && <br />}
                  </React.Fragment>
                ))}
              </p>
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

  // Loading state
  if (loading || !threadPosts) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-white">
        <span className="text-lg">Loading thread...</span>
      </div>
    );
  }

  // Mobile Layout
  if (isMobile) {
    return (
      <div className="min-h-screen bg-black text-white max-w-md mx-auto border-x border-gray-800">
        {/* Mobile Header */}
        <div className="sticky top-0 bg-black bg-opacity-90 backdrop-blur-md z-50">
          <div className="flex items-center justify-between p-4 border-b border-gray-800">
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
            <div className="flex items-center space-x-2 text-gray-400">
              <Lock size={16} />
              <span className="text-sm">Preview</span>
            </div>
            {/* Mobile/Desktop Toggle */}
            <div className="flex items-center space-x-2 bg-gray-900 rounded-full p-1 ml-2">
              <button
                onClick={() => setIsMobile(false)}
                className={`p-2 rounded-full transition-colors ${
                  !isMobile
                    ? "bg-blue-600 text-white"
                    : "text-gray-400 hover:text-white"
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
                    : "text-gray-400 hover:text-white"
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
                  ? "text-white"
                  : "text-gray-500 hover:text-white"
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
                  ? "text-white"
                  : "text-gray-500 hover:text-white"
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
        <div className="bg-gray-900 mx-4 my-4 rounded-2xl overflow-hidden">
          {threadPosts.map((post, index) => (
            <ThreadPostCard
              key={post.id}
              post={post}
              isFirst={index === 0}
              isLast={index === threadPosts.length - 1}
              showConnector={post.isConnected ?? false}
            />
          ))}
        </div>
      </div>
    );
  }

  // Desktop Layout
  return (
    <div className="min-h-screen bg-black text-white">
      {/* Top Bar */}
      <div className="flex items-center justify-between p-4 border-b border-gray-800">
        <div className="flex items-center space-x-4">
          <img
            src="/logo.png"
            alt="Harmonia Logo"
            className="w-8 h-8 rounded-full object-cover"
          />
          <span className="font-bold text-blue-500">Harmonia</span>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-gray-400">
            <Lock size={16} />
            <span className="text-sm">Preview</span>
          </div>
          <div className="flex items-center space-x-2 bg-gray-900 rounded-full p-1">
            <button
              onClick={() => setIsMobile(false)}
              className={`p-2 rounded-full transition-colors ${
                !isMobile
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Monitor size={20} />
            </button>
            <button
              onClick={() => setIsMobile(true)}
              className={`p-2 rounded-full transition-colors ${
                isMobile
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Smartphone size={20} />
            </button>
          </div>
        </div>
      </div>
      <div className="flex max-w-6xl mx-auto">
        {/* Desktop Sidebar */}
        <div className="w-64 p-4 border-r border-gray-800 min-h-screen flex flex-col items-start">
          {/* X logo in sidebar (DESKTOP ONLY) */}
          <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center mb-8 mt-4">
            <span className="text-black font-bold text-lg">𝕏</span>
          </div>
          <nav className="space-y-2 w-full flex flex-col items-start">
            {sidebarItems.map((item, index) => (
              <div
                key={index}
                className="flex items-center space-x-4 p-3 rounded-full hover:bg-gray-900 cursor-pointer w-11/12"
              >
                <item.icon
                  size={26}
                  className={item.active ? "text-white" : "text-gray-400"}
                />
                <span
                  className={`text-xl ${item.active ? "text-white font-bold" : "text-gray-400"}`}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </nav>
        </div>
        {/* Main Content */}
        <div className="flex-1 max-w-2xl border-r border-gray-800">
          {/* Header */}
          <div className="sticky top-0 bg-black bg-opacity-90 backdrop-blur-md border-b border-gray-800 z-40">
            <div className="p-4">
              <h1 className="text-xl font-bold">Home</h1>
            </div>
            <div className="flex">
              <button
                onClick={() => setActiveTab("foryou")}
                className={`flex-1 p-4 text-center font-medium transition-colors relative ${
                  activeTab === "foryou"
                    ? "text-white"
                    : "text-gray-500 hover:text-white"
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
                    ? "text-white"
                    : "text-gray-500 hover:text-white"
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
            {threadPosts.map((post, index) => (
              <ThreadPostCard
                key={post.id}
                post={post}
                isFirst={index === 0}
                isLast={index === threadPosts.length - 1}
                showConnector={post.isConnected ?? false}
              />
            ))}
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
                className="w-full bg-gray-900 text-white rounded-full py-3 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="bg-gray-900 rounded-2xl p-4 mb-4 flex justify-center items-center">
            <div className="flex flex-col items-center justify-center w-full">
              <img
                src="/logo.png"
                alt="Harmonia Logo"
                className="w-16 h-16 rounded-full object-cover mb-2"
              />
              <span className="font-bold text-blue-500 text-lg">Harmonia</span>
            </div>
          </div>

          <div className="bg-gray-900 rounded-2xl p-4">
            <h3 className="text-xl font-bold mb-4">Who to follow</h3>
            {suggestedUsers.map((user) => (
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
                        <div className="w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center">
                          <span className="text-white text-xs">✓</span>
                        </div>
                      )}
                    </div>
                    <div className="text-gray-500 text-sm">{user.username}</div>
                  </div>
                </div>
                <button className="bg-white text-black px-4 py-2 rounded-full font-bold hover:bg-gray-200 transition-colors">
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

export default TypefullyPreview;
