// app/api/users/slots/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";
import {
  getGoogleCalendarEventsNext30Days,
  createGoogleCalendarEvent,
} from "@/lib/auth/google";
import {
  Slot,
  slotToGoogleEvent,
  googleEventToSlot,
} from "@/utils/slotStorage";

// GET - Fetch all slot data for the team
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
        { error: "You do not have access to this team's slots." },
        { status: 403 }
      );
    }

    // Get the team's slots
    const slots = await prismaDb.slots.findMany({
      where: { teamId },
      include: {
        tag: true, // Include the full tag object
      },
      orderBy: [{ day: "asc" }, { startTime: "asc" }],
    });

    // Fetch Google Calendar events for the next 30 days and separate app vs user events
    let googleSlots: Slot[] = [];
    let userCalendarEvents: Slot[] = [];
    try {
      const calendarEvents = await getGoogleCalendarEventsNext30Days(
        user.user.id,
        "primary"
      );
      // Convert Google events to Slot objects
      const dbGoogleEventIds = new Set(
        slots.map((s) => s.googleEventId)
        // .filter(Boolean)
      );
      const convertedGoogleSlots = (calendarEvents.items || [])
        .filter((event: any) => event.id && !dbGoogleEventIds.has(event.id))
        .map((event: any) => {
          console.log("🔍 Google Calendar Event:", {
            id: event.id,
            summary: event.summary,
            hasRecurrence: !!event.recurrence,
            recurringEventId: event.recurringEventId,
            extendedProperties: event.extendedProperties,
          });
          return googleEventToSlot(event);
        });

      // Separate app slots from user calendar events
      googleSlots = convertedGoogleSlots.filter(
        (slot: Slot) => !slot.isUserCalendarEvent
      );
      userCalendarEvents = convertedGoogleSlots.filter(
        (slot: Slot) => slot.isUserCalendarEvent
      );
    } catch (calendarError) {
      console.error("Error fetching Google Calendar events:", calendarError);
    }

    // Only merge app-generated Google Calendar slots with DB slots
    const allSlots = [...slots, ...googleSlots];

    console.log("🔍 API Debug - Slot duplication check:", {
      dbSlots: slots.length,
      googleSlots: googleSlots.length,
      totalSlots: allSlots.length,
      uniqueIds: new Set(allSlots.map((s) => s.id)).size,
      duplicateIds: allSlots
        .map((s) => s.id)
        .filter((id, i, arr) => arr.indexOf(id) !== i),
    });

    // Deduplicate slots by ID (keep the first occurrence)
    const uniqueSlots = allSlots.filter(
      (slot, index, array) => array.findIndex((s) => s.id === slot.id) === index
    );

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

    // Parse configuration or return defaults
    const config = team?.slotConfig
      ? team.slotConfig
      : { timezone: "America > New York", naturalPosting: false };

    return NextResponse.json({
      slots: uniqueSlots,
      tags,
      config,
      userCalendarEvents, // Separate user calendar events for display purposes
    });
  } catch (error) {
    console.error("Error fetching team slot data:", error);
    return NextResponse.json(
      { error: "Failed to fetch team slot data" },
      { status: 500 }
    );
  }
}

// POST - Create a new slot for a team
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const slotData = await req.json();
    const teamId = slotData.teamId;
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
        { error: "You do not have permission to create slots for this team." },
        { status: 403 }
      );
    }

    // Validate required fields
    if (!slotData.day || !slotData.startTime) {
      return NextResponse.json(
        { error: "Day and startTime are required" },
        { status: 400 }
      );
    }

    // Check for duplicate slot
    const existingSlot = await prismaDb.slots.findFirst({
      where: {
        teamId,
        day: slotData.day,
        startTime: slotData.startTime,
        isRecurring: slotData.isRecurring !== false,
        specificDate: slotData.specificDate
          ? new Date(slotData.specificDate)
          : null,
      },
    });

    if (existingSlot) {
      return NextResponse.json(
        { error: "A slot already exists for this time and day in this team" },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();

    // Create new slot in DB (without googleEventId yet)
    const newSlot = await prismaDb.slots.create({
      data: {
        id:
          slotData.id ||
          `slot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        teamId,
        day: slotData.day,
        startTime: slotData.startTime,
        tagId: slotData.tag || slotData.tagId || null, // Handle both tag and tagId for compatibility
        isRecurring: slotData.isRecurring !== false,
        specificDate: slotData.specificDate
          ? new Date(slotData.specificDate)
          : null,
        status: slotData.status || "available",
        expectedEngagement: slotData.expectedEngagement || null,
        maxRevisions: slotData.maxRevisions || 3,
        slotBehavior: slotData.slotBehavior || "regular_only",
        evergreenPoolId: slotData.evergreenPoolId || null,
      },
    });

    // Create Google Calendar event and update slot
    let googleEventId: string | undefined = undefined;
    try {
      const calendarTimeZone = "UTC"; // You may want to use team or user timezone
      const slotForGoogle = {
        ...newSlot,
        specificDate: newSlot.specificDate
          ? newSlot.specificDate.toISOString()
          : undefined,
        createdAt: newSlot.createdAt?.toISOString() || undefined,
        updatedAt: newSlot.updatedAt?.toISOString() || undefined,
        tag: slotData.tag || slotData.tagId,
      } as Slot;
      const googleEvent = await createGoogleCalendarEvent(
        user.user.id,
        "primary",
        slotToGoogleEvent(slotForGoogle, calendarTimeZone)
      );
      googleEventId = googleEvent.id;
      // Update slot with googleEventId
      await prismaDb.slots.update({
        where: { id: newSlot.id },
        data: { googleEventId },
      });
    } catch (calendarError) {
      console.error("Error creating Google Calendar event:", calendarError);
      // Continue with slot creation even if Google Calendar sync fails
    }

    // Return slot with googleEventId if available
    const slotWithGoogleId = googleEventId
      ? { ...newSlot, googleEventId }
      : newSlot;
    return NextResponse.json(slotWithGoogleId);
  } catch (error) {
    console.error("Error creating team slot:", error);
    return NextResponse.json(
      { error: "Failed to create team slot" },
      { status: 500 }
    );
  }
}
