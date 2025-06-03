// /app/api/slots/[slotId]/blockchain/route.ts:

import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { slotService } from "@/lib/db/services";

export async function POST(
  req: NextRequest,
  { params }: { params: { slotId: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { blockchainSlotId } = await req.json();
    if (!blockchainSlotId) {
      return NextResponse.json(
        { error: "Missing blockchain slot ID" },
        { status: 400 }
      );
    }

    // Update the slot with the blockchain ID
    await slotService.linkSlotToBlockchain(params.slotId, blockchainSlotId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating slot with blockchain ID:", error);
    return NextResponse.json(
      { error: "Failed to update slot" },
      { status: 500 }
    );
  }
}
