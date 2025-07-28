// /components/team/InviteMemberModal.tsx
import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Mail, AtSign } from "lucide-react";
import { cn } from "@/lib/utils";
import { TeamRole } from "@prisma/client";
import { useUserAccount } from "@/components/editor/context/account";

interface InviteMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInvite: (email: string, role: TeamRole, handle: string) => Promise<void>;
  isLoading: boolean;
  selectedSocialAccountId?: string;
  selectedTeamId?: string;
}

interface SocialAccount {
  id: string;
  provider: string;
  username: string;
  displayName: string;
}

const getPlatformInfo = (provider: string) => {
  const platforms = {
    twitter: {
      name: "Twitter/X",
      placeholder: "@username",
      label: "Twitter/X Handle",
    },
    linkedIn: {
      name: "LinkedIn",
      placeholder: "linkedin-profile-url or username",
      label: "LinkedIn Profile",
    },
    tiktok: {
      name: "TikTok",
      placeholder: "@username",
      label: "TikTok Handle",
    },
    instagram: {
      name: "Instagram",
      placeholder: "@username",
      label: "Instagram Handle",
    },
    youtube: {
      name: "YouTube",
      placeholder: "@channelname or channel URL",
      label: "YouTube Channel",
    },
  };

  return (
    platforms[provider as keyof typeof platforms] || {
      name: provider.charAt(0).toUpperCase() + provider.slice(1),
      placeholder: "@username",
      label: `${provider.charAt(0).toUpperCase() + provider.slice(1)} Handle`,
    }
  );
};

const roleDescriptions = {
  manager:
    "Campaign management, team oversight, all analytics, can approve content",
  admin: "Content management, scheduling, team collaboration, basic analytics",
  editor:
    "Content creation, scheduling, basic analytics, can submit for approval",
  reviewer: "Content approval and moderation only, read-only analytics",
  creator: "Content creation only, limited scheduling, no analytics",
  viewer: "Read-only access to content and basic analytics",
};

