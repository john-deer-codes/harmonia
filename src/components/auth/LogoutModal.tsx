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
import { LogOut, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { draftStorage } from "@/utils/draftStorage";
import { recordLogoutForSync } from "@/utils/sync";

interface LogoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Optional custom styling
  className?: string;
}

const LogoutModal = ({ isOpen, onClose, className }: LogoutModalProps) => {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);

      // Call the logout endpoint
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Logout failed");
      }

      // Clear all local storage and session storage
      if (typeof window !== "undefined") {
        localStorage.clear();
        sessionStorage.clear();
      }

      // Clear all cookies manually (same as logout page)
      if (typeof document !== "undefined") {
        document.cookie.split(";").forEach((c) => {
          const eqPos = c.indexOf("=");
          const name = eqPos > -1 ? c.substr(0, eqPos) : c;
          document.cookie =
            name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
          document.cookie =
            name +
            "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=" +
            window.location.hostname;
        });
      }

      // Record logout time for sync tracking
      await recordLogoutForSync();

      // Clear local storage auth data with draftStorage
      const userId = await draftStorage.getCurrentUserId();
      if (userId) {
        await draftStorage.logout();
      }

      // Close modal first
      onClose();

      // Redirect to signin page
      router.push("/auth/signin");
      router.refresh();
    } catch (error) {
      console.error("Logout error:", error);
      // Still redirect even if logout API fails
      onClose();
      router.push("/auth/signin");
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className={cn(
          "sm:max-w-md rounded-xl border border-border bg-card shadow-lg",
          className
        )}
      >
        <DialogHeader className="space-y-3">
          <DialogTitle className="flex items-center text-xl font-semibold text-foreground">
            <LogOut className="mr-2 h-5 w-5 text-blue-400" />
            Logout Confirmation
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Are you sure you want to log out of your account? Your session will
            end and you'll need to sign in again to access your account.
          </DialogDescription>
        </DialogHeader>

        {/* Twitter-style info container */}
        <div className="relative my-2 overflow-hidden rounded-lg bg-card p-4 border border-border">
          <div className="text-sm text-muted-foreground">
            This will sign you out on this device only. Any unsaved changes may
            be lost.
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={onClose}
            className="inline-flex w-full items-center justify-center rounded-full border border-border bg-background px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background disabled:opacity-50 sm:w-auto"
            disabled={isLoggingOut}
          >
            Cancel
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex w-full items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-background disabled:opacity-70 sm:w-auto"
            disabled={isLoggingOut}
          >
            {isLoggingOut ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Logging out...
              </>
            ) : (
              "Logout"
            )}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LogoutModal;
