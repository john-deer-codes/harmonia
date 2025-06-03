import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { auctionService } from "@/lib/db/services";

// GET /api/auctions/:id - Get auction details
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

    // Get auction details
    const auction = await auctionService.getAuctionById(auctionId);

    if (!auction) {
      return NextResponse.json({ error: "Auction not found" }, { status: 404 });
    }

    return NextResponse.json(auction);
  } catch (error: any) {
    console.error(`Error in GET /api/auctions/${params.id}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH /api/auctions/:id - Update auction
export async function PATCH(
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
    const body = await request.json();

    // Get the auction to check ownership
    const auction = await auctionService.getAuctionById(auctionId);

    if (!auction) {
      return NextResponse.json({ error: "Auction not found" }, { status: 404 });
    }

    // Only the creator can update the auction
    if (auction.creatorId !== userData.userId) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    // Update auction
    await auctionService.updateAuction(auctionId, body);

    // Return the updated auction
    const updatedAuction = await auctionService.getAuctionById(auctionId);
    return NextResponse.json(updatedAuction);
  } catch (error: any) {
    console.error(`Error in PATCH /api/auctions/${params.id}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE /api/auctions/:id - Cancel auction
export async function DELETE(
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
    const body = await request.json();

    // Get the auction to check ownership
    const auction = await auctionService.getAuctionById(auctionId);

    if (!auction) {
      return NextResponse.json({ error: "Auction not found" }, { status: 404 });
    }

    // Only the creator can cancel the auction
    if (auction.creatorId !== userData.userId) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    // Cancel auction
    await auctionService.cancelAuction(
      auctionId,
      userData.userId,
      body.blockchainTxId
    );

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(`Error in DELETE /api/auctions/${params.id}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
