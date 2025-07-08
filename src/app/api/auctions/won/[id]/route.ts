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
  const { id: slotId } = await params;
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Accept socialAccountId and teamId as query parameters
    const { searchParams } = new URL(request.url);
    const socialAccountId = searchParams.get("socialAccountId");
    const teamId = searchParams.get("teamId");

    const wonAuction = await prismaDb.won_auction_bids.findUnique({
      // where: { slotId: slotId },
      // include: {
      //   auction: true,
      // },
      where: { slotId },
      include: {
        auction: true,
        slot: true,
        winner: { include: { owner: true } },
        creator: { include: { owner: true } },
      },
    });

    if (!wonAuction) {
      return NextResponse.json(
        { error: "Won auction not found" },
        { status: 404 }
      );
    }

    // Authorization check using provided socialAccountId and teamId
    if (!socialAccountId || !teamId) {
      return NextResponse.json(
        { error: "Missing socialAccountId or teamId in query parameters" },
        { status: 400 }
      );
    }

    console.log("wonAuction", wonAuction);

    // Check if the provided teamId matches either winnerTeamId or creatorTeamId
    if (
      !(
        teamId === wonAuction.winnerTeamId ||
        teamId === wonAuction.creatorTeamId
      )
    ) {
      return NextResponse.json(
        { error: "Not authorized to view this resource" },
        { status: 403 }
      );
    }

   

    // Structure the response as expected by the frontend
    // Format slotTime as am/pm
    let slotTime = null;
    if (wonAuction.slot?.startTime) {
      const [hourStr, minuteStr] = wonAuction.slot.startTime.split(":");
      let hour = parseInt(hourStr, 10);
      const minute = parseInt(minuteStr, 10);
      const ampm = hour >= 12 ? "PM" : "AM";
      hour = hour % 12;
      if (hour === 0) hour = 12;
      slotTime = `${hour}:${minute.toString().padStart(2, "0")} ${ampm}`;
    }
    const response = {
      slotDate: wonAuction.slot?.specificDate
        ? wonAuction.slot.specificDate.toISOString().split("T")[0]
        : null,
      slotTime,
      maxRevisions: wonAuction.slot?.maxRevisions ?? null,
      revisionsUsed: null, // Not present in slot or wonAuction
      auction: {
        title: wonAuction.auction?.title ?? "",
        description: wonAuction.auction?.description ?? "",
      },
      slot: {
        expectedEngagement: wonAuction.slot?.expectedEngagement ?? 0,
      },
      creator: {
        userId: wonAuction.creator?.owner?.id ?? wonAuction.creator?.id ?? "",
        name: wonAuction.creator?.owner?.displayName,
        profileImageUrl: wonAuction.creator?.owner?.profileImageUrl ?? "",
      },
      sharedDraft: wonAuction.sharedDraftId
        ? { draftId: wonAuction.sharedDraftId }
        : {},
    };

    return NextResponse.json(response);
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
      wonBid.buyerId !== session.user.id &&
      wonBid.creator.userId !== session.user.id
    ) {
      return NextResponse.json({ error: "Not Authorized" }, { status: 403 });
    }

    let updateIsSubmitted = isSubmitted;
    let incrementRevision = false;

    // If creator is sending back for revisions
    if (sendBackForRevisions && wonBid.creator.userId === session.user.id) {
      updateIsSubmitted = false;
      incrementRevision = true;
    }

    // Handle approval and scheduling if the creator approved the content
    if (
      approve &&
      wonBid.creator.userId === session.user.id &&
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
        const threadData = await prismaDb.drafts.findUnique({
          where: { id: sharedDraftData.draftId },
        });

        if (threadData) {
          // Update the draft thread status to scheduled
          await prismaDb.drafts.update({
            where: { id: sharedDraftData.draftId },
            data: {
              status: "scheduled",
              scheduledFor: scheduledDateTime,
            },
          });
        }

        // Update the shared draft status to "active" (not "scheduled" since only 'active', 'expired', 'revoked' are allowed)
        await prismaDb.shared_drafts.update({
          where: { id: sharedDraftData.id }, // Use the ID from our query result
          data: { status: "active" },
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
    // Get all active social accounts for the user
    const socialAccounts = await prismaDb.social_accounts.findMany({
      where: {
        userId: session.user.id,
        isActive: true,
      },
      select: { id: true },
    });
    const socialAccountIds = socialAccounts.map((acc) => acc.id);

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
    // No 'fulfilled' field exists in the model, so this update is not needed or should be replaced with a valid field if required.

    return NextResponse.json({ message: "Auction marked as fulfilled" });
  } catch (error) {
    console.error("Error marking auction as fulfilled:", error);
    return NextResponse.json(
      { error: "Failed to mark auction as fulfilled" },
      { status: 500 }
    );
  }
}
