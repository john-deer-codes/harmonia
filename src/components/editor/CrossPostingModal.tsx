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
        setSelectedTeams(new Set(draftSelectedTeams));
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
    switch (provider.toLowerCase()) {
      case "twitter":
        return <IconBrandX className="w-3 h-3 text-white" />;
      case "linkedin":
        return <IconBrandLinkedin className="w-3 h-3 text-white" />;
      case "instagram":
        return <IconBrandInstagram className="w-3 h-3 text-white" />;
      case "facebook":
        return <IconBrandFacebook className="w-3 h-3 text-white" />;
      case "tiktok":
        return <IconBrandTiktok className="w-3 h-3 text-white" />;
      default:
        return <div className="w-3 h-3 bg-neutral-500 rounded-full" />;
    }
  };

  // Helper function to get provider background color
  const getProviderBgColor = (provider: string) => {
    switch (provider.toLowerCase()) {
      case "twitter":
        return "bg-black";
      case "linkedin":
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
      const crossPostingSettings = {
        enabled: true,
        selectedTeams: Array.from(selectedTeams),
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

  return (
    <Dialog open={isOpen} onOpenChange={handleCancel}>
      <DialogContent
        className="sm:max-w-lg rounded-xl border border-neutral-800 bg-gradient-to-b from-neutral-900 to-neutral-950 shadow-2xl p-0 overflow-hidden max-h-[80vh] fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
        style={{ boxShadow: "0 8px 32px 0 rgba(0,0,0,0.35)" }}
      >
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-white p-4">
            Cross Posting
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 max-h-[60vh] overflow-y-auto">
          <div className="space-y-6">
            {/* Description */}
            <div className="space-y-3">
              <h3 className="text-lg font-medium text-white">
                Multi-Platform Publishing
              </h3>
              <p className="text-neutral-300 leading-relaxed">
                Publish your content simultaneously across multiple teams and
                platforms to maximize your reach.
              </p>

              <div className="bg-blue-900/20 border border-blue-700/30 rounded-lg p-3 mt-3">
                <p className="text-blue-300 text-sm">
                  <strong>Note:</strong> Only teams where you have editor
                  permissions or higher are shown. Content will be published to
                  all selected teams at the same time.
                </p>
              </div>
            </div>

            {/* Team Selection */}
            <div className="space-y-4">
              <h4 className="text-white font-medium">
                Select Teams ({selectedTeams.size} selected)
              </h4>

              {uniqueTeams.length === 0 ? (
                <div className="text-center py-8 text-neutral-400">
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

                    return (
                      <div
                        key={team.id}
                        className={`flex items-center justify-between p-4 rounded-lg border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-blue-900/20 border-blue-700/50"
                            : "bg-neutral-900/50 border-neutral-700 hover:border-neutral-600"
                        }`}
                        onClick={() => handleTeamToggle(team.id)}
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
                                  className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 ${getProviderBgColor(displayAccount.provider)} rounded-full border-2 border-neutral-900 flex items-center justify-center`}
                                >
                                  {getProviderIcon(displayAccount.provider)}
                                </div>
                              </div>
                            )}
                            <div>
                              <p className="text-white font-medium">
                                {team.name}
                              </p>
                              <p className="text-neutral-400 text-sm">
                                @{displayAccount.username} • {team.role}
                                {!isOwner && " (via owner)"}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="relative">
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
                                : "bg-neutral-700 border-neutral-600"
                            }`}
                          >
                            <div
                              className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                isSelected ? "translate-x-6" : "translate-x-1"
                              } translate-y-1`}
                            ></div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Preview */}
              {selectedTeams.size > 0 && (
                <div className="bg-neutral-900/50 border border-neutral-700 rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center">
                      <IconCheck className="w-4 h-4 text-green-400" />
                    </div>
                    <div>
                      <p className="text-white font-medium">
                        Publishing Preview
                      </p>
                      <p className="text-neutral-400 text-sm">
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
        <div className="flex items-center justify-between p-6 border-t border-neutral-800 bg-neutral-950">
          <button
            onClick={handleResetDefaults}
            className="text-neutral-400 hover:text-white transition-colors text-sm font-medium"
          >
            Clear all
          </button>
          <div className="flex gap-3">
            <button
              onClick={handleCancel}
              className="px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleEnable}
              disabled={selectedTeams.size === 0}
              className="px-6 py-2.5 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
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
