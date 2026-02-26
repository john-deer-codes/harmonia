// src/components/editor/BrandCampaignSlots.tsx

import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { useEditor } from "./context/Editor";
import { useUserAccount } from "./context/account";
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  CalendarX,
  Clock,
  RefreshCw,
  User,
} from "lucide-react";
import { Content } from "@/types/drafts";
import { useDraftStorage } from "@/hooks/useDraftStorage";

export interface CampaignSlotWithMetadata {
  id: string;
  startsAt: string;
  endsAt: string;
  expectedEngagement: number;
  maxRevisions: number;
  revisionsLeft: number;
  description: string;
  blockchainCampaignId?: string;
  buyerId: string;
  brandId: string;
  brandName: string;
  brandImgUrl: string;
  brandUsername: string;
  sharedDraftId?: string;
}

const BrandCampaignSlots: React.FC = () => {
  const { editorState, setSubmitModalOpen, hideEditor, loadDraft, saveDraft } =
    useEditor();
  const { id: userId, currentTeamId } = useUserAccount();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [waitingForApproval, setWaitingForApproval] = useState(false);

  const { selectedTeamId } = useUserAccount();

  const [isLoading, setIsLoading] = useState(true);
  const [campaignSlot, setCampaignSlot] = useState<
    | (CampaignSlotWithMetadata & {
        title: string;
      })
    | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  // Load Campaign slot data based on selected content
  useEffect(() => {
    const fetchCampaignSlotData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // Get the content campaign slot ID based on the selected draft
        let contentCampaignId: string | undefined;

        const content: Content | null = await loadDraft();
        if (content) {
          contentCampaignId = content.campaignId;
          // Set waitingForApproval if draft is pending approval
          setWaitingForApproval(content.status === "pending_approval");
        } else {
          setWaitingForApproval(false);
        }

        console.log("content campaign slot id", contentCampaignId);

        // If no campaign ID is associated with the content
        if (!contentCampaignId) {
          setCampaignSlot(null);
          setIsLoading(false);
          return;
        }

        if (!campaignSlot) {
          // TODO: reduce the number of calls when loaded;
          // Fetch the campaign slot data from the API
          const response = await fetch(
            `/api/campaigns/won/${contentCampaignId}?teamId=${currentTeamId}`
          );

          if (!response.ok) {
            if (response.status === 404) {
              // Campaign Slot not found
              setCampaignSlot(null);
            } else {
              throw new Error(
                `Failed to fetch Campaign slot data: ${response.status}`
              );
            }
          } else {
            const data = await response.json();
            console.log(" data lol lol", data);

            const campaignData = data.campaign;
            const owner = campaignData.owner?.owner;
            const contentApproval = data.contentApproval;
            if (campaignData.campaignType !== "approval" || !contentApproval) {
              return;
            }

            const revisionsUsed = contentApproval.revisionsUsed || 0;
            setCampaignSlot({
              id: contentCampaignId,
              startsAt: campaignData.startDate,
              endsAt: campaignData.endDate,
              expectedEngagement: data.expectedEngagement || 100,
              maxRevisions: campaignData.maxRevisions,
              revisionsLeft: campaignData.maxRevisions - revisionsUsed,
              title: campaignData.name,
              description: campaignData.description,
              buyerId: owner?.id || "",
              brandId: owner?.id || "",
              brandName: owner?.displayName || "",
              brandImgUrl: owner?.profileImageUrl || "",
              brandUsername: owner?.username || "",
              sharedDraftId: contentApproval.sharedDraftId,
            } as CampaignSlotWithMetadata & {
              title: string;
            });
          }
        }
      } catch (err) {
        console.error("Error fetching Campaign slot data:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load Campaign slot data"
        );
        setCampaignSlot(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCampaignSlotData();
  }, [selectedTeamId, editorState.selectedDraftId, loadDraft, campaignSlot]);

  const handleCampaignSlotSubmit = async () => {
    if (!campaignSlot) {
      toast.error("Please select a brand campaign slot");
      return;
    }

    setIsSubmitting(true);

    try {
      console.log("the content type", editorState.selectedDraftType);

      const content: Content | null = await loadDraft();

      if (!content) {
        toast.error("Content not found");
        return;
      }

      console.log("retrieved campaign slot id", campaignSlot.id);

      // Update content with campaign information and pending approval status
      const updatedContent: Content = {
        ...content,
        campaignId: campaignSlot.id,
        status: "pending_approval",
        lastSaved: new Date().toISOString(),
      };

      // Save the updated content
      await saveDraft(updatedContent, true);

      // User submits content for review
      const response = await fetch(`/api/campaigns/won/${campaignSlot.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isSubmitted: true, teamId: currentTeamId }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const updatedWonBid = await response.json();
      console.log("Revisions incremented:", updatedWonBid);

      toast.success("Content submitted! Waiting for approval.");

      hideEditor();
    } catch (err) {
      console.error("Error submitting to campaign slot:", err);
      toast.error("Failed to submit content. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Show loading state
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex justify-center items-center py-8">
          <RefreshCw className="animate-spin w-5 h-5 text-muted-foreground" />
          <span className="ml-2 text-muted-foreground">
            Loading Campaign slot data...
          </span>
        </div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="space-y-4">
        <div className="text-sm text-red-400 text-center py-4">
          Error: {error}
        </div>
      </div>
    );
  }

  // Show no Campaign slot state
  if (!campaignSlot) {
    return (
      <div className="space-y-4">
        <div className="text-sm text-gray-500 text-center py-4">
          This draft doesn't need any approval to be published
        </div>
      </div>
    );
  }

  // Show campaign slot data and submit button
  return (
    <div className="space-y-4">
      <div className="bg-muted/50 p-3 rounded-md space-y-2">
        {/* Campaign Name - Top */}
        <h4 className="font-semibold text-foreground text-base mb-1">
          {campaignSlot.title}
        </h4>

        {/* Brand Details - 'by' before all */}
        <div className="flex items-center gap-3 mb-3">
          <img
            src={`${campaignSlot.brandImgUrl}`}
            alt={`${campaignSlot.brandName}'s avatar`}
            className="w-8 h-8 rounded-full object-cover border border-border flex-shrink-0"
          />
          <div className="flex flex-col justify-center min-w-0">
            <span className="font-medium text-foreground text-sm leading-tight">
              {campaignSlot.brandName}
            </span>
            {campaignSlot.brandUsername && (
              <span className="text-xs text-muted-foreground">
                @{campaignSlot.brandUsername}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-1 text-muted-foreground">
            <CalendarDays className="w-3 h-3" />
            <span>Starts:</span>
          </div>
          <div className="text-foreground">
            {new Date(campaignSlot.startsAt).toLocaleDateString()}
          </div>

          <div className="flex items-center gap-1 text-muted-foreground">
            <CalendarX className="w-3 h-3" />
            <span>Ends:</span>
          </div>
          <div className="text-foreground">
            {new Date(campaignSlot.endsAt).toLocaleDateString()}
          </div>

          <div className="flex items-center gap-1 text-muted-foreground">
            <RefreshCw className="w-3 h-3" />
            <span>Revisions:</span>
          </div>
          <div className="text-foreground">
            {campaignSlot.revisionsLeft} of {campaignSlot.maxRevisions} left
          </div>
        </div>

        {campaignSlot.description && (
          <div className="text-xs text-muted-foreground mt-2 border-t border-border pt-2">
            <span className="block font-extrabold mb-1">
              Notes from creator:
            </span>
            <>
              <p className="font-medium">{campaignSlot.title}</p>

              {campaignSlot.description}
            </>
          </div>
        )}

        {/* See Guidelines Link */}
        <div className="flex justify-end pt-2 border-t border-border/50">
          <a
            href={`/campaigns/${campaignSlot.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline transition-colors"
          >
            See Full Guidelines
            <ArrowRight className="w-3 h-3 text-muted-foreground" />
          </a>
        </div>
      </div>

      <button
        onClick={handleCampaignSlotSubmit}
        disabled={isSubmitting || waitingForApproval}
        className="w-full px-4 py-2 rounded-full flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-400 disabled:cursor-not-allowed text-white transition-colors"
        title={
          waitingForApproval
            ? "Waiting for approval from the brand."
            : undefined
        }
      >
        {isSubmitting ? (
          <>
            <RefreshCw className="animate-spin w-4 h-4" />
            Submitting...
          </>
        ) : waitingForApproval ? (
          "Waiting for Approval"
        ) : (
          "Submit to Brand's Campaign Slot"
        )}
      </button>
    </div>
  );
};

export default BrandCampaignSlots;
