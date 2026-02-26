// /components/SyncStatus.tsx
import React from "react";
import {
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Clock,
  UserPlus,
} from "lucide-react";

interface SyncStatusProps {
  isOnline: boolean;
  syncInProgress: boolean;
  pending: number;
  failed: number;
  lastSync?: number;
  onRetrySync?: () => void;
  onConnectAccount?: () => void;
  hasTwitterAccounts?: boolean;
  className?: string;
}

export function SyncStatus({
  isOnline,
  syncInProgress,
  pending,
  failed,
  lastSync,
  onRetrySync,
  onConnectAccount,
  hasTwitterAccounts = true,
  className = "",
}: SyncStatusProps) {
  const formatLastSync = (timestamp?: number) => {
    if (!timestamp) return "Never";

    const now = Date.now();
    const diff = now - timestamp;

    if (diff < 60000) return "Just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return `${Math.floor(diff / 86400000)}d ago`;
  };

  const getStatusColor = () => {
    if (!isOnline) return "text-gray-500";
    if (!hasTwitterAccounts) return "text-red-500"; // Red for no accounts
    if (failed > 0) return "text-red-500";
    if (pending > 0) return "text-yellow-500";
    return "text-green-500";
  };

  const getStatusIcon = () => {
    if (!isOnline) return <WifiOff className="w-4 h-4" />;
    if (!hasTwitterAccounts) return <UserPlus className="w-4 h-4" />;
    if (syncInProgress) return <RefreshCw className="w-4 h-4 animate-spin" />;
    if (failed > 0) return <AlertCircle className="w-4 h-4" />;
    if (pending > 0) return <Clock className="w-4 h-4" />;
    return <CheckCircle className="w-4 h-4" />;
  };

  const getStatusText = () => {
    if (!isOnline) return "Offline";
    if (!hasTwitterAccounts) return "Connect Account";
    if (syncInProgress) return "Syncing...";
    if (failed > 0) return `${failed} failed`;
    if (pending > 0) return `${pending} pending`;
    return "Synced";
  };

  const shouldShowRetry =
    failed > 0 && isOnline && !syncInProgress && hasTwitterAccounts;
  const shouldShowConnect = !hasTwitterAccounts && onConnectAccount;

  return (
    <div className={`flex items-center gap-2 text-sm ${className}`}>
      {/* Status indicator */}
      <div className={`flex items-center gap-1 ${getStatusColor()}`}>
        {getStatusIcon()}
        <span>{getStatusText()}</span>
      </div>

      {/* Last sync time - only show if we have accounts */}
      {isOnline && hasTwitterAccounts && (
        <span className="text-muted-foreground text-xs">
          {formatLastSync(lastSync)}
        </span>
      )}

      {/* Connect account button */}
      {shouldShowConnect && (
        <button
          onClick={onConnectAccount}
          className="text-xs px-2 py-1 bg-red-500/20 text-red-400 rounded hover:bg-red-500/30 transition-colors"
        >
          Connect Account
        </button>
      )}

      {/* Retry button for failures */}
      {shouldShowRetry && onRetrySync && (
        <button
          onClick={onRetrySync}
          className="text-xs px-2 py-1 bg-red-500/20 text-red-400 rounded hover:bg-red-500/30 transition-colors"
        >
          Retry
        </button>
      )}

      {/* Offline indicator */}
      {!isOnline && (
        <span className="text-xs px-2 py-1 bg-gray-500/20 text-muted-foreground rounded">
          Changes saved locally
        </span>
      )}
    </div>
  );
}

// Simple hook to use with the sync status
export function useSyncStatusDisplay() {
  const [showDetails, setShowDetails] = React.useState(false);

  const toggleDetails = () => setShowDetails((prev) => !prev);

  return {
    showDetails,
    toggleDetails,
  };
}
