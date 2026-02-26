"use client";

import { useEditor } from "@/components/editor/context/Editor";
import { useUserAccount } from "@/components/editor/context/account";
import { draftStorage } from "@/utils/draftStorage";
import { PenSquare, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Content } from "@/types/drafts";

interface DraftInfo {
  standaloneTweets: Content[];
  threads: Content[];
  scheduledTweets: number;
  scheduledThreads: number;
  pendingApprovalTweets: number;
  pendingApprovalThreads: number;
}

interface LatestDraft {
  id: string;
  type: "tweet" | "thread";
}

export default function WelcomeScreen() {
  const { showEditor, selectedTeamId } = useEditor();
  const { teams } = useUserAccount();

  const [isClient, setIsClient] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [draftInfo, setDraftInfo] = useState<DraftInfo>({
    standaloneTweets: [],
    threads: [],
    scheduledTweets: 0,
    scheduledThreads: 0,
    pendingApprovalTweets: 0,
    pendingApprovalThreads: 0,
  });
  const [latestDraft, setLatestDraft] = useState<LatestDraft | null>(null);

  // Handle client-side mounting
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Load drafts data when client is ready or team changes
  useEffect(() => {
    if (!isClient) return;

    loadDraftsData();
  }, [isClient, selectedTeamId, teams]);

  const getCurrentTeamName = () => {
    if (!selectedTeamId || !teams) return "Personal";
    const team = teams.find((t) => t.id === selectedTeamId);
    return team ? team.name : "Personal";
  };

  const loadDraftsData = async () => {
    try {
      setIsLoading(true);

      // Fetch all content (posts) using the new unified storage API
      const allContent = await draftStorage.getContents();

      // Filter by team ID if selected; fallback to personal team when id matches first team in list
      const teamContent = selectedTeamId
        ? allContent.filter(
            (c: Content) =>
              c.teamId === selectedTeamId ||
              (!c.teamId && selectedTeamId === teams[0]?.id)
          )
        : allContent;

      // Separate single-post content (tweets) from multi-post content (threads)
      const singlePostContent = teamContent.filter(
        (c: Content) => c.posts && c.posts.twitter?.length === 1
      );
      const multiPostContent = teamContent.filter(
        (c: Content) => (c.posts && c.posts.twitter?.length) ?? 0 > 1
      );

      // Stand-alone draft tweets (single posts)
      const standaloneTweets = singlePostContent.filter(
        (c: Content) => c.status === "draft"
      );

      // Draft threads (multi-posts)
      const threads = multiPostContent.filter(
        (c: Content) => c.status === "draft"
      );

      // Count scheduled items
      const scheduledTweets = singlePostContent.filter(
        (c: Content) => c.status === "scheduled"
      ).length;
      const scheduledThreads = multiPostContent.filter(
        (c: Content) => c.status === "scheduled"
      ).length;

      // Count pending approval items
      const pendingApprovalTweets = singlePostContent.filter(
        (c: Content) => c.status === "pending_approval"
      ).length;
      const pendingApprovalThreads = multiPostContent.filter(
        (c: Content) => c.status === "pending_approval"
      ).length;

      const newDraftInfo = {
        standaloneTweets,
        threads,
        scheduledTweets,
        scheduledThreads,
        pendingApprovalTweets,
        pendingApprovalThreads,
      };

      setDraftInfo(newDraftInfo);

      // Calculate latest draft
      const latest = getLatestDraftFromData(standaloneTweets, threads);
      setLatestDraft(latest);
    } catch (error) {
      console.error("Error loading drafts data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getLatestDraftFromData = (
    standaloneTweets: Content[],
    threads: Content[]
  ): LatestDraft | null => {
    // Sort standalone tweets by creation date
    const sortedTweets = [...standaloneTweets].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    // Sort threads by creation date
    const sortedThreads = [...threads].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    // Get the latest of each type
    const latestTweet = sortedTweets[0];
    const latestThread = sortedThreads[0];

    // Compare and return the most recent one
    if (latestTweet && latestThread) {
      return new Date(latestTweet.createdAt).getTime() >
        new Date(latestThread.createdAt).getTime()
        ? { id: latestTweet.id, type: "tweet" }
        : { id: latestThread.id, type: "thread" };
    }

    // Return whichever exists
    if (latestTweet) return { id: latestTweet.id, type: "tweet" };
    if (latestThread) return { id: latestThread.id, type: "thread" };

    return null;
  };

  const getComputedValues = () => {
    const {
      standaloneTweets,
      threads,
      scheduledTweets,
      scheduledThreads,
      pendingApprovalTweets,
      pendingApprovalThreads,
    } = draftInfo;

    const totalDrafts = standaloneTweets.length + threads.length;
    const totalScheduled = scheduledTweets + scheduledThreads;
    const totalPendingApproval = pendingApprovalTweets + pendingApprovalThreads;
    const teamName = getCurrentTeamName();
    const isTeamContext = selectedTeamId && selectedTeamId !== teams[0]?.id;

    return {
      totalDrafts,
      totalScheduled,
      totalPendingApproval,
      teamName,
      isTeamContext,
      standaloneTweets,
      threads,
      scheduledTweets,
      scheduledThreads,
      pendingApprovalTweets,
      pendingApprovalThreads,
    };
  };

  const getWelcomeTitle = () => {
    const {
      totalDrafts,
      totalScheduled,
      totalPendingApproval,
      teamName,
      isTeamContext,
    } = getComputedValues();

    if (isTeamContext) {
      if (
        totalDrafts === 0 &&
        totalScheduled === 0 &&
        totalPendingApproval === 0
      ) {
        return `Create Your First Draft for ${teamName}`;
      }

      if (totalPendingApproval > 0) {
        return totalPendingApproval === 1
          ? `You have 1 Draft waiting for Approval from ${teamName}`
          : `You have ${totalPendingApproval} Draft's waiting for Approval from ${teamName}`;
      }

      if (totalDrafts > 0) {
        return totalDrafts === 1
          ? `Continue Working on Your ${teamName} Draft`
          : `You Have ${totalDrafts} ${teamName} Drafts Ready`;
      }

      if (totalScheduled > 0) {
        return totalScheduled === 1
          ? `${teamName} Has a Scheduled Post`
          : `${teamName} Has ${totalScheduled} Scheduled Posts`;
      }

      return `Compose Your Next Tweet for ${teamName}`;
    } else {
      // Original non-team-specific titles
      if (totalDrafts === 0 && totalScheduled === 0) {
        return "Start Writing Your Tweet";
      }

      if (totalDrafts > 0) {
        return totalDrafts === 1
          ? "Continue Working on Your Draft"
          : `You Have ${totalDrafts} Drafts Ready`;
      }

      if (totalScheduled > 0) {
        return totalScheduled === 1
          ? "You Have a Scheduled Post"
          : `You Have ${totalScheduled} Scheduled Posts`;
      }

      return "Compose Your Next Tweet";
    }
  };

  const getWelcomeDescription = () => {
    const {
      totalDrafts,
      totalScheduled,
      totalPendingApproval,
      teamName,
      isTeamContext,
      standaloneTweets,
      threads,
      scheduledTweets,
      scheduledThreads,
      pendingApprovalTweets,
      pendingApprovalThreads,
    } = getComputedValues();

    if (isTeamContext) {
      if (
        totalDrafts === 0 &&
        totalScheduled === 0 &&
        totalPendingApproval === 0
      ) {
        return `Start composing content for ${teamName}. Your drafts will be saved automatically.`;
      }

      if (totalPendingApproval > 0) {
        if (pendingApprovalTweets > 0 && pendingApprovalThreads > 0) {
          return `${teamName} has ${pendingApprovalTweets} tweet${pendingApprovalTweets > 1 ? "s" : ""} and ${pendingApprovalThreads} thread${pendingApprovalThreads > 1 ? "s" : ""} waiting for approval.`;
        } else if (pendingApprovalTweets > 0) {
          return pendingApprovalTweets === 1
            ? `${teamName} has a tweet from you waiting for approval.`
            : `${teamName} has ${pendingApprovalTweets} tweets from you waiting for approval.`;
        } else {
          return pendingApprovalThreads === 1
            ? `${teamName} has a thread from you waiting for approval.`
            : `${teamName} has ${pendingApprovalThreads} threads from you waiting for approval.`;
        }
      }

      if (totalDrafts > 0) {
        if (standaloneTweets.length > 0 && threads.length > 0) {
          return `You have ${standaloneTweets.length} tweet${standaloneTweets.length > 1 ? "s" : ""} and ${threads.length} thread${threads.length > 1 ? "s" : ""} in draft for ${teamName}.`;
        } else if (standaloneTweets.length > 0) {
          return standaloneTweets.length === 1
            ? `You have a tweet draft for ${teamName} waiting to be completed.`
            : `You have ${standaloneTweets.length} tweet drafts for ${teamName} in progress.`;
        } else {
          return threads.length === 1
            ? `You have a thread draft for ${teamName} waiting to be completed.`
            : `You have ${threads.length} thread drafts for ${teamName} in progress.`;
        }
      }

      if (totalScheduled > 0) {
        if (scheduledTweets > 0 && scheduledThreads > 0) {
          return `${teamName} has ${scheduledTweets} tweet${scheduledTweets > 1 ? "s" : ""} and ${scheduledThreads} thread${scheduledThreads > 1 ? "s" : ""} scheduled.`;
        } else if (scheduledTweets > 0) {
          return scheduledTweets === 1
            ? `${teamName} has a tweet scheduled for future publication.`
            : `${teamName} has ${scheduledTweets} tweets scheduled for future publication.`;
        } else {
          return scheduledThreads === 1
            ? `${teamName} has a thread scheduled for future publication.`
            : `${teamName} has ${scheduledThreads} threads scheduled for future publication.`;
        }
      }

      return `Create new content for the ${teamName} team to engage your audience.`;
    } else {
      // Original non-team-specific descriptions
      if (totalDrafts === 0 && totalScheduled === 0) {
        return "Experience our powerful Twitter editor. Start writing to explore features - you can connect your Twitter account later to save and publish.";
      }

      if (totalDrafts > 0) {
        if (standaloneTweets.length > 0 && threads.length > 0) {
          return `You have ${standaloneTweets.length} tweet${standaloneTweets.length > 1 ? "s" : ""} and ${threads.length} thread${threads.length > 1 ? "s" : ""} in draft.`;
        } else if (standaloneTweets.length > 0) {
          return standaloneTweets.length === 1
            ? "You have a tweet draft waiting to be completed."
            : `You have ${standaloneTweets.length} tweet drafts in progress.`;
        } else {
          return threads.length === 1
            ? "You have a thread draft waiting to be completed."
            : `You have ${threads.length} thread drafts in progress.`;
        }
      }

      if (totalScheduled > 0) {
        if (scheduledTweets > 0 && scheduledThreads > 0) {
          return `You have ${scheduledTweets} tweet${scheduledTweets > 1 ? "s" : ""} and ${scheduledThreads} thread${scheduledThreads > 1 ? "s" : ""} scheduled.`;
        } else if (scheduledTweets > 0) {
          return scheduledTweets === 1
            ? "You have a tweet scheduled for future publication."
            : `You have ${scheduledTweets} tweets scheduled for future publication.`;
        } else {
          return scheduledThreads === 1
            ? "You have a thread scheduled for future publication."
            : `You have ${scheduledThreads} threads scheduled for future publication.`;
        }
      }

      return "Create a new tweet or start a thread to engage your audience.";
    }
  };

  const handleCreateOrContinue = () => {
    if (latestDraft) {
      showEditor(latestDraft.id);
    } else {
      showEditor();
    }
  };

  // Show loading state while data is being fetched
  if (!isClient || isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-6 max-w-md w-full">
          <div className="animate-pulse">
            <div className="w-12 h-12 bg-gray-600 rounded mx-auto mb-4"></div>
            <div className="h-8 bg-gray-600 rounded mb-4"></div>
            <div className="h-4 bg-gray-600 rounded mb-2"></div>
            <div className="h-4 bg-gray-600 rounded w-3/4 mx-auto"></div>
          </div>
        </div>
      </div>
    );
  }

  const { totalDrafts, totalScheduled, teamName, isTeamContext } =
    getComputedValues();

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4 sm:px-6 lg:px-8">
      <div className="text-center space-y-6 max-w-md w-full">
        {isTeamContext ? (
          <div className="flex justify-center items-center">
            <Users size={48} className="text-blue-400 mx-auto" />
          </div>
        ) : (
          <PenSquare size={48} className="text-blue-400 mx-auto" />
        )}

        <h1 className="text-2xl font-bold text-foreground">{getWelcomeTitle()}</h1>
        <p className="text-muted-foreground text-sm sm:text-base">
          {getWelcomeDescription()}
        </p>

        {(totalDrafts > 0 || totalScheduled === 0) && (
          <button
            onClick={handleCreateOrContinue}
            className="w-full sm:w-auto px-6 py-3 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition-colors font-medium"
          >
            {totalDrafts === 0 && totalScheduled === 0
              ? isTeamContext
                ? `Create New ${teamName} Draft`
                : "Start Writing"
              : "Continue Scribbling"}
          </button>
        )}
      </div>
    </div>
  );
}
