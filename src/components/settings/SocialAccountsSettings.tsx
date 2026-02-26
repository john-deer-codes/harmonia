"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Plus,
  Edit2,
  Trash2,
  Star,
  Users,
  Music,
  X,
  AlertTriangle,
  Crown,
  Settings2,
} from "lucide-react";
import {
  IconBrandInstagram,
  IconBrandLinkedin,
  IconBrandTiktok,
  IconBrandTwitter,
  IconBrandX,
} from "@tabler/icons-react";
import { toast } from "react-hot-toast";
import { cn } from "@/lib/utils";

interface SocialAccount {
  id: string;
  provider: string;
  providerUserId: string;
  username?: string;
  displayName?: string;
  profileImageUrl?: string;
  isDefault: boolean;
  isActive: boolean;
  alias?: string;
  metadata?: any;
  createdAt: string;
}

interface SocialAccountStats {
  totalAccounts: number;
  defaultAccounts: number;
  byProvider: Record<string, number>;
}

const PROVIDER_ICONS = {
  twitter: IconBrandX,
  linkedIn: IconBrandLinkedin,
  tiktok: IconBrandTiktok,
  instagram: IconBrandInstagram, // Using X icon for Instagram as placeholder
  google: Users,
};

const PROVIDER_COLORS = {
  twitter: "bg-muted",
  linkedIn: "bg-muted",
  tiktok: "bg-muted",
  instagram: "bg-muted",
  google: "bg-muted",
};

const PROVIDER_INFO = {
  twitter: {
    name: "Twitter",
    description: "Connect your Twitter account",
    available: true,
  },
  linkedIn: {
    name: "LinkedIn",
    description: "Connect your LinkedIn account",
    available: true,
  },
  tiktok: {
    name: "TikTok",
    description: "Connect your TikTok account",
    available: true,
  },
  instagram: {
    name: "Instagram",
    description: "Connect your Instagram account",
    available: false,
  },
};

interface SocialAccountsSettingsProps {
  onLoadingChange?: (loading: boolean) => void;
  hideLoadingStates?: boolean;
  returnUrl?: string;
}

