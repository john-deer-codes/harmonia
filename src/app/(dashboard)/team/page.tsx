// // /app/team/page.tsx
"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  UserPlus,
  Search,
  Filter,
  Trash2,
  MoreVertical,
  Mail,
  Loader2,
  Eye,
  Copy,
  Check,
  Menu,
  Edit,
  Settings,
  Shield,
  UserX,
} from "lucide-react";
import {
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandLinkedin,
  IconBrandTiktok,
  IconBrandX,
} from "@tabler/icons-react";
import { InviteMemberModal } from "@/components/team/InviteMemberModal";
import { useUserAccount } from "@/components/editor/context/account";
import SocialAccountsSettings from "@/components/settings/SocialAccountsSettings";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { TeamRole } from "@prisma/client";

interface PendingInvite {
  id: string;
  email: string;
  role: TeamRole;
  sentAt: Date;
  expiresAt: Date;
  status: "pending" | "expired";
  inviteLink?: string;
  token?: string;
}

interface TeamMember {
  id: string;
  handle: string;
  publicKey?: string;
  role: TeamRole;
  addedAt: Date;
  lastActive: Date;
  socialAccountId?: string; // Add social account ID for current user check
}

interface TeamInvite {
  id: string;
  email: string;
  role: TeamRole;
  teamId: string;
  status: "pending" | "accepted" | "expired" | "revoked";
  token: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt?: string;
  createdBy: string;
}

interface TeamMemberData {
  id: string;
  teamId: string;
  userId: string;
  role:
    | "owner"
    | "manager"
    | "admin"
    | "editor"
    | "reviewer"
    | "creator"
    | "viewer";
  joinedAt: string;
  user: {
    name: string;
    username: string;
    profileImageUrl?: string;
    walletAddress?: string;
  };
}

interface UserTeam {
  id: string;
  name: string;
  description?: string;
  role:
    | "owner"
    | "manager"
    | "admin"
    | "editor"
    | "reviewer"
    | "creator"
    | "viewer";
  memberCount: number;
  createdAt: Date;
  isCurrentTeam: boolean;
  provider?: string; // Add provider field
}

interface DeleteConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  memberKey: string;
  isLoading: boolean;
}

interface ExistingInvite {
  id: string;
  email: string;
  role: TeamRole;
  handle: string;
  createdAt: string;
  token: string;
}

interface ConflictDialogState {
  isOpen: boolean;
  existingInvite?: ExistingInvite;
  newInviteData?: {
    email: string;
    role: TeamRole;
    handle: string;
  };
  suggestion?: string;
}

interface ConflictDialogProps {
  isOpen: boolean;
  onClose: () => void;
  existingInvite: ExistingInvite;
  newInviteData: {
    email: string;
    role: TeamRole;
    handle: string;
  };
  suggestion: string;
  onRevokeAndRecreate: () => Promise<void>;
  isLoading: boolean;
}

// Pastel color map for role badges
const ROLE_COLOR_MAP: Record<string, string> = {
  owner: "bg-pink-400 text-foreground",
  manager: "bg-orange-400 text-foreground",
  admin: "bg-blue-400 text-foreground",
  editor: "bg-teal-400 text-foreground",
  reviewer: "bg-purple-400 text-foreground",
  creator: "bg-green-400 text-foreground",
  viewer: "bg-gray-400 text-foreground",
};

const getRoleBadgeClass = (role: string) =>
  ROLE_COLOR_MAP[role] ?? "bg-muted text-foreground";

const ConflictDialog: React.FC<ConflictDialogProps> = ({
  isOpen,
  onClose,
  existingInvite,
  newInviteData,
  suggestion,
  onRevokeAndRecreate,
  isLoading,
}) => {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => !isLoading && !open && onClose()}
    >
      <DialogContent className="sm:max-w-md max-w-[95vw] mx-auto rounded-xl border border-border bg-background shadow-lg">
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-foreground">
            <Mail className="mr-2 h-5 w-5 text-orange-400" />
            Invitation Already Exists
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            There's already a pending invitation for this person with a
            different role.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Existing Invite Info */}
          <div className="rounded-lg border border-border bg-card p-4">
            <h4 className="text-sm font-medium text-foreground mb-2">
              Existing Invitation:
            </h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Email:</span>
                <span className="text-foreground">{existingInvite.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Handle:</span>
                <span className="text-foreground">{existingInvite.handle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Current Role:</span>
                <Badge className={getRoleBadgeClass(existingInvite.role)}>
                  {existingInvite.role}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Sent:</span>
                <span className="text-foreground">
                  {new Date(existingInvite.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          {/* New Invite Info */}
          <div className="rounded-lg border border-orange-600 bg-orange-950/20 p-4">
            <h4 className="text-sm font-medium text-foreground mb-2">
              New Invitation (requested):
            </h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Email:</span>
                <span className="text-foreground">{newInviteData.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Handle:</span>
                <span className="text-foreground">{newInviteData.handle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">New Role:</span>
                <Badge className={getRoleBadgeClass(newInviteData.role)}>
                  {newInviteData.role}
                </Badge>
              </div>
            </div>
          </div>

          {/* Suggestion */}
          <div className="rounded-lg border border-blue-600 bg-blue-950/20 p-4">
            <p className="text-sm text-blue-200">{suggestion}</p>
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-card focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 sm:w-auto"
          >
            Cancel
          </button>
          <button
            onClick={onRevokeAndRecreate}
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center rounded-full bg-orange-500 px-4 py-2.5 text-sm font-medium text-foreground transition-all hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-70 sm:w-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              "Revoke & Send New Invite"
            )}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  memberKey,
  isLoading,
}) => {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => !isLoading && !open && onClose()}
    >
      <DialogContent className="sm:max-w-md max-w-[95vw] mx-auto rounded-xl border border-border bg-background shadow-lg">
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-foreground">
            <Trash2 className="mr-2 h-5 w-5 text-red-400" />
            Remove Team Member
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Are you sure you want to remove the team member with handle:{" "}
            <span className="font-mono break-words text-blue-400">
              {memberKey}
            </span>
            ? This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {/* Twitter-style warning container */}
        <div className="relative my-2 overflow-hidden rounded-lg bg-card p-4 border border-border">
          <div className="text-sm text-muted-foreground">
            This will permanently remove the member from your team and revoke
            their access.
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-card focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 sm:w-auto"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center rounded-full bg-red-600 px-4 py-2.5 text-sm font-medium text-foreground transition-all hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-70 sm:w-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Removing...
              </>
            ) : (
              "Remove Member"
            )}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

