// components/TwitterUserSearch.tsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import { useTwitterUsers, useTwitterSync } from "@/hooks/useTwitterUsers";
import { TwitterUser } from "@/lib/indexeddb-service";

interface TwitterUserSearchProps {
  onUserSelect?: (user: TwitterUser) => void;
  placeholder?: string;
}

export function TwitterUserSearch({
  onUserSelect,
  placeholder = "Search users...",
}: TwitterUserSearchProps) {
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TwitterUser[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const { searchUsers, syncFromServer, loading, error, cacheStats } =
    useTwitterUsers();
  const { syncing, syncStatus, syncUserConnections } = useTwitterSync();

  const searchTimeoutRef = useRef<NodeJS.Timeout>();
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Debounced search
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (query.length >= 2) {
      setIsSearching(true);
      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const results = await searchUsers(query);
          setSearchResults(results);
          setShowDropdown(true);
        } catch (err) {
          console.error("Search failed:", err);
        } finally {
          setIsSearching(false);
        }
      }, 300);
    } else {
      setSearchResults([]);
      setShowDropdown(false);
      setIsSearching(false);
    }

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [query, searchUsers]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleUserSelect = (user: TwitterUser) => {
    setQuery(`@${user.username}`);
    setShowDropdown(false);
    onUserSelect?.(user);
  };

  const handleSyncNow = async () => {
    await syncFromServer();
  };

  const formatLastSync = (date: Date | null) => {
    if (!date) return "Never";
    return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
      Math.floor((date.getTime() - Date.now()) / (1000 * 60)),
      "minute"
    );
  };

  return (
    <div className="relative w-full max-w-md">
      {/* Search Input */}
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        {isSearching && (
          <div className="absolute right-3 top-2.5">
            <div className="animate-spin h-4 w-4 border-2 border-blue-500 border-t-transparent rounded-full"></div>
          </div>
        )}
      </div>

      {/* Search Results Dropdown */}
      {showDropdown && (
        <div
          ref={dropdownRef}
          className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto"
        >
          {searchResults.length === 0 ? (
            <div className="px-4 py-3 text-gray-500 text-sm">
              {isSearching ? "Searching..." : "No users found"}
            </div>
          ) : (
            searchResults.map((user) => (
              <button
                key={user.id}
                onClick={() => handleUserSelect(user)}
                className="w-full px-4 py-3 text-left hover:bg-gray-50 focus:bg-gray-50 focus:outline-none border-b border-gray-100 last:border-b-0"
              >
                <div className="flex items-center space-x-3">
                  {user.profile_image_url && (
                    <img
                      src={user.profile_image_url}
                      alt={user.name}
                      className="w-8 h-8 rounded-full"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-1">
                      <span className="font-medium text-gray-900 truncate">
                        {user.name}
                      </span>
                      {user.verified && (
                        <svg
                          className="w-4 h-4 text-blue-500"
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
                    <div className="text-sm text-gray-500">
                      @{user.username}
                    </div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {/* Cache Status & Controls */}
      <div className="mt-4 p-3 bg-gray-50 rounded-lg text-sm">
        <div className="flex justify-between items-center">
          <div>
            <span className="text-gray-600">Cache: </span>
            <span className="font-medium">
              {cacheStats.userCount.toLocaleString()} users
            </span>
            <span className="text-gray-500 ml-2">
              (Last sync: {formatLastSync(cacheStats.lastSyncAt)})
            </span>
          </div>
          <button
            onClick={handleSyncNow}
            disabled={loading}
            className="px-3 py-1 bg-blue-500 text-white rounded text-xs hover:bg-blue-600 disabled:opacity-50"
          >
            {loading ? "Syncing..." : "Sync Now"}
          </button>
        </div>

        {error && <div className="mt-2 text-red-600 text-xs">{error}</div>}

        {syncing && (
          <div className="mt-2 text-blue-600 text-xs">{syncStatus}</div>
        )}
      </div>
    </div>
  );
}

// Example usage component
export function TwitterUserSearchDemo() {
  const [selectedUser, setSelectedUser] = useState<TwitterUser | null>(null);

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Twitter User Search Demo</h1>

      <TwitterUserSearch
        onUserSelect={setSelectedUser}
        placeholder="Type @ to search for users..."
      />

      {selectedUser && (
        <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <h3 className="font-medium text-green-800">Selected User:</h3>
          <div className="mt-2 flex items-center space-x-3">
            {selectedUser.profile_image_url && (
              <img
                src={selectedUser.profile_image_url}
                alt={selectedUser.name}
                className="w-10 h-10 rounded-full"
              />
            )}
            <div>
              <div className="font-medium">{selectedUser.name}</div>
              <div className="text-sm text-gray-600">
                @{selectedUser.username}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
