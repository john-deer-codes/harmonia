// src/components/editor/CreatorSlots.tsx

import React, { useState, useEffect } from "react";
import { useEditor } from "./context/Editor";
import { useTeam } from "./context/TeamContext";
import { Calendar, Clock, RefreshCw, User } from "lucide-react";
import { draftStorage } from "@/utils/localStorage";
import { SoldSlotWithMetadata } from "@/lib/db/services/slot_service";
import { useUserAccount } from "./context/account";
import { Thread, Tweet } from "@/types/drafts";
import { useDraftStorage } from "@/hooks/useDraftStorage";

const CreatorSlots: React.FC = () => {
  const { editorState, setSubmitModalOpen, hideEditor } = useEditor();
  const { id: userId, teamMemberships } = useUserAccount();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { selectedTeamId } = useTeam();

  const [allTweets, setAllTweets] = useState<Tweet[]>([]);
  const [allThreads, setAllThreads] = useState<Thread[]>([]);

  const { saveTweet, saveThread } = useDraftStorage();

  useEffect(() => {
    const loadData = async () => {
      try {
        const [tweets, threads] = await Promise.all([
          await draftStorage.getTweets(),
          await draftStorage.getThreads(),
        ]);
        setAllTweets(tweets);
        setAllThreads(threads);
      } catch (error) {
        console.error("Failed to load tweets/threads:", error);
      }
    };

    loadData();
  }, []);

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
        // Get the content slot ID based on the selected draft
        let contentSlotId: string | undefined;

        if (editorState.selectedDraftType === "tweet") {
          const tweet = allTweets.find(
            (t) => t.id === editorState.selectedDraftId
          );
          contentSlotId = tweet?.slotId;
        } else if (editorState.selectedDraftType === "thread") {
          const thread = allThreads.find(
            (t) => t.id === editorState.selectedDraftId
          );
          contentSlotId = thread?.slotId;
        }

        // console.log("content slot id", contentSlotId);

        // Check team permissions
        if (selectedTeamId !== userId) {
          // User is not on their own team, handle accordingly
          setSlot(null);
          setIsLoading(false);
          return;
        }

        // If no slot ID is associated with the content
        if (!contentSlotId) {
          setSlot(null);
          setIsLoading(false);
          return;
        }

        if (!slot) {
          // Fetch the slot data from the API
          const response = await fetch(`/api/auctions/won/${contentSlotId}`);

          if (!response.ok) {
            if (response.status === 404) {
              // Slot not found
              setSlot(null);
            } else {
              throw new Error(`Failed to fetch slot data: ${response.status}`);
            }
          } else {
            const data = await response.json();

            const auctionData = data.auction;
            const creatorData = data.creator;
            const sharedDraftData = data.sharedDraft;
            const slotData = data.slot;

            //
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
  }, [selectedTeamId, editorState.selectedDraftId, allTweets, allThreads]);

  const handleSlotSubmit = async () => {
    if (!slot) {
      alert("Please select a creator slot");
      return;
    }

    setIsSubmitting(true);

    try {
      console.log("the content type", editorState.selectedDraftType);

      if (editorState.selectedDraftType === "tweet") {
        const content = allTweets.find(
          (t) => t.id === editorState.selectedDraftId
        );

        if (!content) {
          alert("Tweet content not found");
          return;
        }

        console.log("the content", content);
        console.log("retrieved slot id", slot.id);

        await saveTweet(
          {
            ...content,
            slotId: slot.id,
            status: "pending_approval",
            lastSaved: Date.now().toString(),
          },
          true
        );
      } else if (editorState.selectedDraftType === "thread") {
        const content = allThreads.find(
          (t) => t.id === editorState.selectedDraftId
        );

        if (!content) {
          alert("Thread content not found");
          return;
        }

        // console.log(" content id ", content.tweetIds);

        const updatedThreadTweets = content.tweetIds.map((eachTweetId) => {
          const eachTweetInThread = allTweets.find(
            (t) => t.id === eachTweetId
          )!;
          return {
            ...eachTweetInThread,
            status: "pending_approval",
            lastSaved: Date.now().toString(),
          } as Tweet;
        });

        console.dir(updatedThreadTweets);
        // return;

        console.log("retrieved slot id", slot.id);

        await saveThread(
          {
            ...content,
            slotId: slot.id,
            status: "pending_approval",
            lastSaved: Date.now().toString(),
          },
          updatedThreadTweets,
          true
        );
      }

      // User submits content for review
      const response = await fetch(`/api/auctions/won/${slot.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isSubmitted: true }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const updatedWonBid = await response.json();
      console.log("Revisions incremented:", updatedWonBid);
      // alert(`Content submitted to ${slot.creatorName}'s slot`);

      hideEditor();
    } catch (err) {
      console.error("Error submitting to slot:", err);
      alert("Failed to submit content. Please try again.");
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
          <span className="ml-2 text-gray-400">Loading slot data...</span>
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
        <div className="text-sm text-gray-500 text-center py-4">
          This draft is not part of an auctioned slot
        </div>
      </div>
    );
  }

  // Show slot data and submit button
  return (
    <div className="space-y-4">
      <div className="bg-gray-800/50 p-3 rounded-md space-y-2">
        <div className="flex items-center gap-4">
          <img
            src={`${slot.creatorImgUrl}`}
            alt={`${slot.creatorName}'s avatar`}
            className="w-8 h-8 rounded-full object-cover"
          />
          <h4 className="font-medium text-gray-300">
            {slot.creatorName}'s Slot
          </h4>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-1 text-gray-400">
            <Calendar className="w-3 h-3" />
            <span>Date:</span>
          </div>
          <div className="text-gray-300">
            {new Date(slot.slotDate).toLocaleDateString()}
          </div>

          <div className="flex items-center gap-1 text-gray-400">
            <Clock className="w-3 h-3" />
            <span>Time:</span>
          </div>
          <div className="text-gray-300">{slot.slotTime.toString()}</div>

          <div className="flex items-center gap-1 text-gray-400">
            <RefreshCw className="w-3 h-3" />
            <span>Revisions:</span>
          </div>
          <div className="text-gray-300">
            {slot.maxRevisions - slot.revisionsLeft} of {slot.maxRevisions} left
          </div>

          <div className="flex items-center gap-1 text-gray-400">
            <User className="w-3 h-3" />
            <span>Creator:</span>
          </div>
          <div className="text-gray-300">{slot.creatorName}</div>
        </div>

        {slot.description && (
          <div className="text-xs text-gray-400 mt-2 border-t border-gray-700 pt-2">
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
