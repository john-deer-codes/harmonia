"use client";
import { useState } from "react";
import {
  ChevronDown,
  Twitter,
  Linkedin,
  Instagram,
  User,
  Users,
  Crown,
} from "lucide-react";
import { useUserAccount } from "./context/account";
import Image from "next/image";

export function SocialAccountSwitcher() {
  const [isOpen, setIsOpen] = useState(false);
  const {
    id: userId,
    socialAccounts,
    currentSocialAccountId,
    currentTeamId,
    switchSocialAccount,
    getCurrentSocialAccount,
    getCurrentTeam,
    socialAccountTeamMemberships,
  } = useUserAccount();

  const currentAccount = getCurrentSocialAccount?.();
  const currentTeam = getCurrentTeam?.();

  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case "twitter":
        return <Twitter className="w-4 h-4" />;
      case "linkedin":
        return <Linkedin className="w-4 h-4" />;
      case "instagram":
        return <Instagram className="w-4 h-4" />;
      default:
        return <User className="w-4 h-4" />;
    }
  };

  const getDisplayName = (account: any) => {
    return (
      account.alias ||
      account.displayName ||
      account.username ||
      `${account.provider} account`
    );
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "owner":
        return <Crown className="w-3 h-3 text-yellow-500" />;
      case "admin":
        return <Users className="w-3 h-3 text-blue-500" />;
      default:
        return <User className="w-3 h-3 text-gray-500" />;
    }
  };

  // Filter out Google accounts (used only for auth, not content publishing)
  const contentAccounts =
    socialAccounts?.filter((account) => account.provider !== "google") || [];

  if (contentAccounts.length === 0) {
    return (
      <div className="flex items-center space-x-2 text-gray-500">
        <User className="w-4 h-4" />
        <span className="text-sm">No content accounts connected</span>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg hover:bg-gray-700 transition-colors"
      >
        {currentAccount && currentAccount.provider !== "google" ? (
          <>
            {getProviderIcon(currentAccount.provider)}
            <div className="flex flex-col items-start min-w-0">
              <span className="text-sm font-medium text-white truncate">
                {getDisplayName(currentAccount)}
              </span>
              {currentTeam && (
                <div className="flex items-center space-x-1">
                  {getRoleIcon(currentTeam.role)}
                  <span className="text-xs text-gray-400 truncate">
                    {currentTeam.id === userId ? "Personal" : currentTeam.name}
                  </span>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <User className="w-4 h-4" />
            <span className="text-sm">Select Content Account</span>
          </>
        )}
        <ChevronDown className="w-4 h-4 text-gray-400" />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-72 bg-gray-800 border border-gray-700 rounded-lg shadow-lg z-50">
          <div className="p-2">
            <div className="text-xs text-gray-400 uppercase tracking-wide mb-2">
              Content Accounts & Teams
            </div>

            {/* Show teams separately, not duplicated per account */}
            {contentAccounts.map((account) => (
              <div
                key={account.id}
                onClick={() => {
                  switchSocialAccount?.(account.id);
                  setIsOpen(false);
                }}
                className={`flex items-center space-x-2 px-2 py-2 rounded cursor-pointer hover:bg-gray-700 mb-2 ${
                  currentSocialAccountId === account.id
                    ? "bg-blue-600/20 border border-blue-500/30"
                    : ""
                }`}
              >
                {account.profileImageUrl ? (
                  <Image
                    src={account.profileImageUrl}
                    alt={getDisplayName(account)}
                    width={24}
                    height={24}
                    className="w-6 h-6 rounded-full"
                  />
                ) : (
                  getProviderIcon(account.provider)
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-white truncate">
                    {getDisplayName(account)}
                  </div>
                  <div className="text-xs text-gray-400 capitalize">
                    {account.provider}
                    {account.isDefault && (
                      <span className="ml-1 text-blue-400">(Default)</span>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Teams section - show teams separately to avoid duplication */}
            {socialAccountTeamMemberships &&
              socialAccountTeamMemberships.length > 0 && (
                <>
                  <div className="border-t border-gray-700 my-2"></div>
                  <div className="text-xs text-gray-400 uppercase tracking-wide mb-2">
                    Teams
                  </div>
                  {socialAccountTeamMemberships.map((membership) =>
                    membership.teams.map((team) => (
                      <div
                        key={team.id}
                        onClick={() => {
                          // Use the same social account as this team membership
                          switchSocialAccount?.(
                            membership.socialAccount.id,
                            team.id
                          );
                          setIsOpen(false);
                        }}
                        className={`flex items-center space-x-2 px-2 py-1 rounded cursor-pointer hover:bg-gray-700 mb-1 ${
                          currentTeamId === team.id
                            ? "bg-green-600/20 border border-green-500/30"
                            : ""
                        }`}
                      >
                        {getRoleIcon(team.role)}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm text-white truncate">
                            {team.id === userId ? "Personal" : team.name}
                          </div>
                          <div className="text-xs text-gray-400 capitalize">
                            {team.role}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}
          </div>
        </div>
      )}
    </div>
  );
}

export default SocialAccountSwitcher;
