// src/components/editor/BrandCampaignSlots.tsx

import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { useEditor } from "./context/Editor";
import { useTeam } from "./context/TeamContext";
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  CalendarX,
  Clock,
  RefreshCw,
  User,
} from "lucide-react";
import { useUserAccount } from "./context/account";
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
  sharedDraftId?: string;
}

const BrandCampaignSlots: React.FC = () => {
  const { editorState, setSubmitModalOpen, hideEditor, loadDraft, saveDraft } =
    useEditor();
  const { id: userId } = useUserAccount();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { selectedTeamId } = useTeam();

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
        }

        console.log("content campaign slot id", contentCampaignId);

        // // Check team permissions
        // if (selectedTeamId !== userId) {
        //   // User is not on their own team, handle accordingly
        //   setCampaignSlot(null);
        //   setIsLoading(false);
        //   return;
        // }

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
            `/api/campaigns/won/${contentCampaignId}`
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
            const creatorData = data.campaignOwner;
            const sharedDraftData = data.sharedDraft;
            if (campaignData.campaignType != "approval") {
              return;
            }

            setCampaignSlot({
              id: contentCampaignId,
              startsAt: campaignData.startDate,
              endsAt: campaignData.endDate,
              expectedEngagement: data.expectedEngagement | 100,
              maxRevisions: campaignData.maxRevisions,
              revisionsLeft: data.revisionsUsed,
              title: campaignData.name,
              description: campaignData.description,
              brandId: creatorData.userId,
              brandName: creatorData.name,
              brandImgUrl: creatorData.profileImageUrl,
              sharedDraftId: sharedDraftData.draftId,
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
        body: JSON.stringify({ isSubmitted: true }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const updatedWonBid = await response.json();
      console.log("Revisions incremented:", updatedWonBid);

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
          <RefreshCw className="animate-spin w-5 h-5 text-gray-400" />
          <span className="ml-2 text-gray-400">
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
      <div className="bg-gray-800/50 p-3 rounded-md space-y-2">
        <div className="flex items-center gap-4">
          <img
            src={`${campaignSlot.brandImgUrl}`}
            alt={`${campaignSlot.brandName}'s avatar`}
            className="w-8 h-8 rounded-full object-cover"
          />
          <h4 className="font-medium text-gray-300">
            {campaignSlot.brandName}'s Slot
          </h4>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-1 text-gray-400">
            <CalendarDays className="w-3 h-3" />
            <span>Starts:</span>
          </div>
          <div className="text-gray-300">
            {new Date(parseInt(campaignSlot.startsAt)).toLocaleDateString()}
          </div>

          <div className="flex items-center gap-1 text-gray-400">
            <CalendarX className="w-3 h-3" />
            <span>Ends:</span>
          </div>
          <div className="text-gray-300">
            {new Date(parseInt(campaignSlot.endsAt)).toLocaleDateString()}
          </div>

          <div className="flex items-center gap-1 text-gray-400">
            <RefreshCw className="w-3 h-3" />
            <span>Revisions:</span>
          </div>
          <div className="text-gray-300">
            {campaignSlot.maxRevisions - campaignSlot.revisionsLeft} of{" "}
            {campaignSlot.maxRevisions} left
          </div>

          <div className="flex items-center gap-1 text-gray-400">
            <User className="w-3 h-3" />
            <span>Brand:</span>
          </div>
          <div className="text-gray-300">{campaignSlot.brandName}</div>
        </div>

        {campaignSlot.description && (
          <div className="text-xs text-gray-400 mt-2 border-t border-gray-700 pt-2">
            <span className="block font-extrabold mb-1">
              Notes from creator:
            </span>
            <>
              <p className="font-medium">{campaignSlot.title}</p>

              {campaignSlot.description}
            </>
          </div>
        )}
      </div>

      <button
        onClick={handleCampaignSlotSubmit}
        disabled={isSubmitting}
        className="w-full px-4 py-2 rounded-full flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-400 disabled:cursor-not-allowed text-white transition-colors"
      >
        {isSubmitting ? (
          <>
            <RefreshCw className="animate-spin w-4 h-4" />
            Submitting...
          </>
        ) : (
          "Submit to Brand's Campaign Slot"
        )}
      </button>
    </div>
  );
};

export default BrandCampaignSlots;
