"use client";
import { useUserAccount } from "../editor/context/account";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Badge } from "../ui/badge";
import { User } from "lucide-react";
import {
  IconBrandInstagram,
  IconBrandLinkedin,
  IconBrandTiktok,
  IconBrandTwitter,
} from "@tabler/icons-react";

export function SocialAccountDebugPanel() {
  const {
    id: userId,
    socialAccounts,
    socialAccountTeamMemberships,
    currentSocialAccountId,
    currentTeamId,
    getCurrentSocialAccount,
    getCurrentTeam,
  } = useUserAccount();

  const currentAccount = getCurrentSocialAccount?.();
  const currentTeam = getCurrentTeam?.();

  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case "twitter":
        return <IconBrandTwitter className="w-4 h-4" />;
      case "linkedIn":
        return <IconBrandLinkedin className="w-4 h-4" />;
      case "instagram":
        return <IconBrandInstagram className="w-4 h-4" />;
      case "tiktok":
        return <IconBrandTiktok className="w-4 h-4" />;
      default:
        return <User className="w-4 h-4" />;
    }
  };

  return (
    <Card className="bg-muted border-gray-700">
      <CardHeader>
        <CardTitle className="text-foreground text-sm">
          Social Account Context Debug
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <h4 className="text-sm font-medium text-muted-foreground mb-2">
            Current Selection
          </h4>
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <span className="text-xs text-muted-foreground">Account:</span>
              {currentAccount ? (
                <div className="flex items-center space-x-2">
                  {getProviderIcon(currentAccount.provider)}
                  <span className="text-sm text-foreground">
                    {currentAccount.alias ||
                      currentAccount.displayName ||
                      currentAccount.username}
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {currentAccount.provider}
                  </Badge>
                </div>
              ) : (
                <span className="text-sm text-gray-500">None selected</span>
              )}
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-xs text-muted-foreground">Team:</span>
              {currentTeam ? (
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-foreground">
                    {currentTeam.id === userId ? "Personal" : currentTeam.name}
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {currentTeam.role}
                  </Badge>
                </div>
              ) : (
                <span className="text-sm text-gray-500">None selected</span>
              )}
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium text-muted-foreground mb-2">
            All Social Accounts ({socialAccounts?.length || 0})
          </h4>
          <div className="space-y-1">
            {socialAccounts?.map((account) => (
              <div
                key={account.id}
                className="flex items-center space-x-2 text-xs"
              >
                {getProviderIcon(account.provider)}
                <span className="text-muted-foreground">
                  {account.alias || account.displayName || account.username}
                </span>
                {account.provider === "google" && (
                  <Badge variant="outline" className="text-xs text-blue-400">
                    Auth Only
                  </Badge>
                )}
                {account.provider !== "google" && account.isDefault && (
                  <Badge variant="outline" className="text-xs">
                    Default
                  </Badge>
                )}
                {currentSocialAccountId === account.id && (
                  <Badge className="bg-blue-600 text-xs">Active</Badge>
                )}
              </div>
            )) || (
              <span className="text-xs text-gray-500">No social accounts</span>
            )}
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium text-muted-foreground mb-2">
            Content Publishing Accounts (
            {socialAccounts?.filter((a) => a.provider !== "google").length || 0}
            )
          </h4>
          <div className="space-y-1">
            {socialAccounts
              ?.filter((account) => account.provider !== "google")
              .map((account) => (
                <div
                  key={account.id}
                  className="flex items-center space-x-2 text-xs"
                >
                  {getProviderIcon(account.provider)}
                  <span className="text-muted-foreground">
                    {account.alias || account.displayName || account.username}
                  </span>
                  {account.isDefault && (
                    <Badge variant="outline" className="text-xs">
                      Default
                    </Badge>
                  )}
                  {currentSocialAccountId === account.id && (
                    <Badge className="bg-green-600 text-xs">Active</Badge>
                  )}
                </div>
              )) || (
              <span className="text-xs text-gray-500">No content accounts</span>
            )}
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium text-muted-foreground mb-2">
            Content Account Team Memberships (
            {socialAccountTeamMemberships?.filter(
              (m) => m.socialAccount.provider !== "google"
            ).length || 0}
            )
          </h4>
          <div className="space-y-2">
            {socialAccountTeamMemberships
              ?.filter(
                (membership) => membership.socialAccount.provider !== "google"
              )
              .map((membership, i) => (
                <div key={i} className="border border-gray-700 rounded p-2">
                  <div className="flex items-center space-x-2 mb-1">
                    {getProviderIcon(membership.socialAccount.provider)}
                    <span className="text-xs text-muted-foreground">
                      {membership.socialAccount.alias ||
                        membership.socialAccount.displayName ||
                        membership.socialAccount.username}
                    </span>
                  </div>
                  <div className="space-y-1 pl-6">
                    {membership.teams.map((team) => (
                      <div
                        key={team.id}
                        className="flex items-center space-x-2 text-xs"
                      >
                        <span className="text-muted-foreground">
                          {team.id === userId ? "Personal" : team.name}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {team.role}
                        </Badge>
                        {currentTeamId === team.id && (
                          <Badge className="bg-green-600 text-xs">Active</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )) || (
              <span className="text-xs text-gray-500">
                No content account team memberships
              </span>
            )}
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium text-muted-foreground mb-2">Raw State</h4>
          <div className="text-xs text-muted-foreground space-y-1">
            <div>
              currentSocialAccountId: {currentSocialAccountId || "null"}
            </div>
            <div>currentTeamId: {currentTeamId || "null"}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default SocialAccountDebugPanel;
