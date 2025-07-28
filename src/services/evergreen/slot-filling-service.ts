import { PrismaClient, SlotBehavior, SlotStatus } from "@prisma/client";
import {
  EvergreenSelectionService,
  EvergreenSelectionResult,
} from "./evergreen-selection-service";

export interface SlotForFilling {
  id: string;
  teamId: string;
  day: string;
  startTime: string;
  isRecurring: boolean;
  specificDate?: Date | null;
  slotBehavior: SlotBehavior;
  evergreenPoolId?: string | null;
  // Need social account info for creating scheduled posts
  socialAccount?: {
    id: string;
    provider: string;
  };
}

export interface FilledSlotResult {
  slotId: string;
  selectedPostId: string;
  scheduledPostId: string;
  scheduledFor: Date;
}

export class SlotFillingService {
  private prisma: PrismaClient;
  private evergreenSelectionService: EvergreenSelectionService;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
    this.evergreenSelectionService = new EvergreenSelectionService(
      prismaClient
    );
  }

  /**
   * Find and fill empty slots that are eligible for evergreen content
   * This is the main method called by the cron job
   */
  async fillEmptySlots(
    lookAheadHours: number = 24
  ): Promise<FilledSlotResult[]> {
    // Find empty slots within the look-ahead window
    const emptySlots = await this.findEmptySlots(lookAheadHours);

    if (emptySlots.length === 0) {
      return [];
    }

    const results: FilledSlotResult[] = [];

    for (const slot of emptySlots) {
      try {
        const result = await this.fillSlot(slot);
        if (result) {
          results.push(result);
        }
      } catch (error) {
        console.error(`Error filling slot ${slot.id}:`, error);
        // Continue with other slots even if one fails
      }
    }

    return results;
  }

  /**
   * Find empty slots that need to be filled with evergreen content
   */
  private async findEmptySlots(
    lookAheadHours: number
  ): Promise<SlotForFilling[]> {
    const now = new Date();
    const lookAheadTime = new Date(
      now.getTime() + lookAheadHours * 60 * 60 * 1000
    );

    // Build conditions for slots that should be scheduled soon
    const timeConditions = [];

    // For recurring slots, check if today/tomorrow matches the day
    const today = now.toLocaleDateString("en-US", { weekday: "long" });
    const tomorrow = new Date(
      now.getTime() + 24 * 60 * 60 * 1000
    ).toLocaleDateString("en-US", { weekday: "long" });

    timeConditions.push({
      isRecurring: true,
      day: { in: [today, tomorrow] },
    });

    // For one-off slots, check specific dates
    timeConditions.push({
      isRecurring: false,
      specificDate: {
        gte: now,
        lte: lookAheadTime,
      },
    });

    const slots = await this.prisma.slots.findMany({
      where: {
        AND: [
          {
            OR: timeConditions,
          },
          {
            status: SlotStatus.available, // Only available slots
          },
          {
            OR: [
              { slotBehavior: SlotBehavior.evergreen_only },
              { slotBehavior: SlotBehavior.regular_or_evergreen },
            ],
          },
        ],
      },
    });

    // Filter out slots that already have content scheduled and get social accounts
    const slotsToFill: SlotForFilling[] = [];

    for (const slot of slots) {
      // Calculate the exact scheduled time for this slot
      let scheduledTime: Date;

      if (slot.isRecurring) {
        // For recurring slots, find the next occurrence
        scheduledTime = this.getNextRecurringSlotTime(
          slot.day,
          slot.startTime,
          now,
          lookAheadTime
        );
      } else if (slot.specificDate) {
        // For one-off slots, use the specific date + time
        const [hours, minutes] = slot.startTime.split(":").map(Number);
        scheduledTime = new Date(slot.specificDate);
        scheduledTime.setHours(hours, minutes, 0, 0);
      } else {
        continue; // Skip invalid slots
      }

      // // Check if there's already content scheduled for this time
      // const existingScheduledPost = await this.prisma.scheduled_posts.findFirst(
      //   {
      //     where: {
      //       slotId: slot.id,
      //       scheduledFor: scheduledTime,
      //     },
      //   }
      // );

      // // Check if there's already a draft assigned to this slot
      // const existingDraft = await this.prisma.drafts.findFirst({
      //   where: {
      //     slotId: slot.id,
      //     status: { in: ["draft", "approved", "scheduled"] },
      //   },
      // });

      // Skip if already has content
      // if (existingScheduledPost || existingDraft) {
      //   continue;
      // }

      // Get social account for this slot/team
      let primarySocialAccount = null;

      // First try to get social account directly assigned to the slot
      if (slot.social_accountsId) {
        primarySocialAccount = await this.prisma.social_accounts.findUnique({
          where: { id: slot.social_accountsId },
        });
      }

      // If no direct social account, get one from the team
      if (!primarySocialAccount) {
        const teamMember = await this.prisma.team_members.findFirst({
          where: { teamId: slot.teamId },
          include: { socialAccount: true },
          orderBy: { joinedAt: "asc" },
        });
        primarySocialAccount = teamMember?.socialAccount;
      }

      if (primarySocialAccount) {
        slotsToFill.push({
          id: slot.id,
          teamId: slot.teamId,
          day: slot.day,
          startTime: slot.startTime,
          isRecurring: slot.isRecurring,
          specificDate: slot.specificDate,
          slotBehavior: slot.slotBehavior,
          evergreenPoolId: slot.evergreenPoolId,
          socialAccount: {
            id: primarySocialAccount.id,
            provider: primarySocialAccount.provider,
          },
        });
      }
    }

    return slotsToFill;
  }

  /**
   * Fill a single slot with an evergreen post
   */
  private async fillSlot(
    slot: SlotForFilling
  ): Promise<FilledSlotResult | null> {
    if (!slot.socialAccount) {
      console.error(`No social account found for slot ${slot.id}`);
      return null;
    }

    // Select an evergreen post based on slot behavior
    let selectionResult: EvergreenSelectionResult | null = null;

    if (
      slot.slotBehavior === SlotBehavior.evergreen_only &&
      slot.evergreenPoolId
    ) {
      // Use specific pool
      selectionResult = await this.evergreenSelectionService.selectPost(
        slot.evergreenPoolId
      );
    } else if (slot.slotBehavior === SlotBehavior.regular_or_evergreen) {
      if (slot.evergreenPoolId) {
        // Try specific pool first
        selectionResult = await this.evergreenSelectionService.selectPost(
          slot.evergreenPoolId
        );
      } else {
        // Fallback to any pool
        selectionResult =
          await this.evergreenSelectionService.selectFromAnyPool(slot.teamId);
      }
    }

    if (!selectionResult) {
      console.log(`No evergreen post available for slot ${slot.id}`);
      return null;
    }

    // Calculate scheduled time
    const now = new Date();
    let scheduledTime: Date;

    if (slot.isRecurring) {
      const lookAheadTime = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      scheduledTime = this.getNextRecurringSlotTime(
        slot.day,
        slot.startTime,
        now,
        lookAheadTime
      );
    } else if (slot.specificDate) {
      const [hours, minutes] = slot.startTime.split(":").map(Number);
      scheduledTime = new Date(slot.specificDate);
      scheduledTime.setHours(hours, minutes, 0, 0);
    } else {
      console.error(`Invalid slot configuration for slot ${slot.id}`);
      return null;
    }

    try {
      // // Create the scheduled post and update tracking in a transaction
      // const result = await this.prisma.$transaction(async (tx) => {
      //   // Create scheduled post
      //   const scheduledPost = await tx.scheduled_posts.create({
      //     data: {
      //       socialAccountId: slot.socialAccount!.id,
      //       draftId: selectionResult!.selectedPost.draftId,
      //       slotId: slot.id,
      //       scheduledFor: scheduledTime,
      //       status: "scheduled",
      //     },
      //   });

      //   // Update pool and post tracking
      //   await this.evergreenSelectionService.commitSelection(
      //     selectionResult!.selectedPost.poolId,
      //     selectionResult!.selectedPost.id,
      //     selectionResult!.updatedPool,
      //     selectionResult!.updatedPost,
      //     tx // Pass the transaction
      //   );

      //   return scheduledPost;
      // });

      return {
        slotId: slot.id,
        selectedPostId: selectionResult.selectedPost.id,
        // scheduledPostId: result.id,
        scheduledPostId: "",
        scheduledFor: scheduledTime,
      };
    } catch (error) {
      console.error(
        `Error creating scheduled post for slot ${slot.id}:`,
        error
      );
      return null;
    }
  }

  /**
   * Calculate the next occurrence of a recurring slot
   */
  private getNextRecurringSlotTime(
    dayOfWeek: string,
    timeString: string,
    fromTime: Date,
    beforeTime: Date
  ): Date {
    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    const targetDayIndex = days.indexOf(dayOfWeek);

    if (targetDayIndex === -1) {
      throw new Error(`Invalid day of week: ${dayOfWeek}`);
    }

    const [hours, minutes] = timeString.split(":").map(Number);

    // Start from today
    const candidate = new Date(fromTime);
    candidate.setHours(hours, minutes, 0, 0);

    // If the time today has already passed, start from tomorrow
    if (candidate <= fromTime) {
      candidate.setDate(candidate.getDate() + 1);
    }

    // Find the next occurrence of the target day
    while (candidate.getDay() !== targetDayIndex || candidate > beforeTime) {
      candidate.setDate(candidate.getDate() + 1);

      // Safety check to prevent infinite loop
      if (candidate.getTime() - fromTime.getTime() > 7 * 24 * 60 * 60 * 1000) {
        break;
      }
    }

    return candidate;
  }

  /**
   * Get stats about the slot filling operation
   */
  async getSlotFillingStats(hours: number = 24): Promise<{
    totalEmptySlots: number;
    fillableSlots: number;
    slotsNeedingEvergreen: number;
  }> {
    const emptySlots = await this.findEmptySlots(hours);

    const slotsNeedingEvergreen = emptySlots.filter(
      (slot) =>
        slot.slotBehavior === SlotBehavior.evergreen_only ||
        slot.slotBehavior === SlotBehavior.regular_or_evergreen
    );

    return {
      totalEmptySlots: emptySlots.length,
      fillableSlots: emptySlots.filter((slot) => slot.socialAccount).length,
      slotsNeedingEvergreen: slotsNeedingEvergreen.length,
    };
  }
}
