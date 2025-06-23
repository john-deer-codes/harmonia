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
} from "lucide-react";
import { InviteMemberModal } from "@/components/team/InviteMemberModal";
import { SocialAccountSelector } from "@/components/common/SocialAccountSelector";
import { TeamRole } from "@/types/team";
import toast from "react-hot-toast";
import { cn } from "@/utils/ts-merge";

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
  role:
    | "owner"
    | "manager"
    | "admin"
    | "editor"
    | "reviewer"
    | "creator"
    | "viewer";
  addedAt: Date;
  lastActive: Date;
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
      <DialogContent className="sm:max-w-md max-w-[95vw] mx-auto rounded-xl border border-neutral-800 bg-black shadow-lg">
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-white">
            <Mail className="mr-2 h-5 w-5 text-orange-400" />
            Invitation Already Exists
          </DialogTitle>
          <DialogDescription className="text-neutral-400">
            There's already a pending invitation for this person with a
            different role.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Existing Invite Info */}
          <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-4">
            <h4 className="text-sm font-medium text-white mb-2">
              Existing Invitation:
            </h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-400">Email:</span>
                <span className="text-white">{existingInvite.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Handle:</span>
                <span className="text-white">{existingInvite.handle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Current Role:</span>
                <Badge className="bg-blue-500 text-white">
                  {existingInvite.role}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Sent:</span>
                <span className="text-white">
                  {new Date(existingInvite.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          {/* New Invite Info */}
          <div className="rounded-lg border border-orange-600 bg-orange-950/20 p-4">
            <h4 className="text-sm font-medium text-white mb-2">
              New Invitation (requested):
            </h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-400">Email:</span>
                <span className="text-white">{newInviteData.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Handle:</span>
                <span className="text-white">{newInviteData.handle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">New Role:</span>
                <Badge className="bg-orange-500 text-white">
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
            className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 sm:w-auto"
          >
            Cancel
          </button>
          <button
            onClick={onRevokeAndRecreate}
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center rounded-full bg-orange-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-70 sm:w-auto"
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
      <DialogContent className="sm:max-w-md max-w-[95vw] mx-auto rounded-xl border border-neutral-800 bg-black shadow-lg">
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-white">
            <Trash2 className="mr-2 h-5 w-5 text-red-400" />
            Remove Team Member
          </DialogTitle>
          <DialogDescription className="text-neutral-400">
            Are you sure you want to remove the team member with public key{" "}
            <span className="font-mono break-words text-blue-400">
              {memberKey}
            </span>
            ? This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {/* Twitter-style warning container */}
        <div className="relative my-2 overflow-hidden rounded-lg bg-neutral-900 p-4 border border-neutral-800">
          <div className="text-sm text-neutral-300">
            This will permanently remove the member from your team and revoke
            their access.
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 sm:w-auto"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className="inline-flex w-full items-center justify-center rounded-full bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-70 sm:w-auto"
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
      <DialogContent className="sm:max-w-md max-w-[95vw] mx-auto rounded-xl border border-neutral-800 bg-black shadow-lg">
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-white">
            <UserPlus className="mr-2 h-5 w-5 text-blue-400" />
            Add New Team Member
          </DialogTitle>
          <DialogDescription className="text-neutral-400">
            Enter the public key and role for the new team member.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-neutral-300">
              Solana Public Key
            </label>
            <Input
              placeholder="Enter public key..."
              value={newMemberKey}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setNewMemberKey(e.target.value)
              }
              disabled={isLoading}
              className="bg-neutral-900 border-neutral-700 text-white placeholder:text-neutral-500 focus:border-blue-500 focus:ring-blue-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-neutral-300">Role</label>
            <Select
              value={newMemberRole}
              onValueChange={(value: "admin" | "creator") =>
                setNewMemberRole(value)
              }
              disabled={isLoading}
            >
              <SelectTrigger className="bg-neutral-900 border-neutral-700 text-white focus:border-blue-500 focus:ring-blue-500">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent className="bg-neutral-900 border-neutral-700">
                <SelectItem
                  value="admin"
                  className="text-white hover:bg-neutral-800"
                >
                  Admin
                </SelectItem>
                <SelectItem
                  value="creator"
                  className="text-white hover:bg-neutral-800"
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
            className="inline-flex w-full items-center justify-center rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50 sm:w-auto"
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
  const [roleFilter, setRoleFilter] = useState<
    | "all"
    | "owner"
    | "manager"
    | "admin"
    | "editor"
    | "reviewer"
    | "creator"
    | "viewer"
  >("all");
  const [showAddMember, setShowAddMember] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [isDeletingMember, setIsDeletingMember] = useState(false);
  const [currentTeamId, setCurrentTeamId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [selectedSocialAccountId, setSelectedSocialAccountId] =
    useState<string>("");

  // Memoize the callback to prevent unnecessary re-renders
  const handleAccountSelect = useCallback((accountId: string) => {
    setSelectedSocialAccountId(accountId);
  }, []);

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

  useEffect(() => {
    const fetchTeamData = async () => {
      // Don't fetch data if no social account is selected
      if (!selectedSocialAccountId) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        // Fetch team members
        const membersResponse = await fetch(
          `/api/team/members?socialAccountId=${selectedSocialAccountId}`
        );
        if (!membersResponse.ok)
          throw new Error("Failed to fetch team members");
        const membersData = await membersResponse.json();

        // NEW: Extract team ID from the response
        const teamId = membersData.team?.id;

        // Store team ID in state
        setCurrentTeamId(teamId);

        // Transform API data to match your component's expected format
        const formattedMembers = membersData.members.map((member: any) => ({
          id: member.id,
          publicKey:
            member.socialAccount?.user?.walletAddress ||
            member.socialAccount?.username, //
          handle:
            member.socialAccount?.username || member.socialAccount?.user?.name,
          role: member.role,
          addedAt: new Date(member.joinedAt),
          lastActive: new Date(),
        }));

        setTeamMembers(formattedMembers);

        // Fetch pending invites
        const invitesResponse = await fetch(
          `/api/team/invite?socialAccountId=${selectedSocialAccountId}`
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
            // Create the full invite link
            inviteLink: `${window.location.origin}/team/join?token=${invite.token}`,
          })
        );

        setPendingInvites(formattedInvites);

        // TODO: Check team i'm part of;

        // Fetch user's teams
        const userTeamsResponse = await fetch("/api/users/teams");
        if (!userTeamsResponse.ok)
          throw new Error("Failed to fetch user teams");
        const userTeamsData = await userTeamsResponse.json();

        // Transform teams data
        const formattedUserTeams = userTeamsData.map((team: any) => ({
          id: team.id,
          name: team.name,
          description: team.description || "", // Add fallback since it's not in your API
          role: team.role,
          memberCount: team.memberCount,
          createdAt: new Date(team.createdAt),
          isCurrentTeam: team.id === teamId, // Compare with current team ID
          recentMembers: team.recentMembers,
          pendingInvites: team.pendingInvites,
        }));

        setUserTeams(formattedUserTeams);
      } catch (error) {
        console.error("Error fetching team data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTeamData();
  }, [selectedSocialAccountId]);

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
  ) => {
    if (!selectedSocialAccountId) {
      toast.error("Please select a social account first");
      return;
    }

    setIsAddingMember(true);
    try {
      const response = await fetch(
        `/api/team/members?socialAccountId=${selectedSocialAccountId}`,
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
    if (!selectedSocialAccountId) {
      toast.error("Please select a social account first");
      return;
    }

    setIsDeletingMember(true);
    try {
      const response = await fetch(
        `/api/team/members/${memberId}?socialAccountId=${selectedSocialAccountId}`,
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
    if (!selectedSocialAccountId) {
      toast.error("Please select a social account first");
      return;
    }

    setIsInviting(true);
    try {
      const response = await fetch(
        `/api/team/invite?socialAccountId=${selectedSocialAccountId}`,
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
    if (!selectedSocialAccountId) {
      toast.error("Please select a social account first");
      return;
    }

    setIsRevokingInvite(true);
    try {
      const response = await fetch(
        `/api/team/invite?socialAccountId=${selectedSocialAccountId}&token=${inviteToken}`,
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
    if (!conflictDialog.existingInvite || !conflictDialog.newInviteData) {
      return;
    }

    setIsRevokingInvite(true);
    try {
      // First, revoke the existing invite
      const revokeResponse = await fetch(
        `/api/team/invite?socialAccountId=${selectedSocialAccountId}&token=${conflictDialog.existingInvite.token}`,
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
        `/api/team/invite?socialAccountId=${selectedSocialAccountId}`,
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
    <div className="min-h-screen bg-black text-white">
      <div className="p-3 md:p-6 space-y-6">
        {/* Social Account Selector */}
        <div className="mb-6">
          <SocialAccountSelector
            selectedAccountId={selectedSocialAccountId}
            onAccountSelect={handleAccountSelect}
            label="Select Social Account for Team Management"
            placeholder="Choose which social account to manage teams for"
            className="max-w-md"
          />
        </div>

        {/* Header with responsive design */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white">
              Team Management
            </h1>
            <p className="text-neutral-400 mt-1">
              Manage your team members and invitations
            </p>
          </div>

          {/* Desktop buttons */}
          <div className="hidden sm:flex gap-3">
            {/* <button
              disabled={true}
              onClick={() => setShowAddMember(true)}
              className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black"
            >
              <UserPlus className="w-4 h-4" />
              Add Member
            </button> */}

            {/* TODO: to be removed when dms ready */}
            <button
              onClick={() => setShowInviteMember(true)}
              className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black"
            >
              <Mail className="w-4 h-4" />
              Invite Member
            </button>
            {/* <button
              onClick={() => setShowInviteMember(true)}
              className="inline-flex items-center gap-2 rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black"
            >
              <Mail className="w-4 h-4" />
              Invite Member
            </button> */}
          </div>

          {/* Mobile menu button */}
          <div className="sm:hidden flex w-full justify-end">
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="inline-flex items-center gap-2 rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900"
            >
              <Menu className="w-4 h-4" />
              Menu
            </button>
          </div>

          {/* Mobile menu */}
          {showMobileMenu && (
            <div className="sm:hidden w-full flex flex-col gap-2 p-4 rounded-lg bg-neutral-900 border border-neutral-800">
              {/* <button
                onClick={() => {
                  setShowAddMember(true);
                  setShowMobileMenu(false);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 w-full justify-center"
              >
                <UserPlus className="w-4 h-4" />
                Add Member
              </button> */}

              {/* TODO: to be removed when done with DMs */}
              <button
                onClick={() => {
                  setShowInviteMember(true);
                  setShowMobileMenu(false);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 w-full justify-center"
              >
                <Mail className="w-4 h-4" />
                Invite Member
              </button>
              {/* <button
                onClick={() => {
                  setShowInviteMember(true);
                  setShowMobileMenu(false);
                }}
                className="inline-flex items-center gap-2 rounded-full border border-neutral-700 bg-black px-4 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-800 w-full justify-center"
              >
                <Mail className="w-4 h-4" />
                Invite Member
              </button> */}
            </div>
          )}
        </div>

        {/* Show message if no social account selected */}
        {!selectedSocialAccountId && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-950 shadow-lg">
            <div className="p-8 text-center">
              <div className="text-neutral-400 mb-2">
                No Social Account Selected
              </div>
              <div className="text-sm text-neutral-500">
                Please select a social account above to view and manage your
                team.
              </div>
            </div>
          </div>
        )}

        {/* Pending Invites Section - Responsive layout */}
        {selectedSocialAccountId && pendingInvites.length > 0 && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-950 shadow-lg">
            <div className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <Mail className="h-5 w-5 text-blue-400" />
                <h2 className="text-xl font-semibold text-white">
                  Pending Invites
                </h2>
                <Badge
                  variant="secondary"
                  className="bg-neutral-800 text-neutral-300"
                >
                  {pendingInvites.length}
                </Badge>
              </div>

              {/* Desktop view */}
              <div className="hidden md:block">
                <div className="rounded-lg border border-neutral-800 overflow-hidden">
                  <div className="grid grid-cols-6 gap-4 p-4 bg-neutral-900 border-b border-neutral-800 text-sm font-medium text-neutral-400">
                    <div>Email</div>
                    <div>Role</div>
                    <div>Sent</div>
                    <div>Expires</div>
                    <div>Invite Link</div>
                    <div>Actions</div>
                  </div>
                  <div className="divide-y divide-neutral-800">
                    {pendingInvites.map((invite) => (
                      <div
                        key={invite.id}
                        className="grid grid-cols-6 gap-4 p-4 items-center hover:bg-neutral-900/50 transition-colors"
                      >
                        <div className="truncate text-white">
                          {invite.email}
                        </div>
                        <div>
                          <Badge
                            variant={
                              invite.role === "owner" || invite.role === "admin"
                                ? "default"
                                : "secondary"
                            }
                            className={cn(
                              invite.role === "owner"
                                ? "bg-gradient-to-r from-yellow-500 to-orange-500 text-white hover:from-yellow-600 hover:to-orange-600"
                                : invite.role === "admin"
                                  ? "bg-blue-500 text-white hover:bg-blue-600"
                                  : "bg-neutral-700 text-neutral-300 hover:bg-neutral-600"
                            )}
                          >
                            {invite.role}
                          </Badge>
                        </div>
                        <div className="text-sm text-neutral-400">
                          {invite.sentAt.toLocaleDateString()}
                        </div>
                        <div className="text-sm text-neutral-400">
                          {invite.expiresAt.toLocaleDateString()}
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 truncate text-xs font-mono bg-neutral-900 p-2 rounded border border-neutral-700 text-neutral-300">
                            {invite.inviteLink}
                          </div>
                          <button
                            onClick={() =>
                              invite.inviteLink &&
                              copyInviteLink(invite.inviteLink, invite.id)
                            }
                            className="flex-shrink-0 p-2 rounded-lg border border-neutral-700 bg-black text-neutral-400 hover:bg-neutral-900 hover:text-neutral-300 transition-colors"
                          >
                            {copiedLinkId === invite.id ? (
                              <Check className="h-4 w-4 text-green-400" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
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
                    className="border border-neutral-800 rounded-lg p-4 space-y-3 bg-neutral-900"
                  >
                    <div className="flex justify-between items-center">
                      <div className="font-medium text-white">
                        {invite.email}
                      </div>
                      <Badge
                        variant={
                          invite.role === "owner" || invite.role === "admin"
                            ? "default"
                            : "secondary"
                        }
                        className={cn(
                          invite.role === "owner"
                            ? "bg-gradient-to-r from-yellow-500 to-orange-500 text-white"
                            : invite.role === "admin"
                              ? "bg-blue-500 text-white"
                              : "bg-neutral-700 text-neutral-300"
                        )}
                      >
                        {invite.role}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 text-sm">
                      <div className="text-neutral-400">Sent:</div>
                      <div className="text-neutral-300">
                        {invite.sentAt.toLocaleDateString()}
                      </div>

                      <div className="text-neutral-400">Expires:</div>
                      <div className="text-neutral-300">
                        {invite.expiresAt.toLocaleDateString()}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-neutral-400 text-sm">
                        Invite Link:
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 truncate text-xs font-mono bg-neutral-800 p-2 rounded border border-neutral-700 text-neutral-300">
                          {invite.inviteLink}
                        </div>
                        <button
                          onClick={() =>
                            invite.inviteLink &&
                            copyInviteLink(invite.inviteLink, invite.id)
                          }
                          className="flex-shrink-0 p-2 rounded-lg border border-neutral-700 bg-black text-neutral-400 hover:bg-neutral-800 hover:text-neutral-300 transition-colors"
                        >
                          {copiedLinkId === invite.id ? (
                            <Check className="h-4 w-4 text-green-400" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-end pt-2 border-t border-neutral-800">
                      <button
                        onClick={() =>
                          invite.token && handleRevokeInvite(invite.token)
                        }
                        disabled={isRevokingInvite}
                        className="inline-flex items-center gap-2 rounded-full border border-red-700 bg-red-950 px-3 py-2 text-sm font-medium text-red-400 transition-colors hover:bg-red-900 hover:text-red-300 disabled:opacity-50"
                      >
                        {isRevokingInvite ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                        Revoke
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* User Teams Section */}
        {selectedSocialAccountId && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-950 shadow-lg">
            <div className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-5 w-5 text-green-400">
                  <svg fill="currentColor" viewBox="0 0 20 20">
                    <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
                  </svg>
                </div>
                <h2 className="text-xl font-semibold text-white">My Teams</h2>
                <Badge
                  variant="secondary"
                  className="bg-neutral-800 text-neutral-300"
                >
                  {userTeams.length}
                </Badge>
              </div>

              {userTeams.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-neutral-700 rounded-lg bg-neutral-900/30">
                  <div className="text-neutral-400 mb-2">No teams found</div>
                  <div className="text-sm text-neutral-500">
                    You're not part of any teams yet
                  </div>
                </div>
              ) : (
                <>
                  {/* Desktop view */}
                  <div className="hidden md:block">
                    <div className="rounded-lg border border-neutral-800 overflow-hidden">
                      <div className="grid grid-cols-5 gap-4 p-4 bg-neutral-900 border-b border-neutral-800 text-sm font-medium text-neutral-400">
                        <div>Team Name</div>
                        <div>Description</div>
                        <div>Your Role</div>
                        <div>Members</div>
                        <div>Actions</div>
                      </div>
                      <div className="divide-y divide-neutral-800">
                        {userTeams.map((team) => (
                          <div
                            key={team.id}
                            className={cn(
                              "grid grid-cols-5 gap-4 p-4 items-center hover:bg-neutral-900/50 transition-colors",
                              team.isCurrentTeam &&
                                "bg-blue-950/20 border-l-4 border-l-blue-500"
                            )}
                          >
                            <div className="flex items-center gap-2">
                              <div className="font-medium text-white">
                                {team.name}
                              </div>
                              {team.isCurrentTeam && (
                                <Badge className="bg-blue-500 text-white text-xs">
                                  Current
                                </Badge>
                              )}
                            </div>
                            <div className="text-sm text-neutral-400 truncate">
                              {team.description || "No description"}
                            </div>
                            <div>
                              <Badge
                                variant={
                                  team.role === "owner" || team.role === "admin"
                                    ? "default"
                                    : "secondary"
                                }
                                className={cn(
                                  team.role === "owner"
                                    ? "bg-gradient-to-r from-yellow-500 to-orange-500 text-white"
                                    : team.role === "admin"
                                      ? "bg-blue-500 text-white"
                                      : "bg-neutral-700 text-neutral-300"
                                )}
                              >
                                {team.role}
                              </Badge>
                            </div>
                            <div className="text-sm text-neutral-300">
                              {team.memberCount} members
                            </div>
                            <div className="flex items-center gap-2">
                              {!team.isCurrentTeam && (
                                <button className="text-xs px-3 py-1 rounded-full bg-blue-500 text-white hover:bg-blue-600 transition-colors">
                                  Switch
                                </button>
                              )}
                              <button className="p-2 rounded-lg border border-neutral-700 bg-black text-neutral-400 hover:bg-neutral-900 hover:text-neutral-300 transition-colors">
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
                          "border border-neutral-800 rounded-lg p-4 space-y-3 bg-neutral-900",
                          team.isCurrentTeam && "border-blue-500 bg-blue-950/10"
                        )}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2">
                              <div className="font-medium text-white">
                                {team.name}
                              </div>
                              {team.isCurrentTeam && (
                                <Badge className="bg-blue-500 text-white text-xs">
                                  Current
                                </Badge>
                              )}
                            </div>
                            <div className="text-sm text-neutral-400 mt-1">
                              {team.description || "No description"}
                            </div>
                          </div>
                          <Badge
                            variant={
                              team.role === "owner" || team.role === "admin"
                                ? "default"
                                : "secondary"
                            }
                            className={cn(
                              team.role === "owner"
                                ? "bg-gradient-to-r from-yellow-500 to-orange-500 text-white"
                                : team.role === "admin"
                                  ? "bg-blue-500 text-white"
                                  : "bg-neutral-700 text-neutral-300"
                            )}
                          >
                            {team.role}
                          </Badge>
                        </div>

                        <div className="text-sm text-neutral-400">
                          {team.memberCount} members
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-neutral-800">
                          {!team.isCurrentTeam && (
                            <button className="text-xs px-3 py-2 rounded-full bg-blue-500 text-white hover:bg-blue-600 transition-colors">
                              Switch Team
                            </button>
                          )}
                          <button className="inline-flex items-center gap-2 rounded-full border border-neutral-700 bg-black px-3 py-2 text-sm font-medium text-neutral-400 transition-colors hover:bg-neutral-900 hover:text-neutral-300">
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

        {/* Existing team members card */}
        {selectedSocialAccountId && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-950 shadow-lg">
            <div className="p-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div className="relative w-full md:w-96">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-500 h-4 w-4" />
                  <Input
                    placeholder="Search by handle or key..."
                    value={searchQuery}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setSearchQuery(e.target.value)
                    }
                    className="pl-10 bg-neutral-900 border-neutral-700 text-white placeholder:text-neutral-500 focus:border-blue-500 focus:ring-blue-500"
                  />
                </div>
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <Filter className="h-4 w-4 text-neutral-500" />
                  <Select
                    value={roleFilter}
                    onValueChange={(
                      value: "all" | "owner" | "admin" | "creator"
                    ) => setRoleFilter(value)}
                  >
                    <SelectTrigger className="w-full md:w-[180px] bg-neutral-900 border-neutral-700 text-white focus:border-blue-500 focus:ring-blue-500">
                      <SelectValue placeholder="Filter by role" />
                    </SelectTrigger>
                    <SelectContent className="bg-neutral-900 border-neutral-700">
                      <SelectItem
                        value="all"
                        className="text-white hover:bg-neutral-800"
                      >
                        All Roles
                      </SelectItem>
                      <SelectItem
                        value="owner"
                        className="text-white hover:bg-neutral-800"
                      >
                        Owners
                      </SelectItem>
                      <SelectItem
                        value="admin"
                        className="text-white hover:bg-neutral-800"
                      >
                        Admins
                      </SelectItem>
                      <SelectItem
                        value="creator"
                        className="text-white hover:bg-neutral-800"
                      >
                        Creators
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Desktop view for team members */}
              <div className="hidden md:block">
                <div className="rounded-lg border border-neutral-800 overflow-hidden">
                  <div className="grid grid-cols-6 gap-4 p-4 bg-neutral-900 border-b border-neutral-800 text-sm font-medium text-neutral-400">
                    <div>Twitter Handle</div>
                    <div>Public Key</div>
                    <div>Role</div>
                    <div>Added</div>
                    <div>Last Active</div>
                    <div>Actions</div>
                  </div>

                  <div className="divide-y divide-neutral-800">
                    {isLoading ? (
                      <div className="p-8 text-center text-neutral-400">
                        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2 text-blue-400" />
                        Loading team members...
                      </div>
                    ) : (
                      <>
                        {filteredMembers.map((member) => (
                          <div
                            key={member.id}
                            className="grid grid-cols-6 gap-4 p-4 items-center hover:bg-neutral-900/50 transition-colors"
                          >
                            <div className="text-sm text-white font-medium">
                              @{member.handle}
                            </div>
                            <div className="font-mono text-sm text-neutral-300 truncate">
                              {member.publicKey
                                ? `${member.publicKey.slice(0, 6)}...${member.publicKey.slice(-4)}`
                                : "Not added yet"}
                            </div>
                            <div>
                              <Badge
                                variant={
                                  member.role === "owner" ||
                                  member.role === "admin"
                                    ? "default"
                                    : "secondary"
                                }
                                className={cn(
                                  member.role === "owner"
                                    ? "bg-gradient-to-r from-yellow-500 to-orange-500 text-white hover:from-yellow-600 hover:to-orange-600"
                                    : member.role === "admin"
                                      ? "bg-blue-500 text-white hover:bg-blue-600"
                                      : "bg-neutral-700 text-neutral-300 hover:bg-neutral-600"
                                )}
                              >
                                {member.role}
                              </Badge>
                            </div>
                            <div className="text-sm text-neutral-400">
                              {member.addedAt.toLocaleDateString()}
                            </div>
                            <div className="text-sm text-neutral-400">
                              {member.lastActive.toLocaleDateString()}
                            </div>
                            <div className="flex items-center gap-2">
                              {member.role !== "owner" && (
                                <button
                                  onClick={() =>
                                    setDeleteModal({
                                      isOpen: true,
                                      memberId: member.id,
                                      memberKey: member.publicKey!,
                                    })
                                  }
                                  className="p-2 rounded-lg border border-neutral-700 bg-black text-red-400 hover:bg-red-950 hover:border-red-700 transition-colors"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                              <button className="p-2 rounded-lg border border-neutral-700 bg-black text-neutral-400 hover:bg-neutral-900 hover:text-neutral-300 transition-colors">
                                <MoreVertical className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}

                        {filteredMembers.length === 0 && !isLoading && (
                          <div className="p-8 text-center">
                            <div className="text-neutral-400 mb-2">
                              No team members found
                            </div>
                            <div className="text-sm text-neutral-500">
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
                  <div className="p-8 text-center text-neutral-400">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2 text-blue-400" />
                    Loading team members...
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredMembers.map((member) => (
                      <div
                        key={member.id}
                        className="border border-neutral-800 rounded-lg p-4 space-y-3 bg-neutral-900"
                      >
                        <div className="flex justify-between items-center">
                          <div className="font-medium text-white">
                            @{member.handle}
                          </div>
                          <Badge
                            variant={
                              member.role === "owner" || member.role === "admin"
                                ? "default"
                                : "secondary"
                            }
                            className={cn(
                              member.role === "owner"
                                ? "bg-gradient-to-r from-yellow-500 to-orange-500 text-white"
                                : member.role === "admin"
                                  ? "bg-blue-500 text-white"
                                  : "bg-neutral-700 text-neutral-300"
                            )}
                          >
                            {member.role}
                          </Badge>
                        </div>

                        <div className="space-y-2">
                          <div className="text-sm text-neutral-400">
                            Public Key:
                          </div>
                          <div className="font-mono text-sm bg-neutral-800 p-2 rounded truncate text-neutral-300 border border-neutral-700">
                            {member.publicKey || "Not added yet"}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 text-sm">
                          <div className="text-neutral-400">Added:</div>
                          <div className="text-neutral-300">
                            {member.addedAt.toLocaleDateString()}
                          </div>

                          <div className="text-neutral-400">Last Active:</div>
                          <div className="text-neutral-300">
                            {member.lastActive.toLocaleDateString()}
                          </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-neutral-800">
                          {member.role !== "owner" && (
                            <button
                              onClick={() =>
                                setDeleteModal({
                                  isOpen: true,
                                  memberId: member.id,
                                  memberKey: member.publicKey!,
                                })
                              }
                              className="inline-flex items-center gap-2 rounded-full border border-red-700 bg-red-950 px-3 py-2 text-sm font-medium text-red-400 transition-colors hover:bg-red-900 hover:text-red-300"
                            >
                              <Trash2 className="h-4 w-4" />
                              Remove
                            </button>
                          )}
                          <button className="inline-flex items-center gap-2 rounded-full border border-neutral-700 bg-black px-3 py-2 text-sm font-medium text-neutral-400 transition-colors hover:bg-neutral-900 hover:text-neutral-300">
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {filteredMembers.length === 0 && !isLoading && (
                      <div className="p-8 text-center border border-dashed border-neutral-700 rounded-lg bg-neutral-900/30">
                        <div className="text-neutral-400 mb-2">
                          No team members found
                        </div>
                        <div className="text-sm text-neutral-500">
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

        {/* Add the new invite modal */}
        <InviteMemberModal
          isOpen={showInviteMember}
          onClose={() => setShowInviteMember(false)}
          onInvite={handleInviteMember}
          isLoading={isInviting}
          selectedSocialAccountId={selectedSocialAccountId}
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
