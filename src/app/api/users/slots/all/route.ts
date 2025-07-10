// app/api/users/slots/all/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

// GET - Fetch all slot data for a team
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const teamId = searchParams.get("teamId");
    if (!teamId) {
      return NextResponse.json({ error: "Missing teamId" }, { status: 400 });
    }
    // Permission: must be at least a viewer
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      teamId,
      TeamRole.viewer
    );
    if (!hasPermission) {
      return NextResponse.json(
        { error: "No access to this team" },
        { status: 403 }
      );
    }
    // Get the team's slots
    const slots = await prismaDb.slots.findMany({
      where: { teamId },
      orderBy: [{ day: "asc" }, { startTime: "asc" }],
    });
    // Get the team's tags
    const tags = await prismaDb.tags.findMany({
      where: { teamId },
      orderBy: { name: "asc" },
    });
    // Get team configuration
    const team = await prismaDb.teams.findUnique({
      where: { id: teamId },
      select: { slotConfig: true },
    });
    const config = team?.slotConfig || {
      timezone: "America > New York",
      naturalPosting: false,
    };
    return NextResponse.json({ slots, tags, config });
  } catch (error) {
    console.error("Error fetching slot data (all):", error);
    return NextResponse.json(
      { error: "Failed to fetch slot data" },
      { status: 500 }
    );
  }
}

// POST - Upsert all slots, tags, and config for a team
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { slots, tags, config, teamId } = await req.json();
    if (
      !teamId ||
      !Array.isArray(slots) ||
      !Array.isArray(tags) ||
      typeof config !== "object"
    ) {
      return NextResponse.json(
        { error: "Invalid payload: teamId, slots, tags, config required" },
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
    // Get current slot and tag IDs for the team
    const [existingSlots, existingTags] = await Promise.all([
      prismaDb.slots.findMany({
        where: { teamId },
        select: { id: true },
      }),
      prismaDb.tags.findMany({
        where: { teamId },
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
        const slotData = {
          day: slot.day,
          startTime: slot.startTime,
          isRecurring: slot.isRecurring !== false,
          tagId: slot.tag || slot.tagId || null, // Handle both tag and tagId
          specificDate: slot.specificDate ? new Date(slot.specificDate) : null,
          status: slot.status || "available",
          expectedEngagement: slot.expectedEngagement || null,
          maxRevisions: slot.maxRevisions || 3,
          slotBehavior: slot.slotBehavior || "regular_only",
          evergreenPoolId: slot.evergreenPoolId || null,
          teamId,
        };

        await tx.slots.upsert({
          where: { id: slot.id },
          update: {
            ...slotData,
            updatedAt: slot.updatedAt ? new Date(slot.updatedAt) : new Date(),
          },
          create: {
            ...slotData,
            id: slot.id,
            createdAt: slot.createdAt ? new Date(slot.createdAt) : new Date(),
            updatedAt: slot.updatedAt ? new Date(slot.updatedAt) : new Date(),
          },
        });
      }
      // Delete slots not in incoming data
      const slotsToDelete = Array.from(existingSlotIds).filter(
        (id) => !incomingSlotIds.has(id)
      );
      if (slotsToDelete.length > 0) {
        await tx.slots.deleteMany({
          where: { id: { in: slotsToDelete }, teamId },
        });
      }
      // Upsert tags
      for (const tag of tags) {
        await tx.tags.upsert({
          where: { id: tag.id },
          update: {
            ...tag,
            teamId,
            updatedAt: tag.updatedAt || new Date().toISOString(),
          },
          create: {
            ...tag,
            teamId,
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
        await tx.tags.deleteMany({
          where: { id: { in: tagsToDelete }, teamId },
        });
      }
      // Update config on the team
      await tx.teams.update({
        where: { id: teamId },
        data: { slotConfig: config },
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
