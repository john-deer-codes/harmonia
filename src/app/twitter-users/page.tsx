// app/twitter-users/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useTwitterUsers, useTwitterSync } from "@/hooks/useTwitterUsers";
import { TwitterUserSearch } from "@/components/TwitterUserSearch";
import { TwitterUser } from "@/lib/indexeddb-service";

interface UserConnection {
  id: string;
  username: string;
  name: string;
  profile_image_url?: string;
  verified: boolean;
  verified_type?: string;
}

interface SyncStatus {
  followerCount: number;
  followingCount: number;
  lastSyncAt?: string;
}

export default function TwitterUsersPage() {
  const [selectedUser, setSelectedUser] = useState<TwitterUser | null>(null);
  const [activeTab, setActiveTab] = useState<
    "search" | "sync" | "followers" | "following"
  >("search");
  const [userId, setUserId] = useState("");
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [followers, setFollowers] = useState<UserConnection[]>([]);
  const [following, setFollowing] = useState<UserConnection[]>([]);
  const [loadingConnections, setLoadingConnections] = useState(false);

  const { users, loading, error, cacheStats, clearCache } = useTwitterUsers();
  const {
    syncing,
    syncStatus: syncMessage,
    syncUserConnections,
    getUserSyncStatus,
  } = useTwitterSync();

  // Load sync status when userId changes
  useEffect(() => {
    if (userId) {
      loadSyncStatus();
    }
  }, [userId]);

  const loadSyncStatus = async () => {
    try {
      const status = await getUserSyncStatus(userId);
      setSyncStatus(status);
    } catch (err) {
      console.error("Failed to load sync status:", err);
    }
  };

  const handleSync = async (syncType: "followers" | "following" | "both") => {
    if (!userId) return;

    try {
      await syncUserConnections(userId, syncType);
      await loadSyncStatus(); // Refresh status after sync
    } catch (err) {
      console.error("Sync failed:", err);
    }
  };

  const loadFollowers = async () => {
    if (!userId) return;

    setLoadingConnections(true);
    try {
      const response = await fetch(
        `/api/twitter-users/${userId}/followers?limit=100`
      );
      if (response.ok) {
        const { followers } = await response.json();
        setFollowers(followers);
      }
    } catch (err) {
      console.error("Failed to load followers:", err);
    } finally {
      setLoadingConnections(false);
    }
  };

  const loadFollowing = async () => {
    if (!userId) return;

    setLoadingConnections(true);
    try {
      const response = await fetch(
        `/api/twitter-users/${userId}/following?limit=100`
      );
      if (response.ok) {
        const { following } = await response.json();
        setFollowing(following);
      }
    } catch (err) {
      console.error("Failed to load following:", err);
    } finally {
      setLoadingConnections(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const UserCard = ({ user }: { user: UserConnection }) => (
    <div className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
      {user.profile_image_url && (
        <img
          src={user.profile_image_url}
          alt={user.name}
          className="w-12 h-12 rounded-full"
        />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center space-x-2">
          <h3 className="font-medium text-gray-900 truncate">{user.name}</h3>
          {user.verified && (
            <svg
              className="w-5 h-5 text-blue-500"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </div>
        <p className="text-gray-600">@{user.username}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Twitter User Management
          </h1>
          <p className="mt-2 text-gray-600">
            Search users, sync connections, and manage your Twitter user pool
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="mb-8">
          <nav className="flex space-x-8">
            {[
              { id: "search", label: "Search Users" },
              { id: "sync", label: "Sync Connections" },
              { id: "followers", label: "Followers" },
              { id: "following", label: "Following" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? "border-blue-500 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {activeTab === "search" && (
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold mb-4">
                  Search Twitter Users
                </h2>
                <TwitterUserSearch
                  onUserSelect={setSelectedUser}
                  placeholder="Search for Twitter users..."
                />

                {selectedUser && (
                  <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <h3 className="font-medium text-blue-800 mb-2">
                      Selected User:
                    </h3>
                    <UserCard user={selectedUser} />
                  </div>
                )}
              </div>
            )}

            {activeTab === "sync" && (
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold mb-4">
                  Sync User Connections
                </h2>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="userId"
                      className="block text-sm font-medium text-gray-700 mb-2"
                    >
                      Twitter User ID
                    </label>
                    <input
                      type="text"
                      id="userId"
                      value={userId}
                      onChange={(e) => setUserId(e.target.value)}
                      placeholder="Enter Twitter user ID (e.g., 12345678)"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>

                  {syncStatus && (
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <h3 className="font-medium text-gray-800 mb-2">
                        Current Status:
                      </h3>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-600">Followers:</span>
                          <span className="ml-2 font-medium">
                            {syncStatus.followerCount.toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600">Following:</span>
                          <span className="ml-2 font-medium">
                            {syncStatus.followingCount.toLocaleString()}
                          </span>
                        </div>
                        {syncStatus.lastSyncAt && (
                          <div className="col-span-2">
                            <span className="text-gray-600">Last Sync:</span>
                            <span className="ml-2 font-medium">
                              {formatDate(syncStatus.lastSyncAt)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex space-x-3">
                    <button
                      onClick={() => handleSync("followers")}
                      disabled={!userId || syncing}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {syncing ? "Syncing..." : "Sync Followers"}
                    </button>
                    <button
                      onClick={() => handleSync("following")}
                      disabled={!userId || syncing}
                      className="flex-1 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {syncing ? "Syncing..." : "Sync Following"}
                    </button>
                    <button
                      onClick={() => handleSync("both")}
                      disabled={!userId || syncing}
                      className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {syncing ? "Syncing..." : "Sync Both"}
                    </button>
                  </div>

                  {syncMessage && (
                    <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                      <p className="text-sm text-yellow-800">{syncMessage}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "followers" && (
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold">Followers</h2>
                  <button
                    onClick={loadFollowers}
                    disabled={!userId || loadingConnections}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    {loadingConnections ? "Loading..." : "Load Followers"}
                  </button>
                </div>

                {!userId && (
                  <p className="text-gray-500">
                    Enter a user ID in the Sync tab to load followers.
                  </p>
                )}

                {followers.length > 0 && (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {followers.map((follower) => (
                      <UserCard key={follower.id} user={follower} />
                    ))}
                  </div>
                )}

                {userId && followers.length === 0 && !loadingConnections && (
                  <p className="text-gray-500">
                    No followers found. Try syncing first.
                  </p>
                )}
              </div>
            )}

            {activeTab === "following" && (
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold">Following</h2>
                  <button
                    onClick={loadFollowing}
                    disabled={!userId || loadingConnections}
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                  >
                    {loadingConnections ? "Loading..." : "Load Following"}
                  </button>
                </div>

                {!userId && (
                  <p className="text-gray-500">
                    Enter a user ID in the Sync tab to load following.
                  </p>
                )}

                {following.length > 0 && (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {following.map((user) => (
                      <UserCard key={user.id} user={user} />
                    ))}
                  </div>
                )}

                {userId && following.length === 0 && !loadingConnections && (
                  <p className="text-gray-500">
                    No following found. Try syncing first.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Cache Stats */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4">Cache Statistics</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Users:</span>
                  <span className="font-medium">
                    {cacheStats.userCount.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Last Sync:</span>
                  <span className="font-medium text-sm">
                    {cacheStats.lastSyncAt
                      ? new Intl.RelativeTimeFormat("en", {
                          numeric: "auto",
                        }).format(
                          Math.floor(
                            (cacheStats.lastSyncAt.getTime() - Date.now()) /
                              (1000 * 60)
                          ),
                          "minute"
                        )
                      : "Never"}
                  </span>
                </div>
                <div className="pt-3 border-t">
                  <button
                    onClick={clearCache}
                    className="w-full px-3 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm"
                  >
                    Clear Cache
                  </button>
                </div>
              </div>
            </div>

            {/* Status */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4">System Status</h3>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <div
                    className={`w-3 h-3 rounded-full ${loading ? "bg-yellow-400" : "bg-green-400"}`}
                  ></div>
                  <span className="text-sm text-gray-600">
                    {loading ? "Syncing..." : "Ready"}
                  </span>
                </div>
                {error && (
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 rounded-full bg-red-400"></div>
                    <span className="text-sm text-red-600">{error}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4">Quick Actions</h3>
              <div className="space-y-2">
                <button
                  onClick={() => setActiveTab("search")}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md"
                >
                  🔍 Search Users
                </button>
                <button
                  onClick={() => setActiveTab("sync")}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md"
                >
                  🔄 Sync Connections
                </button>
                <button
                  onClick={() => window.open("https://twitter.com", "_blank")}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md"
                >
                  🐦 Open Twitter
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
