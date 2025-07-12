// components/PostAnalytics.tsx

"use client";
import React, { useState } from "react";
import { PostAnalytics } from "../types/analytics";
import {
  MessageCircle,
  Repeat2,
  Heart,
  Bookmark,
  MessageSquareQuote,
  Eye,
  User,
  Share2,
  BarChart2,
} from "lucide-react";

interface PostAnalyticsProps {
  posts: PostAnalytics[];
  theme: "light" | "dark";
}

const PostAnalyticsComp: React.FC<PostAnalyticsProps> = ({ posts, theme }) => {
  const formatNumber = (num: number): string => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + "M";
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + "K";
    }
    return num.toString();
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const truncateContent = (
    content: string,
    maxLength: number = 100
  ): string => {
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength) + "...";
  };

  // Category tab state and config
  const categories = [
    { label: "Posts", value: "posts" },
    { label: "Replies", value: "replies" },
  ];
  const [selectedCategory, setSelectedCategory] = useState("posts");

  // Filter posts based on selected category
  const filteredPosts = posts.filter((post) =>
    selectedCategory === "posts" ? post.replies === 0 : post.replies > 0
  );

  // If not enough demo data, add some
  const demoPosts = [
    ...posts,
    {
      id: "demo1",
      content: "This is a demo post (no replies)",
      date: "2025-07-15",
      comments: 2,
      retweets: 1,
      likes: 10,
      bookmarks: 0,
      quotes: 0,
      views: 500,
      replies: 0,
      shares: 0,
      engagementRate: 0.8,
    },
    {
      id: "demo2",
      content: "This is a demo reply post (has replies)",
      date: "2025-07-14",
      comments: 1,
      retweets: 0,
      likes: 3,
      bookmarks: 1,
      quotes: 0,
      views: 200,
      replies: 2,
      shares: 0,
      engagementRate: 0.5,
    },
  ];
  const filteredDemoPosts = demoPosts.filter((post) =>
    selectedCategory === "posts" ? post.replies === 0 : post.replies > 0
  );

  return (
    <div
      className={
        theme === "dark"
          ? "bg-black rounded-lg shadow-sm border-[0.5px] border-neutral-800"
          : "bg-white rounded-lg shadow-sm border-[0.5px] border-gray-200"
      }
    >
      <div
        className={
          theme === "dark"
            ? "px-6 py-4 border-b border-neutral-800"
            : "px-6 py-4 border-b border-gray-200"
        }
      >
        <div className="flex items-center justify-between">
          <h3
            className={
              theme === "dark"
                ? "text-lg font-semibold text-white"
                : "text-lg font-semibold text-gray-900"
            }
          >
            Posts
          </h3>
          <div
            className={
              theme === "dark"
                ? "flex space-x-1 bg-neutral-900 rounded-lg p-1"
                : "flex space-x-1 bg-gray-100 rounded-lg p-1"
            }
          >
            {categories.map((cat) => (
              <button
                key={cat.value}
                onClick={() => setSelectedCategory(cat.value)}
                className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                  selectedCategory === cat.value
                    ? theme === "dark"
                      ? "bg-blue-500 text-white shadow-sm"
                      : "bg-white text-gray-900 shadow-sm"
                    : theme === "dark"
                      ? "text-neutral-300 hover:text-white"
                      : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Inset posts section visually */}
      <div
        className={
          theme === "dark"
            ? "overflow-x-auto bg-neutral-900 rounded-lg border-[0.5px] border-neutral-800 mx-6 my-6"
            : "overflow-x-auto bg-gray-50 rounded-lg border-[0.5px] border-gray-200 mx-6 my-6"
        }
        style={{ maxHeight: 400, overflowY: "auto" }}
      >
        <table className="w-full">
          <thead
            className={
              theme === "dark"
                ? "bg-neutral-900 sticky top-0 z-10"
                : "bg-gray-50 sticky top-0 z-10"
            }
          >
            <tr>
              <th
                className={
                  theme === "dark"
                    ? "px-6 py-3 text-left text-xs font-medium text-neutral-400 uppercase tracking-wider"
                    : "px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                }
              >
                Post
              </th>
              <th
                className={
                  theme === "dark"
                    ? "px-6 py-3 text-center text-xs font-medium text-neutral-400 uppercase tracking-wider"
                    : "px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                }
              >
                <span title="Comments">
                  <MessageCircle className="inline w-4 h-4" />
                </span>
              </th>
              <th
                className={
                  theme === "dark"
                    ? "px-6 py-3 text-center text-xs font-medium text-neutral-400 uppercase tracking-wider"
                    : "px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                }
              >
                <span title="Retweets">
                  <Repeat2 className="inline w-4 h-4" />
                </span>
              </th>
              <th
                className={
                  theme === "dark"
                    ? "px-6 py-3 text-center text-xs font-medium text-neutral-400 uppercase tracking-wider"
                    : "px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                }
              >
                <span title="Likes">
                  <Heart className="inline w-4 h-4" />
                </span>
              </th>
              <th
                className={
                  theme === "dark"
                    ? "px-6 py-3 text-center text-xs font-medium text-neutral-400 uppercase tracking-wider"
                    : "px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                }
              >
                <span title="Bookmarks">
                  <Bookmark className="inline w-4 h-4" />
                </span>
              </th>
              <th
                className={
                  theme === "dark"
                    ? "px-6 py-3 text-center text-xs font-medium text-neutral-400 uppercase tracking-wider"
                    : "px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                }
              >
                <span title="Quotes">
                  <MessageSquareQuote className="inline w-4 h-4" />
                </span>
              </th>
              <th
                className={
                  theme === "dark"
                    ? "px-6 py-3 text-center text-xs font-medium text-neutral-400 uppercase tracking-wider"
                    : "px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                }
              >
                <span title="Views">
                  <Eye className="inline w-4 h-4" />
                </span>
              </th>
              <th
                className={
                  theme === "dark"
                    ? "px-6 py-3 text-center text-xs font-medium text-neutral-400 uppercase tracking-wider"
                    : "px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                }
              >
                <span title="Replies">
                  <User className="inline w-4 h-4" />
                </span>
              </th>
              <th
                className={
                  theme === "dark"
                    ? "px-6 py-3 text-center text-xs font-medium text-neutral-400 uppercase tracking-wider"
                    : "px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                }
              >
                <span title="Shares">
                  <Share2 className="inline w-4 h-4" />
                </span>
              </th>
              <th
                className={
                  theme === "dark"
                    ? "px-6 py-3 text-center text-xs font-medium text-neutral-400 uppercase tracking-wider"
                    : "px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                }
              >
                <span title="Engagement Rate">
                  <BarChart2 className="inline w-4 h-4" />
                </span>
              </th>
            </tr>
          </thead>
          <tbody
            className={
              theme === "dark"
                ? "bg-black divide-y divide-neutral-800"
                : "bg-white divide-y divide-gray-200"
            }
          >
            {filteredDemoPosts.map((post) => (
              <tr
                key={post.id}
                className={
                  theme === "dark" ? "hover:bg-neutral-900" : "hover:bg-gray-50"
                }
              >
                <td className="px-6 py-4">
                  <div className="max-w-xs">
                    <p
                      className={
                        theme === "dark"
                          ? "text-sm text-white mb-1"
                          : "text-sm text-gray-900 mb-1"
                      }
                    >
                      {truncateContent(post.content)}
                    </p>
                    {post.url && (
                      <p
                        className={
                          theme === "dark"
                            ? "text-xs text-blue-400 mb-1"
                            : "text-xs text-blue-600 mb-1"
                        }
                      >
                        {post.url}
                      </p>
                    )}
                    <p
                      className={
                        theme === "dark"
                          ? "text-xs text-neutral-400"
                          : "text-xs text-gray-500"
                      }
                    >
                      {formatDate(post.date)}
                    </p>
                  </div>
                </td>
                <td
                  className={
                    theme === "dark"
                      ? "px-6 py-4 text-center text-sm text-white"
                      : "px-6 py-4 text-center text-sm text-gray-900"
                  }
                >
                  {post.comments}
                </td>
                <td
                  className={
                    theme === "dark"
                      ? "px-6 py-4 text-center text-sm text-white"
                      : "px-6 py-4 text-center text-sm text-gray-900"
                  }
                >
                  {post.retweets}
                </td>
                <td
                  className={
                    theme === "dark"
                      ? "px-6 py-4 text-center text-sm text-blue-400"
                      : "px-6 py-4 text-center text-sm text-blue-600"
                  }
                >
                  {post.likes}
                </td>
                <td
                  className={
                    theme === "dark"
                      ? "px-6 py-4 text-center text-sm text-white"
                      : "px-6 py-4 text-center text-sm text-gray-900"
                  }
                >
                  {post.bookmarks}
                </td>
                <td
                  className={
                    theme === "dark"
                      ? "px-6 py-4 text-center text-sm text-white"
                      : "px-6 py-4 text-center text-sm text-gray-900"
                  }
                >
                  {post.quotes}
                </td>
                <td
                  className={
                    theme === "dark"
                      ? "px-6 py-4 text-center text-sm text-blue-400"
                      : "px-6 py-4 text-center text-sm text-blue-600"
                  }
                >
                  {formatNumber(post.views)}
                </td>
                <td
                  className={
                    theme === "dark"
                      ? "px-6 py-4 text-center text-sm text-white"
                      : "px-6 py-4 text-center text-sm text-gray-900"
                  }
                >
                  {post.replies}
                </td>
                <td
                  className={
                    theme === "dark"
                      ? "px-6 py-4 text-center text-sm text-white"
                      : "px-6 py-4 text-center text-sm text-gray-900"
                  }
                >
                  -
                </td>
                <td
                  className={
                    theme === "dark"
                      ? "px-6 py-4 text-center text-sm text-white"
                      : "px-6 py-4 text-center text-sm text-gray-900"
                  }
                >
                  {post.engagementRate}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PostAnalyticsComp;