export const InviteMemberModal: React.FC<InviteMemberModalProps> = ({
  isOpen,
  onClose,
  onInvite,
  isLoading,
  selectedSocialAccountId,
  selectedTeamId,
}) => {
  const [email, setEmail] = useState("");
  const [handle, setHandle] = useState("");
  const [role, setRole] = useState<TeamRole>("creator");
  const [loadingAccount, setLoadingAccount] = useState(false);

  // Get current social account and team from context
  const {
    getCurrentSocialAccount,
    getCurrentTeam,
    getTeamSocialAccount,
    currentSocialAccountId,
    currentTeamId,
    socialAccountTeamMemberships,
  } = useUserAccount();

  const currentSocialAccount = getCurrentSocialAccount?.();
  const currentTeam = getCurrentTeam?.();

  // Use the selected social account ID from props, or fall back to context
  const targetSocialAccountId =
    selectedSocialAccountId || currentSocialAccountId;
  const targetTeamId = selectedTeamId || currentTeamId;

  // Get the social account that owns the current team
  const getTeamOwnerSocialAccount = () => {
    if (!targetTeamId || !socialAccountTeamMemberships) return null;

    for (const membership of socialAccountTeamMemberships) {
      const team = membership.teams.find((t) => t.id === targetTeamId);
      if (team) {
        // Return the team owner's social account
        return team.ownerSocialAccount || membership.socialAccount;
      }
    }
    return null;
  };

  const teamOwnerSocialAccount = getTeamOwnerSocialAccount();

  // Get social account data when modal opens
  useEffect(() => {
    if (isOpen && targetSocialAccountId) {
      setLoadingAccount(true);

      // If we have the team owner's social account data, use it directly
      if (teamOwnerSocialAccount) {
        setLoadingAccount(false);
        return;
      }

      // Otherwise, try to fetch it from the API
      fetch(`/api/team/members?socialAccountId=${targetSocialAccountId}`)
        .then((res) => res.json())
        .then((data) => {
          console.log("Team data:", data); // Debug log

          // Extract the current social account from the team data
          if (data.team?.ownerSocialAccount) {
            // Use the owner's social account
            const ownerAccount = data.team.ownerSocialAccount;
            // No need to set state since we're using context data
          } else if (data.members && data.members.length > 0) {
            // Fallback: get from first member's social account
            const firstMember = data.members[0];
            if (firstMember.socialAccount) {
              // No need to set state since we're using context data
            }
          }
        })
        .catch(console.error)
        .finally(() => setLoadingAccount(false));
    }
  }, [isOpen, targetSocialAccountId, teamOwnerSocialAccount]);

  // Get platform info from team owner's social account
  const platformInfo = teamOwnerSocialAccount
    ? getPlatformInfo(teamOwnerSocialAccount.provider)
    : null;

  const handleSubmit = async () => {
    if (!email.trim() || !handle.trim()) return;

    // Normalize handle by removing @ symbol if present
    const normalizedHandle = handle.trim().replace(/^@/, "");

    await onInvite(email.trim(), role, normalizedHandle);
    setEmail("");
    setHandle("");
    setRole("creator");
  };

  const handleClose = () => {
    if (!isLoading) {
      setEmail("");
      setHandle("");
      setRole("creator");
      onClose();
    }
  };

  const isFormValid = email.trim() && handle.trim();

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => !isLoading && !open && handleClose()}
    >
      <DialogContent className="sm:max-w-md max-w-[95vw] mx-auto rounded-xl border border-neutral-800 bg-black shadow-lg">
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-white">
            <Mail className="mr-2 h-5 w-5 text-blue-400" />
            Invite Team Member
          </DialogTitle>
          <DialogDescription className="text-neutral-400">
            {platformInfo ? (
              <>
                Send an invitation to add a new team member to your{" "}
                <span className="text-blue-400">{platformInfo.name}</span> team.
              </>
            ) : (
              "Send an invitation to add a new team member to your team."
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Email Field */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-neutral-300 flex items-center gap-2">
              <Mail className="h-4 w-4 text-blue-400" />
              Email Address *
            </label>
            <Input
              type="email"
              placeholder="team@member.com"
              value={email}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setEmail(e.target.value)
              }
              disabled={isLoading}
              className="bg-neutral-900 border-neutral-700 text-white placeholder:text-neutral-500 focus:border-blue-500 focus:ring-blue-500"
            />
          </div>

          {/* Platform Handle Field */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-neutral-300 flex items-center gap-2">
              <AtSign className="h-4 w-4 text-blue-400" />
              {platformInfo ? platformInfo.label : "Platform Handle"} *
            </label>
            {loadingAccount ? (
              <div className="flex items-center gap-2 p-3 bg-neutral-900 border border-neutral-700 rounded-md">
                <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                <span className="text-neutral-400 text-sm">
                  Loading platform info...
                </span>
              </div>
            ) : (
              <Input
                type="text"
                placeholder={
                  platformInfo ? platformInfo.placeholder : "@username"
                }
                value={handle}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setHandle(e.target.value)
                }
                disabled={isLoading}
                className="bg-neutral-900 border-neutral-700 text-white placeholder:text-neutral-500 focus:border-blue-500 focus:ring-blue-500"
              />
            )}
            <div className="text-xs text-neutral-500">
              {platformInfo ? (
                <>
                  Enter their{" "}
                  <span className="text-blue-400 font-medium">
                    {platformInfo.name}
                  </span>{" "}
                  username (with or without @ symbol)
                </>
              ) : (
                "Enter their platform username (with or without @ symbol)"
              )}
            </div>
          </div>

          {/* Role Field */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-neutral-300">
              Team Role *
            </label>
            <Select
              value={role}
              onValueChange={(value: TeamRole) => setRole(value)}
              disabled={isLoading}
            >
              <SelectTrigger className="bg-neutral-900 border-neutral-700 text-white focus:border-blue-500 focus:ring-blue-500">
                <SelectValue>
                  {role.charAt(0).toUpperCase() + role.slice(1)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-neutral-900 border-neutral-700 z-50">
                <SelectItem
                  value="manager"
                  className="text-white hover:bg-neutral-800 py-3 px-3"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-medium text-sm">Manager</span>
                    <span className="text-xs text-neutral-400 leading-relaxed">
                      {roleDescriptions.manager}
                    </span>
                  </div>
                </SelectItem>
                <SelectItem
                  value="admin"
                  className="text-white hover:bg-neutral-800 py-3 px-3"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-medium text-sm">Admin</span>
                    <span className="text-xs text-neutral-400 leading-relaxed">
                      {roleDescriptions.admin}
                    </span>
                  </div>
                </SelectItem>
                <SelectItem
                  value="editor"
                  className="text-white hover:bg-neutral-800 py-3 px-3"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-medium text-sm">Editor</span>
                    <span className="text-xs text-neutral-400 leading-relaxed">
                      {roleDescriptions.editor}
                    </span>
                  </div>
                </SelectItem>
                <SelectItem
                  value="reviewer"
                  className="text-white hover:bg-neutral-800 py-3 px-3"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-medium text-sm">Reviewer</span>
                    <span className="text-xs text-neutral-400 leading-relaxed">
                      {roleDescriptions.reviewer}
                    </span>
                  </div>
                </SelectItem>
                <SelectItem
                  value="creator"
                  className="text-white hover:bg-neutral-800 py-3 px-3"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-medium text-sm">Creator</span>
                    <span className="text-xs text-neutral-400 leading-relaxed">
                      {roleDescriptions.creator}
                    </span>
                  </div>
                </SelectItem>
                <SelectItem
                  value="viewer"
                  className="text-white hover:bg-neutral-800 py-3 px-3"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-medium text-sm">Viewer</span>
                    <span className="text-xs text-neutral-400 leading-relaxed">
                      {roleDescriptions.viewer}
                    </span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Info container */}
        <div className="relative my-2 overflow-hidden rounded-lg bg-neutral-900 p-4 border border-neutral-800">
          <div className="text-sm text-neutral-300">
            The invited member will receive an email with a secure invitation
            link. They'll need to connect their{" "}
            {platformInfo ? platformInfo.name : "social"} account to join your
            team.
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={handleClose}
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 sm:w-auto"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isLoading || !isFormValid}
            className="inline-flex w-full items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-70 sm:w-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending Invite...
              </>
            ) : (
              <>
                <Mail className="mr-2 h-4 w-4" />
                Send Invite
              </>
            )}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
