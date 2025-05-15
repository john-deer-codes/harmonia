// src/components/editor/CreatorSlots.tsx

import React, { useState, useEffect } from "react";
import { useEditor } from "./context/Editor";
import { useTeam } from "./context/TeamContext";
import { Calendar, Clock, RefreshCw, User } from "lucide-react";
import { tweetStorage } from "@/utils/localStorage";
import { SoldSlotWithMetadata } from "@/lib/db/services/slot_service";
import { useUserAccount } from "./context/account";

const CreatorSlots: React.FC = () => {
  const { editorState, setSubmitModalOpen } = useEditor();
  const { id: userId, teamMemberships } = useUserAccount();

  const { selectedTeamId } = useTeam();
  const allTweets = tweetStorage.getTweets();
  const allThreads = tweetStorage.getThreads();

  const [isLoading, setIsLoading] = useState(true);
  const [slots, setSlots] = useState<SoldSlotWithMetadata[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<SoldSlotWithMetadata | null>(
    null
  );

  // Simulate API call with dummy data
  useEffect(() => {
    let contentSlotId =
      editorState.selectedDraftType == "tweet"
        ? allTweets.find((t) => t.id === editorState.selectedDraftId)?.slotId
        : editorState.selectedDraftType == "thread"
          ? allThreads.find((t) => t.id === editorState.selectedDraftId)?.slotId
          : undefined;

    // TODO: check they are only on their team
    // Check that content already has a slotid

    if (selectedTeamId != userId || contentSlotId) {
      return;
    }
   
    const fetchCreatorSlots = async () => {
      setIsLoading(true);

      const response = await fetch("/api/auctions/won");
      if (!response.ok) {
        throw new Error("Failed to fetch available slots");
      }
      const data = await response.json();
      // console.log("won slots data ", data);
      setSlots(data as SoldSlotWithMetadata[]);
      setIsLoading(false);
    };

    fetchCreatorSlots();
  }, [selectedTeamId]);

  const handleSlotSubmit = async () => {
    if (!selectedSlot) {
      alert("Please select a creator slot");
      return;
    }

    console.log(" the content type ", editorState.selectedDraftType);

    if (editorState.selectedDraftType == "tweet") {
      //
      let content = allTweets.find(
        (t) => t.id === editorState.selectedDraftId
      )!;

      console.log(" the content ", content);
      console.log(" retreieved slot id ", selectedSlot.blockchainSlotId);

      await tweetStorage.saveTweet(
        {
          ...content,

          slotId: selectedSlot.blockchainSlotId,
        },
        true
      );
    } else if (editorState.selectedDraftType == "thread") {
      //
      let content = allThreads.find(
        (t) => t.id === editorState.selectedDraftId
      )!;

      const updatedThreadTweets = content.tweetIds.map((eachTweetId, _) => {
        return allTweets.find((t) => t.id === eachTweetId)!;
      });

      console.log(" retreieved slot id ", selectedSlot.blockchainSlotId);

      await tweetStorage.saveThread(
        {
          ...content,
          slotId: selectedSlot.blockchainSlotId,
        },
        updatedThreadTweets,
        true
      );
    }

    // TODO:
    // Submits content to selected creator slot
    // link it to a slot;

    // need a restrictive view of tweets/threads;
    // Receives confirmation of submission
    // plus emails to confirm this too

    // then a confirmation in the ui when everything succeeds

    // Draft status changes to "Submitted to Creator"

    //

    // Simulate successful submission
    alert(`Content submitted to ${selectedSlot.creatorName}'s slot`);

    // Optional: Clear the selection after submission
    // setSelectedSlot(null);

    // 5. Close the editor after this
  };

  return (
    <div className="space-y-4">
      {isLoading ? (
        <div className="flex justify-center items-center py-4">
          <RefreshCw className="animate-spin w-5 h-5 text-gray-400" />
        </div>
      ) : slots.length === 0 ? (
        <div className="text-sm text-gray-500 text-center py-2">
          No upcoming creator slots available
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <label className="text-sm text-gray-500">
              Submit to creator slot
            </label>
            <select
              className="w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200"
              value={selectedSlot?.id || ""}
              onChange={(e) => {
                const selected = slots.find(
                  (slot) => slot.id === e.target.value
                );
                setSelectedSlot(selected || null);
              }}
            >
              <option value="">Select a slot...</option>
              {slots.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {slot.creatorName} -{" "}
                  {new Date(slot.slotDate).toLocaleDateString()}
                </option>
              ))}
            </select>
          </div>

          {selectedSlot && (
            <div className="bg-gray-800/50 p-3 rounded-md space-y-2">
              <div className="flex items-center gap-4">
                <img
                  src="https://avatar.iran.liara.run/public"
                  alt={`${selectedSlot.creatorName}'s avatar`}
                  className="w-8 h-8 rounded-full object-cover"
                />
                <h4 className="font-medium text-gray-300">
                  {selectedSlot.creatorName}'s Slot
                </h4>
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-center gap-1 text-gray-400">
                  <Calendar className="w-3 h-3" />
                  <span>Date:</span>
                </div>
                <div className="text-gray-300">
                  {new Date(selectedSlot.slotDate).toLocaleDateString()}
                </div>

                <div className="flex items-center gap-1 text-gray-400">
                  <Clock className="w-3 h-3" />
                  <span>Time:</span>
                </div>
                <div className="text-gray-300">{selectedSlot.slotTime}</div>

                <div className="flex items-center gap-1 text-gray-400">
                  <RefreshCw className="w-3 h-3" />
                  <span>Revisions:</span>
                </div>
                <div className="text-gray-300">
                  {selectedSlot.revisionsLeft} of {selectedSlot.maxRevisions}{" "}
                  left
                </div>

                <div className="flex items-center gap-1 text-gray-400">
                  <User className="w-3 h-3" />
                  <span>Creator:</span>
                </div>
                <div className="text-gray-300">{selectedSlot.creatorName}</div>
              </div>

              {selectedSlot.description && (
                <div className="text-xs text-gray-400 mt-2 border-t border-gray-700 pt-2">
                  <span className="block font-medium mb-1">
                    Notes from creator:
                  </span>
                  {selectedSlot.description}
                </div>
              )}
            </div>
          )}

          <button
            onClick={handleSlotSubmit}
            disabled={!selectedSlot}
            className={`w-full px-4 py-2 rounded-full flex items-center justify-center gap-2 ${
              selectedSlot
                ? "bg-blue-500 hover:bg-blue-600 text-white"
                : "bg-gray-700 text-gray-400 cursor-not-allowed"
            }`}
          >
            Submit to Creator Slot
          </button>
        </>
      )}
    </div>
  );
};

export default CreatorSlots;
