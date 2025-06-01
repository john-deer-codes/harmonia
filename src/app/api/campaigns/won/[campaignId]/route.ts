// OR /app/api/campaigns/won/[campaignId]/route.ts
import { prismaDb } from "@/lib/db/prisma_service";
import { ScheduledThread, ScheduledTweet } from "@/lib/db/schema";
import {
  campaignService,
  notificationService,
  scheduledThreadsService,
  scheduledTweetsService,
} from "@/lib/services";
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

    const result = await campaignService.getWonCampaignBidWithUser(
      params.campaignId,
      userData.userId
    );

    if (!result) {
      return NextResponse.json(
        { message: "Won campaign bid not found for this campaign and creator" },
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
    const { isSubmitted, sendBackForRevisions, rejectionReason, approve } =
      body;

    console.log({
      isSubmitted,
      sendBackForRevisions,
      rejectionReason,
      approve,
    });

    // Get the won campaign bid with all necessary details
    const wonCampaignBid = await prismaDb.won_campaign_bids.findFirst({
      where: {
        campaignId: params.campaignId,
        OR: [
          { acceptedCreatorId: userData.userId }, // Creator can submit
          { campaignOwnerId: userData.userId }, // Campaign owner can review
        ],
      },
      include: {
        campaign: {
          select: {
            name: true,
            endDate: true,
            ownerId: true,
          },
        },
        campaignCreator: {
          select: {
            userId: true,
            name: true,
            username: true,
            profileImageUrl: true,
          },
        },
        campaignOwner: {
          select: {
            userId: true,
            name: true,
            username: true,
            profileImageUrl: true,
          },
        },
        sharedDraft: {
          select: {
            id: true,
            draftId: true,
            draftType: true,
            accessToken: true,
            status: true,
          },
        },
      },
    });

    if (!wonCampaignBid) {
      return NextResponse.json(
        { error: "Campaign slot not found or not authorized" },
        { status: 404 }
      );
    }

    // Check specific authorization based on action
    const isCreator = wonCampaignBid.acceptedCreatorId === userData.userId;
    const isCampaignOwner = wonCampaignBid.campaignOwnerId === userData.userId;

    if (!isCreator && !isCampaignOwner) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    // Only creators can submit content
    if (isSubmitted && !isCreator) {
      return NextResponse.json(
        { error: "Only creators can submit content" },
        { status: 403 }
      );
    }

    // Only campaign owners can send back for revisions or approve
    if ((sendBackForRevisions || approve) && !isCampaignOwner) {
      return NextResponse.json(
        { error: "Only campaign owners can review content" },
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

        if (wonCampaignBid.sharedDraft) {
          try {
            await prismaDb.shared_drafts.update({
              where: { accessToken: wonCampaignBid.sharedDraft.accessToken },
              data: { status: "pending_approval" },
            });
          } catch (error) {
            console.error(
              "Error updating shared draft status on submission:",
              error
            );
            // Don't fail the main operation if this fails, but log the error
          }
        }
      }
    }

    // If campaign owner is sending back for revisions
    if (sendBackForRevisions && isCampaignOwner) {
      // Check if creator has remaining revisions
      if (wonCampaignBid.revisionsUsed >= wonCampaignBid.maxRevisions) {
        return NextResponse.json(
          { error: "Maximum number of revisions reached" },
          { status: 400 }
        );
      }

      updateData.isSubmitted = false;
      updateData.status = "draft";
      incrementRevision = true;

      // Update draft content status back to draft when revisions are requested
      if (wonCampaignBid.sharedDraft) {
        try {
          const sharedDraftData = await prismaDb.shared_drafts.findUnique({
            where: { accessToken: wonCampaignBid.sharedDraft.accessToken },
            select: {
              id: true,
              draftId: true,
              draftType: true,
            },
          });

          if (sharedDraftData) {
            // Update the shared draft status back to draft
            await prismaDb.shared_drafts.update({
              where: { id: sharedDraftData.id },
              data: { status: "draft" },
            });

            // Handle thread revisions
            if (sharedDraftData.draftType === "thread") {
              // Update the draft thread status to draft
              await prismaDb.draft_threads.update({
                where: { id: sharedDraftData.draftId },
                data: { status: "draft" },
              });

              // Get all tweets in the thread and update their status
              const threadTweets = await prismaDb.draft_tweets.findMany({
                where: { threadId: sharedDraftData.draftId },
              });

              // Update all tweets in the thread to draft status
              for (const tweet of threadTweets) {
                await prismaDb.draft_tweets.update({
                  where: { id: tweet.id },
                  data: { status: "draft" },
                });
              }
            } else if (sharedDraftData.draftType === "tweet") {
              // Handle single tweet revisions
              await prismaDb.draft_tweets.update({
                where: { id: sharedDraftData.draftId },
                data: { status: "draft" },
              });
            }
          }
        } catch (error) {
          console.error(
            "Error updating draft content status during revision:",
            error
          );
          // Don't fail the main operation if this fails, but log the error
        }
      }
    }

    // Handle approval and scheduling
    if (approve && isCampaignOwner && wonCampaignBid.sharedDraft) {
      shouldSchedule = true;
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

    // Handle scheduling if approved
    if (shouldSchedule && wonCampaignBid.sharedDraft) {
      try {
        const sharedDraftData = await prismaDb.shared_drafts.findUnique({
          where: { accessToken: wonCampaignBid.sharedDraft.accessToken },
          select: {
            id: true,
            draftId: true,
            draftType: true,
          },
        });

        if (!sharedDraftData) {
          return NextResponse.json(
            { error: "Shared draft not found" },
            { status: 404 }
          );
        }

        // Use campaign end date as the scheduled time for campaign content
        const scheduledDateTime = wonCampaignBid.campaign.endDate;

        // Handle thread scheduling
        if (sharedDraftData.draftType === "thread") {
          const threadData = await prismaDb.draft_threads.findUnique({
            where: { id: sharedDraftData.draftId },
            include: { tweets: true },
          });

          if (threadData) {
            // Create scheduling payload for thread
            const schedulingPayload = {
              type: "thread",
              thread: {
                id: threadData.id,
                tweetIds: JSON.parse(threadData.tweetIds),
                scheduledFor: scheduledDateTime,
                status: "scheduled",
                createdAt: new Date().toISOString(),
                userId: wonCampaignBid.acceptedCreatorId,
                // No slotId for campaign content
              },
              tweets: threadData.tweets.map((tweet) => ({
                id: tweet.id,
                content: tweet.content,
                media: tweet.mediaMetadata
                  ? JSON.parse(tweet.mediaMetadata)
                  : undefined,
                scheduledFor: scheduledDateTime,
                threadId: threadData.id,
                position: tweet.position || 0,
                status: "scheduled",
                createdAt: new Date().toISOString(),
                userId: wonCampaignBid.acceptedCreatorId,
                // No slotId for campaign content
              })),
            };

            // Schedule the thread
            await scheduledThreadsService.saveScheduledThread(
              schedulingPayload.thread as ScheduledThread
            );

            // Schedule all tweets in the thread
            for (const tweet of schedulingPayload.tweets) {
              await scheduledTweetsService.saveScheduledTweet(
                tweet as ScheduledTweet
              );
            }

            // Update the draft thread status to scheduled
            await prismaDb.draft_threads.update({
              where: { id: sharedDraftData.draftId },
              data: {
                status: "scheduled",
                scheduledFor: scheduledDateTime,
              },
            });

            // Update the status of all tweets in the thread
            for (const tweet of threadData.tweets) {
              await prismaDb.draft_tweets.update({
                where: { id: tweet.id },
                data: {
                  status: "scheduled",
                  scheduledFor: scheduledDateTime,
                },
              });
            }
          }
        } else if (sharedDraftData.draftType === "tweet") {
          // Handle single tweet scheduling
          const tweetData = await prismaDb.draft_tweets.findUnique({
            where: { id: sharedDraftData.draftId },
          });

          if (tweetData) {
            // Create scheduling payload for single tweet
            const schedulingPayload = {
              type: "tweet",
              tweet: {
                id: tweetData.id,
                content: tweetData.content,
                media: tweetData.mediaMetadata
                  ? JSON.parse(tweetData.mediaMetadata)
                  : undefined,
                scheduledFor: scheduledDateTime,
                status: "scheduled",
                createdAt: new Date().toISOString(),
                userId: wonCampaignBid.acceptedCreatorId,
                // No slotId for campaign content
              },
            };

            // Schedule the tweet
            await scheduledTweetsService.saveScheduledTweet(
              schedulingPayload.tweet as ScheduledTweet
            );

            // Update the draft tweet status to scheduled
            await prismaDb.draft_tweets.update({
              where: { id: sharedDraftData.draftId },
              data: {
                status: "scheduled",
                scheduledFor: scheduledDateTime,
              },
            });
          }
        }

        // Update the shared draft status to "scheduled"
        await prismaDb.shared_drafts.update({
          where: { id: sharedDraftData.id },
          data: { status: "scheduled" },
        });

        // Update the won campaign bid status to "scheduled"
        await prismaDb.won_campaign_bids.update({
          where: { id: wonCampaignBid.id },
          data: { status: "scheduled" },
        });
      } catch (error) {
        console.error("Error scheduling approved campaign content:", error);
        return NextResponse.json(
          { error: "Failed to schedule approved content" },
          { status: 500 }
        );
      }
    }

    // Create appropriate notifications based on the action
    try {
      if (isSubmitted && isCreator) {
        // Notify campaign owner that content was submitted
        await notificationService.createCampaignContentSubmittedNotification(
          params.campaignId,
          wonCampaignBid.campaignOwnerId,
          wonCampaignBid.campaign.name,
          wonCampaignBid.campaignCreator.name,
          wonCampaignBid.acceptedCreatorId,
          wonCampaignBid.campaignCreator.username,
          wonCampaignBid.campaignCreator.profileImageUrl || "",
          wonCampaignBid.sharedDraft?.accessToken
        );
      }

      if (sendBackForRevisions && isCampaignOwner) {
        // Notify creator that revisions are needed
        await notificationService.createCampaignRevisionRequestedNotification(
          params.campaignId,
          wonCampaignBid.acceptedCreatorId,
          wonCampaignBid.campaign.name,
          wonCampaignBid.campaignOwner.name,
          wonCampaignBid.campaignOwnerId,
          wonCampaignBid.campaignOwner.username,
          wonCampaignBid.campaignOwner.profileImageUrl || "",
          updatedWonCampaignBid.revisionsUsed,
          updatedWonCampaignBid.maxRevisions,
          rejectionReason,
          wonCampaignBid.sharedDraft?.draftId
        );
      }

      if (approve && isCampaignOwner) {
        // Notify creator that content was approved and scheduled
        await notificationService.createCampaignContentApprovedNotification(
          params.campaignId,
          wonCampaignBid.acceptedCreatorId,
          wonCampaignBid.campaign.name,
          wonCampaignBid.campaignOwner.name,
          wonCampaignBid.campaignOwnerId,
          wonCampaignBid.campaignOwner.username,
          wonCampaignBid.campaignOwner.profileImageUrl || "",
          wonCampaignBid.campaign.endDate
        );
      }
    } catch (notificationError) {
      console.error("Error creating notifications:", notificationError);
      // Don't fail the main operation if notifications fail
    }

    return NextResponse.json({
      success: true,
      data: updatedWonCampaignBid,
      message: isSubmitted
        ? "Content submitted for review"
        : sendBackForRevisions
          ? "Content sent back for revisions"
          : approve
            ? "Content approved and scheduled"
            : "Status updated successfully",
    });
  } catch (error: any) {
    console.error("Error in PATCH /api/campaigns/won:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
