// /app/api/slots/[id]/auction/route.ts:

import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { SlotService } from "@/services/slotService";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { auctionId, blockchainSlotId } = await req.json();
    if (!auctionId) {
      return NextResponse.json(
        { error: "Missing auction ID" },
        { status: 400 }
      );
    }

    // Mark the slot as auctioned
    await SlotService.markSlotAsAuctioned(
      params.id,
      auctionId,
      blockchainSlotId
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error marking slot as auctioned:", error);
    return NextResponse.json(
      { error: "Failed to update slot" },
      { status: 500 }
    );
  }
}
