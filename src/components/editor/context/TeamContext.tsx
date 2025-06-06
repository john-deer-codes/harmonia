// /components/editor/context/TeamContext.tsx
"use client";
import { createContext, useContext, useState, useEffect } from "react";
import { useUserAccount } from "./account";
import { userPreferencesManager } from "@/utils/preferencesManager";

interface Team {
  id: string;
  name: string;
  role: string;
}

interface TeamContextType {
  teams: Team[];
  selectedTeamId: string | null;
  setSelectedTeamId: (teamId: string | null) => void;
  isTeamAdmin: (teamId: string) => boolean;
  isLoadingSelectedTeam: boolean;
}

const TeamContext = createContext<TeamContextType | undefined>(undefined);

export function TeamProvider({ children }: { children: React.ReactNode }) {
  const { id: userId, teamMemberships } = useUserAccount();
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [isLoadingSelectedTeam, setIsLoadingSelectedTeam] = useState(true);

  // Load initial selected team from preferences
  useEffect(() => {
    const loadSelectedTeam = async () => {
      if (typeof window === "undefined") {
        setIsLoadingSelectedTeam(false);
        return;
      }

      try {
        const savedTeamId = await userPreferencesManager.getSelectedTeam();
        setSelectedTeamId(savedTeamId);
      } catch (error) {
        console.error("Failed to load selected team:", error);
        // If loading fails, we'll fall back to default behavior
      } finally {
        setIsLoadingSelectedTeam(false);
      }
    };

    loadSelectedTeam();
  }, []);

  const setSelectedTeamIdWithStorage = async (teamId: string | null) => {
    setSelectedTeamId(teamId);

    if (teamId && typeof window !== "undefined") {
      try {
        await userPreferencesManager.setSelectedTeam(teamId);
      } catch (error) {
        console.error("Failed to save selected team:", error);
        // The UI state is already updated, so we don't revert it
        // But you might want to show a toast notification here
      }
    }
  };

  // Transform teamMemberships to teams array
  useEffect(() => {
    if (userId && teamMemberships) {
      // Map team memberships to team format
      const memberTeams = teamMemberships.map((membership) => {
        return {
          id: membership.team.id,
          name:
            membership.team.id == userId ? "Personal" : membership.team.name,
          role: membership.role,
        };
      });

      setTeams([...memberTeams]);

      // Default to user's personal team if no team is selected and we're done loading
      if (!selectedTeamId && !isLoadingSelectedTeam) {
        setSelectedTeamId(userId);
      }
    }
  }, [userId, teamMemberships, selectedTeamId, isLoadingSelectedTeam]);

  // Function to check if user is admin of a team
  const isTeamAdmin = (teamId: string): boolean => {
    if (teamId === userId) return true; // User is always admin of personal team

    const team = teamMemberships.find((t) => t.team.id === teamId);
    return team?.role === "admin";
  };

  return (
    <TeamContext.Provider
      value={{
        teams,
        selectedTeamId,
        setSelectedTeamId: setSelectedTeamIdWithStorage,
        isTeamAdmin,
        isLoadingSelectedTeam,
      }}
    >
      {children}
    </TeamContext.Provider>
  );
}

export function useTeam() {
  const context = useContext(TeamContext);
  if (context === undefined) {
    throw new Error("useTeam must be used within a TeamProvider");
  }
  return context;
}
