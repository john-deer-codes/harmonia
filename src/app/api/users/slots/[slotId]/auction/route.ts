// /app/api/slots/[slotId]/auction/route.ts:

import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

export async function POST(
  req: NextRequest,
  { params }: { params: { slotId: string } }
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

    // Check if slot exists and belongs to user
    const existingSlot = await prismaDb.user_slots.findUnique({
      where: {
        id: params.slotId,
        userId: userData.userId,
      },
    });

    if (!existingSlot) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
    }

    // Update the slot with auction data
    await prismaDb.user_slots.update({
      where: { id: params.slotId },
      data: {
        status: "auctioned",
        auctionId,
        blockchainSlotId: blockchainSlotId || existingSlot.blockchainSlotId,
        updatedAt: new Date().toISOString(),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error marking slot as auctioned:", error);
    return NextResponse.json(
      { error: "Failed to update slot" },
      { status: 500 }
    );
  }
}
// export async function POST(
//   req: NextRequest,
//   { params }: { params: { id: string } }
// ) {
//   try {
//     const userData = await getUserData(req);
//     if (!userData) {
//       return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//     }

//     const { auctionId, blockchainSlotId } = await req.json();
//     if (!auctionId) {
//       return NextResponse.json(
//         { error: "Missing auction ID" },
//         { status: 400 }
//       );
//     }

//     // Mark the slot as auctioned
//     await slotService.markSlotAsAuctioned(
//       params.id,
//       auctionId,
//       blockchainSlotId
//     );

//     return NextResponse.json({ success: true });
//   } catch (error) {
//     console.error("Error marking slot as auctioned:", error);
//     return NextResponse.json(
//       { error: "Failed to update slot" },
//       { status: 500 }
//     );
//   }
// }
