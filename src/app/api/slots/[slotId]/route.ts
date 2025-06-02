// app/api/slots/[slotId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

// GET - Fetch a specific slot
export async function GET(
  req: NextRequest,
  { params }: { params: { slotId: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const slot = await prismaDb.user_slots.findFirst({
      where: {
        id: params.slotId,
        userId: userData.userId,
      },
    });

    if (!slot) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
    }

    return NextResponse.json(slot);
  } catch (error) {
    console.error("Error fetching slot:", error);
    return NextResponse.json(
      { error: "Failed to fetch slot" },
      { status: 500 }
    );
  }
}

// PUT - Update a specific slot
export async function PUT(
  req: NextRequest,
  { params }: { params: { slotId: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const updateData = await req.json();

    // Check if slot exists and belongs to user
    const existingSlot = await prismaDb.user_slots.findFirst({
      where: {
        id: params.slotId,
        userId: userData.userId,
      },
    });

    if (!existingSlot) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
    }

    // If updating time/day, check for conflicts
    if (
      updateData.day ||
      updateData.startTime ||
      updateData.specificDate !== undefined
    ) {
      const conflictSlot = await prismaDb.user_slots.findFirst({
        where: {
          userId: userData.userId,
          day: updateData.day || existingSlot.day,
          startTime: updateData.startTime || existingSlot.startTime,
          isRecurring:
            updateData.isRecurring !== undefined
              ? updateData.isRecurring
              : existingSlot.isRecurring,
          specificDate:
            updateData.specificDate !== undefined
              ? updateData.specificDate
              : existingSlot.specificDate,
          id: { not: params.slotId },
        },
      });

      if (conflictSlot) {
        return NextResponse.json(
          { error: "A slot already exists for this time and day" },
          { status: 409 }
        );
      }
    }

    // Update the slot
    const updatedSlot = await prismaDb.user_slots.update({
      where: { id: params.slotId },
      data: {
        ...updateData,
        // Handle tag field specifically - convert empty string to null
        tag:
          updateData.tag === "" || updateData.tag === undefined
            ? null
            : updateData.tag,
        updatedAt: new Date().toISOString(),
      },
    });

    return NextResponse.json(updatedSlot);
  } catch (error) {
    console.error("Error updating slot:", error);
    return NextResponse.json(
      { error: "Failed to update slot" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a specific slot
export async function DELETE(
  req: NextRequest,
  { params }: { params: { slotId: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if slot exists and belongs to user
    const existingSlot = await prismaDb.user_slots.findFirst({
      where: {
        id: params.slotId,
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
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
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
      return NextResponse.json(
        { error: "Cannot delete slot with associated content or auctions" },
        { status: 409 }
      );
    }

    // Delete the slot
    await prismaDb.user_slots.delete({
      where: { id: params.slotId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting slot:", error);
    return NextResponse.json(
      { error: "Failed to delete slot" },
      { status: 500 }
    );
  }
}
