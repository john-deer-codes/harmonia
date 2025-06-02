// app/api/slots/bulk/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

// PUT - Bulk update slots
export async function PUT(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { slots } = await req.json();

    if (!Array.isArray(slots)) {
      return NextResponse.json(
        { error: "Slots must be an array" },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();

    // Use transaction for bulk operations
    const updatedSlots = await prismaDb.$transaction(async (tx) => {
      const results = [];

      for (const slot of slots) {
        // Verify slot belongs to user
        const existingSlot = await tx.user_slots.findFirst({
          where: {
            id: slot.id,
            userId: userData.userId,
          },
        });

        if (!existingSlot) {
          throw new Error(`Slot ${slot.id} not found or unauthorized`);
        }

        // Update the slot
        const updatedSlot = await tx.user_slots.update({
          where: { id: slot.id },
          data: {
            ...slot,
            userId: userData.userId, // Ensure userId is maintained
            updatedAt: now,
          },
        });

        results.push(updatedSlot);
      }

      return results;
    });

    return NextResponse.json(updatedSlots);
  } catch (error) {
    console.error("Error bulk updating slots:", error);
    return NextResponse.json(
      { error: "Failed to bulk update slots" },
      { status: 500 }
    );
  }
}

// DELETE - Bulk delete slots
export async function DELETE(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { slotIds } = await req.json();

    if (!Array.isArray(slotIds)) {
      return NextResponse.json(
        { error: "slotIds must be an array" },
        { status: 400 }
      );
    }

    // Use transaction for bulk operations
    await prismaDb.$transaction(async (tx) => {
      for (const slotId of slotIds) {
        // Check if slot exists and belongs to user
        const existingSlot = await tx.user_slots.findFirst({
          where: {
            id: slotId,
            userId: userData.userId,
          },
          include: {
            draft_tweets: true,
            draft_threads: true,
            scheduled_tweets: true,
            scheduled_threads: true,
            published_content: true,
            auctions: true,
            won_bids: true,
          },
        });

        if (!existingSlot) {
          throw new Error(`Slot ${slotId} not found or unauthorized`);
        }

        // Check if slot has related content
        const hasRelatedContent =
          existingSlot.draft_tweets.length > 0 ||
          existingSlot.draft_threads.length > 0 ||
          existingSlot.scheduled_tweets.length > 0 ||
          existingSlot.scheduled_threads.length > 0 ||
          existingSlot.published_content.length > 0 ||
          existingSlot.auctions.length > 0 ||
          existingSlot.won_bids.length > 0;

        if (hasRelatedContent) {
          throw new Error(
            `Cannot delete slot ${slotId} with associated content or auctions`
          );
        }

        // Delete the slot
        await tx.user_slots.delete({
          where: { id: slotId },
        });
      }
    });

    return NextResponse.json({ success: true, deletedCount: slotIds.length });
  } catch (error) {
    console.error("Error bulk deleting slots:", error);
    return NextResponse.json(
      { error: "Failed to bulk delete slots" },
      { status: 500 }
    );
  }
}
