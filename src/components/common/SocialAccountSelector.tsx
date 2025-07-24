import React, { useState, useEffect, useRef } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { User, Twitter, Linkedin, Instagram } from "lucide-react";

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

interface SocialAccountSelectorProps {
  selectedAccountId?: string;
  onAccountSelect: (accountId: string) => void;
  excludeProviders?: string[];
  label?: string;
  placeholder?: string;
  className?: string;
}

const getProviderIcon = (provider: string) => {
  switch (provider.toLowerCase()) {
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

const getProviderColor = (provider: string) => {
  switch (provider.toLowerCase()) {
    case "twitter":
      return "bg-blue-500";
    case "linkedin":
      return "bg-blue-700";
    case "instagram":
      return "bg-pink-500";
    default:
      return "bg-gray-500";
  }
};

export const SocialAccountSelector: React.FC<SocialAccountSelectorProps> = ({
  selectedAccountId,
  onAccountSelect,
  excludeProviders = ["google"],
  label = "Select Social Account",
  placeholder = "Choose an account",
  className = "",
}) => {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSocialAccounts = async () => {
      try {
        setLoading(true);
        const response = await fetch("/api/social-accounts");

        if (!response.ok) {
          throw new Error("Failed to fetch social accounts");
        }

        const data = await response.json();
        const filteredAccounts = data.accounts.filter(
          (account: SocialAccount) =>
            !excludeProviders.includes(account.provider)
        );

        setAccounts(filteredAccounts);
        setError(null);

        // Auto-select the first default account if none is selected
        if (!selectedAccountId && filteredAccounts.length > 0) {
          const defaultAccount =
            filteredAccounts.find((account: SocialAccount) => account.isDefault) ||
            filteredAccounts[0];
          onAccountSelect(defaultAccount.id);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to fetch accounts"
        );
        console.error("Error fetching social accounts:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchSocialAccounts();
  }, []); // Only run once on mount

  if (loading) {
    return (
      <div className={`space-y-2 ${className}`}>
        <label className="text-sm font-medium text-neutral-300">{label}</label>
        <div className="h-10 bg-neutral-800 border border-neutral-700 rounded-md animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={`space-y-2 ${className}`}>
        <label className="text-sm font-medium text-neutral-300">{label}</label>
        <div className="p-3 bg-red-950 border border-red-700 rounded-md">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className={`space-y-2 ${className}`}>
        <label className="text-sm font-medium text-neutral-300">{label}</label>
        <div className="p-3 bg-neutral-800 border border-neutral-700 rounded-md">
          <p className="text-sm text-neutral-400">
            No social accounts found. Connect a social account first.
          </p>
        </div>
      </div>
    );
  }

  const selectedAccount = accounts.find(
    (account) => account.id === selectedAccountId
  );

  return (
    <div className={`space-y-2 ${className}`}>
      <label className="text-sm font-medium text-neutral-300">{label}</label>
      <Select value={selectedAccountId || ""} onValueChange={onAccountSelect}>
        <SelectTrigger className="bg-neutral-900 border-neutral-700 text-white focus:border-blue-500 focus:ring-blue-500">
          <SelectValue placeholder={placeholder}>
            {selectedAccount && (
              <div className="flex items-center gap-2">
                {getProviderIcon(selectedAccount.provider)}
                <span className="capitalize">{selectedAccount.provider}</span>
                <span className="text-neutral-400">•</span>
                <span>
                  {selectedAccount.displayName || selectedAccount.username}
                </span>
                {selectedAccount.isDefault && (
                  <Badge
                    variant="secondary"
                    className="ml-auto bg-blue-500 text-white text-xs"
                  >
                    Default
                  </Badge>
                )}
              </div>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="bg-neutral-900 border-neutral-700">
          {accounts.map((account) => (
            <SelectItem
              key={account.id}
              value={account.id}
              className="text-white hover:bg-neutral-800 focus:bg-neutral-800"
            >
              <div className="flex items-center gap-3 w-full">
                <div
                  className={`p-1.5 rounded-full ${getProviderColor(account.provider)}`}
                >
                  {getProviderIcon(account.provider)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize">
                      {account.provider}
                    </span>
                    {account.isDefault && (
                      <Badge
                        variant="secondary"
                        className="bg-blue-500 text-white text-xs"
                      >
                        Default
                      </Badge>
                    )}
                  </div>
                  <div className="text-sm text-neutral-400 truncate">
                    {account.alias ||
                      account.displayName ||
                      account.username ||
                      `@${account.providerUserId}`}
                  </div>
                </div>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};

export default SocialAccountSelector;
