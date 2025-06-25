// app/api/users/slots/auction-eligible/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

// GET - Get slots eligible for auction for a team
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
    // Get only slots that are eligible for auction (available, non-recurring, future date)
    const availableSlots = await prismaDb.slots.findMany({
      where: {
        teamId,
        isRecurring: false,
        status: "available",
        specificDate: {
          gte: new Date().toISOString().split("T")[0],
        },
      },
      orderBy: { specificDate: "asc" },
    });
    return NextResponse.json({ slots: availableSlots });
  } catch (error) {
    console.error("Error fetching auction-eligible slots:", error);
    return NextResponse.json(
      { error: "Failed to fetch auction-eligible slots" },
      { status: 500 }
    );
  }
}

// POST endpoint to create a new slot for a team
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const slotData = await req.json();
    const { teamId } = slotData;
    if (!teamId) {
      return NextResponse.json({ error: "Missing teamId" }, { status: 400 });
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
    // Validate required fields
    if (!slotData.date || !slotData.time) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }
    // Create the slot
    const slot = await prismaDb.slots.create({
      data: {
        teamId,
        specificDate: slotData.date,
        startTime: slotData.time,
        isRecurring: slotData.isRecurring || false,
        tag: slotData.tag,
        expectedEngagement: slotData.expectedEngagement,
        maxRevisions: slotData.maxRevisions,
        day: slotData.day,
        status: "available",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    return NextResponse.json({ success: true, slotId: slot.id });
  } catch (error) {
    console.error("Error creating slot:", error);
    return NextResponse.json(
      { error: "Failed to create slot" },
      { status: 500 }
    );
  }
}
