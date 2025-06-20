// /components/editor/context/TeamContext.tsx
"use client";
import { createContext, useContext, useState, useEffect } from "react";
import { useUserAccount } from "./account";
import { userPreferencesManager } from "@/utils/preferencesManager";
import Image from "next/image";
import { User, UserSquare2, Loader2 } from "lucide-react";

interface Team {
  id: string;
  name: string;
  role: string;
  subscriptionType: string;
}

interface TeamContextType {
  teams: Team[];
  selectedTeamId: string | null;
  setSelectedTeamId: (teamId: string | null) => void;
  isTeamAdmin: (teamId: string) => boolean;
  isLoadingSelectedTeam: boolean;
  getTeamAvatar: (teamId?: string | null) => JSX.Element;
  getTeamHandle: (teamId?: string | null) => string;
  getTeamName: (teamId?: string | null) => string;
  getCurrentSubscriptionType: () => string;
  getCurrentVerificationType: () => string | null;
}

const TeamContext = createContext<TeamContextType | undefined>(undefined);

export function TeamProvider({ children }: { children: React.ReactNode }) {
  const {
    id: userId,
    teamMemberships,
    getAvatar,
    handle,
    name,
    subscriptionType: userSubscriptionType,
    verifiedType: userVerifiedType,
  } = useUserAccount();
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [isLoadingSelectedTeam, setIsLoadingSelectedTeam] = useState(true);

  // Loading avatar component
  const LoadingAvatar = () => (
    <div className="w-12 h-12 rounded-full bg-gray-800 flex items-center justify-center animate-pulse">
      <Loader2 className="w-6 h-6 text-gray-600 animate-spin" />
    </div>
  );

  // Default avatar component
  const DefaultAvatar = () => (
    <div className="w-12 h-12 rounded-full bg-gray-800/50 border-2 border-gray-700 flex items-center justify-center">
      <User className="w-6 h-6 text-gray-600" />
    </div>
  );

  // Function to get team avatar (team creator's profile image)
  const getTeamAvatar = (teamId?: string | null): JSX.Element => {
    const targetTeamId = teamId || selectedTeamId;

    // If it's the user's personal team, use their own avatar
    if (!targetTeamId || targetTeamId === userId) {
      return getAvatar();
    }

    // Find the team in memberships
    const teamMembership = teamMemberships.find(
      (membership) => membership.team.id === targetTeamId
    );

    if (!teamMembership) {
      return <DefaultAvatar />;
    }

    // Find the team creator/admin (the team owner should be the creator)
    // The team ID is the creator's user ID, so we look for a member with that userId
    const teamCreator = teamMembership.team.members.find(
      (member) => member.userId === targetTeamId
    );

    if (!teamCreator?.user.profileImageUrl) {
      return <DefaultAvatar />;
    }

    return (
      <Image
        src={teamCreator.user.profileImageUrl}
        alt={teamCreator.user.name}
        width={48}
        height={48}
        className="w-12 h-12 rounded-full border-2 border-gray-700 hover:border-blue-500 transition-colors duration-200"
      />
    );
  };

  // Function to get team handle
  const getTeamHandle = (teamId?: string | null): string => {
    const targetTeamId = teamId || selectedTeamId;

    // If it's the user's personal team, use their own handle
    if (!targetTeamId || targetTeamId === userId) {
      return handle;
    }

    // Find the team in memberships
    const teamMembership = teamMemberships.find(
      (membership) => membership.team.id === targetTeamId
    );

    if (!teamMembership) {
      return handle; // Fallback to user's handle
    }

    // Find the team creator/admin
    const teamCreator = teamMembership.team.members.find(
      (member) => member.userId === targetTeamId
    );

    return teamCreator?.user.username
      ? `@${teamCreator.user.username}`
      : handle;
  };

  // Function to get team name
  const getTeamName = (teamId?: string | null): string => {
    const targetTeamId = teamId || selectedTeamId;

    // If it's the user's personal team, use their own name
    if (!targetTeamId || targetTeamId === userId) {
      return name;
    }

    // Find the team in memberships
    const teamMembership = teamMemberships.find(
      (membership) => membership.team.id === targetTeamId
    );

    if (!teamMembership) {
      return name; // Fallback to user's name
    }

    // Find the team creator/admin
    const teamCreator = teamMembership.team.members.find(
      (member) => member.userId === targetTeamId
    );

    return teamCreator?.user.name || name;
  };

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
          subscriptionType: membership.team.owner.subscriptionType ?? "None",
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

  // Function to get current subscription type (personal or team)
  const getCurrentSubscriptionType = (): string => {
    // If no team selected or personal team selected, use user's subscription
    if (!selectedTeamId || selectedTeamId === userId) {
      return userSubscriptionType || "None";
    }

    // Find the selected team's subscription type
    const selectedTeam = teams.find((team) => team.id === selectedTeamId);

    return selectedTeam?.subscriptionType || "None";
  };

  // Function to get current verification type (for badge display)
  const getCurrentVerificationType = (): string | null => {
    // If no team selected or personal team selected, use user's verification
    if (!selectedTeamId || selectedTeamId === userId) {
      return userVerifiedType;
    }

    // Find the team in memberships to get the team owner's verification
    const teamMembership = teamMemberships.find(
      (membership) => membership.team.id === selectedTeamId
    );

    if (!teamMembership) {
      return userVerifiedType; // Fallback to user's verification
    }

    // Return team owner's verification type, fallback to user's if not found
    return teamMembership.team.owner?.verifiedType || userVerifiedType;
  };

  return (
    <TeamContext.Provider
      value={{
        teams,
        selectedTeamId,
        setSelectedTeamId: setSelectedTeamIdWithStorage,
        isTeamAdmin,
        isLoadingSelectedTeam,
        getTeamAvatar,
        getTeamHandle,
        getTeamName,
        getCurrentSubscriptionType,
        getCurrentVerificationType,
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
