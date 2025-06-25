import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

// GET - Fetch all slot data for the user (same as /api/slots GET)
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
    console.error("Error fetching slot data (all):", error);
    return NextResponse.json(
      { error: "Failed to fetch slot data" },
      { status: 500 }
    );
  }
}

// POST - Upsert all slots, tags, and config for the user (safe, no mass delete)
export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { slots, tags, config } = await req.json();
    if (
      !Array.isArray(slots) ||
      !Array.isArray(tags) ||
      typeof config !== "object"
    ) {
      return NextResponse.json(
        { error: "Invalid payload: slots, tags, config required" },
        { status: 400 }
      );
    }

    // Get current slot and tag IDs for the user
    const [existingSlots, existingTags] = await Promise.all([
      prismaDb.user_slots.findMany({
        where: { userId: userData.userId },
        select: { id: true },
      }),
      prismaDb.user_tags.findMany({
        where: { userId: userData.userId },
        select: { id: true },
      }),
    ]);
    const existingSlotIds = new Set(existingSlots.map((s) => s.id));
    const existingTagIds = new Set(existingTags.map((t) => t.id));
    const incomingSlotIds = new Set(slots.map((s: any) => s.id));
    const incomingTagIds = new Set(tags.map((t: any) => t.id));

    // Transaction: upsert slots/tags, delete removed, update config
    await prismaDb.$transaction(async (tx) => {
      // Upsert slots
      for (const slot of slots) {
        await tx.user_slots.upsert({
          where: { id: slot.id },
          update: {
            ...slot,
            userId: userData.userId,
            tag: slot.tag || null,
            specificDate: slot.specificDate || null,
            updatedAt: slot.updatedAt || new Date().toISOString(),
          },
          create: {
            ...slot,
            userId: userData.userId,
            tag: slot.tag || null,
            specificDate: slot.specificDate || null,
            createdAt: slot.createdAt || new Date().toISOString(),
            updatedAt: slot.updatedAt || new Date().toISOString(),
          },
        });
      }
      // Delete slots not in incoming data
      const slotsToDelete = Array.from(existingSlotIds).filter(
        (id) => !incomingSlotIds.has(id)
      );
      if (slotsToDelete.length > 0) {
        await tx.user_slots.deleteMany({
          where: { id: { in: slotsToDelete }, userId: userData.userId },
        });
      }

      // Upsert tags
      for (const tag of tags) {
        await tx.user_tags.upsert({
          where: { id: tag.id },
          update: {
            ...tag,
            userId: userData.userId,
            updatedAt: tag.updatedAt || new Date().toISOString(),
          },
          create: {
            ...tag,
            userId: userData.userId,
            createdAt: tag.createdAt || new Date().toISOString(),
            updatedAt: tag.updatedAt || new Date().toISOString(),
          },
        });
      }
      // Delete tags not in incoming data
      const tagsToDelete = Array.from(existingTagIds).filter(
        (id) => !incomingTagIds.has(id)
      );
      if (tagsToDelete.length > 0) {
        await tx.user_tags.deleteMany({
          where: { id: { in: tagsToDelete }, userId: userData.userId },
        });
      }

      // Update config
      await tx.user_tokens.update({
        where: { userId: userData.userId },
        data: {
          slotConfig: JSON.stringify(config),
        },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving all slot data (safe upsert):", error);
    return NextResponse.json(
      { error: "Failed to save all slot data" },
      { status: 500 }
    );
  }
}
