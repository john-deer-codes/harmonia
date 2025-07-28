// /app/api/cron/evergreen/fill-empty-slots/route.ts
import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import { prismaDb } from "@/lib/db/prisma_service";
import {
  SlotFillingService,
  FilledSlotResult,
} from "@/services/evergreen/slot-filling-service";

export async function POST(request: NextRequest) {
  try {
    // Authentication check
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    logToFile("Starting evergreen slot filling check");

    // Initialize the slot filling service
    const slotFillingService = new SlotFillingService(prismaDb);

    // Get optional parameters from request body
    const body = await request.json().catch(() => ({}));
    const lookAheadHours = body.lookAheadHours || 24;
    const dryRun = body.dryRun || false;

    // Get stats first to log what we're working with
    const stats = await slotFillingService.getSlotFillingStats(lookAheadHours);

    logToFile(
      `Found ${stats.totalEmptySlots} empty slots, ${stats.fillableSlots} fillable slots, ${stats.slotsNeedingEvergreen} needing evergreen content`
    );

    if (stats.slotsNeedingEvergreen === 0) {
      logToFile("No slots need evergreen content");
      return NextResponse.json({
        success: true,
        message: "No slots need evergreen content",
        stats,
        filledSlots: [],
      });
    }

    let filledSlots: FilledSlotResult[] = [];

    if (!dryRun) {
      // Actually fill the slots
      filledSlots = await slotFillingService.fillEmptySlots(lookAheadHours);

      logToFile(
        `Successfully filled ${filledSlots.length} slots with evergreen content`
      );

      // Log details of filled slots
      for (const result of filledSlots) {
        logToFile(
          `Filled slot ${result.slotId} with post ${result.selectedPostId}, scheduled for ${result.scheduledFor.toISOString()}`
        );
      }
    } else {
      logToFile("Dry run mode - no slots were actually filled");
    }

    return NextResponse.json({
      success: true,
      message: dryRun
        ? `Dry run completed - would fill ${stats.slotsNeedingEvergreen} slots`
        : `Filled ${filledSlots.length} slots with evergreen content`,
      stats,
      filledSlots: filledSlots.map((slot) => ({
        slotId: slot.slotId,
        selectedPostId: slot.selectedPostId,
        scheduledPostId: slot.scheduledPostId,
        scheduledFor: slot.scheduledFor.toISOString(),
      })),
      lookAheadHours,
      dryRun,
    });
  } catch (error) {
    logError(error, "Error in evergreen slot filling cron job");
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
