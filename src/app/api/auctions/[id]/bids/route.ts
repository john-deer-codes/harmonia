import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { auctionService } from "@/lib/db/services";

// GET /api/auctions/:id/bids - Get bids for an auction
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

    const auctionId = params.id;

    // Get bids for auction
    const bids = await auctionService.getAuctionBids(auctionId);

    return NextResponse.json(bids);
  } catch (error: any) {
    console.error(`Error in GET /api/auctions/${params.id}/bids:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/auctions/:id/bids - Place a bid on an auction
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const auctionId = params.id;
    const data = await request.json();

    // console.log(" pritning request body");
    // console.log(data);

    const { amount, blockchainBidId, blockchainTxId } = data;

    // Validate input
    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: "Invalid bid amount" },
        { status: 400 }
      );
    }

    if (!blockchainBidId) {
      return NextResponse.json(
        { error: "Blockchain bid ID is required" },
        { status: 400 }
      );
    }

    // Place bid
    const success = await auctionService.placeBid(
      auctionId,
      userData.userId,
      amount,
      blockchainBidId,
      blockchainTxId || ""
    );

    if (!success) {
      return NextResponse.json(
        { error: "Failed to place bid" },
        { status: 400 }
      );
    }

    // Get updated auction
    const auction = await auctionService.getAuctionById(auctionId);

    return NextResponse.json({
      success: true,
      message: "Bid placed successfully",
      auction,
    });
  } catch (error: any) {
    console.error(`Error in POST /api/auctions/${params.id}/bids:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
