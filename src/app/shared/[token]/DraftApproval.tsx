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
  draftId: string;
  contentType: "tweet" | "thread";
  slotId?: string;
  campaignId?: string;
  teamId?: string;
  onApprovalComplete?: (action: "approved" | "rejected") => void;
}

type TxStatus = "idle" | "pending" | "success" | "error";
type ActionType = "approve" | "requestRevision" | null;

const DraftApproval = ({
  draftId,
  contentType,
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

  // Function to approve content via backend API
  const approveContent = async () => {
    try {
      setTxStatus("pending");
      setError(null);

      //  TODO
      // 1. Approval for Slot
      if (slotId) {
        // TODO: display a popup

        // 1. Let the user know once approved
        //  it will scheduled and published at the appropriate time

        const response = await fetch(`/api/auctions/won/${slotId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            approve: true,
            // Do not include isSubmitted or sendBackForRevisions since we're approving
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to approve content");
        }

        const data = await response.json();

        console.log("data");
        return data;
        // // Success
        // setTxStatus("success");
        // setCompletedAction("approve");
        // setStatus("approved");
        // return;
        // throw "not implemented yet";
      }

      //  TODO
      // 2. Approval for campaign
      if (campaignId) {
        // TODO: display a popup

        // 1. Let the user know once approved
        //  it will scheduled and published at the appropriate time

        const response = await fetch(`/api/campaigns/won/${campaignId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            approve: true,
            // Do not include isSubmitted or sendBackForRevisions since we're approving
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to approve content");
        }

        const data = await response.json();

        console.log("data");
        return data;
      }

      //  TODO Approval for Team
      // 3.
      if (teamId) {
        // Call the backend API to approve content
        const response = await fetch("/api/team/content/approval", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            draftId,
            approve: true,
            contentType,
            teamId,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to approve content");
        }

        // Success
        setTxStatus("success");
        setCompletedAction("approve");
        setStatus("approved");
        onApprovalComplete?.("approved");
      }

      throw " Can't approve content cos i don't know what to do";
    } catch (err) {
      console.error("Approval failed:", err);
      setError(
        `Failed to approve draft: ${err instanceof Error ? err.message : "Unknown error"}`
      );
      setTxStatus("error");
    }
  };

  // Function to request revision via backend API
  const requestRevision = async (reason: string) => {
    try {
      setTxStatus("pending");
      setError(null);

      //  TODO
      // 1. Request Revision for Slot
      if (slotId) {
        //
        // Creator sends back for revisions (increments revision count)
        const response = await fetch(`/api/auctions/won/${slotId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sendBackForRevisions: true,
            rejectionReason: reason,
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

      //  TODO
      // 2. Request Revision for campaign
      if (campaignId) {
        //
        setTxStatus("pending");
        setError(null);

        // Creator sends back for revisions (increments revision count)
        const response = await fetch(`/api/campaigns/won/${campaignId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sendBackForRevisions: true,
            rejectionReason: reason,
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

      //  TODO Request Revision for Team
      // 3.
      if (teamId) {
        //
        // Call the backend API to reject content
        const response = await fetch("/api/team/content/approval", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            draftId,
            teamId: teamId,
            contentType,
            sendBackForRevisions: true,
            rejectionReason: reason,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to reject content");
        }

        // Success
        setTxStatus("success");
        setCompletedAction("requestRevision");
        setRejectDialogOpen(false);
        setStatus("rejected");
        onApprovalComplete?.("rejected");
        return;
      }
      throw " Can't request revision cos i don't know what to do";
    } catch (err) {
      console.error("Rejection failed:", err);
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
