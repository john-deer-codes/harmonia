// /components/navigation/header.tsx
"use client";

import { cn } from "@/lib/utils";
import {
  Bell,
  Menu,
  ChevronDown,
  User,
  Users,
  Crown,
  ChevronLeft,
  Moon,
  Sun,
} from "lucide-react";
import {
  IconBrandX,
  IconBrandLinkedin,
  IconBrandInstagram,
  IconBrandTiktok,
} from "@tabler/icons-react";
import Image from "next/image";
import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import NotificationBell from "../notification/NotificationCount";
import { useUserAccount } from "@/components/editor/context/account";

interface HeaderProps {
  className?: string;
  onMenuClick?: () => void;
}

const Header = ({ className, onMenuClick }: HeaderProps) => {
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedAccountForTeams, setSelectedAccountForTeams] = useState<
    string | null
  >(null);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const {
    id,
    name,
    socialAccounts,
    currentSocialAccountId,
    currentTeamId,
    profileImageUrl,
    switchSocialAccount,
    getCurrentSocialAccount,
    getCurrentDisplayName,
    getCurrentTeam,
    isLoading,
    socialAccountTeamMemberships,
    darkMode,
    setDarkMode,
  } = useUserAccount();

  // Get current values - these will update when currentSocialAccountId/currentTeamId change
  const currentSocialAccount = getCurrentSocialAccount?.();
  const currentTeam = getCurrentTeam?.();
  const displayName = getCurrentDisplayName?.() || "User";
  const mainUserName = name || "User"; // Main user's name for greeting
  const currentTeamName =
    currentTeam?.id === id ? "Personal" : currentTeam?.name;

  // Filter out Google accounts (auth only)
  const contentAccounts =
    socialAccounts?.filter((account) => account.provider !== "google") || [];

  // Helper functions
  const getProviderIcon = (provider: string, size: "sm" | "md" = "md") => {
    const iconSize = size === "sm" ? "w-2 h-2" : "w-4 h-4";
    const colorClass = size === "sm" ? getProviderColor(provider) : "";

    switch (provider) {
      case "twitter":
        return <IconBrandX className={`${iconSize} ${colorClass}`} />;
      case "linkedIn":
        return <IconBrandLinkedin className={`${iconSize} ${colorClass}`} />;
      case "instagram":
        return <IconBrandInstagram className={`${iconSize} ${colorClass}`} />;
      case "tiktok":
        return <IconBrandTiktok className={`${iconSize} ${colorClass}`} />;
      default:
        return <User className={`${iconSize} ${colorClass}`} />;
    }
  };

  const getProviderColor = (provider: string) => {
    switch (provider) {
      case "twitter":
        return "text-blue-400";
      case "linkedIn":
        return "text-blue-600";
      case "instagram":
        return "text-pink-400";
      case "tiktok":
        return "text-pink-500";
      default:
        return "text-gray-400";
    }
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

  const getDisplayName = (account: any) => {
    return (
      account.alias ||
      account.displayName ||
      account.username ||
      `${account.provider} account`
    );
  };

  // Close dropdown when clicking outside and reset state
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
        setSelectedAccountForTeams(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Reset selected account when dropdown closes
  useEffect(() => {
    if (!isDropdownOpen) {
      setSelectedAccountForTeams(null);
    }
  }, [isDropdownOpen]);

  // Get teams for selected account
  const getTeamsForAccount = (accountId: string) => {
    const membership = socialAccountTeamMemberships?.find(
      (membership) => membership.socialAccount.id === accountId
    );
    return membership?.teams || [];
  };

  const handleAccountClick = (accountId: string) => {
    const teams = getTeamsForAccount(accountId);
    if (teams.length > 0) {
      // Show teams for this account
      setSelectedAccountForTeams(accountId);
    } else {
      // No teams, just switch to this account
      switchSocialAccount?.(accountId);
      setIsDropdownOpen(false);
      setSelectedAccountForTeams(null);
    }
  };

  const handleTeamClick = (accountId: string, teamId: string) => {
    switchSocialAccount?.(accountId, teamId);
    setIsDropdownOpen(false);
    setSelectedAccountForTeams(null);
  };

  const handleBackToAccounts = () => {
    setSelectedAccountForTeams(null);
  };

  return (
    <header
      className={cn(
        "flex h-16 items-center justify-between px-4 md:px-6",
        darkMode
          ? "bg-black text-white border-b border-neutral-800"
          : "bg-white text-gray-900 border-b border-gray-200",
        className
      )}
    >
      <div className="flex items-center gap-4">
        {/* Mobile menu toggle button */}
        <button
          onClick={onMenuClick}
          className={cn(
            "lg:hidden rounded-full p-2 transition-colors",
            darkMode
              ? "text-neutral-300 hover:bg-neutral-900 hover:text-white"
              : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          )}
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* User Profile Image - Moved to far left */}
        <Link
          href="/settings"
          className={cn(
            "relative flex h-8 w-8 overflow-hidden rounded-full cursor-pointer hover:ring-2 hover:ring-blue-500 transition-all flex-shrink-0",
            darkMode ? "bg-neutral-900" : "bg-gray-200"
          )}
          title="Go to settings"
        >
          {!imageError && profileImageUrl && (
            <Image
              src={profileImageUrl}
              alt={`${displayName}'s profile`}
              fill
              className={cn(
                "object-cover transition-opacity duration-300",
                imageLoaded ? "opacity-100" : "opacity-0"
              )}
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageError(true)}
            />
          )}
          {/* Show initials as fallback when image fails to load */}
          {(imageError || profileImageUrl) && displayName && (
            <div
              className={cn(
                "flex h-full w-full items-center justify-center text-sm font-medium",
                darkMode ? "text-white" : "text-gray-900"
              )}
            >
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
        </Link>

        {/* Greeting with main user display name */}
        <div className="hidden sm:block">
          <span
            className={cn(
              "text-sm",
              darkMode ? "text-neutral-300" : "text-gray-600"
            )}
          >
            Hi,{" "}
            <span
              className={
                darkMode
                  ? "text-white font-medium"
                  : "text-gray-900 font-medium"
              }
            >
              {mainUserName}
            </span>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 md:gap-4">
        {/* Social Account & Team Switcher - Moved to right side with notifications but keeping full functionality */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className={cn(
              "flex items-center gap-3 px-4 py-2 rounded-lg transition-colors min-w-0 border",
              darkMode
                ? "bg-neutral-900 border-neutral-700 hover:bg-neutral-800"
                : "bg-gray-100 border-gray-300 hover:bg-gray-200"
            )}
            disabled={isLoading}
          >
            {currentSocialAccount &&
            currentSocialAccount.provider !== "google" ? (
              <>
                {/* Profile Image with Social Icon Overlay */}
                <div className="relative">
                  {currentSocialAccount.profileImageUrl ? (
                    <img
                      src={currentSocialAccount.profileImageUrl}
                      alt={displayName}
                      className="w-6 h-6 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-gray-800 flex items-center justify-center flex-shrink-0">
                      {getProviderIcon(currentSocialAccount.provider)}
                    </div>
                  )}
                  {/* Social Icon Overlay */}
                  <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-neutral-900 rounded-full flex items-center justify-center border border-neutral-700 shadow-lg">
                    {getProviderIcon(currentSocialAccount.provider, "sm")}
                  </div>
                </div>
                {/* Only show team info, no social account display name */}
                {currentTeam && (
                  <div className="flex items-center gap-1">
                    {getRoleIcon(currentTeam.role)}
                    <span
                      className={cn(
                        "text-sm font-medium truncate",
                        darkMode ? "text-white" : "text-gray-900"
                      )}
                    >
                      {currentTeam.id === id ? "Personal" : currentTeam.name}
                    </span>
                  </div>
                )}
                {!currentTeam && (
                  <span
                    className={cn(
                      "text-sm",
                      darkMode ? "text-neutral-400" : "text-gray-500"
                    )}
                  >
                    Select Team
                  </span>
                )}
              </>
            ) : (
              <>
                <User className="w-4 h-4" />
                <span
                  className={cn(
                    "text-sm",
                    darkMode ? "text-neutral-400" : "text-gray-500"
                  )}
                >
                  Select Content Account
                </span>
              </>
            )}
            <ChevronDown className="w-4 h-4 text-neutral-400" />
          </button>

          {/* Dropdown Menu */}
          {isDropdownOpen && (
            <div
              className={cn(
                "absolute top-full right-0 mt-1 w-72 rounded-xl shadow-xl z-50 border",
                darkMode
                  ? "bg-neutral-900 border-neutral-700"
                  : "bg-white border-gray-200"
              )}
            >
              <div className="p-2">
                {!selectedAccountForTeams ? (
                  // Show Social Accounts + Current Account's Teams
                  <>
                    <div className="text-xs text-neutral-400 uppercase tracking-wide mb-2">
                      Content Accounts
                    </div>

                    {contentAccounts.map((account) => {
                      const hasTeams =
                        getTeamsForAccount(account.id).length > 0;

                      return (
                        <div
                          key={account.id}
                          onClick={() => handleAccountClick(account.id)}
                          className={cn(
                            "flex items-center gap-2 px-2 py-2 rounded cursor-pointer mb-2",
                            darkMode
                              ? "hover:bg-neutral-800"
                              : "hover:bg-gray-100",
                            currentSocialAccountId === account.id &&
                              "bg-blue-500/20 border border-blue-500/30"
                          )}
                        >
                          <div className="relative">
                            {account.profileImageUrl ? (
                              <Image
                                src={account.profileImageUrl}
                                alt={getDisplayName(account)}
                                width={24}
                                height={24}
                                className="w-6 h-6 rounded-full"
                              />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-gray-800 flex items-center justify-center">
                                {getProviderIcon(account.provider)}
                              </div>
                            )}
                            {/* Social Icon Overlay */}
                            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-neutral-800 rounded-full flex items-center justify-center border border-neutral-600 shadow-sm">
                              {getProviderIcon(account.provider, "sm")}
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1">
                              <div
                                className={cn(
                                  "text-sm font-medium truncate",
                                  darkMode ? "text-white" : "text-gray-900"
                                )}
                              >
                                {getDisplayName(account)}
                              </div>
                              {account.metadata?.verified && (
                                <svg
                                  width="12"
                                  height="12"
                                  viewBox="0 0 24 24"
                                  fill="#1DA1F2"
                                  className="flex-shrink-0"
                                >
                                  <path d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484zm-6.616-3.334l-4.334 6.5c-.145.217-.382.334-.625.334-.143 0-.288-.04-.416-.126l-.115-.094-2.415-2.415c-.293-.293-.293-.768 0-1.06s.768-.294 1.06 0l1.77 1.767 3.825-5.74c.23-.345.696-.436 1.04-.207.346.23.44.696.21 1.04z" />
                                </svg>
                              )}
                            </div>
                            <div className="text-xs text-neutral-400 capitalize flex items-center gap-1">
                              {account.provider}
                              {account.isDefault && (
                                <span className="ml-1 text-blue-400">
                                  (Default)
                                </span>
                              )}
                              {hasTeams && (
                                <span className="text-green-400">
                                  • Has Teams
                                </span>
                              )}
                            </div>
                          </div>
                          {hasTeams &&
                            account.id !== currentSocialAccountId && (
                              <ChevronDown className="w-4 h-4 text-neutral-400 rotate-[-90deg]" />
                            )}
                        </div>
                      );
                    })}

                    {/* Show teams for current account if it has any */}
                    {currentSocialAccountId &&
                      getTeamsForAccount(currentSocialAccountId).length > 0 && (
                        <>
                          <div className="border-t border-neutral-700 my-2"></div>
                          <div className="text-xs text-neutral-400 uppercase tracking-wide mb-2">
                            {getDisplayName(
                              contentAccounts.find(
                                (acc) => acc.id === currentSocialAccountId
                              )
                            )}{" "}
                            Teams
                          </div>
                          {getTeamsForAccount(currentSocialAccountId).map(
                            (team) => (
                              <div
                                key={team.id}
                                onClick={() =>
                                  handleTeamClick(
                                    currentSocialAccountId,
                                    team.id
                                  )
                                }
                                className={cn(
                                  "flex items-center gap-2 px-2 py-2 rounded cursor-pointer mb-1",
                                  darkMode
                                    ? "hover:bg-neutral-800"
                                    : "hover:bg-gray-100",
                                  currentTeamId === team.id &&
                                    "bg-green-500/20 border border-green-500/30"
                                )}
                              >
                                {getRoleIcon(team.role)}
                                <div className="flex-1 min-w-0">
                                  <div
                                    className={cn(
                                      "text-sm font-medium truncate",
                                      darkMode ? "text-white" : "text-gray-900"
                                    )}
                                  >
                                    {team.id === id ? "Personal" : team.name}
                                  </div>
                                  <div className="text-xs text-neutral-400 capitalize">
                                    {team.role}
                                  </div>
                                </div>
                              </div>
                            )
                          )}
                        </>
                      )}

                    {contentAccounts.length === 0 && (
                      <div className="px-3 py-4 text-center text-neutral-400 text-sm">
                        No content accounts connected
                      </div>
                    )}
                  </>
                ) : (
                  // Show Teams for Selected Account
                  <>
                    <div className="flex items-center gap-2 mb-3">
                      <button
                        onClick={handleBackToAccounts}
                        className="p-1 rounded hover:bg-neutral-800 transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4 text-neutral-400" />
                      </button>
                      <div className="text-xs text-neutral-400 uppercase tracking-wide">
                        Teams for{" "}
                        {getDisplayName(
                          contentAccounts.find(
                            (acc) => acc.id === selectedAccountForTeams
                          )
                        )}
                      </div>
                    </div>

                    {getTeamsForAccount(selectedAccountForTeams).map((team) => (
                      <div
                        key={team.id}
                        onClick={() =>
                          handleTeamClick(selectedAccountForTeams, team.id)
                        }
                        className={cn(
                          "flex items-center gap-2 px-2 py-2 rounded cursor-pointer mb-1",
                          darkMode
                            ? "hover:bg-neutral-800"
                            : "hover:bg-gray-100",
                          currentTeamId === team.id &&
                            currentSocialAccountId ===
                              selectedAccountForTeams &&
                            "bg-green-500/20 border border-green-500/30"
                        )}
                      >
                        {getRoleIcon(team.role)}
                        <div className="flex-1 min-w-0">
                          <div
                            className={cn(
                              "text-sm font-medium truncate",
                              darkMode ? "text-white" : "text-gray-900"
                            )}
                          >
                            {team.id === id ? "Personal" : team.name}
                          </div>
                          <div className="text-xs text-neutral-400 capitalize">
                            {team.role}
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
        {/* Dark mode toggle */}
        <button
          onClick={() => setDarkMode && setDarkMode(!darkMode)}
          className={cn(
            "rounded-full p-2 transition-colors border",
            darkMode
              ? "bg-neutral-800 text-yellow-300 border-neutral-700 hover:bg-neutral-700"
              : "bg-white text-blue-500 border-gray-300 hover:bg-blue-50"
          )}
          aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
        >
          {darkMode ? (
            <Sun className="w-5 h-5" />
          ) : (
            <Moon className="w-5 h-5" />
          )}
        </button>
        <NotificationBell darkMode={darkMode} />
      </div>
    </header>
  );
};

export default Header;
