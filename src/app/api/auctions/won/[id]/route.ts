// app/api/auctions/won/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { scheduledThreadsService, slotService } from "@/lib/db/services";
import { prismaDb } from "@/lib/db/prisma_service";
import { ScheduledThread, ScheduledTweet } from "@/lib/db/schema";
export const dynamic = "force-dynamic";

// GET /api/auctions/won/[id] - Get this auction won by the authenticated user
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: auctionId } = await params;
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const wonAuction = await prismaDb.won_auction_bids.findUnique({
      where: { id: auctionId },
      include: {
        auction: true,
      },
    });

    if (!wonAuction) {
      return NextResponse.json(
        { error: "Won auction not found" },
        { status: 404 }
      );
    }

    // Authorization check
    const socialAccountIds = session.socialAccounts.map((sa) => sa.id);

    const teamMemberships = await prismaDb.team_members.findMany({
      where: {
        socialAccountId: { in: socialAccountIds },
        teamId: { in: [wonAuction.winnerTeamId, wonAuction.creatorTeamId] },
      },
      select: { teamId: true },
    });

    const isAuthorized = teamMemberships.some(
      (tm) =>
        tm.teamId === wonAuction.winnerTeamId ||
        tm.teamId === wonAuction.creatorTeamId
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { error: "Not authorized to view this resource" },
        { status: 403 }
      );
    }

    // Fetch full details for the response
    const fullWonAuctionDetails = await prismaDb.won_auction_bids.findUnique({
      where: { id: auctionId },
      include: {
        auction: {
          include: {
            creator: { include: { owner: true } },
            bids: true,
            slot: true,
          },
        },
        winner: { include: { owner: true } },
        creator: { include: { owner: true } },
        bid: true,
      },
    });

    return NextResponse.json(fullWonAuctionDetails);
  } catch (error) {
    console.error("Error fetching won auction details:", error);
    return NextResponse.json(
      { error: "Failed to fetch won auction details" },
      { status: 500 }
    );
  }
}

// PATCH /api/auctions/won/[id] - Submit for review, send back for revisions, or approve content
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: auctionId } = await params;
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const { isSubmitted, sendBackForRevisions, rejectionReason, approve } =
      body;

    const wonBid =
      await slotService.getWonAuctionedSlotBidDetailsBySlotId(auctionId);
    if (!wonBid) {
      return NextResponse.json({ error: "Won bid not found" }, { status: 404 });
    }

    // Check authorization - both buyer and creator can update
    if (
      wonBid.buyerId !== session.userId &&
      wonBid.creator.userId !== session.userId
    ) {
      return NextResponse.json({ error: "Not Authorized" }, { status: 403 });
    }

    let updateIsSubmitted = isSubmitted;
    let incrementRevision = false;

    // If creator is sending back for revisions
    if (sendBackForRevisions && wonBid.creator.userId === session.userId) {
      updateIsSubmitted = false;
      incrementRevision = true;
    }

    // Handle approval and scheduling if the creator approved the content
    if (
      approve &&
      wonBid.creator.userId === session.userId &&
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
              userId: session.userId,
              slotId: auctionId,
            },
            tweets: threadData.tweets.map((tweet) => ({
              id: tweet.id,
              content: tweet.content,
              media: tweet.mediaMetadata,
              scheduledFor: scheduledDateTime, // Schedule for slot time
              threadId: threadData.id,
              position: tweet.position || 0,
              status: "scheduled",
              createdAt: new Date().toISOString(),
              userId: session.userId,
              slotId: auctionId,
            })),
          };

          // Schedule the thread
          await scheduledThreadsService.saveScheduledThread(
            schedulingPayload.thread as ScheduledThread
          );

          // Update the draft thread status to scheduled
          await prismaDb.draft_threads.update({
            where: { id: sharedDraftData.draftId },
            data: {
              status: "scheduled",
              scheduledFor: scheduledDateTime,
            },
          });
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
        auctionId,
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

// POST /api/auctions/won/[id] - Mark auction as fulfilled
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: auctionId } = await params;
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const wonAuction = await prismaDb.won_auction_bids.findUnique({
      where: { id: auctionId },
      include: {
        auction: true,
      },
    });

    if (!wonAuction) {
      return NextResponse.json(
        { error: "Won auction not found" },
        { status: 404 }
      );
    }

    // Authorization check
    const socialAccountIds = session.socialAccounts.map((sa) => sa.id);

    const teamMemberships = await prismaDb.team_members.findMany({
      where: {
        socialAccountId: { in: socialAccountIds },
        teamId: { in: [wonAuction.winnerTeamId, wonAuction.creatorTeamId] },
      },
      select: { teamId: true },
    });

    const isAuthorized = teamMemberships.some(
      (tm) =>
        tm.teamId === wonAuction.winnerTeamId ||
        tm.teamId === wonAuction.creatorTeamId
    );

    if (!isAuthorized) {
      return NextResponse.json(
        { error: "Not authorized to view this resource" },
        { status: 403 }
      );
    }

    // Mark the auction as fulfilled
    await prismaDb.won_auction_bids.update({
      where: { id: auctionId },
      data: {
        fulfilled: true,
      },
    });

    return NextResponse.json({ message: "Auction marked as fulfilled" });
  } catch (error) {
    console.error("Error marking auction as fulfilled:", error);
    return NextResponse.json(
      { error: "Failed to mark auction as fulfilled" },
      { status: 500 }
    );
  }
}
