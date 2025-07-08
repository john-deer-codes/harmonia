// /app/shared/[token]/DraftApproval.tsx
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, CheckCircle, XCircle } from "lucide-react";

interface DraftApprovalProps {
  accessToken: string;
  slotId?: string;
  campaignId?: string;
  teamId?: string;
  onApprovalComplete?: (action: "approved" | "rejected") => void;
}

type TxStatus = "idle" | "pending" | "success" | "error";
type ActionType = "approve" | "requestRevision" | null;

const DraftApproval = ({
  accessToken,
  slotId,
  campaignId,
  teamId,
  onApprovalComplete,
}: DraftApprovalProps) => {
  const [txStatus, setTxStatus] = useState<TxStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [completedAction, setCompletedAction] = useState<ActionType>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  // Approve content
  const approveContent = async () => {
    console.log("[DraftApproval] approveContent", {
      slotId,
      campaignId,
      teamId,
    });
    try {
      setTxStatus("pending");
      setError(null);
      // Slot approval logic (original)
      if (slotId) {
        // 1. Let the user know once approved
        //  it will scheduled and published at the appropriate time
        const response = await fetch(`/api/auctions/won/${slotId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            approve: true,
            teamId, // <-- add this
            // Do not include isSubmitted or sendBackForRevisions since we're approving
          }),
        });
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to approve content");
        }
        const data = await response.json();
        return data;
      }
      // Campaign approval logic (original)
      if (campaignId) {
        const response = await fetch(`/api/campaigns/won/${campaignId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            approve: true,
            teamId, // <-- add this
          }),
        });
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to approve content");
        }
        const data = await response.json();
        return data;
      }
      // Team approval logic (current focus)
      const response = await fetch("/api/team/content/approval", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken, approve: true, teamId }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to approve content");
      }
      setTxStatus("success");
      setCompletedAction("approve");
      setStatus("approved");
      onApprovalComplete?.("approved");
    } catch (err) {
      setError(
        `Failed to approve draft: ${err instanceof Error ? err.message : "Unknown error"}`
      );
      setTxStatus("error");
    }
  };

  // Request revision
  const requestRevision = async (reason: string) => {
    console.log("[DraftApproval] requestRevision", {
      slotId,
      campaignId,
      teamId,
    });
    try {
      setTxStatus("pending");
      setError(null);
      // Slot revision logic (original)
      if (slotId) {
        const response = await fetch(`/api/auctions/won/${slotId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sendBackForRevisions: true,
            rejectionReason: reason,
            teamId, // <-- add this
          }),
        });
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to approve content");
        }
        setTxStatus("success");
        setCompletedAction("requestRevision");
        setRejectDialogOpen(false);
        setStatus("requestedRevision");
        onApprovalComplete?.("rejected");
        return;
      }
      // Campaign revision logic (original)
      if (campaignId) {
        const response = await fetch(`/api/campaigns/won/${campaignId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sendBackForRevisions: true,
            rejectionReason: reason,
            teamId, // <-- add this
          }),
        });
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to approve content");
        }
        setTxStatus("success");
        setCompletedAction("requestRevision");
        setRejectDialogOpen(false);
        setStatus("requestedRevision");
        return;
      }
      // Team revision logic (current focus)
      const response = await fetch("/api/team/content/approval", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken,
          sendBackForRevisions: true,
          rejectionReason: reason,
          teamId, // <-- add this
        }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to request revision");
      }
      setTxStatus("success");
      setCompletedAction("requestRevision");
      setRejectDialogOpen(false);
      setStatus("draft");
      onApprovalComplete?.("rejected");
    } catch (err) {
      setError(
        `Failed to request revision: ${err instanceof Error ? err.message : "Unknown error"}`
      );
      setTxStatus("error");
    }
  };

  const handleTransaction = async (action: ActionType) => {
    if (!action) return;

    if (action === "approve") {
      await approveContent();
    } else {
      // Rejection happens in the handleReject function when dialog is confirmed
      setRejectDialogOpen(true);
    }
  };

  const handleRequest = async () => {
    if (!rejectReason.trim()) {
      setError("Please provide a reason for rejection");
      return;
    }

    await requestRevision(rejectReason);
  };

  // Show success message after approval/revision
  if (txStatus === "success") {
    return (
      <Alert
        className={
          completedAction === "approve"
            ? "bg-blue-900/30 border border-blue-700 text-blue-400"
            : "bg-gray-800 border border-gray-700 text-gray-300"
        }
      >
        <div className="flex items-center gap-2">
          {completedAction === "approve" ? (
            <CheckCircle className="h-5 w-5 text-blue-400" />
          ) : (
            <XCircle className="h-5 w-5 text-gray-400" />
          )}
          <AlertTitle className="font-bold">
            {completedAction === "approve"
              ? "Draft Approved!"
              : "Draft Rejected"}
          </AlertTitle>
        </div>
        <AlertDescription className="mt-2 text-sm opacity-90">
          {completedAction === "approve"
            ? "The draft has been successfully approved and will be scheduled for publishing."
            : "The draft has been rejected and will be returned to the author with your feedback."}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <>
      <div className="mt-6 space-y-4">
        {error && (
          <Alert
            variant="destructive"
            className="bg-red-900/40 border border-red-800 text-red-300"
          >
            <AlertTitle className="font-bold flex items-center gap-2">
              <XCircle className="h-4 w-4" />
              Error
            </AlertTitle>
            <AlertDescription className="text-sm opacity-90">
              {error}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex gap-4">
          <Button
            onClick={() => handleTransaction("approve")}
            disabled={txStatus === "pending"}
            className="flex-1 bg-blue-500 hover:bg-blue-600 text-white font-medium rounded-full transition-colors duration-200"
          >
            {txStatus === "pending" && completedAction === "approve" ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CheckCircle className="mr-2 h-4 w-4" />
                Approve Draft
              </>
            )}
          </Button>

          <Button
            onClick={() => handleTransaction("requestRevision")}
            disabled={txStatus === "pending"}
            variant="outline"
            className="flex-1 bg-transparent border border-gray-600 hover:bg-gray-800 text-gray-300 font-medium rounded-full transition-colors duration-200"
          >
            {txStatus === "pending" && completedAction === "requestRevision" ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <XCircle className="mr-2 h-4 w-4" />
                Request Revision
              </>
            )}
          </Button>
        </div>
      </div>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="bg-gray-900 border border-gray-800 text-gray-100 shadow-lg">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-white">
              Request Revision
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              Please provide a reason for requesting revision for this draft.
              This will be shared with the author.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Textarea
              placeholder="Enter rejection reason..."
              value={rejectReason}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setRejectReason(e.target.value)
              }
              className="min-h-[100px] bg-gray-800 border border-gray-700 text-gray-200 placeholder:text-gray-500 focus:border-blue-500 focus:ring-blue-500"
            />
          </div>
          <DialogFooter className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => setRejectDialogOpen(false)}
              disabled={txStatus === "pending"}
              className="bg-transparent border border-gray-700 text-gray-300 hover:bg-gray-800 rounded-full"
            >
              Cancel
            </Button>
            <Button
              onClick={handleRequest}
              disabled={txStatus === "pending" || !rejectReason.trim()}
              className="bg-blue-500 hover:bg-blue-600 text-white font-medium rounded-full"
            >
              {txStatus === "pending" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                "Confirm Rejection"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DraftApproval;
