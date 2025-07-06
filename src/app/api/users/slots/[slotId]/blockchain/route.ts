// /app/api/users/slots/[slotId]/blockchain/route.ts:

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slotId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { blockchainSlotId, teamId } = await req.json();
    if (!blockchainSlotId || !teamId) {
      return NextResponse.json(
        { error: "Missing blockchainSlotId or teamId" },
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

    const slotId = (await params).slotId;
    // Check if slot exists and belongs to the team
    const existingSlot = await prismaDb.slots.findUnique({
      where: {
        id: slotId,
        teamId,
      },
    });
    if (!existingSlot) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
    }
    // Update the slot with the blockchain ID
    await prismaDb.slots.update({
      where: { id: slotId },
      data: {
        blockchainSlotId,
        updatedAt: new Date().toISOString(),
      },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating slot with blockchain ID:", error);
    return NextResponse.json(
      { error: "Failed to update slot" },
      { status: 500 }
    );
  }
}
