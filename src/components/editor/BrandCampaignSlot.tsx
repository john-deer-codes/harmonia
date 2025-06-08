// src/components/editor/BrandCampaignSlots.tsx

import React, { useState, useEffect } from "react";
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
import { draftStorage } from "@/utils/localStorage";
import { useUserAccount } from "./context/account";
import { Thread, Tweet } from "@/types/drafts";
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
  const { editorState, setSubmitModalOpen, hideEditor, loadDraft } =
    useEditor();
  const { id: userId } = useUserAccount();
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

        const drafts = await loadDraft();
        if (drafts) {
          contentCampaignId =
            "tweets" in drafts ? drafts.campaignId : drafts.campaignId;
        }

        // console.log("content campaign slot id", contentCampaignId);

        // Check team permissions
        if (selectedTeamId !== userId) {
          // User is not on their own team, handle accordingly
          setCampaignSlot(null);
          setIsLoading(false);
          return;
        }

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
            // console.log(" data lol lol", data);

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
  }, [selectedTeamId, editorState.selectedDraftId, allTweets, allThreads]);

  const handleCampaignSlotSubmit = async () => {
    if (!campaignSlot) {
      alert("Please select a brand campaign slot");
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
        console.log("retrieved campaign slot id", campaignSlot.id);

        await saveTweet(
          {
            ...content,
            campaignId: campaignSlot.id,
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
            campaignId: campaignSlot.id,
            status: "pending_approval",
            lastSaved: Date.now().toString(),
          } as Tweet;
        });

        console.dir(updatedThreadTweets, { depth: null });

        console.log("retrieved campaign slot id", campaignSlot.id);

        await saveThread(
          {
            ...content,
            campaignId: campaignSlot.id,
            status: "pending_approval",
            lastSaved: Date.now().toString(),
          },
          updatedThreadTweets,
          true
        );
      }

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

        {/* <div className="flex items-center gap-2 text-gray-300">
          <Calendar className="w-3 h-3 text-gray-400" />
          <span>{new Date(parseInt(slot.startsAt)).toLocaleDateString()}</span>
          <ArrowRight className="w-3 h-3 text-gray-400" />
          <span>{new Date(parseInt(slot.endsAt)).toLocaleDateString()}</span>
        </div> */}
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
