// app/api/auctions/won/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import {
  scheduledThreadsService,
  scheduledTweetsService,
  slotService,
} from "@/lib/db/services";
import { prismaDb } from "@/lib/db/prisma_service";
import { ScheduledThread, ScheduledTweet } from "@/lib/db/schema";
export const dynamic = "force-dynamic";

// GET /api/auctions/won/[id] - Get this auction won by the authenticated user
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const wonAuctions = await slotService.getWonAuctionedSlotBidDetailsBySlotId(
      params.id
    );

    // need to check that
    // it's in fact user's own;
    if (wonAuctions.buyerId != userData.userId) {
      return NextResponse.json({ error: "Not Authorized" }, { status: 403 });
    }

    return NextResponse.json(wonAuctions);
  } catch (error: any) {
    console.error("Error in GET /api/auctions/won:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH /api/auctions/won/[id] - Submit for review, send back for revisions, or approve content
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const { isSubmitted, sendBackForRevisions, rejectionReason, approve } =
      body;

    const wonBid = await slotService.getWonAuctionedSlotBidDetailsBySlotId(
      params.id
    );
    if (!wonBid) {
      return NextResponse.json({ error: "Won bid not found" }, { status: 404 });
    }

    // Check authorization - both buyer and creator can update
    if (
      wonBid.buyerId !== userData.userId &&
      wonBid.creator.userId !== userData.userId
    ) {
      return NextResponse.json({ error: "Not Authorized" }, { status: 403 });
    }

    let updateIsSubmitted = isSubmitted;
    let incrementRevision = false;

    // If creator is sending back for revisions
    if (sendBackForRevisions && wonBid.creator.userId === userData.userId) {
      updateIsSubmitted = false;
      incrementRevision = true;
    }

    // Handle approval and scheduling if the creator approved the content
    if (
      approve &&
      wonBid.creator.userId === userData.userId &&
      wonBid.sharedDraft &&
      wonBid.sharedDraft.accessToken // Make sure accessToken exists
    ) {
      try {
        // The issue is here - we need to find the shared draft by accessToken, not by ID
        const sharedDraftData = await prismaDb.shared_drafts.findUnique({
          where: { accessToken: wonBid.sharedDraft.accessToken },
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

        // Combine slot date and time to create scheduled datetime
        const [year, month, day] = wonBid.slotDate.split("-");
        const [hour, minute] = wonBid.slotTime.split(":");

        // Create date object for slot time
        const scheduledDateTime = new Date(
          parseInt(year),
          parseInt(month) - 1, // Month is 0-indexed in JS
          parseInt(day),
          parseInt(hour),
          parseInt(minute)
        ).toISOString();

        // Determine if it's a tweet or thread
        if (sharedDraftData.draftType === "thread") {
          // Get thread content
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
                scheduledFor: scheduledDateTime, // Schedule for slot time
                status: "scheduled",
                createdAt: new Date().toISOString(),
                userId: userData.userId,
                slotId: params.id,
              },
              tweets: threadData.tweets.map((tweet) => ({
                id: tweet.id,
                content: tweet.content,
                media: tweet.mediaMetadata
                  ? JSON.parse(tweet.mediaMetadata)
                  : undefined,
                scheduledFor: scheduledDateTime, // Schedule for slot time
                threadId: threadData.id,
                position: tweet.position || 0,
                status: "scheduled",
                createdAt: new Date().toISOString(),
                userId: userData.userId,
                slotId: params.id,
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
          // Get tweet content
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
                scheduledFor: scheduledDateTime, // Schedule for slot time
                status: "scheduled",
                createdAt: new Date().toISOString(),
                userId: userData.userId,
                slotId: params.id,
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
          where: { id: sharedDraftData.id }, // Use the ID from our query result
          data: { status: "scheduled" },
        });
      } catch (error) {
        console.error("Error scheduling approved content:", error);
        return NextResponse.json(
          { error: "Failed to schedule approved content" },
          { status: 500 }
        );
      }
    }

    const updatedWonBid =
      await slotService.updateSubmissionStatusForWonAuctionedSlotBid(
        params.id,
        updateIsSubmitted,
        incrementRevision,
        rejectionReason
      );

    return NextResponse.json(updatedWonBid);
  } catch (error: any) {
    console.error("Error in PATCH /api/auctions/won:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