interface AddMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (key: string, role: "admin" | "creator") => Promise<void>;
  isLoading: boolean;
}

const AddMemberModal: React.FC<AddMemberModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  isLoading,
}) => {
  const [newMemberKey, setNewMemberKey] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"admin" | "creator">(
    "creator"
  );

  const handleSubmit = () => {
    if (!newMemberKey) return;
    onAdd(newMemberKey, newMemberRole);
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => !isLoading && !open && onClose()}
    >
      <DialogContent className="sm:max-w-md max-w-[95vw] mx-auto rounded-xl border border-border bg-background shadow-lg">
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-foreground">
            <UserPlus className="mr-2 h-5 w-5 text-blue-400" />
            Add New Team Member
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Enter the public key and role for the new team member.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">
              Solana Public Key
            </label>
            <Input
              placeholder="Enter public key..."
              value={newMemberKey}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setNewMemberKey(e.target.value)
              }
              disabled={isLoading}
              className="bg-card border-border text-foreground placeholder:text-muted-foreground focus:border-blue-500 focus:ring-blue-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">
              Role
            </label>
            <Select
              value={newMemberRole}
              onValueChange={(value: "admin" | "creator") =>
                setNewMemberRole(value)
              }
              disabled={isLoading}
            >
              <SelectTrigger className="bg-card border-border text-foreground focus:border-blue-500 focus:ring-blue-500">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent className="bg-card border-border">
                <SelectItem
                  value="admin"
                  className="text-foreground hover:bg-muted"
                >
                  Admin
                </SelectItem>
                <SelectItem
                  value="creator"
                  className="text-foreground hover:bg-muted"
                >
                  Creator
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-card focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 sm:w-auto"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isLoading || !newMemberKey}
            className="inline-flex w-full items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-70 sm:w-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Adding...
              </>
            ) : (
              "Add Member"
            )}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default function TeamManagementPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | TeamRole>("all");
  const [showAddMember, setShowAddMember] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [isDeletingMember, setIsDeletingMember] = useState(false);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  // Get current social account and team from context
  const {
    currentSocialAccountId,
    getCurrentTeam,
    switchSocialAccount,
    socialAccountTeamMemberships,
    socialAccounts,
  } = useUserAccount();
  const currentTeam = getCurrentTeam?.();

  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    memberId: string;
    memberKey: string;
  }>({ isOpen: false, memberId: "", memberKey: "" });

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [showInviteMember, setShowInviteMember] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const [userTeams, setUserTeams] = useState<UserTeam[]>([]);
  const [isRevokingInvite, setIsRevokingInvite] = useState(false);
  const [conflictDialog, setConflictDialog] = useState<ConflictDialogState>({
    isOpen: false,
  });

  // Get current user's role in the team
  const getCurrentUserRole = () => {
    if (!currentSocialAccountId || !teamMembers.length) return null;
    const currentMember = teamMembers.find(
      (member) => member.socialAccountId === currentSocialAccountId
    );
    return currentMember?.role || null;
  };

  // Check if current user can invite members based on role
  const canInviteMembers = () => {
    const currentRole = getCurrentUserRole();
    // Only owner, manager, and admin can invite members
    return currentRole && ["owner", "manager", "admin"].includes(currentRole);
  };

  // Get social account provider for a team
  const getTeamProvider = (teamId: string): string | null => {
    if (!socialAccountTeamMemberships) return null;

    for (const membership of socialAccountTeamMemberships) {
      const team = membership.teams.find((t) => t.id === teamId);
      if (team) {
        // Return the team owner's social account provider, or fallback to the membership's social account
        return (
          team.ownerSocialAccount?.provider || membership.socialAccount.provider
        );
      }
    }
    return null;
  };

  // Render social media icon based on provider
  const getSocialMediaIcon = (
    provider: string | null,
    size: "sm" | "md" = "md"
  ) => {
    if (!provider) return null;

    const iconSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";
    const iconProps = { className: iconSize, size: size === "sm" ? 16 : 20 };

    switch (provider.toLowerCase()) {
      case "twitter":
      case "x":
        return (
          <IconBrandX {...iconProps} className={`${iconSize} text-blue-400`} />
        );
      case "instagram":
        return (
          <IconBrandInstagram
            {...iconProps}
            className={`${iconSize} text-pink-500`}
          />
        );
      case "linkedin":
      case "linkedin":
        return (
          <IconBrandLinkedin
            {...iconProps}
            className={`${iconSize} text-blue-600`}
          />
        );
      case "tiktok":
        return (
          <IconBrandTiktok
            {...iconProps}
            className={`${iconSize} text-black dark:text-foreground`}
          />
        );
      case "facebook":
        return (
          <IconBrandFacebook
            {...iconProps}
            className={`${iconSize} text-blue-700`}
          />
        );
      default:
        return null;
    }
  };

  // Function to copy invite link to clipboard
  const copyInviteLink = async (inviteLink: string, inviteId: string) => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedLinkId(inviteId);
      toast.success("Invite link copied to clipboard!");

      // Reset the copied state after 2 seconds
      setTimeout(() => {
        setCopiedLinkId(null);
      }, 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
      toast.error("Failed to copy invite link. Please try again.");
    }
  };

  // Function to handle team switching
  const handleTeamSwitch = useCallback(
    (team: UserTeam) => {
      if (!switchSocialAccount || !socialAccountTeamMemberships) {
        toast.error("Unable to switch teams");
        return;
      }

      // Find which social account owns this team
      for (const membership of socialAccountTeamMemberships) {
        const teamMembership = membership.teams.find((t) => t.id === team.id);
        if (teamMembership) {
          // Switch to this social account and team
          switchSocialAccount(membership.socialAccount.id, team.id);
          toast.success(`Switched to team: ${team.name}`);
          return;
        }
      }

      toast.error("Could not find social account for this team");
    },
    [switchSocialAccount, socialAccountTeamMemberships]
  );

  useEffect(() => {
    const fetchTeamData = async () => {
      // Don't fetch data if no social account or team is selected
      if (!currentSocialAccountId || !currentTeam?.id) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        // Fetch team members using both socialAccountId and teamId
        const membersResponse = await fetch(
          `/api/team/members?socialAccountId=${currentSocialAccountId}&teamId=${currentTeam.id}`
        );
        if (!membersResponse.ok)
          throw new Error("Failed to fetch team members");
        const membersData = await membersResponse.json();

        console.dir(membersData, { depth: null });

        // Transform API data to match your component's expected format
        const formattedMembers = membersData.members.map((member: any) => ({
          id: member.id,
          publicKey:
            member.socialAccount?.user?.walletAddress ||
            member.socialAccount?.username,
          handle:
            member.socialAccount?.username || member.socialAccount?.user?.name,
          role: member.role,
          addedAt: new Date(member.joinedAt),
          lastActive: new Date(),
          socialAccountId: member.socialAccount?.id, // Add social account ID for current user check
        }));

        setTeamMembers(formattedMembers);

        // Fetch pending invites using both socialAccountId and teamId
        const invitesResponse = await fetch(
          `/api/team/invite?socialAccountId=${currentSocialAccountId}&teamId=${currentTeam.id}`
        );
        if (!invitesResponse.ok) throw new Error("Failed to fetch invites");
        const invitesData = await invitesResponse.json();

        // Transform invites data
        const formattedInvites = invitesData.invites.map(
          (invite: TeamInvite) => ({
            id: invite.id,
            email: invite.email,
            role: invite.role,
            sentAt: new Date(invite.createdAt),
            expiresAt: new Date(invite.expiresAt),
            status: invite.status,
            token: invite.token,
            inviteLink: `${window.location.origin}/team/join?token=${invite.token}`,
          })
        );

        setPendingInvites(formattedInvites);

        // Fetch user's teams
        const userTeamsResponse = await fetch("/api/users/teams");
        if (!userTeamsResponse.ok)
          throw new Error("Failed to fetch user teams");
        const userTeamsData = await userTeamsResponse.json();

        // Transform teams data
        const formattedUserTeams = userTeamsData.map((team: any) => ({
          id: team.id,
          name: team.name,
          description: team.description || "",
          role: team.role,
          memberCount: team.memberCount,
          createdAt: new Date(team.createdAt),
          isCurrentTeam: team.id === currentTeam?.id,
          recentMembers: team.recentMembers,
          pendingInvites: team.pendingInvites,
          provider: team.provider, // Add provider field
        }));

        setUserTeams(formattedUserTeams);
      } catch (error) {
        console.error("Error fetching team data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTeamData();
  }, [currentSocialAccountId, currentTeam?.id]);

  const filteredMembers = teamMembers.filter((member) => {
    const matchesSearch =
      member.handle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (member.publicKey?.toLowerCase().includes(searchQuery.toLowerCase()) ??
        false);
    const matchesRole = roleFilter === "all" || member.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const handleAddMember = async (
    publicKey: string,
    role: "admin" | "creator"
  ): Promise<void> => {
    if (!currentSocialAccountId || !currentTeam?.id) {
      toast.error("Please select a social account and team first");
      return;
    }

    setIsAddingMember(true);
    try {
      const response = await fetch(
        `/api/team/members?socialAccountId=${currentSocialAccountId}&teamId=${currentTeam.id}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            targetSocialAccountId: publicKey,
            role,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to add team member");
      }

      const data = await response.json();

      // Format the new member data and add to state
      const newMember: TeamMember = {
        id: data.member.id,
        handle:
          data.member.socialAccount?.username ||
          data.member.socialAccount?.user?.name,
        publicKey:
          data.member.socialAccount?.user?.walletAddress ||
          data.member.socialAccount?.username,
        role: data.member.role,
        addedAt: new Date(data.member.joinedAt || new Date().toISOString()),
        lastActive: new Date(),
      };

      setTeamMembers([...teamMembers, newMember]);
      setShowAddMember(false);
      toast.success("Team member added successfully!");
    } catch (error) {
      console.error("Error adding member:", error);
      toast.error("Failed to add team member");
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!currentSocialAccountId || !currentTeam?.id) {
      toast.error("Please select a social account and team first");
      return;
    }

    setIsDeletingMember(true);
    try {
      const response = await fetch(
        `/api/team/members/${memberId}?socialAccountId=${currentSocialAccountId}&teamId=${currentTeam.id}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to remove team member");
      }

      // If successful, update the local state
      setTeamMembers(teamMembers.filter((member) => member.id !== memberId));
      setDeleteModal({ isOpen: false, memberId: "", memberKey: "" });
      toast.success("Team member removed successfully!");
    } catch (error) {
      console.error("Error removing member:", error);
      toast.error("Failed to remove team member");
    } finally {
      setIsDeletingMember(false);
    }
  };

  const handleInviteMember = async (
    email: string,
    role: TeamRole,
    handle: string
  ) => {
    if (!currentSocialAccountId || !currentTeam?.id) {
      toast.error("Please select a social account and team first");
      return;
    }

    setIsInviting(true);
    try {
      const response = await fetch(
        `/api/team/invite?socialAccountId=${currentSocialAccountId}&teamId=${currentTeam.id}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            role,
            handle,
          }),
        }
      );

      const data = await response.json();

      if (data.success) {
        console.log(" data invite , ", data);
        // Add to pending invites with invite link
        setPendingInvites((prev) => [
          ...prev,
          {
            id: data.invite.teamId,
            email: data.invite.email,
            role: data.invite.role,
            sentAt: new Date(),
            expiresAt: new Date(data.invite.expiresAt),
            status: "pending",
            token: data.invite.token,
            inviteLink: `${window.location.origin}/team/join?token=${data.invite.token}`,
          },
        ]);
        setShowInviteMember(false);
        toast.success("Invitation sent successfully!");
      } else if (response.status === 409 && data.existingInvite) {
        // Handle duplicate invite - show conflict dialog
        setShowInviteMember(false);
        setConflictDialog({
          isOpen: true,
          existingInvite: data.existingInvite,
          newInviteData: { email, role, handle },
          suggestion: data.suggestion,
        });
      } else {
        // Handle other errors
        console.error("Failed to send invite:", data.error);
        toast.error(data.error || "Failed to send invitation");
      }
    } catch (error) {
      console.error("Error sending invite:", error);
      toast.error("Failed to send invitation");
    } finally {
      setIsInviting(false);
    }
  };

  const handleRevokeInvite = async (inviteToken: string) => {
    if (!currentSocialAccountId || !currentTeam?.id) {
      toast.error("Please select a social account and team first");
      return;
    }

    setIsRevokingInvite(true);
    try {
      const response = await fetch(
        `/api/team/invite?socialAccountId=${currentSocialAccountId}&teamId=${currentTeam.id}&token=${inviteToken}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to revoke invitation");
      }

      // Remove the invite from the local state
      setPendingInvites((prev) =>
        prev.filter((invite) => invite.token !== inviteToken)
      );

      toast.success("Invitation revoked successfully!");
    } catch (error) {
      console.error("Error revoking invite:", error);
      toast.error("Failed to revoke invitation");
    } finally {
      setIsRevokingInvite(false);
    }
  };

  const handleRevokeAndRecreate = async () => {
    if (
      !conflictDialog.existingInvite ||
      !conflictDialog.newInviteData ||
      !currentTeam?.id
    ) {
      return;
    }

    setIsRevokingInvite(true);
    try {
      // First, revoke the existing invite
      const revokeResponse = await fetch(
        `/api/team/invite?socialAccountId=${currentSocialAccountId}&teamId=${currentTeam.id}&token=${conflictDialog.existingInvite.token}`,
        {
          method: "DELETE",
        }
      );

      if (!revokeResponse.ok) {
        const errorData = await revokeResponse.json();
        throw new Error(
          errorData.error || "Failed to revoke existing invitation"
        );
      }

      // Remove the existing invite from local state
      setPendingInvites((prev) =>
        prev.filter(
          (invite) => invite.token !== conflictDialog.existingInvite!.token
        )
      );

      // Then create the new invite
      const { email, role, handle } = conflictDialog.newInviteData;
      const createResponse = await fetch(
        `/api/team/invite?socialAccountId=${currentSocialAccountId}&teamId=${currentTeam.id}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            role,
            handle,
          }),
        }
      );

      const createData = await createResponse.json();

      if (createData.success) {
        // Add the new invite to pending invites
        setPendingInvites((prev) => [
          ...prev,
          {
            id: createData.invite.teamId,
            email: createData.invite.email,
            role: createData.invite.role,
            sentAt: new Date(),
            expiresAt: new Date(createData.invite.expiresAt),
            status: "pending",
            token: createData.invite.token,
            inviteLink: `${window.location.origin}/team/join?token=${createData.invite.token}`,
          },
        ]);

        // Close the conflict dialog
        setConflictDialog({ isOpen: false });
        toast.success(
          "Previous invitation revoked and new invitation sent successfully!"
        );
      } else {
        throw new Error(createData.error || "Failed to create new invitation");
      }
    } catch (error) {
      console.error("Error in revoke and recreate:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to update invitation"
      );
    } finally {
      setIsRevokingInvite(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="p-3 md:p-6 space-y-6">
        {/* Header with responsive design */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-bold text-foreground">
                Team Management
              </h1>
              {currentTeam && getTeamProvider(currentTeam.id) && (
                <div className="flex items-center">
                  {getSocialMediaIcon(getTeamProvider(currentTeam.id), "md")}
                </div>
              )}
            </div>
            <p className="text-muted-foreground mt-1">
              Manage your team members and invitations
              {currentTeam && (
                <span className="ml-2 text-blue-400">• {currentTeam.name}</span>
              )}
            </p>
          </div>

          {/* Desktop buttons */}
          <div className="hidden sm:flex gap-3">
            <button
              onClick={() => setShowInviteMember(true)}
              disabled={!currentSocialAccountId || !canInviteMembers()}
              className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 disabled:cursor-not-allowed"
              title={
                !canInviteMembers() && currentSocialAccountId
                  ? "Only owners, managers, and admins can invite members"
                  : undefined
              }
            >
              <Mail className="w-4 h-4" />
              Invite Member
            </button>
          </div>

          {/* Mobile menu button */}
          <div className="sm:hidden flex w-full justify-end">
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Menu className="w-4 h-4" />
              Menu
            </button>
          </div>

          {/* Mobile menu */}
          {showMobileMenu && (
            <div className="sm:hidden w-full flex flex-col gap-2 p-4 rounded-lg bg-card border border-border">
              <button
                onClick={() => {
                  setShowInviteMember(true);
                  setShowMobileMenu(false);
                }}
                disabled={!currentSocialAccountId || !canInviteMembers()}
                className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 w-full justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                title={
                  !canInviteMembers() && currentSocialAccountId
                    ? "Only owners, managers, and admins can invite members"
                    : undefined
                }
              >
                <Mail className="w-4 h-4" />
                Invite Member
              </button>
            </div>
          )}
        </div>

        {/* Show SocialAccountsSettings if no social accounts connected, or show message if no social account/team selected */}
        {!socialAccounts || socialAccounts.length === 0 ? (
          <div className="rounded-xl border border-border bg-card shadow-lg">
            <div className="p-6">
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-foreground mb-2">
                  Connect Social Accounts
                </h2>
                <p className="text-sm text-muted-foreground">
                  Connect your social media accounts to start managing teams and
                  collaborating with others.
                </p>
              </div>
              <SocialAccountsSettings
                hideLoadingStates={true}
                returnUrl="/team"
              />
            </div>
          </div>
        ) : (
          (!currentSocialAccountId || !currentTeam?.id) && (
            <div className="rounded-xl border border-border bg-card shadow-lg">
              <div className="p-8 text-center">
                <div className="text-muted-foreground mb-2">
                  {!currentSocialAccountId
                    ? "No Social Account Selected"
                    : "No Team Selected"}
                </div>
                <div className="text-sm text-muted-foreground">
                  {!currentSocialAccountId
                    ? "Please select a social account from the header to view and manage teams."
                    : "Please select a team from the header to view and manage team members."}
                </div>
              </div>
            </div>
          )
        )}

        {/* Pending Invites Section - Responsive layout */}
        {currentSocialAccountId &&
          currentTeam?.id &&
          pendingInvites.length > 0 && (
            <div className="rounded-xl border border-border bg-card shadow-lg">
              <div className="p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Mail className="h-5 w-5 text-blue-400" />
                  <h2 className="text-xl font-semibold text-foreground">
                    Pending Invites
                  </h2>
                  <Badge
                    variant="secondary"
                    className="bg-muted text-muted-foreground"
                  >
                    {pendingInvites.length}
                  </Badge>
                </div>

                {/* Desktop view */}
                <div className="hidden md:block">
                  <div className="rounded-lg border border-border overflow-hidden">
                    <div className="grid grid-cols-12 gap-4 p-4 bg-card border-b border-border text-sm font-medium text-muted-foreground">
                      <div className="col-span-3">Email</div>
                      <div className="col-span-2">Role</div>
                      <div className="col-span-2">Sent</div>
                      <div className="col-span-2">Expires</div>
                      <div className="col-span-2">Invite Link</div>
                      <div className="col-span-1 text-center">Actions</div>
                    </div>
                    <div className="divide-y divide-border">
                      {pendingInvites.map((invite) => (
                        <div
                          key={invite.id}
                          className="grid grid-cols-12 gap-4 p-4 items-center hover:bg-accent transition-colors"
                        >
                          <div className="col-span-3 truncate text-foreground">
                            {invite.email}
                          </div>
                          <div className="col-span-2">
                            <Badge className={getRoleBadgeClass(invite.role)}>
                              {invite.role}
                            </Badge>
                          </div>
                          <div className="col-span-2 text-sm text-muted-foreground">
                            {invite.sentAt.toLocaleDateString()}
                          </div>
                          <div className="col-span-2 text-sm text-muted-foreground">
                            {invite.expiresAt.toLocaleDateString()}
                          </div>
                          <div className="col-span-2 flex items-center gap-2">
                            <div className="flex-1 truncate text-xs font-mono bg-card p-2 rounded border border-border text-muted-foreground">
                              {invite.inviteLink}
                            </div>
                            <button
                              onClick={() =>
                                invite.inviteLink &&
                                copyInviteLink(invite.inviteLink, invite.id)
                              }
                              className="flex-shrink-0 p-2 rounded-lg border border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                              title="Copy invite link"
                            >
                              {copiedLinkId === invite.id ? (
                                <Check className="h-4 w-4 text-green-400" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                          <div className="col-span-1 flex items-center justify-center">
                            <button
                              onClick={() =>
                                invite.token && handleRevokeInvite(invite.token)
                              }
                              disabled={isRevokingInvite}
                              className="p-2 rounded-lg border border-red-700 bg-red-950 text-red-400 hover:bg-red-900 hover:text-red-300 transition-colors disabled:opacity-50"
                              title="Revoke invitation"
                            >
                              {isRevokingInvite ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Mobile view - Card style */}
                <div className="md:hidden space-y-4">
                  {pendingInvites.map((invite) => (
                    <div
                      key={invite.id}
                      className="border border-border rounded-lg p-4 space-y-4 bg-card"
                    >
                      {/* Header with email and role */}
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-foreground truncate">
                            {invite.email}
                          </div>
                          <div className="text-sm text-muted-foreground mt-1">
                            Invited as {invite.role}
                          </div>
                        </div>
                        <Badge className={getRoleBadgeClass(invite.role)}>
                          {invite.role}
                        </Badge>
                      </div>

                      {/* Dates */}
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <div className="text-muted-foreground text-xs uppercase tracking-wide">
                            Sent
                          </div>
                          <div className="text-muted-foreground font-medium">
                            {invite.sentAt.toLocaleDateString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground text-xs uppercase tracking-wide">
                            Expires
                          </div>
                          <div className="text-muted-foreground font-medium">
                            {invite.expiresAt.toLocaleDateString()}
                          </div>
                        </div>
                      </div>

                      {/* Invite Link */}
                      <div className="space-y-2">
                        <div className="text-muted-foreground text-xs uppercase tracking-wide">
                          Invite Link
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 truncate text-xs font-mono bg-muted p-3 rounded border border-border text-muted-foreground">
                            {invite.inviteLink}
                          </div>
                          <button
                            onClick={() =>
                              invite.inviteLink &&
                              copyInviteLink(invite.inviteLink, invite.id)
                            }
                            className="flex-shrink-0 p-3 rounded-lg border border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                            title="Copy invite link"
                          >
                            {copiedLinkId === invite.id ? (
                              <Check className="h-4 w-4 text-green-400" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex justify-end pt-3 border-t border-border">
                        <button
                          onClick={() =>
                            invite.token && handleRevokeInvite(invite.token)
                          }
                          disabled={isRevokingInvite}
                          className="inline-flex items-center gap-2 rounded-full border border-red-700 bg-red-950 px-4 py-2.5 text-sm font-medium text-red-400 transition-colors hover:bg-red-900 hover:text-red-300 disabled:opacity-50"
                        >
                          {isRevokingInvite ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                          Revoke Invite
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        {/* Existing team members card */}
        {currentSocialAccountId && currentTeam?.id && (
          <div className="rounded-xl border border-border bg-card shadow-lg">
            <div className="p-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div className="relative w-full md:w-96">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                  <Input
                    placeholder="Search by handle or key..."
                    value={searchQuery}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setSearchQuery(e.target.value)
                    }
                    className="pl-10 bg-card border-border text-foreground placeholder:text-muted-foreground focus:border-blue-500 focus:ring-blue-500"
                  />
                </div>
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  <Select
                    value={roleFilter}
                    onValueChange={(value: "all" | TeamRole) =>
                      setRoleFilter(value as TeamRole)
                    }
                  >
                    <SelectTrigger className="w-full md:w-[180px] bg-card border-border text-foreground focus:border-blue-500 focus:ring-blue-500">
                      <SelectValue placeholder="Filter by role" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem
                        value="all"
                        className="text-foreground hover:bg-muted"
                      >
                        All Roles
                      </SelectItem>
                      {Object.values(TeamRole).map((role) => (
                        <SelectItem
                          key={role}
                          value={role}
                          className="text-foreground hover:bg-muted"
                        >
                          {role.charAt(0).toUpperCase() + role.slice(1)}s
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Desktop view for team members */}
              <div className="hidden md:block">
                <div className="rounded-lg border border-border overflow-hidden">
                  <div className="grid grid-cols-12 gap-4 p-4 bg-card border-b border-border text-sm font-medium text-muted-foreground">
                    <div className="col-span-3">Username</div>
                    <div className="col-span-3">Public Key</div>
                    <div className="col-span-2">Role</div>
                    <div className="col-span-2">Added</div>
                    <div className="col-span-1">Last Active</div>
                    <div className="col-span-1 text-center">Actions</div>
                  </div>

                  <div className="divide-y divide-border">
                    {isLoading ? (
                      <div className="p-8 text-center text-muted-foreground">
                        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2 text-blue-400" />
                        Loading team members...
                      </div>
                    ) : (
                      <>
                        {filteredMembers.map((member) => (
                          <div
                            key={member.id}
                            className="grid grid-cols-12 gap-4 p-4 items-center hover:bg-accent transition-colors"
                          >
                            <div className="col-span-3 text-sm text-foreground font-medium">
                              @{member.handle}
                              {member.socialAccountId ===
                                currentSocialAccountId && (
                                <Badge className="ml-2 bg-blue-500 text-white text-xs">
                                  You
                                </Badge>
                              )}
                            </div>
                            <div className="col-span-3 font-mono text-sm text-muted-foreground truncate">
                              {member.publicKey
                                ? `${member.publicKey.slice(0, 6)}...${member.publicKey.slice(-4)}`
                                : "Not added yet"}
                            </div>
                            <div className="col-span-2">
                              <Badge className={getRoleBadgeClass(member.role)}>
                                {member.role}
                              </Badge>
                            </div>
                            <div className="col-span-2 text-sm text-muted-foreground">
                              {member.addedAt.toLocaleDateString()}
                            </div>
                            <div className="col-span-1 text-sm text-muted-foreground">
                              {member.lastActive.toLocaleDateString()}
                            </div>
                            <div className="col-span-1 flex items-center justify-center">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button className="p-2 rounded-lg border border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors">
                                    <MoreVertical className="h-4 w-4" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  className="w-48"
                                >
                                  <DropdownMenuItem
                                    className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                                    disabled={
                                      member.socialAccountId ===
                                      currentSocialAccountId
                                    }
                                  >
                                    <Eye className="h-4 w-4" />
                                    View Profile
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                                    disabled={
                                      member.socialAccountId ===
                                        currentSocialAccountId ||
                                      member.role === "owner"
                                    }
                                  >
                                    <Settings className="h-4 w-4" />
                                    Change Role
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                                    disabled={
                                      member.socialAccountId ===
                                      currentSocialAccountId
                                    }
                                  >
                                    <Shield className="h-4 w-4" />
                                    Permissions
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  {member.role !== "owner" &&
                                    member.socialAccountId !==
                                      currentSocialAccountId && (
                                      <DropdownMenuItem
                                        className="flex items-center gap-2 text-red-400 hover:text-red-300 hover:bg-red-950/20"
                                        onClick={() =>
                                          setDeleteModal({
                                            isOpen: true,
                                            memberId: member.id,
                                            memberKey: member.publicKey!,
                                          })
                                        }
                                      >
                                        <UserX className="h-4 w-4" />
                                        Remove Member
                                      </DropdownMenuItem>
                                    )}
                                  {member.socialAccountId ===
                                    currentSocialAccountId && (
                                    <DropdownMenuItem
                                      className="flex items-center gap-2 text-muted-foreground cursor-not-allowed"
                                      disabled
                                    >
                                      <UserX className="h-4 w-4" />
                                      Remove Member (You)
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                        ))}

                        {filteredMembers.length === 0 && !isLoading && (
                          <div className="p-8 text-center">
                            <div className="text-muted-foreground mb-2">
                              No team members found
                            </div>
                            <div className="text-sm text-muted-foreground">
                              Try adjusting your search or filter criteria
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Mobile view for team members - Card style */}
              <div className="md:hidden">
                {isLoading ? (
                  <div className="p-8 text-center text-muted-foreground">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2 text-blue-400" />
                    Loading team members...
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredMembers.map((member) => (
                      <div
                        key={member.id}
                        className="border border-border rounded-lg p-4 space-y-3 bg-card"
                      >
                        <div className="flex justify-between items-center">
                          <div className="font-medium text-foreground">
                            @{member.handle}
                            {member.socialAccountId ===
                              currentSocialAccountId && (
                              <Badge className="ml-2 bg-blue-500 text-white text-xs">
                                You
                              </Badge>
                            )}
                          </div>
                          <Badge className={getRoleBadgeClass(member.role)}>
                            {member.role}
                          </Badge>
                        </div>

                        <div className="space-y-2">
                          <div className="text-sm text-muted-foreground">
                            Public Key:
                          </div>
                          <div className="font-mono text-sm bg-muted p-2 rounded truncate text-muted-foreground border border-border">
                            {member.publicKey || "Not added yet"}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 text-sm">
                          <div className="text-muted-foreground">Added:</div>
                          <div className="text-muted-foreground">
                            {member.addedAt.toLocaleDateString()}
                          </div>

                          <div className="text-muted-foreground">
                            Last Active:
                          </div>
                          <div className="text-muted-foreground">
                            {member.lastActive.toLocaleDateString()}
                          </div>
                        </div>

                        <div className="flex justify-end pt-2 border-t border-border">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground">
                                <MoreVertical className="h-4 w-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem
                                className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                                disabled={
                                  member.socialAccountId ===
                                  currentSocialAccountId
                                }
                              >
                                <Eye className="h-4 w-4" />
                                View Profile
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                                disabled={
                                  member.socialAccountId ===
                                    currentSocialAccountId ||
                                  member.role === "owner"
                                }
                              >
                                <Settings className="h-4 w-4" />
                                Change Role
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                                disabled={
                                  member.socialAccountId ===
                                  currentSocialAccountId
                                }
                              >
                                <Shield className="h-4 w-4" />
                                Permissions
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {member.role !== "owner" &&
                                member.socialAccountId !==
                                  currentSocialAccountId && (
                                  <DropdownMenuItem
                                    className="flex items-center gap-2 text-red-400 hover:text-red-300 hover:bg-red-950/20"
                                    onClick={() =>
                                      setDeleteModal({
                                        isOpen: true,
                                        memberId: member.id,
                                        memberKey: member.publicKey!,
                                      })
                                    }
                                  >
                                    <UserX className="h-4 w-4" />
                                    Remove Member
                                  </DropdownMenuItem>
                                )}
                              {member.socialAccountId ===
                                currentSocialAccountId && (
                                <DropdownMenuItem
                                  className="flex items-center gap-2 text-muted-foreground cursor-not-allowed"
                                  disabled
                                >
                                  <UserX className="h-4 w-4" />
                                  Remove Member (You)
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    ))}

                    {filteredMembers.length === 0 && !isLoading && (
                      <div className="p-8 text-center border border-dashed border-border rounded-lg bg-card/30">
                        <div className="text-muted-foreground mb-2">
                          No team members found
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Try adjusting your search or filter criteria
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* User Teams Section */}
        {currentSocialAccountId && currentTeam?.id && (
          <div className="rounded-xl border border-border bg-card shadow-lg">
            <div className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-5 w-5 text-green-400">
                  <svg fill="currentColor" viewBox="0 0 20 20">
                    <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
                  </svg>
                </div>
                <h2 className="text-xl font-semibold text-foreground">
                  My Teams
                </h2>
                <Badge
                  variant="secondary"
                  className="bg-muted text-muted-foreground"
                >
                  {userTeams.length}
                </Badge>
              </div>

              {userTeams.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-border rounded-lg bg-card/30">
                  <div className="text-muted-foreground mb-2">
                    No teams found
                  </div>
                  <div className="text-sm text-muted-foreground">
                    You're not part of any teams yet
                  </div>
                </div>
              ) : (
                <>
                  {/* Desktop view */}
                  <div className="hidden md:block">
                    <div className="rounded-lg border border-border overflow-hidden">
                      <div className="grid grid-cols-12 gap-4 p-4 bg-card border-b border-border text-sm font-medium text-muted-foreground">
                        <div className="col-span-1">Platform</div>
                        <div className="col-span-3">Team Name</div>
                        <div className="col-span-2">Description</div>
                        <div className="col-span-2">Your Role</div>
                        <div className="col-span-2">Members</div>
                        <div className="col-span-2">Actions</div>
                      </div>
                      <div className="divide-y divide-border">
                        {userTeams.map((team) => (
                          <div
                            key={team.id}
                            className={cn(
                              "grid grid-cols-12 gap-4 p-4 items-center hover:bg-accent transition-colors",
                              team.isCurrentTeam &&
                                "bg-primary/10 border-l-4 border-l-primary"
                            )}
                          >
                            <div className="col-span-1 flex items-center justify-center">
                              {getSocialMediaIcon(getTeamProvider(team.id)) || (
                                <div className="w-5 h-5 bg-muted rounded-full flex items-center justify-center">
                                  <span className="text-xs text-muted-foreground">
                                    ?
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="col-span-3 flex items-center gap-2">
                              <div className="font-medium text-foreground truncate">
                                {team.name}
                              </div>
                              {team.isCurrentTeam && (
                                <Badge className="bg-blue-500 text-white text-xs">
                                  Current
                                </Badge>
                              )}
                            </div>
                            <div className="col-span-2 text-sm text-muted-foreground truncate">
                              {team.description || "No description"}
                            </div>
                            <div className="col-span-2">
                              <Badge className={getRoleBadgeClass(team.role)}>
                                {team.role}
                              </Badge>
                            </div>
                            <div className="col-span-2 text-sm text-muted-foreground">
                              {team.memberCount} members
                            </div>
                            <div className="col-span-2 flex items-center gap-2">
                              {!team.isCurrentTeam && (
                                <button
                                  onClick={() => handleTeamSwitch(team)}
                                  className="text-xs px-3 py-1 rounded-full bg-blue-500 text-white hover:bg-blue-600 transition-colors"
                                >
                                  Switch
                                </button>
                              )}
                              <button className="p-2 rounded-lg border border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors">
                                <Eye className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Mobile view */}
                  <div className="md:hidden space-y-4">
                    {userTeams.map((team) => (
                      <div
                        key={team.id}
                        className={cn(
                          "border border-border rounded-lg p-4 space-y-3 bg-card",
                          team.isCurrentTeam && "border-primary bg-primary/5"
                        )}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2">
                              {getSocialMediaIcon(
                                getTeamProvider(team.id),
                                "sm"
                              ) || (
                                <div className="w-4 h-4 bg-muted rounded-full flex items-center justify-center">
                                  <span className="text-xs text-muted-foreground">
                                    ?
                                  </span>
                                </div>
                              )}
                              <div className="font-medium text-foreground truncate">
                                {team.name}
                              </div>
                              {team.isCurrentTeam && (
                                <Badge className="bg-blue-500 text-white text-xs">
                                  Current
                                </Badge>
                              )}
                            </div>
                            <div className="text-sm text-muted-foreground mt-1 truncate">
                              {team.description || "No description"}
                            </div>
                          </div>
                          <Badge className={getRoleBadgeClass(team.role)}>
                            {team.role}
                          </Badge>
                        </div>

                        <div className="text-sm text-muted-foreground">
                          {team.memberCount} members
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-border">
                          {!team.isCurrentTeam && (
                            <button
                              onClick={() => handleTeamSwitch(team)}
                              className="text-xs px-3 py-2 rounded-full bg-blue-500 text-white hover:bg-blue-600 transition-colors"
                            >
                              Switch Team
                            </button>
                          )}
                          <button className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground">
                            <Eye className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Add the new invite modal */}
        <InviteMemberModal
          isOpen={showInviteMember}
          onClose={() => setShowInviteMember(false)}
          onInvite={handleInviteMember}
          isLoading={isInviting}
          selectedSocialAccountId={currentSocialAccountId}
          selectedTeamId={currentTeam?.id}
        />

        <AddMemberModal
          isOpen={showAddMember}
          onClose={() => setShowAddMember(false)}
          onAdd={handleAddMember}
          isLoading={isAddingMember}
        />

        <DeleteConfirmationModal
          isOpen={deleteModal.isOpen}
          onClose={() =>
            setDeleteModal({ isOpen: false, memberId: "", memberKey: "" })
          }
          onConfirm={() => handleRemoveMember(deleteModal.memberId)}
          memberKey={deleteModal.memberKey}
          isLoading={isDeletingMember}
        />

        {/* Conflict Dialog for duplicate invites */}
        {conflictDialog.isOpen &&
          conflictDialog.existingInvite &&
          conflictDialog.newInviteData && (
            <ConflictDialog
              isOpen={conflictDialog.isOpen}
              onClose={() => setConflictDialog({ isOpen: false })}
              existingInvite={conflictDialog.existingInvite}
              newInviteData={conflictDialog.newInviteData}
              suggestion={conflictDialog.suggestion || ""}
              onRevokeAndRecreate={handleRevokeAndRecreate}
              isLoading={isRevokingInvite}
            />
          )}
      </div>
    </div>
  );
}
