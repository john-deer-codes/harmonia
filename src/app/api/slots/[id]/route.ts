// app/api/slots/[id]/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

// GET individual slot
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const slot = await prismaDb.user_slots.findUnique({
      where: {
        id: params.id,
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

// UPDATE individual slot
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const slotData = await req.json();
    const now = new Date().toISOString();

    // Check if slot exists and belongs to user
    const existingSlot = await prismaDb.user_slots.findUnique({
      where: {
        id: params.id,
        userId: userData.userId,
      },
    });

    if (!existingSlot) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
    }

    // Update the slot
    const updatedSlot = await prismaDb.user_slots.update({
      where: { id: params.id },
      data: {
        ...slotData,
        updatedAt: now,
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

// DELETE individual slot
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if slot exists and belongs to user
    const existingSlot = await prismaDb.user_slots.findUnique({
      where: {
        id: params.id,
        userId: userData.userId,
      },
      include: {
        draft_tweets: true,
        draft_threads: true,
        scheduled_tweets: true,
        scheduled_threads: true,
        published_content: true,
      },
    });

    if (!existingSlot) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
    }

    // Check if slot has associated content
    const hasAssociatedContent =
      existingSlot.draft_tweets.length > 0 ||
      existingSlot.draft_threads.length > 0 ||
      existingSlot.scheduled_tweets.length > 0 ||
      existingSlot.scheduled_threads.length > 0 ||
      existingSlot.published_content.length > 0;

    if (hasAssociatedContent) {
      return NextResponse.json(
        { error: "Cannot delete slot with associated content" },
        { status: 400 }
      );
    }

    // Delete the slot
    await prismaDb.user_slots.delete({
      where: { id: params.id },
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
