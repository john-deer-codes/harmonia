// /app/content/calendar/page.tsx
"use client";
import { useEffect, useState, useRef, useMemo } from "react";
import CalendarView from "@/components/calendar/CalendarView";
import { KeyboardProvider } from "@/contexts/keyboard-context";
import { Users } from "lucide-react";
import { Toaster } from "react-hot-toast";
import { useUserAccount } from "@/components/editor/context/account";
import { useCalendarSlots } from "@/components/calendar/hooks/useCalendarSlots";

export default function CalendarPage() {
  const [teamTimezone, setTeamTimezone] = useState<string>("UTC");

  const {
    currentSocialAccountId,
    currentTeamId,
    id: userId,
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

  return (
    <KeyboardProvider>
      <div className="h-screen bg-black text-gray-100 flex flex-col">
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
          <CalendarView teamId={currentTeamId} timezone={teamTimezone} />
        )}
        <Toaster position="bottom-right" />
      </div>
    </KeyboardProvider>
  );
}
