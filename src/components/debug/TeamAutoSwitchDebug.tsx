"use client";
import { useEffect, useState } from "react";
import { useTeam } from "../editor/context/TeamContext";
import { useUserAccount } from "../editor/context/account";
import { draftStorage } from "@/utils/localStorage";

export function TeamAutoSwitchDebug() {
  const { selectedTeamId, teams } = useTeam();
  const { socialAccounts, userId } = useUserAccount();
  const [draftCounts, setDraftCounts] = useState({
    withTeam: 0,
    withoutTeam: 0,
  });

  useEffect(() => {
    const checkDrafts = async () => {
      try {
        const [tweets, threads] = await Promise.all([
          draftStorage.getTweets(),
          draftStorage.getThreads(),
        ]);

        const tweetsWithTeam = tweets.filter((t) => t.teamId);
        const tweetsWithoutTeam = tweets.filter((t) => !t.teamId);
        const threadsWithTeam = threads.filter((t) => t.teamId);
        const threadsWithoutTeam = threads.filter((t) => !t.teamId);

        setDraftCounts({
          withTeam: tweetsWithTeam.length + threadsWithTeam.length,
          withoutTeam: tweetsWithoutTeam.length + threadsWithoutTeam.length,
        });
      } catch (error) {
        console.error("Failed to check drafts:", error);
      }
    };

    checkDrafts();
  }, [selectedTeamId]);

  const simulateTwitterConnection = () => {
    // Add the URL parameter to simulate a Twitter connection
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set("twitter_connected", "true");
    window.history.replaceState({}, "", newUrl.toString());

    // Reload the page to trigger the auto-switch logic
    window.location.reload();
  };

  const contentAccounts =
    socialAccounts?.filter((acc) => acc.provider !== "google") || [];
  const ownedTeams = teams.filter(
    (team) => team.role === "owner" && team.id !== userId
  );

  return (
    <div className="bg-gray-900 p-4 rounded-lg border border-gray-700 text-white">
      <h3 className="text-lg font-semibold mb-4">🔄 Team Auto-Switch Debug</h3>

      <div className="space-y-3">
        <div>
          <strong>Current Team:</strong> {selectedTeamId || "None"}
        </div>

        <div>
          <strong>Content Accounts:</strong> {contentAccounts.length}
          {contentAccounts.map((acc) => (
            <div key={acc.id} className="ml-4 text-sm text-gray-300">
              {acc.provider}: @{acc.username} ({acc.displayName})
            </div>
          ))}
        </div>

        <div>
          <strong>Owned Teams:</strong> {ownedTeams.length}
          {ownedTeams.map((team) => (
            <div key={team.id} className="ml-4 text-sm text-gray-300">
              {team.name} (Role: {team.role})
            </div>
          ))}
        </div>

        <div>
          <strong>Draft Counts:</strong>
          <div className="ml-4 text-sm">
            <div className="text-green-400">
              With Team: {draftCounts.withTeam}
            </div>
            <div className="text-yellow-400">
              Without Team (Memory): {draftCounts.withoutTeam}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-gray-700">
          <button
            onClick={simulateTwitterConnection}
            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-sm"
          >
            🧪 Simulate Twitter Connection
          </button>
          <div className="text-xs text-gray-400 mt-1">
            This will add the URL parameter and reload the page to test
            auto-switching
          </div>
        </div>
      </div>
    </div>
  );
}
