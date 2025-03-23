// app/api/slots/auction-eligible/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { SlotService } from "@/services/slotService";

export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get only slots that are eligible for auction (available, non-recurring)
    const availableSlots = await SlotService.getAvailableSlotsForAuction(
      userData.userId
    );

    return NextResponse.json({ slots: availableSlots });
  } catch (error) {
    console.error("Error fetching auction-eligible slots:", error);
    return NextResponse.json(
      { error: "Failed to fetch auction-eligible slots" },
      { status: 500 }
    );
  }
}

// POST endpoint to create a new slot
export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const slotData = await req.json();

    // Validate required fields
    if (!slotData.date || !slotData.time) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Create the slot
    const slotId = await SlotService.createSlot(userData.userId, {
      date: slotData.date,
      time: slotData.time,
      isRecurring: slotData.isRecurring || false,
      tag: slotData.tag,
      expectedEngagement: slotData.expectedEngagement,
      maxRevisions: slotData.maxRevisions,
      day: slotData.day,
    });

    return NextResponse.json({ success: true, slotId });
  } catch (error) {
    console.error("Error creating slot:", error);
    return NextResponse.json(
      { error: "Failed to create slot" },
      { status: 500 }
    );
  }
}
