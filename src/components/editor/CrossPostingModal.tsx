import {
  IconBrandX,
  IconBrandLinkedin,
  IconBrandInstagram,
  IconBrandFacebook,
  IconBrandTiktok,
  IconCheck,
} from "@tabler/icons-react";
import { useState, useRef, useEffect } from "react";
import { useUserAccount } from "./context/account";
import { SelectedTeam, PlatformKey } from "@/types/drafts";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// Cross Posting Configuration Modal
interface CrossPostingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEnable: () => void;
  currentTeamId?: string; // Current team from editor context
  crossPostingEnabled?: boolean;
  currentDraft?: any;
  saveContent?: (content: any, immediate?: boolean) => Promise<void>;
  onDraftUpdate?: (updatedDraft: any) => void;
}

const CrossPostingModal: React.FC<CrossPostingModalProps> = ({
  isOpen,
  onClose,
  onEnable,
  currentTeamId,
  crossPostingEnabled,
  currentDraft,
  saveContent,
  onDraftUpdate,
}) => {
  const { socialAccountTeamMemberships } = useUserAccount();
  const [selectedTeams, setSelectedTeams] = useState<Set<string>>(new Set());
  const hasInitialized = useRef(false);

  // Auto-select current team or restore from draft when modal opens
  useEffect(() => {
    if (isOpen && !hasInitialized.current) {
      // If draft has selected teams, restore them
      const draftSelectedTeams =
        currentDraft?.metadata?.crossPostingSettings?.selectedTeams;
      if (
        draftSelectedTeams &&
        Array.isArray(draftSelectedTeams) &&
        draftSelectedTeams.length > 0
      ) {
        // Extract team IDs from SelectedTeam objects
        const teamIds = draftSelectedTeams.map((team: SelectedTeam) => team.id);
        setSelectedTeams(new Set(teamIds));
      } else if (currentTeamId) {
        setSelectedTeams(new Set([currentTeamId]));
      } else {
        setSelectedTeams(new Set());
      }
      hasInitialized.current = true;
    } else if (!isOpen) {
      setSelectedTeams(new Set());
      hasInitialized.current = false;
    }
  }, [isOpen, currentTeamId, currentDraft]);

  // Helper function to get provider icon
  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case "twitter":
        return <IconBrandX className="w-3 h-3 text-white" />;
      case "linkedIn":
        return <IconBrandLinkedin className="w-3 h-3 text-white" />;
      case "instagram":
        return <IconBrandInstagram className="w-3 h-3 text-white" />;
      case "facebook":
        return <IconBrandFacebook className="w-3 h-3 text-white" />;
      case "tiktok":
        return <IconBrandTiktok className="w-3 h-3 text-white" />;
      default:
        return <div className="w-3 h-3 bg-muted-foreground rounded-full" />;
    }
  };

  // Helper function to get provider background color
  const getProviderBgColor = (provider: string) => {
    switch (provider.toLowerCase()) {
      case "twitter":
        return "bg-black";
      case "linkedIn":
        return "bg-blue-600";
      case "instagram":
        return "bg-gradient-to-br from-purple-500 to-pink-500";
      case "facebook":
        return "bg-blue-700";
      case "tiktok":
        return "bg-black";
      default:
        return "bg-neutral-600";
    }
  };

  const handleCancel = () => {
    onClose();
  };

  const handleEnable = async () => {
    // Save selected teams to draft metadata
    if (currentDraft && saveContent) {
      // Convert team IDs to SelectedTeam objects with proper platform detection
      const selectedTeamObjects: SelectedTeam[] = Array.from(selectedTeams).map(
        (teamId) => {
          // Find the team in social account team memberships to get the platform
          let platform: PlatformKey = "twitter"; // fallback

          if (socialAccountTeamMemberships) {
            for (const membership of socialAccountTeamMemberships) {
              const team = membership.teams.find((t) => t.id === teamId);
              if (team) {
                // Use the social account's provider as the platform
                platform = membership.socialAccount.provider as PlatformKey;
                break;
              }
            }
          }

          return {
            id: teamId,
            platform,
          };
        }
      );

      const crossPostingSettings = {
        enabled: true,
        selectedTeams: selectedTeamObjects,
      };
      const updatedDraft = {
        ...currentDraft,
        metadata: {
          ...currentDraft.metadata,
          crossPostingSettings,
        },
      };
      await saveContent(updatedDraft, false);
      if (onDraftUpdate) {
        onDraftUpdate(updatedDraft);
      }
    }
    onEnable();
    onClose();
  };

  const handleResetDefaults = () => {
    setSelectedTeams(new Set());
  };

  const handleTeamToggle = (teamId: string) => {
    // Find the team to check if it has content
    const team = uniqueTeams.find((t) => t.id === teamId);
    if (team && !teamHasContent(team)) {
      return; // Don't allow selection if no content
    }

    setSelectedTeams((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(teamId)) {
        newSet.delete(teamId);
      } else {
        newSet.add(teamId);
      }
      return newSet;
    });
  };

  // Get all teams where user has at least editor role
  const availableTeams =
    socialAccountTeamMemberships?.flatMap((membership) =>
      membership.teams
        .filter((team) =>
          ["editor", "admin", "owner"].includes(team.role.toLowerCase())
        )
        .map((team) => ({
          ...team,
          socialAccount: membership.socialAccount,
        }))
    ) || [];

  // Remove duplicates by team ID
  const uniqueTeams = availableTeams.filter(
    (team, index, self) => index === self.findIndex((t) => t.id === team.id)
  );

  // Helper function to check if a team has content
  const teamHasContent = (team: any) => {
    if (!currentDraft?.posts) return false;

    const provider = team.socialAccount.provider;

    const posts = currentDraft.posts[provider];

    if (!Array.isArray(posts) || posts.length === 0) return false;

    // Check if any post has content (text or media)
    return posts.some((post: any) => {
      const hasText = post.content && post.content.trim().length > 0;
      const hasMedia = post.media?.mediaIds && post.media.mediaIds.length > 0;
      return hasText || hasMedia;
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleCancel}>
      <DialogContent
        className="sm:max-w-lg rounded-xl border border-neutral-200 dark:border-neutral-800 gradient-background p-0 overflow-hidden max-h-[80vh] fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-foreground p-4">
            Cross Posting
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 max-h-[60vh] overflow-y-auto">
          <div className="space-y-6">
            {/* Description */}
            <div className="space-y-3">
              <h3 className="text-lg font-medium text-foreground">
                Multi-Platform Publishing
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                Publish your content simultaneously across multiple teams and
                platforms to maximize your reach.
              </p>

              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700/30 rounded-lg p-3 mt-3">
                <p className="text-blue-800 dark:text-blue-300 text-sm">
                  <strong>Note:</strong> Only teams where you have editor
                  permissions or higher are shown. Content will be published to
                  all selected teams at the same time.
                </p>
              </div>
            </div>

            {/* Team Selection */}
            <div className="space-y-4">
              <h4 className="text-foreground font-medium">
                Select Teams ({selectedTeams.size} selected)
              </h4>

              {uniqueTeams.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p className="text-sm">
                    No teams with editor permissions found.
                  </p>
                  <p className="text-xs mt-1">
                    You need at least editor role to cross-post to a team.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {uniqueTeams.map((team) => {
                    const isSelected = selectedTeams.has(team.id);
                    const isOwner = team.role.toLowerCase() === "owner";
                    const displayAccount = isOwner
                      ? team.socialAccount
                      : team.ownerSocialAccount || team.socialAccount;
                    const hasContent = teamHasContent(team);

                    return (
                      <div
                        key={team.id}
                        className={`flex items-center justify-between p-4 rounded-lg border transition-all ${
                          hasContent
                            ? "cursor-pointer"
                            : "cursor-not-allowed opacity-50"
                        } ${
                          isSelected
                            ? "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700/50"
                            : hasContent
                              ? "bg-neutral-50 dark:bg-neutral-900/50 border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600"
                              : "bg-neutral-100 dark:bg-neutral-900/30 border-neutral-300 dark:border-neutral-800"
                        }`}
                        onClick={() => hasContent && handleTeamToggle(team.id)}
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-2">
                            {displayAccount.profileImageUrl && (
                              <div className="relative">
                                <img
                                  src={displayAccount.profileImageUrl}
                                  alt={
                                    (displayAccount.displayName ||
                                      displayAccount.username) ??
                                    undefined
                                  }
                                  className="w-8 h-8 rounded-full"
                                />
                                {/* Provider icon overlay */}
                                <div
                                  className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 ${getProviderBgColor(displayAccount.provider)} rounded-full border-2 border-background flex items-center justify-center`}
                                >
                                  {getProviderIcon(displayAccount.provider)}
                                </div>
                              </div>
                            )}
                            <div>
                              <p className="text-foreground font-medium">
                                {team.name}
                              </p>
                              <div className="text-muted-foreground text-sm">
                                <p>
                                  @{displayAccount.username} • {team.role}
                                  {!isOwner && " (via owner)"}
                                </p>
                                {!hasContent && (
                                  <p className="text-red-400 text-xs mt-0.5">
                                    No content for {displayAccount.provider}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="relative group">
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={isSelected}
                            onChange={() => handleTeamToggle(team.id)}
                          />
                          <div
                            className={`w-11 h-6 rounded-full shadow-inner transition-colors duration-200 ease-in-out border ${
                              isSelected
                                ? "bg-blue-500 border-blue-400"
                                : hasContent
                                  ? "bg-neutral-300 dark:bg-neutral-700 border-neutral-400 dark:border-neutral-600"
                                  : "bg-neutral-400 dark:bg-neutral-600 border-neutral-500"
                            }`}
                          >
                            <div
                              className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                isSelected ? "translate-x-6" : "translate-x-1"
                              } translate-y-1`}
                            ></div>
                          </div>

                          {/* Tooltip for disabled state */}
                          {!hasContent && (
                            <div className="absolute right-0 top-8 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-10">
                              <div className="bg-neutral-100 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 rounded-lg px-3 py-2 text-xs text-foreground whitespace-nowrap shadow-lg">
                                No content for {displayAccount.provider}
                                <div className="absolute -top-1 right-4 w-2 h-2 bg-neutral-100 dark:bg-neutral-800 border-l border-t border-neutral-300 dark:border-neutral-700 transform rotate-45"></div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Preview */}
              {selectedTeams.size > 0 && (
                <div className="bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-200 dark:border-neutral-700 rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-500/20 flex items-center justify-center">
                      <IconCheck className="w-4 h-4 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <p className="text-foreground font-medium">
                        Publishing Preview
                      </p>
                      <p className="text-muted-foreground text-sm">
                        Your post will be published to {selectedTeams.size} team
                        {selectedTeams.size > 1 ? "s" : ""} simultaneously
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 py-3 border-t border-neutral-300 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950">
          <button
            onClick={handleResetDefaults}
            className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium leading-none"
          >
            Clear all
          </button>
          <div className="flex items-center gap-3">
            <button
              onClick={handleCancel}
              className="px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground leading-none"
            >
              Cancel
            </button>
            <button
              onClick={handleEnable}
              disabled={selectedTeams.size === 0}
              className="px-4 py-3 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed leading-none"
            >
              {crossPostingEnabled
                ? "Save post settings"
                : "Enable cross posting"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CrossPostingModal;
