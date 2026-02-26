// src/components/editor/CreatorSlots.tsx

import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { useEditor } from "./context/Editor";
import { useUserAccount } from "./context/account";
import { Calendar, Clock, RefreshCw, User } from "lucide-react";
import { Content } from "@/types/drafts";
import { PublicKey } from "@solana/web3.js";

// TODO: look into these types
export interface SlotWithMeta {
  id: string;
  date: string;
  time: string;
  expectedEngagement: number;
  maxRevisions: number;
  publicKey?: PublicKey;
  blockchainSlotId?: string;
  tag?: string;
}

export interface SoldSlotWithMetadata {
  id: string;
  slotDate: string;
  slotTime: string;
  expectedEngagement: number;
  maxRevisions: number;
  revisionsLeft: number;
  description: string;
  blockchainSlotId?: string;
  buyerId: string;
  creatorId: string;
  creatorName: string;
  creatorImgUrl: string;
  sharedDraftId?: string;
}

const CreatorSlots: React.FC = () => {
  const { editorState, setSubmitModalOpen, hideEditor, loadDraft, saveDraft } =
    useEditor();
  const {
    id: userId,
    currentTeamId,
    currentSocialAccountId,
  } = useUserAccount();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { selectedTeamId } = useUserAccount();

  const [isLoading, setIsLoading] = useState(true);
  const [slot, setSlot] = useState<
    | (SoldSlotWithMetadata & {
        title: string;
      })
    | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  // Load slot data based on selected content
  useEffect(() => {
    const fetchSlotData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        let contentSlotId: string | undefined;

        const content: Content | null = await loadDraft();
        console.log("Loaded content:", content);

        if (content) {
          contentSlotId = content.slotId;
        }

        console.log("content slot id", contentSlotId);
        console.log("selectedTeamId", selectedTeamId, "userId", userId);

        if (!contentSlotId) {
          setSlot(null);
          setIsLoading(false);
          return;
        }

        // Always fetch slot data if slotId is present
        const params = new URLSearchParams();
        if (currentSocialAccountId)
          params.append("socialAccountId", currentSocialAccountId);
        if (currentTeamId) params.append("teamId", currentTeamId);
        const response = await fetch(
          `/api/auctions/won/${contentSlotId}?${params.toString()}`
        );

        if (!response.ok) {
          if (response.status === 404) {
            setSlot(null);
          } else {
            throw new Error(`Failed to fetch slot data: ${response.status}`);
          }
        } else {
          const data = await response.json();
          console.log("Fetched slot data:", data);

          const auctionData = data.auction;
          const creatorData = data.creator;
          const sharedDraftData = data.sharedDraft;
          const slotData = data.slot;

          setSlot({
            id: contentSlotId,
            slotDate: data.slotDate,
            slotTime: data.slotTime,
            expectedEngagement: slotData.expectedEngagement,
            maxRevisions: data.maxRevisions,
            revisionsLeft: data.revisionsUsed,
            title: auctionData.title,
            description: auctionData.description,
            creatorId: creatorData.userId,
            creatorName: creatorData.name,
            creatorImgUrl: creatorData.profileImageUrl,
            sharedDraftId: sharedDraftData.draftId,
          } as SoldSlotWithMetadata & {
            title: string;
          });
        }
      } catch (err) {
        console.error("Error fetching slot data:", err);
        setError(
          err instanceof Error ? err.message : "Failed to load slot data"
        );
        setSlot(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSlotData();
  }, [selectedTeamId, editorState.selectedDraftId, loadDraft]);

  const handleSlotSubmit = async () => {
    if (!slot) {
      toast.error("Please select a creator slot");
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

      console.log("retrieved slot id", slot.id);

      // Update content with slot information and pending approval status
      const updatedContent: Content = {
        ...content,
        slotId: slot.id,
        status: "pending_approval",
        lastSaved: new Date().toISOString(),
      };

      // Save the updated content
      await saveDraft(updatedContent, true);

      // User submits content for review
      const response = await fetch(`/api/auctions/won/${slot.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isSubmitted: true, teamId: currentTeamId }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const updatedWonBid = await response.json();
      console.log("Revisions incremented:", updatedWonBid);

      hideEditor();
    } catch (err) {
      console.error("Error submitting to slot:", err);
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
          <span className="ml-2 text-muted-foreground">Loading slot data...</span>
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

  // Show no slot state
  if (!slot) {
    return (
      <div className="space-y-4">
        <div className="text-sm text-muted-foreground text-center py-4">
          This draft is not part of an auctioned slot
        </div>
      </div>
    );
  }

  // Show slot data and submit button
  return (
    <div className="space-y-4">
      <div className="bg-muted/50 p-3 rounded-md space-y-2">
        <div className="flex items-center gap-4">
          <img
            src={`${slot.creatorImgUrl}`}
            alt={`${slot.creatorName}'s avatar`}
            className="w-8 h-8 rounded-full object-cover"
          />
          <h4 className="font-medium text-foreground">
            {slot.creatorName}'s Slot
          </h4>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-1 text-muted-foreground">
            <Calendar className="w-3 h-3" />
            <span>Date:</span>
          </div>
          <div className="text-foreground">
            {new Date(slot.slotDate).toLocaleDateString()}
          </div>

          <div className="flex items-center gap-1 text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>Time:</span>
          </div>
          <div className="text-foreground">{slot.slotTime.toString()}</div>

          <div className="flex items-center gap-1 text-muted-foreground">
            <RefreshCw className="w-3 h-3" />
            <span>Revisions:</span>
          </div>
          <div className="text-foreground">
            {slot.maxRevisions - slot.revisionsLeft} of {slot.maxRevisions} left
          </div>

          <div className="flex items-center gap-1 text-muted-foreground">
            <User className="w-3 h-3" />
            <span>Creator:</span>
          </div>
          <div className="text-foreground">{slot.creatorName}</div>
        </div>

        {slot.description && (
          <div className="text-xs text-muted-foreground mt-2 border-t border-border pt-2">
            <span className="block font-extrabold mb-1">
              Notes from creator:
            </span>
            <>
              <p className="font-medium">{slot.title}</p>

              {slot.description}
            </>
          </div>
        )}
      </div>

      <button
        onClick={handleSlotSubmit}
        disabled={isSubmitting}
        className="w-full px-4 py-2 rounded-full flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-400 disabled:cursor-not-allowed text-white transition-colors"
      >
        {isSubmitting ? (
          <>
            <RefreshCw className="animate-spin w-4 h-4" />
            Submitting...
          </>
        ) : (
          "Submit to Creator Slot"
        )}
      </button>
    </div>
  );
};

export default CreatorSlots;
