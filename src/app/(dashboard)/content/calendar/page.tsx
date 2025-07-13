// /app/content/calendar/page.tsx
"use client";
import { useEffect, useState, useRef, useMemo } from "react";
import CalendarView from "@/components/calendar/CalendarView";
import { KeyboardProvider } from "@/contexts/keyboard-context";
import { Users } from "lucide-react";
import { Toaster } from "react-hot-toast";
import { useUserAccount } from "@/components/editor/context/account";
import { useCalendarSlots } from "@/components/calendar/hooks/useCalendarSlots";
import { syncService } from "@/utils/sync";
import { Loader2 } from "lucide-react";

export default function CalendarPage() {
  const [teamTimezone, setTeamTimezone] = useState<string>("UTC");
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncProgress, setSyncProgress] = useState<{
    synced: number;
    total: number;
  } | null>(null);

  const {
    currentSocialAccountId,
    currentTeamId,
    id: userId,
    darkMode,
  } = useUserAccount();

  // Get slots and tags for the current team

  // Load team configuration including timezone
  useEffect(() => {
    const loadTeamConfig = async () => {
      if (!currentTeamId) {
        setTeamTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
        return;
      }

      try {
        // Fetch team slot configuration which includes timezone
        const response = await fetch(
          `/api/users/slots?teamId=${encodeURIComponent(currentTeamId)}`
        );
        if (response.ok) {
          const data = await response.json();
          const timezone =
            data.config?.timezone ||
            Intl.DateTimeFormat().resolvedOptions().timeZone;
          setTeamTimezone(timezone);
        } else {
          // Fallback to user's system timezone
          setTeamTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
        }
      } catch (error) {
        console.error("Error loading team config:", error);
        setTeamTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
      }
    };

    loadTeamConfig();
  }, [currentTeamId]);

  // Sync drafts on mount or when team changes
  useEffect(() => {
    if (!currentTeamId) return;
    setSyncing(true);
    setSyncError(null);
    setSyncProgress(null);
    let unsub: (() => void) | undefined;

    unsub = syncService.onSyncProgress((progress) => {
      setSyncProgress({ synced: progress.synced, total: progress.total });
      if (progress.isComplete) {
        setSyncing(false);
      }
    });

    syncService
      .syncContentSinceLastLogout()
      .then((success) => {
        if (!success) {
          setSyncError("Failed to sync content. Please try again later.");
          setSyncing(false);
        }
      })
      .catch((err) => {
        setSyncError("Sync error: " + (err?.message || err));
        setSyncing(false);
      });

    return () => {
      if (unsub) unsub();
    };
  }, [currentTeamId]);

  return (
    <KeyboardProvider>
      <div
        className={
          darkMode
            ? "h-screen bg-black text-gray-100 flex flex-col"
            : "h-screen bg-white text-gray-900 flex flex-col"
        }
      >
        {syncing && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/80">
            <Loader2 className="animate-spin h-8 w-8 text-[#1D9BF0] mb-2" />
            <p className="text-neutral-300">Syncing content...</p>
            {syncProgress && (
              <p className="text-xs text-neutral-500 mt-1">
                Synced {syncProgress.synced} of {syncProgress.total}
              </p>
            )}
          </div>
        )}
        {syncError && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-red-700 text-white px-4 py-2 rounded shadow z-50">
            {syncError}
          </div>
        )}
        {!currentTeamId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <Users className="h-8 w-8 text-[#1D9BF0]" />
              <p className="text-neutral-400">
                Please select a team to view the calendar
              </p>
            </div>
          </div>
        ) : (
          <CalendarView
            teamId={currentTeamId}
            timezone={teamTimezone}
            darkMode={darkMode}
          />
        )}
        <Toaster position="bottom-right" />
      </div>
    </KeyboardProvider>
  );
}
