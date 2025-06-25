// /app/api/users/slots/[slotId]/auction/route.ts:

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

export async function POST(
  req: NextRequest,
  { params }: { params: { slotId: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { auctionId, blockchainSlotId, teamId } = await req.json();
    if (!auctionId || !teamId) {
      return NextResponse.json(
        { error: "Missing auctionId or teamId" },
        { status: 400 }
      );
    }
    // Permission: must be at least an editor
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      teamId,
      TeamRole.editor
    );
    if (!hasPermission) {
      return NextResponse.json(
        { error: "No access to this team" },
        { status: 403 }
      );
    }
    // Check if slot exists and belongs to the team
    const existingSlot = await prismaDb.slots.findUnique({
      where: {
        id: params.slotId,
        teamId,
      },
    });
    if (!existingSlot) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
    }
    // Update the slot with auction data
    await prismaDb.slots.update({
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
