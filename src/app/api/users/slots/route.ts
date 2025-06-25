// app/api/slots/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

// GET - Fetch all slot data for the user
export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get the user's slots
    const slots = await prismaDb.user_slots.findMany({
      where: { userId: userData.userId },
      orderBy: [{ day: "asc" }, { startTime: "asc" }],
    });

    // Get the user's tags
    const tags = await prismaDb.user_tags.findMany({
      where: { userId: userData.userId },
      orderBy: { name: "asc" },
    });

    // Get user configuration
    const userConfig = await prismaDb.user_tokens.findUnique({
      where: { userId: userData.userId },
      select: {
        slotConfig: true,
      },
    });

    // Parse configuration or return defaults
    const config = userConfig?.slotConfig
      ? JSON.parse(userConfig.slotConfig)
      : { timezone: "America > New York", naturalPosting: false };

    return NextResponse.json({
      slots,
      tags,
      config,
    });
  } catch (error) {
    console.error("Error fetching slot data:", error);
    return NextResponse.json(
      { error: "Failed to fetch slot data" },
      { status: 500 }
    );
  }
}

// POST - Create a new slot
export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const slotData = await req.json();

    // Validate required fields
    if (!slotData.day || !slotData.startTime) {
      return NextResponse.json(
        { error: "Day and startTime are required" },
        { status: 400 }
      );
    }

    // Check for duplicate slot
    const existingSlot = await prismaDb.user_slots.findFirst({
      where: {
        userId: userData.userId,
        day: slotData.day,
        startTime: slotData.startTime,
        isRecurring: slotData.isRecurring !== false,
        specificDate: slotData.specificDate || null,
      },
    });

    if (existingSlot) {
      return NextResponse.json(
        { error: "A slot already exists for this time and day" },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();

    // Create new slot
    const newSlot = await prismaDb.user_slots.create({
      data: {
        id:
          slotData.id ||
          `slot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId: userData.userId,
        day: slotData.day,
        startTime: slotData.startTime,
        tag: slotData.tag || null,
        isRecurring: slotData.isRecurring !== false,
        specificDate: slotData.specificDate || null,
        status: slotData.status || "available",
        expectedEngagement: slotData.expectedEngagement || null,
        maxRevisions: slotData.maxRevisions || 3,
        createdAt: now,
        updatedAt: now,
      },
    });

    return NextResponse.json(newSlot);
  } catch (error) {
    console.error("Error creating slot:", error);
    return NextResponse.json(
      { error: "Failed to create slot" },
      { status: 500 }
    );
  }
}
