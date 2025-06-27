// OR /app/api/campaigns/won/[campaignId]/route.ts
import { prismaDb } from "@/lib/db/prisma_service";
import { ScheduledThread, ScheduledTweet } from "@/lib/db/schema";
import {
  campaignService,
  /* notificationService, */
  /* scheduledThreadsService, */
} from "@/lib/db/services";
import { getUserData } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    if (!params.campaignId) {
      return NextResponse.json(
        { message: "Campaign ID is required" },
        { status: 400 }
      );
    }

    // Require teamId from query string
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId");
    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // TODO: Update getWonCampaignBidWithUser to be team-based if needed
    const result = await campaignService.getWonCampaignBidWithTeam(
      params.campaignId,
      teamId
    );

    if (!result) {
      return NextResponse.json(
        { message: "Won campaign bid not found for this campaign and team" },
        { status: 404 }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("API Error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}

// PATCH /api/campaigns/won/[campaignId] - Submit for review, send back for revisions, or approve content
export async function PATCH(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const {
      isSubmitted,
      sendBackForRevisions,
      rejectionReason,
      approve,
      teamId,
    } = body;

    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // Get the won campaign bid with all necessary details
    const wonCampaignBid = await prismaDb.won_campaign_bids.findFirst({
      where: {
        campaignId: params.campaignId,
        OR: [
          { winnerTeamId: teamId }, // Team can submit
          { ownerTeamId: teamId }, // Campaign owner team can review
        ],
      },
      include: {
        campaign: {
          select: {
            name: true,
            endDate: true,
            ownerTeamId: true,
            maxRevisions: true,
          },
        },
        winner: {
          select: {
            id: true,
            name: true,
          },
        },
        campaignOwner: {
          select: {
            id: true,
            name: true,
          },
        },
        /* sharedDraft: {
          select: {
            id: true,
            draftId: true,
            accessToken: true,
            status: true,
          },
        }, */
      },
    });

    if (!wonCampaignBid) {
      return NextResponse.json(
        { error: "Campaign slot not found or not authorized" },
        { status: 404 }
      );
    }

    // Check specific authorization based on action
    const isCreatorTeam = wonCampaignBid.winnerTeamId === teamId;
    const isCampaignOwnerTeam = wonCampaignBid.ownerTeamId === teamId;

    if (!isCreatorTeam && !isCampaignOwnerTeam) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    // Only creators can submit content
    if (isSubmitted && !isCreatorTeam) {
      return NextResponse.json(
        { error: "Only winning team can submit content" },
        { status: 403 }
      );
    }

    // Only campaign owners can send back for revisions or approve
    if ((sendBackForRevisions || approve) && !isCampaignOwnerTeam) {
      return NextResponse.json(
        { error: "Only campaign owner team can review content" },
        { status: 403 }
      );
    }

    let updateData: any = {
      updatedAt: new Date().toISOString(),
    };

    let incrementRevision = false;
    let shouldSchedule = false;

    // Handle different actions
    if (isSubmitted !== undefined) {
      updateData.isSubmitted = isSubmitted;
      if (isSubmitted) {
        updateData.status = "pending_approval";
        // DRAFT LOGIC COMMENTED OUT
        // if (wonCampaignBid.sharedDraft) {
        //   try {
        //     await prismaDb.shared_drafts.update({
        //       where: { accessToken: wonCampaignBid.sharedDraft.accessToken },
        //       data: { status: "pending_approval" },
        //     });
        //   } catch (error) {
        //     console.error(
        //       "Error updating shared draft status on submission:",
        //       error
        //     );
        //   }
        // }
      }
    }

    // If campaign owner is sending back for revisions
    if (sendBackForRevisions && isCampaignOwnerTeam) {
      // Check if creator has remaining revisions
      if (
        wonCampaignBid.revisionsUsed >= wonCampaignBid.campaign.maxRevisions
      ) {
        return NextResponse.json(
          { error: "Maximum number of revisions reached" },
          { status: 400 }
        );
      }

      updateData.isSubmitted = false;
      updateData.status = "draft";
      incrementRevision = true;

      // DRAFT LOGIC COMMENTED OUT
      // if (wonCampaignBid.sharedDraft) {
      //   try {
      //     const sharedDraftData = await prismaDb.shared_drafts.findUnique({
      //       where: { accessToken: wonCampaignBid.sharedDraft.accessToken },
      //       select: {
      //         id: true,
      //         draftId: true,
      //       },
      //     });
      //     if (sharedDraftData) {
      //       await prismaDb.shared_drafts.update({
      //         where: { id: sharedDraftData.id },
      //         data: { status: "draft" },
      //       });
      //       await prismaDb.draft_threads.update({
      //         where: { id: sharedDraftData.draftId },
      //         data: { status: "draft" },
      //       });
      //       await prismaDb.draft_tweets.findMany({
      //         where: { threadId: sharedDraftData.draftId },
      //       });
      //     }
      //   } catch (error) {
      //     console.error(
      //       "Error updating draft content status during revision:",
      //       error
      //     );
      //   }
      // }
    }

    // Handle approval and scheduling
    // if (approve && isCampaignOwnerTeam && wonCampaignBid.sharedDraft) {
    //   shouldSchedule = true;
    //   updateData.status = "approved";
    // }
    if (approve && isCampaignOwnerTeam) {
      updateData.status = "approved";
    }

    // Update revision count if needed
    if (incrementRevision) {
      updateData.revisionsUsed = wonCampaignBid.revisionsUsed + 1;
    }

    // Update the won campaign bid
    const updatedWonCampaignBid = await prismaDb.won_campaign_bids.update({
      where: { id: wonCampaignBid.id },
      data: updateData,
    });

    // SCHEDULING AND DRAFT LOGIC COMMENTED OUT
    // if (shouldSchedule && wonCampaignBid.sharedDraft) {
    //   try {
    //     const sharedDraftData = await prismaDb.shared_drafts.findUnique({
    //       where: { accessToken: wonCampaignBid.sharedDraft.accessToken },
    //       select: {
    //         id: true,
    //         draftId: true,
    //       },
    //     });
    //     if (!sharedDraftData) {
    //       return NextResponse.json(
    //         { error: "Shared draft not found" },
    //         { status: 404 }
    //       );
    //     }
    //     const scheduledDateTime = wonCampaignBid.campaign.endDate;
    //     const threadData = await prismaDb.draft_threads.findUnique({
    //       where: { id: sharedDraftData.draftId },
    //       include: { tweets: true },
    //     });
    //     if (threadData) {
    //       const schedulingPayload = {
    //         type: "thread",
    //         thread: {
    //           id: threadData.id,
    //           tweetIds: JSON.parse(threadData.tweetIds),
    //           scheduledFor: scheduledDateTime,
    //           status: "scheduled",
    //           createdAt: new Date().toISOString(),
    //           userId: wonCampaignBid.acceptedCreatorId,
    //         },
    //         tweets: threadData.tweets.map((tweet) => ({
    //           id: tweet.id,
    //           content: tweet.content,
    //           media: tweet.mediaMetadata ? tweet.mediaMetadata : undefined,
    //           scheduledFor: scheduledDateTime,
    //           threadId: threadData.id,
    //           position: tweet.position || 0,
    //           status: "scheduled",
    //           createdAt: new Date().toISOString(),
    //           userId: wonCampaignBid.acceptedCreatorId,
    //         })),
    //       };
    //       await scheduledThreadsService.saveScheduledThread(
    //         schedulingPayload.thread as ScheduledThread
    //       );
    //       await prismaDb.draft_threads.update({
    //         where: { id: sharedDraftData.draftId },
    //         data: {
    //           status: "scheduled",
    //           scheduledFor: scheduledDateTime,
    //         },
    //       });
    //     }
    //     await prismaDb.shared_drafts.update({
    //       where: { id: sharedDraftData.id },
    //       data: { status: "scheduled" },
    //     });
    //     await prismaDb.won_campaign_bids.update({
    //       where: { id: wonCampaignBid.id },
    //       data: { status: "scheduled" },
    //     });
    //   } catch (error) {
    //     console.error("Error scheduling approved campaign content:", error);
    //     return NextResponse.json(
    //       { error: "Failed to schedule approved content" },
    //       { status: 500 }
    //     );
    //   }
    // }

    // NOTIFICATION LOGIC COMMENTED OUT
    // try {
    //   if (isSubmitted && isCreatorTeam) {
    //     await notificationService.createCampaignContentSubmittedNotification(
    //       params.campaignId,
    //       wonCampaignBid.ownerTeamId,
    //       wonCampaignBid.campaign.name,
    //       wonCampaignBid.winner.name,
    //       wonCampaignBid.winnerTeamId,
    //       wonCampaignBid.sharedDraft?.accessToken
    //     );
    //   }
    //   if (sendBackForRevisions && isCampaignOwnerTeam) {
    //     await notificationService.createCampaignRevisionRequestedNotification(
    //       params.campaignId,
    //       wonCampaignBid.winnerTeamId,
    //       wonCampaignBid.campaign.name,
    //       wonCampaignBid.campaignOwner.name,
    //       wonCampaignBid.ownerTeamId,
    //       updatedWonCampaignBid.revisionsUsed,
    //       updatedWonCampaignBid.maxRevisions,
    //       rejectionReason,
    //       wonCampaignBid.sharedDraft?.draftId
    //     );
    //   }
    //   if (approve && isCampaignOwnerTeam) {
    //     await notificationService.createCampaignContentApprovedNotification(
    //       params.campaignId,
    //       wonCampaignBid.winnerTeamId,
    //       wonCampaignBid.campaign.name,
    //       wonCampaignBid.campaignOwner.name,
    //       wonCampaignBid.ownerTeamId,
    //       wonCampaignBid.campaign.endDate
    //     );
    //   }
    // } catch (notificationError) {
    //   console.error("Error creating notifications:", notificationError);
    // }

    return NextResponse.json({
      success: true,
      data: updatedWonCampaignBid,
      message: isSubmitted
        ? "Content submitted for review"
        : sendBackForRevisions
          ? "Content sent back for revisions"
          : approve
            ? "Content approved"
            : "Status updated successfully",
    });
  } catch (error: any) {
    console.error("Error in PATCH /api/campaigns/won:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
