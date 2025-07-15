// app/content/editor/SubmissionModal.tsx
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { useTeam } from "@/components/editor/context/TeamContext";
import { useEditor } from "@/components/editor/context/Editor";
// import { hashThread, hashTweet } from "@/components/editor/utils";
import { useUserAccount } from "@/components/editor/context/account";
import { Content } from "@/types/drafts";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { DraftStatus } from "@prisma/client";

interface SubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProceed: () => void;
}

const SubmissionModal: React.FC<SubmissionModalProps> = ({
  isOpen,
  onClose,
  onProceed,
}) => {
  const { selectedTeamId } = useTeam();
  const { id: userId } = useUserAccount();
  const { editorState, hideEditor, refreshSidebar, loadDraft, saveDraft } =
    useEditor();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentContentId, setCurrentContentId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      (async () => {
        try {
          const content: Content | null = await loadDraft();
          if (content) {
            setCurrentContentId(content.id);
          } else {
            setCurrentContentId(editorState.selectedDraftId);
          }
        } catch (error) {
          console.error("Failed to sync with editor state:", error);
          setError("Failed to load content");
        }
      })();
    }
  }, [isOpen, editorState.selectedDraftId, loadDraft]);

  const handleSubmit = async () => {
    if (!selectedTeamId || selectedTeamId === userId) {
      setError("Please select a team to submit this content for approval.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      if (!currentContentId) {
        throw new Error("No content selected for submission");
      }

      const content: Content | null = await loadDraft();
      if (!content) {
        throw new Error("Content not found");
      }

      const updatedContent: Content = {
        ...content,
        status: "pending_approval" as DraftStatus,
        teamId: selectedTeamId,
        lastSaved: new Date().toISOString(),
      };

      const response = await fetch("/api/team/content/approval", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updatedContent),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to submit for approval");
      }

      await saveDraft(updatedContent, true);

      const responseData = await response.json();
      console.log("Submission succeeded:", responseData);

      onProceed();
    } catch (error) {
      console.error("Error submitting for review:", error);
      setError(
        error instanceof Error ? error.message : "Unknown error occurred"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn duration-300 ease-out">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="bg-gray-900 rounded-lg border border-gray-800 p-6 max-w-md w-full"
          >
            <div className="flex flex-col items-center text-center mb-6">
              <div className="bg-amber-500/20 p-3 rounded-full mb-4">
                <AlertTriangle size={28} className="text-amber-500" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">
                Submit for Review
              </h3>
              <p className="text-gray-400">
                Once submitted, you won't be able to edit this content again
                until the reviewers are done. Are you sure you want to proceed?
              </p>

              {error && (
                <div className="mt-4 p-3 bg-red-500/20 border border-red-500/50 rounded-md text-red-400 text-sm">
                  {error}
                </div>
              )}
            </div>

            <div className="flex gap-3 justify-center">
              <button
                onClick={onClose}
                className="px-4 py-2 border border-gray-700 text-white rounded-full hover:bg-gray-800 transition-colors"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                className={`px-4 py-2 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition-colors flex items-center justify-center ${
                  isSubmitting ? "opacity-75 cursor-not-allowed" : ""
                }`}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <svg
                      className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Submitting...
                  </>
                ) : (
                  "Proceed"
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default SubmissionModal;
