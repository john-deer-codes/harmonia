// app/api/users/slots/bulk/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole, Prisma, SlotStatus, SlotBehavior } from "@prisma/client";

interface BulkSlotUpdate {
  id: string;
  day?: string;
  startTime?: string;
  isRecurring?: boolean;
  tag?: string | null;
  tagId?: string | null;
  slotBehavior?: string;
  evergreenPoolId?: string | null;
  specificDate?: string | null;
  status?: string;
  expectedEngagement?: number | null;
  maxRevisions?: number;
  updatedAt?: string;
}

// PUT - Bulk update slots
export async function PUT(req: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { slots, teamId } = await req.json();
    if (!Array.isArray(slots) || !teamId) {
      return NextResponse.json(
        { error: "Slots must be an array and teamId is required" },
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
        { error: "You do not have permission to update slots for this team." },
        { status: 403 }
      );
    }

    const now = new Date().toISOString();

    // Use transaction for bulk operations
    const updatedSlots = await prismaDb.$transaction(async (tx) => {
      const results = [];

      // Group recurring slots by startTime for tag updates
      const recurringSlotsByTime = new Map<string, BulkSlotUpdate[]>();
      const nonRecurringSlots: BulkSlotUpdate[] = [];

      // First pass: organize slots by type and time
      for (const slot of slots as BulkSlotUpdate[]) {
        const existingSlot = await tx.slots.findFirst({
          where: { id: slot.id, teamId },
        });

        if (!existingSlot) {
          throw new Error(
            `Slot ${slot.id} not found in this team or unauthorized`
          );
        }

        // If this is a tag update for a recurring slot, group it
        if (
          existingSlot.isRecurring &&
          (slot.tag !== undefined || slot.tagId !== undefined)
        ) {
          const time = existingSlot.startTime;
          if (!recurringSlotsByTime.has(time)) {
            recurringSlotsByTime.set(time, []);
          }
          recurringSlotsByTime.get(time)?.push(slot);
        } else {
          nonRecurringSlots.push(slot);
        }
      }

      // Handle recurring slot tag updates
      for (const [time, timeSlots] of recurringSlotsByTime.entries()) {
        if (timeSlots.length > 0) {
          // Get the tag from the first slot in the group
          const tagToApply = timeSlots[0].tag || timeSlots[0].tagId || null;

          // Find all recurring slots at this time
          const slotsAtTime = await tx.slots.findMany({
            where: {
              teamId,
              startTime: time,
              isRecurring: true,
            },
          });

          // Update all slots at this time with the new tag
          for (const slotAtTime of slotsAtTime) {
            const updatedSlot = await tx.slots.update({
              where: { id: slotAtTime.id },
              data: {
                tagId: tagToApply,
                updatedAt: now,
              },
            });
            results.push(updatedSlot);
          }
        }
      }

      // Handle non-recurring slots and other updates normally
      for (const slot of nonRecurringSlots) {
        const updateData: Prisma.slotsUpdateInput = {
          updatedAt: now,
        };

        if (slot.day !== undefined) updateData.day = slot.day;
        if (slot.startTime !== undefined) updateData.startTime = slot.startTime;
        if (slot.isRecurring !== undefined)
          updateData.isRecurring = slot.isRecurring;
        if (slot.status !== undefined)
          updateData.status = slot.status as SlotStatus;
        if (slot.expectedEngagement !== undefined)
          updateData.expectedEngagement = slot.expectedEngagement;
        if (slot.maxRevisions !== undefined)
          updateData.maxRevisions = slot.maxRevisions;
        if (slot.tag !== undefined || slot.tagId !== undefined) {
          const tagId = slot.tag || slot.tagId;
          if (tagId) {
            updateData.tag = { connect: { id: tagId } };
          } else {
            updateData.tag = { disconnect: true };
          }
        }
        if (slot.slotBehavior !== undefined)
          updateData.slotBehavior = slot.slotBehavior as SlotBehavior;
        if (slot.evergreenPoolId !== undefined) {
          if (slot.evergreenPoolId) {
            updateData.evergreenPool = {
              connect: { id: slot.evergreenPoolId },
            };
          } else {
            updateData.evergreenPool = { disconnect: true };
          }
        }
        if (slot.specificDate !== undefined) {
          updateData.specificDate = slot.specificDate
            ? new Date(slot.specificDate)
            : null;
        }

        const updatedSlot = await tx.slots.update({
          where: { id: slot.id },
          data: updateData,
        });
        results.push(updatedSlot);
      }

      return results;
    });

    return NextResponse.json(updatedSlots);
  } catch (error) {
    console.error("Error bulk updating slots:", error);
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: "Failed to bulk update slots" },
      { status: 500 }
    );
  }
}

// DELETE - Bulk delete slots
export async function DELETE(req: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { slotIds, teamId } = await req.json();
    if (!Array.isArray(slotIds) || !teamId) {
      return NextResponse.json(
        { error: "slotIds must be an array and teamId is required" },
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
        { error: "You do not have permission to delete slots for this team." },
        { status: 403 }
      );
    }

    // Use transaction for bulk operations
    await prismaDb.$transaction(async (tx) => {
      for (const slotId of slotIds) {
        // Check if slot exists and belongs to team
        const existingSlot = await tx.slots.findFirst({
          where: {
            id: slotId,
            teamId,
          },
          include: {
            drafts: true,

            auctions: true,
            won_auction_bids: true,
            shared_drafts: true,
          },
        });

        if (!existingSlot) {
          throw new Error(
            `Slot ${slotId} not found in this team or unauthorized`
          );
        }

        // Check if slot has related content
        const hasRelatedContent =
          existingSlot.drafts.length > 0 ||
          existingSlot.auctions.length > 0 ||
          existingSlot.won_auction_bids.length > 0 ||
          existingSlot.shared_drafts.length > 0;

        if (hasRelatedContent) {
          throw new Error(
            `Cannot delete slot ${slotId} with associated content or auctions`
          );
        }

        // Delete the slot
        await tx.slots.delete({
          where: { id: slotId },
        });
      }
    });

    return NextResponse.json({ success: true, deletedCount: slotIds.length });
  } catch (error) {
    console.error("Error bulk deleting slots:", error);
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: "Failed to bulk delete slots" },
      { status: 500 }
    );
  }
}
