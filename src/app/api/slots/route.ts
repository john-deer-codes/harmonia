// app/api/slots/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";

export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get the user's slot settings from the database
    const slots = await prismaDb.user_slots.findMany({
      where: { userId: userData.userId },
    });

    // Get the user's tag settings
    const tags = await prismaDb.user_tags.findMany({
      where: { userId: userData.userId },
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
      : { timezone: "", naturalPosting: false };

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

export async function POST(req: NextRequest) {
  try {
    const userData = await getUserData(req);
    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Parse the request body
    const { slots, tags, config } = await req.json();

    // Validate request data
    if (!Array.isArray(slots) || !Array.isArray(tags) || !config) {
      return NextResponse.json(
        { error: "Invalid request format" },
        { status: 400 }
      );
    }

    // Get current timestamp for createdAt/updatedAt fields
    const now = new Date().toISOString();

    // Create a transaction to ensure all operations succeed or fail together
    await prismaDb.$transaction(async (tx) => {
      // First, delete existing slots for this user
      await tx.user_slots.deleteMany({
        where: { userId: userData.userId },
      });

      // Then create new slots
      if (slots.length > 0) {
        await tx.user_slots.createMany({
          data: slots.map((slot: any) => ({
            ...slot,
            userId: userData.userId,
            createdAt: slot.createdAt || now,
            updatedAt: now,
          })),
        });
      }

      // Delete existing tags
      await tx.user_tags.deleteMany({
        where: { userId: userData.userId },
      });

      // Create new tags
      if (tags.length > 0) {
        await tx.user_tags.createMany({
          data: tags.map((tag: any) => ({
            ...tag,
            userId: userData.userId,
            createdAt: tag.createdAt || now,
            updatedAt: now,
          })),
        });
      }

      // Update user config
      await tx.user_tokens.update({
        where: { userId: userData.userId },
        data: {
          slotConfig: JSON.stringify(config),
        },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving slot data:", error);
    return NextResponse.json(
      { error: "Failed to save slot data" },
      { status: 500 }
    );
  }
}
