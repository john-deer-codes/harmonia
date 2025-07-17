// app/api/users/slots/[slotId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";
import { slotToGoogleEvent } from "@/utils/slotStorage";
import {
  createGoogleCalendarEvent,
  refreshGoogleToken,
  updateGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
} from "@/lib/auth/google";

// GET - Fetch a specific slot
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slotId: string }> }
): Promise<NextResponse> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const slotId = (await params).slotId;
    const slot = await prismaDb.slots.findUnique({
      where: { id: slotId },
    });
    if (!slot) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
    }
    // Permission: must be at least a viewer
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      slot.teamId,
      TeamRole.viewer
    );
    if (!hasPermission) {
      return NextResponse.json(
        { error: "You do not have access to this team's slot." },
        { status: 403 }
      );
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
  { params }: { params: Promise<{ slotId: string }> }
): Promise<NextResponse> {
  try {
    const user = await getCurrentUser();
    const slotId = (await params).slotId;
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const updateData = await req.json();
    const slot = await prismaDb.slots.findUnique({
      where: { id: slotId },
    });
    if (!slot) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
    }
    // Permission: must be at least an editor
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      slot.teamId,
      TeamRole.editor
    );
    if (!hasPermission) {
      return NextResponse.json(
        { error: "You do not have permission to update this team's slot." },
        { status: 403 }
      );
    }
    // If updating time/day, check for conflicts in the same team
    if (
      updateData.day ||
      updateData.startTime ||
      updateData.specificDate !== undefined
    ) {
      const conflictSlot = await prismaDb.slots.findFirst({
        where: {
          teamId: slot.teamId,
          day: updateData.day || slot.day,
          startTime: updateData.startTime || slot.startTime,
          isRecurring:
            updateData.isRecurring !== undefined
              ? updateData.isRecurring
              : slot.isRecurring,
          specificDate:
            updateData.specificDate !== undefined
              ? updateData.specificDate
                ? new Date(updateData.specificDate)
                : null
              : slot.specificDate,
          id: { not: slotId },
        },
      });
      if (conflictSlot) {
        return NextResponse.json(
          { error: "A slot already exists for this time and day in this team" },
          { status: 409 }
        );
      }
    }
    // Prepare update data with proper field mapping
    const updateFields: any = {};

    if (updateData.day !== undefined) updateFields.day = updateData.day;
    if (updateData.startTime !== undefined)
      updateFields.startTime = updateData.startTime;
    if (updateData.isRecurring !== undefined)
      updateFields.isRecurring = updateData.isRecurring;
    if (updateData.status !== undefined)
      updateFields.status = updateData.status;
    if (updateData.expectedEngagement !== undefined)
      updateFields.expectedEngagement = updateData.expectedEngagement;
    if (updateData.maxRevisions !== undefined)
      updateFields.maxRevisions = updateData.maxRevisions;

    // Handle tag field mapping
    if (updateData.tag !== undefined) {
      updateFields.tagId = updateData.tag || null;
    }

    // Handle evergreen fields
    if (updateData.slotBehavior !== undefined)
      updateFields.slotBehavior = updateData.slotBehavior;
    if (updateData.evergreenPoolId !== undefined)
      updateFields.evergreenPoolId = updateData.evergreenPoolId || null;

    // Handle date fields
    if (updateData.specificDate !== undefined) {
      updateFields.specificDate = updateData.specificDate
        ? new Date(updateData.specificDate)
        : null;
    }

    updateFields.updatedAt = updateData.updatedAt
      ? new Date(updateData.updatedAt)
      : new Date();

    // Google Calendar sync logic
    let googleEventId = slot.googleEventId;
    if (user.tokens?.accessToken) {
      try {
        const calendarTimeZone = "UTC";
        const slotForGoogle = {
          ...slot,
          ...updateFields,
          tag: updateData.tag || slot.tagId,
          googleEventId: slot.googleEventId,
        };
        if (slot.googleEventId) {
          // Update the existing Google Calendar event
          await updateGoogleCalendarEvent(
            user.tokens.accessToken,
            "primary",
            slot.googleEventId,
            slotToGoogleEvent(slotForGoogle, calendarTimeZone)
          );
        } else {
          // Create a new Google event and store the ID
          const googleEvent = await createGoogleCalendarEvent(
            user.tokens.accessToken,
            "primary",
            slotToGoogleEvent(slotForGoogle, calendarTimeZone)
          );
          googleEventId = googleEvent.id;
          updateFields.googleEventId = googleEventId;
        }
      } catch (calendarError) {
        console.error("Error syncing Google Calendar event:", calendarError);
      }
    }

    // Update the slot
    const updatedSlot = await prismaDb.slots.update({
      where: { id: slotId },
      data: updateFields,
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
  { params }: { params: Promise<{ slotId: string }> }
): Promise<NextResponse> {
  try {
    const user = await getCurrentUser();
    const slotId = (await params).slotId;
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const slot = await prismaDb.slots.findUnique({
      where: { id: slotId },
      include: {
        drafts: true,
        auctions: true,
        won_auction_bids: true,
        shared_drafts: true,
      },
    });
    if (!slot) {
      return NextResponse.json({ error: "Slot not found" }, { status: 404 });
    }
    // Permission: must be at least an editor
    const hasPermission = await SocialAccountTeamService.userHasTeamPermission(
      user.user.id,
      slot.teamId,
      TeamRole.editor
    );
    if (!hasPermission) {
      return NextResponse.json(
        { error: "You do not have permission to delete this team's slot." },
        { status: 403 }
      );
    }

    // Check if slot has related content
    const hasRelatedContent =
      slot.drafts.length > 0 ||
      slot.auctions.length > 0 ||
      slot.won_auction_bids.length > 0 ||
      slot.shared_drafts.length > 0;
    if (hasRelatedContent) {
      return NextResponse.json(
        { error: "Cannot delete slot with associated content or auctions" },
        { status: 409 }
      );
    }
    // Google Calendar event deletion
    if (user.tokens?.accessToken && slot.googleEventId) {
      try {
        await deleteGoogleCalendarEvent(
          user.tokens.accessToken,
          "primary",
          slot.googleEventId
        );
      } catch (calendarError) {
        console.error("Error deleting Google Calendar event:", calendarError);
      }
    }
    // Delete the slot
    await prismaDb.slots.delete({
      where: { id: slotId },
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
