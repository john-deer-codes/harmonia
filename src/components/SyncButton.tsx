// SyncButton.tsx - Put this wherever you want the sync functionality
"use client";

import { useState } from "react";

interface SyncButtonProps {
  userId: string;
  onSyncComplete?: (result: any) => void;
}

export function SyncButton({ userId, onSyncComplete }: SyncButtonProps) {
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<string>("");

  const handleSync = async (syncType: "followers" | "following" | "both") => {
    if (!userId) {
      setResult("Please provide a user ID");
      return;
    }

    setSyncing(true);
    setResult("Starting sync...");

    try {
      const response = await fetch("/api/twitter-users/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          syncType,
          batchSize: 1000,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setResult(`✅ Sync completed! ${JSON.stringify(data, null, 2)}`);
      onSyncComplete?.(data);
    } catch (error) {
      setResult(`❌ Sync failed: ${error}`);
      console.error("Sync error:", error);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="p-4 border rounded-lg bg-white shadow-sm">
      <h3 className="font-medium mb-3">Sync Twitter User: {userId}</h3>

      <div className="flex gap-2 mb-3">
        <button
          onClick={() => handleSync("followers")}
          disabled={syncing || !userId}
          className="px-3 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50 text-sm"
        >
          {syncing ? "⏳" : "👥"} Sync Followers
        </button>

        <button
          onClick={() => handleSync("following")}
          disabled={syncing || !userId}
          className="px-3 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50 text-sm"
        >
          {syncing ? "⏳" : "➡️"} Sync Following
        </button>

        <button
          onClick={() => handleSync("both")}
          disabled={syncing || !userId}
          className="px-3 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 disabled:opacity-50 text-sm"
        >
          {syncing ? "⏳" : "🔄"} Sync Both
        </button>
      </div>

      {result && (
        <div className="p-2 bg-gray-100 rounded text-xs font-mono whitespace-pre-wrap max-h-32 overflow-y-auto">
          {result}
        </div>
      )}
    </div>
  );
}

// Quick usage example - put this in any page/component
export function QuickSyncExample() {
  return (
    <div className="max-w-md mx-auto mt-8">
      <SyncButton
        userId="783214" // Twitter's official account ID
        onSyncComplete={(result) => {
          console.log("Sync finished:", result);
          // Do something with the result
        }}
      />
    </div>
  );
}
