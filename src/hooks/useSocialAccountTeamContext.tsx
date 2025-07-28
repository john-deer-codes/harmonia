import {
  useState,
  useEffect,
  useCallback,
  createContext,
  useContext,
} from "react";
import { SocialAccountTeam } from "../lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

interface SocialAccountTeamState {
  contexts: SocialAccountTeam[];
  currentSocialAccountId: string | null;
  currentTeamId: string | null;
  isLoading: boolean;
  error: string | null;
}

interface SocialAccountTeamActions {
  switchContext: (socialAccountId: string, teamId?: string) => void;
  refreshContexts: () => Promise<void>;
  getCurrentContext: () => SocialAccountTeam | null;
  hasTeamPermission: (permission: TeamRole) => boolean;
}

type SocialAccountTeamHook = SocialAccountTeamState & SocialAccountTeamActions;

// Context for sharing the team state across components
const SocialAccountTeamContext = createContext<SocialAccountTeamHook | null>(
  null
);

export const useSocialAccountTeamContext = (): SocialAccountTeamHook => {
  const [state, setState] = useState<SocialAccountTeamState>({
    contexts: [],
    currentSocialAccountId: null,
    currentTeamId: null,
    isLoading: true,
    error: null,
  });

  // Load social account contexts from API
  const loadContexts = useCallback(async () => {
    try {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      const response = await fetch("/api/team/social-contexts");
      if (!response.ok) {
        throw new Error("Failed to load social account contexts");
      }

      const contexts: SocialAccountTeam[] = await response.json();

      setState((prev) => ({
        ...prev,
        contexts,
        isLoading: false,
        // Auto-select first available context if none selected
        currentSocialAccountId:
          prev.currentSocialAccountId || contexts[0]?.socialAccount.id || null,
        currentTeamId: prev.currentTeamId || contexts[0]?.teams[0]?.id || null,
      }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }));
    }
  }, []);

  // Switch to a specific social account and optional team
  const switchContext = useCallback(
    (socialAccountId: string, teamId?: string) => {
      setState((prev) => {
        const context = prev.contexts.find(
          (c) => c.socialAccount.id === socialAccountId
        );
        if (!context) {
          return { ...prev, error: "Social account context not found" };
        }

        // If teamId provided, verify it exists for this social account
        let selectedTeamId: string | null = null;
        if (teamId && context.teams.find((t) => t.id === teamId)) {
          selectedTeamId = teamId;
        } else {
          selectedTeamId = context.teams[0]?.id || null;
        }

        // Store selection in localStorage for persistence
        localStorage.setItem("selectedSocialAccountId", socialAccountId);
        if (selectedTeamId) {
          localStorage.setItem("selectedTeamId", selectedTeamId);
        }

        return {
          ...prev,
          currentSocialAccountId: socialAccountId,
          currentTeamId: selectedTeamId,
          error: null,
        };
      });
    },
    []
  );

  // Get the current context
  const getCurrentContext = useCallback((): SocialAccountTeam | null => {
    const { contexts, currentSocialAccountId } = state;
    return (
      contexts.find((c) => c.socialAccount.id === currentSocialAccountId) ||
      null
    );
  }, [state.contexts, state.currentSocialAccountId]);

  // Check if current context has specific team permission
  const hasTeamPermission = useCallback(
    (requiredRole: TeamRole): boolean => {
      const currentContext = getCurrentContext();
      if (!currentContext || !state.currentTeamId) return false;

      const currentTeam = currentContext.teams.find(
        (t) => t.id === state.currentTeamId
      );
      if (!currentTeam) return false;

      // Role hierarchy: owner > manager > admin > editor > reviewer > creator > viewer
      const roleHierarchy = {
        owner: 7,
        manager: 6,
        admin: 5,
        editor: 4,
        reviewer: 3,
        creator: 2,
        viewer: 1,
      };

      return (
        roleHierarchy[currentTeam.role as keyof typeof roleHierarchy] >=
        roleHierarchy[requiredRole as keyof typeof roleHierarchy]
      );
    },
    [getCurrentContext, state.currentTeamId]
  );

  // Refresh contexts (useful after team changes)
  const refreshContexts = useCallback(async () => {
    await loadContexts();
  }, [loadContexts]);

  // Load contexts on mount and restore selections from localStorage
  useEffect(() => {
    const storedSocialAccountId = localStorage.getItem(
      "selectedSocialAccountId"
    );
    const storedTeamId = localStorage.getItem("selectedTeamId");

    if (storedSocialAccountId) {
      setState((prev) => ({
        ...prev,
        currentSocialAccountId: storedSocialAccountId,
        currentTeamId: storedTeamId,
      }));
    }

    loadContexts();
  }, [loadContexts]);

  return {
    ...state,
    switchContext,
    refreshContexts,
    getCurrentContext,
    hasTeamPermission,
  };
};

// Provider component
export const SocialAccountTeamProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const teamContext = useSocialAccountTeamContext();

  return (
    <SocialAccountTeamContext.Provider value={teamContext}>
      {children}
    </SocialAccountTeamContext.Provider>
  );
};

// Hook to consume the context
export const useSocialAccountTeam = (): SocialAccountTeamHook => {
  const context = useContext(SocialAccountTeamContext);
  if (!context) {
    throw new Error(
      "useSocialAccountTeam must be used within SocialAccountTeamProvider"
    );
  }
  return context;
};

// Convenience hooks for common operations
export const useCurrentSocialAccount = () => {
  const { getCurrentContext } = useSocialAccountTeam();
  const currentContext = getCurrentContext();
  return currentContext?.socialAccount || null;
};

export const useCurrentTeam = () => {
  const { getCurrentContext, currentTeamId } = useSocialAccountTeam();
  const currentContext = getCurrentContext();
  return currentContext?.teams.find((t) => t.id === currentTeamId) || null;
};

export const useTeamPermissions = () => {
  const { hasTeamPermission } = useSocialAccountTeam();

  return {
    canInviteMembers: hasTeamPermission("admin"), // admin+ can invite
    canManageTeam: hasTeamPermission("admin"), // admin+ can manage
    canDeleteTeam: hasTeamPermission("owner"), // only owner can delete
    canPostContent: hasTeamPermission("creator"), // creator+ can post
    canEditContent: hasTeamPermission("editor"), // editor+ can edit
    canApproveContent: hasTeamPermission("reviewer"), // reviewer+ can approve
  };
};

export default useSocialAccountTeamContext;
