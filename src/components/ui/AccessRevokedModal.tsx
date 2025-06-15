"use client";

import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ShieldOff, Home, CheckCircle, XCircle } from "lucide-react";
import { cn } from "@/utils/ts-merge";

interface AccessRevokedModalProps {
  isOpen: boolean;
  onClose: () => void;
  action: "approved" | "rejected";
  className?: string;
}

const AccessRevokedModal = ({
  isOpen,
  onClose,
  action,
  className,
}: AccessRevokedModalProps) => {
  const router = useRouter();

  const handleGoHome = () => {
    router.push("/");
  };

  const isApproved = action === "approved";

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
            {isApproved ? (
              <CheckCircle className="mr-2 h-5 w-5 text-green-400" />
            ) : (
              <XCircle className="mr-2 h-5 w-5 text-red-400" />
            )}
            Draft {isApproved ? "Approved" : "Rejected"}
          </DialogTitle>
          <DialogDescription className="text-neutral-400">
            {isApproved
              ? "The draft has been approved and is now ready for publishing."
              : "The draft has been rejected and sent back for revisions."}
          </DialogDescription>
        </DialogHeader>

        {/* Status container */}
        <div
          className={cn(
            "relative my-2 overflow-hidden rounded-lg p-4 border",
            isApproved
              ? "bg-green-900/20 border-green-800"
              : "bg-red-900/20 border-red-800"
          )}
        >
          <div className="flex items-start space-x-3">
            <ShieldOff
              className={cn(
                "h-5 w-5 mt-0.5 flex-shrink-0",
                isApproved ? "text-green-400" : "text-red-400"
              )}
            />
            <div className="text-sm">
              <p
                className={cn(
                  "font-medium mb-1",
                  isApproved ? "text-green-300" : "text-red-300"
                )}
              >
                Access Revoked
              </p>
              <p className="text-neutral-300">
                You no longer have access to this draft content.
                {isApproved
                  ? " The content is now in the publishing pipeline."
                  : " The author needs to make revisions and resubmit for review."}
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={handleGoHome}
            className="inline-flex w-full items-center justify-center rounded-full bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-black sm:w-auto"
          >
            <Home className="mr-2 h-4 w-4" />
            Go Home
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AccessRevokedModal;
