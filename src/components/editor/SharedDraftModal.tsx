// /components/editor/SharedDraftModal.tsx
import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Copy,
  Link,
  X,
  Loader2,
  Users,
  Globe,
  Shield,
  Clock,
  Eye,
  MessageCircle,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import toast from "react-hot-toast";
import { useUserAccount } from "./context/account";

interface SharedDraftModalProps {
  isOpen: boolean;
  draftId: string;
  onClose: () => void;
}

interface ShareConfig {
  shareType: "team" | "external";
  accessLevel: "view" | "comment";
  requiresAuth: boolean;
  allowAnonymousComments: boolean;
  maxViews?: number;
  sessionTimeoutMinutes?: number;
}

interface ExistingShare {
  id: string;
  accessToken: string;
  shareType: string;
  accessLevel: string;
  requiresAuth: boolean;
  allowAnonymousComments: boolean;
  maxViews?: number;
  viewCount: number;
  createdAt: string;
  expiresAt?: string;
}

const SharedDraftModal: React.FC<SharedDraftModalProps> = ({
  isOpen,
  draftId,
  onClose,
}) => {
  const { getCurrentSocialAccount } = useUserAccount();

  // State management
  const [isLoading, setIsLoading] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<"create" | "manage">("create");

  // Share configuration
  const [shareConfig, setShareConfig] = useState<ShareConfig>({
    shareType: "external",
    accessLevel: "comment",
    requiresAuth: false,
    allowAnonymousComments: true,
    maxViews: undefined,
    sessionTimeoutMinutes: undefined,
  });

  // Existing shares
  const [existingShares, setExistingShares] = useState<ExistingShare[]>([]);
  const [selectedShareLink, setSelectedShareLink] = useState<string>("");
  const [newlyCreatedShareId, setNewlyCreatedShareId] = useState<string>("");

  // Load existing shares when modal opens
  useEffect(() => {
    if (isOpen && draftId) {
      loadExistingShares();
    }
  }, [isOpen, draftId]);

  const loadExistingShares = async () => {
    try {
      setIsLoading(true);
      const currentSocialAccount = getCurrentSocialAccount?.();
      console.log(
        "🔍 Loading shares for social account:",
        currentSocialAccount?.id
      );

      if (!currentSocialAccount) {
        console.log("❌ No current social account found");
        return;
      }

      const response = await fetch(
        `/api/shared?socialAccountId=${currentSocialAccount.id}`
      );

      console.log("🔍 API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.log("❌ API error:", errorText);
        throw new Error("Failed to load shares");
      }

      const data = await response.json();
      console.log("🔍 All shares received:", data.shares);
      console.log("🔍 Looking for draftId:", draftId);

      const draftShares = data.shares.filter(
        (share: any) => share.draftId === draftId
      );

      console.log("🔍 Filtered shares for this draft:", draftShares);
      setExistingShares(draftShares);

      // Switch to manage tab if shares exist
      if (draftShares.length > 0) {
        setActiveTab("manage");
      }
    } catch (error) {
      console.error("Error loading shares:", error);
      setError("Failed to load existing shares");
    } finally {
      setIsLoading(false);
    }
  };

  const createShare = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const currentSocialAccount = getCurrentSocialAccount?.();
      if (!currentSocialAccount) {
        throw new Error("No social account available");
      }

      const payload = {
        draftId,
        socialAccountId: currentSocialAccount.id,
        shareType: shareConfig.shareType,
        accessLevel: shareConfig.accessLevel,
        requiresAuth: shareConfig.requiresAuth,
        allowAnonymousComments: shareConfig.allowAnonymousComments,
        sessionTimeoutMinutes: shareConfig.sessionTimeoutMinutes,
        maxViews: shareConfig.maxViews,
        trackViews: true,
        logAccess: false,
        preventScreenshots: false,
      };

      console.log("🔍 Creating share with payload:", payload);
      console.log("🔍 Current shareConfig:", shareConfig);

      const response = await fetch("/api/shared", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create share");
      }

      const data = await response.json();
      const shareLink = `${window.location.origin}/shared/${data.accessToken}`;
      setSelectedShareLink(shareLink);
      setNewlyCreatedShareId(data.id || data.accessToken);

      // Auto-copy to clipboard
      try {
        await navigator.clipboard.writeText(shareLink);
        toast.success("Share link created and copied to clipboard!");
      } catch (err) {
        toast.success("Share link created successfully!");
      }

      // Refresh existing shares
      await loadExistingShares();

      setActiveTab("manage");
    } catch (error) {
      console.error("Error creating share:", error);
      setError(
        error instanceof Error ? error.message : "Failed to create share"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const revokeShare = async (shareId: string) => {
    try {
      setIsRevoking(true);
      const response = await fetch("/api/shared", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareId }),
      });

      if (!response.ok) {
        throw new Error("Failed to revoke share");
      }

      // Refresh existing shares
      await loadExistingShares();
      toast.success("Share access revoked");

      // If we revoked the currently selected share, clear it
      if (selectedShareLink.includes(shareId)) {
        setSelectedShareLink("");
      }
    } catch (error) {
      console.error("Error revoking share:", error);
      setError("Failed to revoke share access");
    } finally {
      setIsRevoking(false);
    }
  };

  const copyToClipboard = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopySuccess(true);
      toast.success("Link copied to clipboard!");
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error("Failed to copy to clipboard:", err);
      toast.error("Failed to copy link");
    }
  };

  const handleClose = () => {
    onClose();
    // Reset states after animation
    setTimeout(() => {
      setError(null);
      setSelectedShareLink("");
      setNewlyCreatedShareId("");
      setActiveTab("create");
    }, 200);
  };

  // Handle escape key
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleClose();
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const getShareTypeIcon = (type: string) => {
    switch (type) {
      case "team":
        return <Users className="w-4 h-4" />;
      case "external":
        return <Globe className="w-4 h-4" />;
      case "personal":
        return <Shield className="w-4 h-4" />;
      default:
        return <Link className="w-4 h-4" />;
    }
  };

  const getAccessLevelIcon = (level: string) => {
    switch (level) {
      case "comment":
        return <MessageCircle className="w-4 h-4" />;
      case "view":
        return <Eye className="w-4 h-4" />;
      default:
        return <Eye className="w-4 h-4" />;
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="bg-card rounded-lg w-full max-w-lg shadow-xl border border-border animate-in fade-in slide-in-from-bottom-4 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <h2
            id="modal-title"
            className="text-xl font-semibold flex items-center gap-2"
          >
            <Link className="w-5 h-5" />
            Share Draft
          </h2>
          <button
            onClick={handleClose}
            className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-full hover:bg-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border">
          <button
            onClick={() => setActiveTab("create")}
            className={cn(
              "flex-1 px-6 py-3 text-sm font-medium transition-colors",
              activeTab === "create"
                ? "text-blue-400 border-b-2 border-blue-400 bg-blue-400/5"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Create New Share
          </button>
          <button
            onClick={() => setActiveTab("manage")}
            className={cn(
              "flex-1 px-6 py-3 text-sm font-medium transition-colors relative",
              activeTab === "manage"
                ? "text-blue-400 border-b-2 border-blue-400 bg-blue-400/5"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Manage Shares
            {existingShares.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {existingShares.length}
              </span>
            )}
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto">
          {error && (
            <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 p-3 rounded-md flex items-center gap-2">
              <X className="w-4 h-4" />
              {error}
            </div>
          )}

          {activeTab === "create" && (
            <div className="space-y-6">
              {/* Share Type */}
              <div className="space-y-3">
                <label className="text-sm font-medium block">Share Type</label>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    {
                      value: "external",
                      label: "Public",
                      description: "Anyone with the link can access",
                      icon: Globe,
                    },
                    {
                      value: "team",
                      label: "Team Only",
                      description: "Only team members can access",
                      icon: Users,
                    },
                  ].map(({ value, label, description, icon: Icon }) => (
                    <label
                      key={value}
                      className={cn(
                        "flex items-center space-x-3 p-3 rounded-lg border cursor-pointer transition-colors",
                        shareConfig.shareType === value
                          ? "border-blue-500 bg-blue-500/10"
                          : "border-border hover:border-border"
                      )}
                    >
                      <input
                        type="radio"
                        name="shareType"
                        value={value}
                        checked={shareConfig.shareType === value}
                        onChange={(e) =>
                          setShareConfig((prev) => ({
                            ...prev,
                            shareType: e.target.value as any,
                          }))
                        }
                        className="sr-only"
                      />
                      <Icon className="w-5 h-5 text-muted-foreground" />
                      <div className="flex-1">
                        <div className="font-medium text-sm">{label}</div>
                        <div className="text-xs text-muted-foreground">
                          {description}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Access Level */}
              <div className="space-y-3">
                <label className="text-sm font-medium block">
                  Access Level
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: "view", label: "View Only", icon: Eye },
                    {
                      value: "comment",
                      label: "View & Comment",
                      icon: MessageCircle,
                    },
                  ].map(({ value, label, icon: Icon }) => (
                    <label
                      key={value}
                      className={cn(
                        "flex items-center space-x-2 p-3 rounded-lg border cursor-pointer transition-colors",
                        shareConfig.accessLevel === value
                          ? "border-blue-500 bg-blue-500/10"
                          : "border-border hover:border-border"
                      )}
                    >
                      <input
                        type="radio"
                        name="accessLevel"
                        value={value}
                        checked={shareConfig.accessLevel === value}
                        onChange={(e) =>
                          setShareConfig((prev) => ({
                            ...prev,
                            accessLevel: e.target.value as any,
                          }))
                        }
                        className="sr-only"
                      />
                      <Icon className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Additional Options */}
              <div className="space-y-4">
                <label className="text-sm font-medium block flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Additional Options
                </label>

                <div className="space-y-3">
                  <label className="flex items-start space-x-3">
                    <Checkbox
                      checked={shareConfig.requiresAuth}
                      onCheckedChange={(checked) =>
                        setShareConfig((prev) => ({
                          ...prev,
                          requiresAuth: !!checked,
                        }))
                      }
                      className="mt-0.5"
                    />
                    <div className="space-y-1">
                      <span className="text-sm font-medium block">
                        Require authentication
                      </span>
                      <span className="text-xs text-muted-foreground block">
                        Users must sign in to view this content
                      </span>
                    </div>
                  </label>

                  {shareConfig.accessLevel === "comment" && (
                    <label className="flex items-start space-x-3">
                      <Checkbox
                        checked={shareConfig.allowAnonymousComments}
                        onCheckedChange={(checked) =>
                          setShareConfig((prev) => ({
                            ...prev,
                            allowAnonymousComments: !!checked,
                          }))
                        }
                        className="mt-0.5"
                      />
                      <div className="space-y-1">
                        <span className="text-sm font-medium block">
                          Allow anonymous comments
                        </span>
                        <span className="text-xs text-muted-foreground block">
                          Let users comment without signing in
                        </span>
                      </div>
                    </label>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium block">
                        Max views (optional)
                      </label>
                      <Input
                        type="number"
                        placeholder="Unlimited"
                        value={shareConfig.maxViews || ""}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setShareConfig((prev) => ({
                            ...prev,
                            maxViews: e.target.value
                              ? parseInt(e.target.value)
                              : undefined,
                          }))
                        }
                        min={1}
                        className="bg-muted/50"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-medium block">
                        Session timeout (min)
                      </label>
                      <Input
                        type="number"
                        placeholder="No timeout"
                        value={shareConfig.sessionTimeoutMinutes || ""}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          setShareConfig((prev) => ({
                            ...prev,
                            sessionTimeoutMinutes: e.target.value
                              ? parseInt(e.target.value)
                              : undefined,
                          }))
                        }
                        min={1}
                        className="bg-muted/50"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Create Button */}
              <Button
                onClick={createShare}
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating Share Link...</span>
                  </div>
                ) : (
                  <div className="flex items-center space-x-2">
                    <Link className="h-4 w-4" />
                    <span>Create Share Link</span>
                  </div>
                )}
              </Button>
            </div>
          )}

          {activeTab === "manage" && (
            <div className="space-y-4">
              {/* Debug/Refresh controls */}
              <div className="flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                  {existingShares.length} share
                  {existingShares.length !== 1 ? "s" : ""} found
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadExistingShares}
                  disabled={isLoading}
                  className="text-xs"
                >
                  {isLoading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    "Refresh"
                  )}
                </Button>
              </div>
              {/* Show the newly created link prominently if it exists */}
              {selectedShareLink && newlyCreatedShareId && (
                <div className="border-2 border-green-500 bg-green-500/10 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      <span className="font-medium text-sm text-green-400">
                        Just Created
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Input
                      value={selectedShareLink}
                      readOnly
                      className="flex-1 bg-muted/50 text-sm border-green-500/50"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(selectedShareLink)}
                      className="flex-shrink-0 border-green-500/50 hover:bg-green-500/20"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>

                  <p className="text-xs text-green-400">
                    ✓ Link copied to clipboard! Share this link with others to
                    give them access to your draft.
                  </p>
                </div>
              )}

              {existingShares.length === 0 ? (
                !selectedShareLink && (
                  <div className="text-center py-8">
                    <Link className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No shares created yet</p>
                    <p className="text-sm text-muted-foreground">
                      Switch to "Create New Share" to get started
                    </p>
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  {existingShares.map((share) => {
                    const shareLink = `${window.location.origin}/shared/${share.accessToken}`;
                    const isNewlyCreated =
                      share.id === newlyCreatedShareId ||
                      share.accessToken === newlyCreatedShareId;

                    // Skip the newly created one since we show it above
                    if (isNewlyCreated && selectedShareLink) return null;

                    return (
                      <div
                        key={share.id}
                        className="border border-border rounded-lg p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            {/* Share Type Badge */}
                            <div
                              className={cn(
                                "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
                                share.shareType === "team"
                                  ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                                  : share.shareType === "external"
                                    ? "bg-green-500/20 text-green-400 border border-green-500/30"
                                    : "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                              )}
                            >
                              {getShareTypeIcon(share.shareType)}
                              <span className="capitalize">
                                {share.shareType === "team"
                                  ? "Team"
                                  : share.shareType === "external"
                                    ? "Public"
                                    : share.shareType}
                              </span>
                            </div>

                            {/* Access Level Badge */}
                            <div
                              className={cn(
                                "flex items-center gap-1 px-2 py-0.5 rounded text-xs",
                                share.accessLevel === "comment"
                                  ? "bg-orange-500/20 text-orange-400"
                                  : "bg-muted/20 text-muted-foreground"
                              )}
                            >
                              {getAccessLevelIcon(share.accessLevel)}
                              <span className="capitalize">
                                {share.accessLevel === "comment"
                                  ? "Can Comment"
                                  : "View Only"}
                              </span>
                            </div>

                            {/* Auth Required Indicator */}
                            {share.requiresAuth && (
                              <div className="flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-yellow-500/20 text-yellow-400">
                                <Shield className="w-3 h-3" />
                                <span>Auth Required</span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Eye className="w-3 h-3" />
                            {share.viewCount} views
                            {share.maxViews && <span>/ {share.maxViews}</span>}
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Input
                            value={shareLink}
                            readOnly
                            className="flex-1 bg-muted/50 text-sm"
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyToClipboard(shareLink)}
                            className="flex-shrink-0"
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => revokeShare(share.id)}
                            disabled={isRevoking}
                            className="text-red-400 hover:text-red-300 hover:bg-red-400/10 flex-shrink-0"
                          >
                            {isRevoking ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <X className="h-4 w-4" />
                            )}
                          </Button>
                        </div>

                        <div className="text-xs text-muted-foreground flex items-center gap-4">
                          <span>
                            Created{" "}
                            {new Date(share.createdAt).toLocaleDateString()}
                          </span>
                          {share.expiresAt && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              Expires{" "}
                              {new Date(share.expiresAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end px-6 py-4 border-t border-border">
          <Button variant="ghost" onClick={handleClose}>
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SharedDraftModal;