export default function SocialAccountsSettings({
  onLoadingChange,
  hideLoadingStates = false,
  returnUrl = "/settings",
}: SocialAccountsSettingsProps = {}) {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [stats, setStats] = useState<SocialAccountStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingAccount, setEditingAccount] = useState<SocialAccount | null>(
    null
  );
  const [newAlias, setNewAlias] = useState("");
  const [showAddAccountDialog, setShowAddAccountDialog] = useState(false);
  const [hoveredAccount, setHoveredAccount] = useState<string | null>(null);
  const [editAliasDialogOpen, setEditAliasDialogOpen] = useState(false);

  useEffect(() => {
    fetchSocialAccounts();
    fetchStats();
  }, []);

  const fetchSocialAccounts = async () => {
    try {
      const response = await fetch("/api/social-accounts");
      if (!response.ok) throw new Error("Failed to fetch accounts");

      const data = await response.json();
      setAccounts(data.accounts || []);
    } catch (error) {
      toast.error("Failed to load social accounts");
      console.error("Error fetching social accounts:", error);
    } finally {
      setLoading(false);
      onLoadingChange?.(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch("/api/social-accounts/stats");
      if (!response.ok) throw new Error("Failed to fetch stats");

      const data = await response.json();
      setStats(data.stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const handleConnectAccount = async (provider: string) => {
    if (!PROVIDER_INFO[provider as keyof typeof PROVIDER_INFO]?.available) {
      toast.error(
        `${PROVIDER_INFO[provider as keyof typeof PROVIDER_INFO]?.name} integration is coming soon!`
      );
      return;
    }

    try {
      // Fetch the OAuth URL from the API
      const response = await fetch(
        `/api/auth/${provider.toLowerCase()}?returnUrl=${encodeURIComponent(returnUrl)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const { url } = await response.json();

      if (url) {
        // Redirect to the OAuth provider
        window.location.href = url;
      } else {
        throw new Error("No authorization URL received");
      }
    } catch (error) {
      console.error("Failed to initialize OAuth:", error);
      toast.error(
        `Failed to connect ${PROVIDER_INFO[provider as keyof typeof PROVIDER_INFO]?.name}`
      );
    }

    setShowAddAccountDialog(false);
  };

  const handleDisconnectAccount = async (accountId: string) => {
    try {
      const response = await fetch(
        `/api/social-accounts/${accountId}/disconnect`,
        {
          method: "POST",
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to disconnect account");
      }

      toast.success("Account disconnected successfully");
      fetchSocialAccounts();
      fetchStats();

      // Clear editor context cache to ensure disconnected accounts don't show up in editor
      try {
        // Clear IndexedDB cache used by editor context (the actual cache is in IndexedDB, not localStorage)
        const { draftStorage } = await import("@/utils/draftStorage");
        const userId = await draftStorage.getCurrentUserId();
        if (userId) {
          // Clear the user details from IndexedDB to force refresh from API
          await draftStorage.clearUserData();
        }

        // Also clear any selected social account if it was the disconnected one
        const selectedAccountId = localStorage.getItem(
          "selectedSocialAccountId"
        );
        if (selectedAccountId === accountId) {
          localStorage.removeItem("selectedSocialAccountId");
          localStorage.removeItem("selectedTeamId");
        }
      } catch (cacheError) {
        console.warn("Failed to clear editor cache:", cacheError);
      }

      // Refresh the page to ensure all components are updated
      window.location.reload();
    } catch (error: any) {
      toast.error(error.message || "Failed to disconnect account");
    }
  };

  const handleSetDefault = async (accountId: string) => {
    try {
      const response = await fetch(
        `/api/social-accounts/${accountId}/set-default`,
        {
          method: "POST",
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to set as default");
      }

      toast.success("Default account updated");
      fetchSocialAccounts();
    } catch (error: any) {
      toast.error(error.message || "Failed to set as default");
    }
  };

  const handleUpdateAlias = async () => {
    if (!editingAccount) return;

    try {
      const response = await fetch(
        `/api/social-accounts/${editingAccount.id}/alias`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ alias: newAlias }),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to update alias");
      }

      toast.success("Account alias updated");
      setEditingAccount(null);
      setNewAlias("");
      fetchSocialAccounts();
    } catch (error: any) {
      toast.error(error.message || "Failed to update alias");
    }
  };

  const getProviderIcon = (provider: string, size = "h-5 w-5") => {
    const Icon = PROVIDER_ICONS[provider as keyof typeof PROVIDER_ICONS];
    return Icon ? <Icon className={size} /> : <Users className={size} />;
  };

  const getProviderColor = (provider: string) => {
    return (
      PROVIDER_COLORS[provider as keyof typeof PROVIDER_COLORS] || "bg-gray-500"
    );
  };

  // Verification badge component matching the main editor pattern
  const VerificationBadge = ({ metadata }: { metadata?: any }) => {
    if (!metadata) return null;

    // Check for verification in multiple formats (legacy migration + new format)
    const verified = metadata.verified;
    const verifiedType = metadata.verifiedType || metadata.verified_type;

    // If not verified at all, don't show badge
    if (!verified && !verifiedType) return null;
    if (verifiedType === "none") return null;

    const getBadgeColor = () => {
      switch (verifiedType) {
        case "blue":
          return "#1DA1F2";
        case "business":
          return "#F5B014";
        case "government":
          return "#7856FF";
        default:
          // If just verified=true but no type, use blue
          return "#1DA1F2";
      }
    };

    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill={getBadgeColor()}
        stroke="none"
        className="ml-1 flex-shrink-0"
      >
        <path d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484zm-6.616-3.334l-4.334 6.5c-.145.217-.382.334-.625.334-.143 0-.288-.04-.416-.126l-.115-.094-2.415-2.415c-.293-.293-.293-.768 0-1.06s.768-.294 1.06 0l1.77 1.767 3.825-5.74c.23-.345.696-.436 1.04-.207.346.23.44.696.21 1.04z" />
      </svg>
    );
  };

  const formatFollowerCount = (count: number | undefined) => {
    if (!count) return null;
    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`;
    }
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`;
    }
    return count.toLocaleString();
  };

  // Filter out Google accounts for the display (they're auth-only)
  const contentAccounts = accounts.filter(
    (account) => account.provider !== "google"
  );

  if (loading && !hideLoadingStates) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-muted-foreground">Loading social accounts...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      {stats && contentAccounts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-foreground">
                Connected Accounts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {contentAccounts.length}
              </div>
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-foreground">
                Platforms
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {
                  Object.keys(stats.byProvider).filter((p) => p !== "google")
                    .length
                }
              </div>
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-foreground">
                Default Accounts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {stats.defaultAccounts}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Connected Accounts Grid */}
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-foreground">
            Social Media Accounts
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Manage your connected social media accounts. Connect multiple
            accounts from the same platform.
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Connected Account Cards */}
            {contentAccounts.map((account) => (
              <div
                key={account.id}
                className={cn(
                  "relative group p-4 bg-card border border-border rounded-lg transition-all duration-200",
                  "hover:border-border hover:bg-muted/50 cursor-pointer"
                )}
                onMouseEnter={() => setHoveredAccount(account.id)}
                onMouseLeave={() => setHoveredAccount(null)}
              >
                {/* Default Badge - Top Right Corner */}
                {account.isDefault && (
                  <div className="absolute top-3 right-3 z-10">
                    <div className="bg-blue-500/20 border border-blue-500/30 rounded-full p-1.5">
                      <Crown className="h-4 w-4 text-blue-400" />
                    </div>
                  </div>
                )}

                {/* Account Info */}
                <div className="flex items-start space-x-3">
                  {/* Profile Picture with Platform Badge */}
                  <div className="relative">
                    <Avatar className="h-12 w-12 border-2 border-border">
                      <AvatarImage src={account.profileImageUrl} />
                      <AvatarFallback
                        className={cn(
                          "text-foreground",
                          getProviderColor(account.provider)
                        )}
                      >
                        {getProviderIcon(account.provider, "h-7 w-7")}
                      </AvatarFallback>
                    </Avatar>
                    {/* Platform Icon Badge - Bottom Right of Avatar */}
                    <div
                      className={cn(
                        "absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-2 border-card flex items-center justify-center",
                        getProviderColor(account.provider)
                      )}
                    >
                      {getProviderIcon(
                        account.provider,
                        "h-4 w-4 text-muted-foreground"
                      )}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 pr-8">
                    {" "}
                    {/* Add right padding for default badge */}
                    {/* Display Name with Verification */}
                    <div className="flex items-center mb-1">
                      <p className="font-medium text-foreground truncate">
                        {account.displayName ||
                          account.alias ||
                          account.username}
                      </p>
                      {/* Verification Badge using main editor pattern */}
                      <VerificationBadge metadata={account.metadata} />
                    </div>
                    {/* Username */}
                    <p className="text-sm text-muted-foreground truncate">
                      @{account.username}
                    </p>
                    {/* Follower Count with Icon */}
                    {account.metadata?.followers_count && (
                      <div className="flex items-center mt-2">
                        <Users className="h-4 w-4 text-neutral-500 mr-1" />
                        <span className="text-xs text-neutral-500">
                          {formatFollowerCount(
                            account.metadata.followers_count
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Hover Actions */}
                {hoveredAccount === account.id && (
                  <div className="absolute inset-0 bg-card/95 border border-border rounded-lg flex items-center justify-center space-x-2">
                    {!account.isDefault && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                          e.stopPropagation();
                          handleSetDefault(account.id);
                        }}
                        className="border-neutral-600 text-muted-foreground hover:bg-blue-500 hover:text-foreground"
                      >
                        <Crown className="h-5 w-5" />
                      </Button>
                    )}

                    <Dialog
                      open={editAliasDialogOpen}
                      onOpenChange={(open) => {
                        setEditAliasDialogOpen(open);
                        if (!open) {
                          setEditingAccount(null);
                          setNewAlias("");
                        }
                      }}
                    >
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                            e.stopPropagation();
                            setEditingAccount(account);
                            setNewAlias(account.alias || "");
                            setEditAliasDialogOpen(true);
                          }}
                          className="border-neutral-600 text-muted-foreground hover:bg-neutral-700 hover:text-foreground"
                        >
                          <Settings2 className="h-5 w-5" />
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="bg-background border-border">
                        <DialogHeader>
                          <DialogTitle className="text-foreground">
                            Edit Account Alias
                          </DialogTitle>
                          <DialogDescription className="text-muted-foreground">
                            Give this account a custom name to help you identify
                            it.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="alias" className="text-foreground">
                              Alias
                            </Label>
                            <Input
                              id="alias"
                              value={newAlias}
                              onChange={(
                                e: React.ChangeEvent<HTMLInputElement>
                              ) => setNewAlias(e.target.value)}
                              placeholder="e.g., Personal Twitter, Business LinkedIn"
                              className="bg-card border-border text-foreground"
                            />
                          </div>
                          <div className="flex justify-end space-x-2">
                            <Button
                              variant="outline"
                              onClick={() => {
                                setEditAliasDialogOpen(false);
                                setEditingAccount(null);
                                setNewAlias("");
                              }}
                              className="border-border text-muted-foreground hover:bg-muted"
                            >
                              Cancel
                            </Button>
                            <Button
                              onClick={async () => {
                                await handleUpdateAlias();
                                setEditAliasDialogOpen(false);
                              }}
                              className="bg-blue-500 hover:bg-blue-600"
                            >
                              Update
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>

                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e: React.MouseEvent<HTMLButtonElement>) =>
                            e.stopPropagation()
                          }
                          className="border-red-500/50 text-red-400 hover:bg-red-500 hover:text-foreground"
                        >
                          <X className="h-5 w-5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="bg-background border-border">
                        <AlertDialogHeader>
                          <AlertDialogTitle className="text-foreground flex items-center">
                            <AlertTriangle className="mr-2 h-5 w-5 text-red-400" />
                            Disconnect{" "}
                            {account.provider.charAt(0).toUpperCase() +
                              account.provider.slice(1)}{" "}
                            Account
                          </AlertDialogTitle>
                          <AlertDialogDescription className="text-muted-foreground">
                            Are you sure you want to disconnect{" "}
                            <span className="text-foreground font-medium">
                              @{account.username}
                            </span>
                            ?
                            <br />
                            <br />
                            This will remove your ability to publish content to
                            this account until you reconnect it. Any scheduled
                            content for this account will also be canceled.
                          </AlertDialogDescription>
                        </AlertDialogHeader>

                        {/* Info container similar to LogoutModal */}
                        <div className="relative my-2 overflow-hidden rounded-lg bg-card p-4 border border-border">
                          <div className="text-sm text-muted-foreground">
                            <div className="flex items-center space-x-2 mb-2">
                              {getProviderIcon(account.provider, "h-4 w-4")}
                              <span className="font-medium">
                                {account.displayName || account.alias}
                              </span>
                            </div>
                            <div className="text-xs text-neutral-500">
                              {account.metadata?.followers_count && (
                                <span>
                                  {formatFollowerCount(
                                    account.metadata.followers_count
                                  )}{" "}
                                  followers
                                </span>
                              )}
                              {account.metadata?.verified && (
                                <span className="ml-2">• Verified account</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <AlertDialogFooter>
                          <AlertDialogCancel className="border-border text-muted-foreground hover:bg-muted">
                            Cancel
                          </AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDisconnectAccount(account.id)}
                            className="bg-red-500 text-white hover:bg-red-600 focus:ring-red-500"
                          >
                            Disconnect Account
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                )}
              </div>
            ))}

            {/* Add Account Card */}
            <div
              onClick={() => setShowAddAccountDialog(true)}
              className={cn(
                "p-4 bg-card border-2 border-dashed border-border rounded-lg",
                "hover:border-blue-500 hover:bg-muted/50 cursor-pointer transition-all duration-200",
                "flex flex-col items-center justify-center text-center min-h-[160px]"
              )}
            >
              <div className="w-12 h-12 bg-blue-500/20 rounded-full flex items-center justify-center mb-3">
                <Plus className="h-7 w-7 text-blue-400" />
              </div>
              <p className="font-medium text-foreground mb-1">Add Account</p>
              <p className="text-sm text-muted-foreground">
                Connect a new social media account
              </p>
            </div>
          </div>

          {/* Empty State */}
          {contentAccounts.length === 0 && (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="h-9 w-9 text-neutral-500" />
              </div>
              <p className="text-muted-foreground mb-4">
                No social accounts connected yet.
              </p>
              <Button
                onClick={() => setShowAddAccountDialog(true)}
                className="bg-blue-500 hover:bg-blue-600"
              >
                <Plus className="h-5 w-5 mr-2" />
                Connect Your First Account
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Account Dialog */}
      <Dialog
        open={showAddAccountDialog}
        onOpenChange={setShowAddAccountDialog}
      >
        <DialogContent className="bg-background border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center">
              <Plus className="h-6 w-6 mr-2" />
              Connect Social Account
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Choose a platform to connect your social media account.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {Object.entries(PROVIDER_INFO).map(([provider, info]) => (
              <Button
                key={provider}
                variant="outline"
                className={cn(
                  "w-full h-14 justify-start border-border hover:border-neutral-600",
                  info.available
                    ? "text-foreground hover:bg-muted"
                    : "text-neutral-500 cursor-not-allowed opacity-60"
                )}
                onClick={() => handleConnectAccount(provider)}
                disabled={!info.available}
              >
                <div
                  className={cn(
                    "w-9 h-9 rounded-full flex items-center justify-center mr-3",
                    getProviderColor(provider)
                  )}
                >
                  {getProviderIcon(provider, "h-6 w-6 text-foreground")}
                </div>
                <div className="text-left">
                  <div className="font-medium">{info.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {info.available ? info.description : "Coming soon"}
                  </div>
                </div>
              </Button>
            ))}
          </div>
          <div className="flex justify-end pt-4">
            <Button
              variant="outline"
              onClick={() => setShowAddAccountDialog(false)}
              className="border-border text-muted-foreground hover:bg-muted"
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
