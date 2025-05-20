// app/api/auctions/won/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { slotService } from "@/lib/services";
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

    const wonAuctions = await slotService.getWonBidDetailsBySlotId(params.id);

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

// PATCH /api/auctions/won/[id] - Submit for review or send back for revisions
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
    const { isSubmitted, sendBackForRevisions, rejectionReason } = body;

    const wonBid = await slotService.getWonBidDetailsBySlotId(params.id);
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

    const updatedWonBid = await slotService.updateSubmissionStatus(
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
