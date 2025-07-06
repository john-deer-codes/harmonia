import { createAuctionService } from "@/lib/db/services/auction_service";
import { getCurrentUserWithSocialAccounts } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { prismaDb } from "@/lib/db/prisma_service";
import { auctionService } from "@/lib/db/services";

// GET /api/auctions/[id]/bids - Get all bids for an auction
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: auctionId } = await params;
  try {
    if (!auctionId) {
      return NextResponse.json(
        { error: "Auction ID required" },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = searchParams.get("limit")
      ? parseInt(searchParams.get("limit")!)
      : 10;
    const offset = searchParams.get("offset")
      ? parseInt(searchParams.get("offset")!)
      : 0;

    const bids = await auctionService.getAuctionBids(auctionId, {
      limit,
      offset,
    });
    return NextResponse.json(bids);
  } catch (error) {
    console.error(`Error fetching bids for auction ${auctionId}:`, error);
    return NextResponse.json(
      { error: "Failed to fetch bids" },
      { status: 500 }
    );
  }
}

// POST /api/auctions/[id]/bids - Create a new bid
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: auctionId } = await params;
  try {
    const userSession = await getCurrentUserWithSocialAccounts();
    if (!userSession) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();

    const { amount, bidderTeamId, blockchainBidId, blockchainTxId } = body;

    if (!amount || !bidderTeamId || !blockchainBidId || !blockchainTxId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Authorization check
    const socialAccountIds = userSession.socialAccounts.map((sa) => sa.id);

    const teamMembership = await prismaDb.team_members.findFirst({
      where: {
        teamId: bidderTeamId,
        socialAccountId: { in: socialAccountIds },
      },
    });

    if (!teamMembership) {
      return NextResponse.json(
        { error: "Not authorized to place a bid for this team" },
        { status: 403 }
      );
    }

    // Prevent conflict of interest: get auction details to check creator
    const auction = await prismaDb.auctions.findUnique({
      where: { id: auctionId },
      select: { creatorTeamId: true },
    });

    if (!auction) {
      return NextResponse.json({ error: "Auction not found" }, { status: 404 });
    }

    if (auction.creatorTeamId === bidderTeamId) {
      return NextResponse.json(
        { error: "Teams cannot bid on their own auctions" },
        { status: 400 }
      );
    }

    const success = await auctionService.placeBid(
      auctionId,
      bidderTeamId,
      amount,
      blockchainBidId,
      blockchainTxId
    );

    if (success) {
      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json(
        { error: "Failed to place bid" },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error(`Error placing bid on auction ${auctionId}:`, error);
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to place bid" }, { status: 500 });
  }
}
