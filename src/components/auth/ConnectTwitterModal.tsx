"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Twitter, Loader2, Zap } from "lucide-react";
import { cn } from "@/utils/ts-merge";

interface ConnectTwitterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDontRemindAgain: () => void;
  characterCount: number;
  // Optional custom styling
  className?: string;
}

const ConnectTwitterModal = ({
  isOpen,
  onClose,
  onDontRemindAgain,
  characterCount,
  className,
}: ConnectTwitterModalProps) => {
  const router = useRouter();
  const [isConnecting, setIsConnecting] = useState(false);

  const handleConnectTwitter = async () => {
    try {
      setIsConnecting(true);

      // Get current URL to return to after auth
      const returnUrl = window.location.pathname + window.location.search;

      // Redirect to Twitter auth page with return URL as query parameter
      router.push(`/auth/twitter?returnUrl=${encodeURIComponent(returnUrl)}`);
    } catch (error) {
      console.error("Error connecting Twitter:", error);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleContinueWriting = () => {
    onClose();
  };

  const handleDontRemindAgain = () => {
    onDontRemindAgain();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className={cn(
          "sm:max-w-md rounded-xl border border-neutral-800 bg-black shadow-lg",
          className
        )}
      >
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-white">
            <Twitter className="mr-2 h-5 w-5 text-blue-400" />
            Connect Twitter to Save Your Work
          </DialogTitle>
          <DialogDescription className="text-neutral-400">
            You've written {characterCount} characters! Connect your Twitter
            account to save your draft and continue composing without losing
            your progress.
          </DialogDescription>
        </DialogHeader>

        {/* Twitter-style info container with gradient */}
        <div className="relative my-2 overflow-hidden rounded-lg bg-gradient-to-r from-blue-900/20 via-neutral-900 to-purple-900/20 p-4 border border-neutral-800">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 bg-blue-500/20 rounded-full flex items-center justify-center">
              <Zap className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-sm text-neutral-300">
              <p className="font-medium text-white mb-1">Why connect?</p>
              <ul className="space-y-1 text-neutral-400">
                <li>• Save drafts automatically</li>
                <li>• Schedule posts for later</li>
                <li>• Publish directly to Twitter</li>
                <li>• Access advanced features</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Custom footer without DialogFooter component */}
        <div className="px-6 pb-6 pt-4 space-y-4">
          {/* First row: Don't remind me and Continue Writing */}
          <div className="flex items-center justify-between">
            <button
              onClick={handleDontRemindAgain}
              className="text-xs text-neutral-500 hover:text-neutral-400 underline transition-colors"
              disabled={isConnecting}
            >
              Don't remind me again
            </button>
            <button
              onClick={handleContinueWriting}
              className="inline-flex items-center justify-center rounded-full border border-neutral-700 bg-black px-4 py-2 text-sm font-medium text-neutral-300 transition-colors hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-50"
              disabled={isConnecting}
            >
              Continue Writing
            </button>
          </div>

          {/* Second row: Connect Twitter button full width */}
          <button
            onClick={handleConnectTwitter}
            className="w-full inline-flex items-center justify-center rounded-full bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-all hover:from-blue-600 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black disabled:opacity-70 shadow-lg shadow-blue-500/25"
            disabled={isConnecting}
          >
            {isConnecting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Connecting...
              </>
            ) : (
              <>
                <Twitter className="mr-2 h-4 w-4" />
                Connect Twitter
              </>
            )}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ConnectTwitterModal;
