// src/services/slotService.ts
import { prismaDb } from "@/lib/db/prisma_service";
import { v4 as uuidv4 } from "uuid";
import { PublicKey } from "@solana/web3.js";
import { findContentSlotPDA } from "@/services/helm";
import { BN } from "@coral-xyz/anchor";

export interface SlotWithMeta {
  id: string;
  date: string;
  time: string;
  expectedEngagement: number;
  maxRevisions: number;
  publicKey?: PublicKey;
  blockchainSlotId?: string;
  tag?: string;
}

export class SlotService {
  /**
   * Fetch available slots for a user that can be auctioned
   * Only returns non-recurring slots with "available" status
   */
  static async getAvailableSlotsForAuction(
    userId: string
  ): Promise<SlotWithMeta[]> {
    try {
      const availableSlots = await prismaDb.user_slots.findMany({
        where: {
          userId,
          isRecurring: false,
          status: "available",
          // Only get future slots
          specificDate: {
            gte: new Date().toISOString().split("T")[0],
          },
        },
        orderBy: {
          specificDate: "asc",
        },
        include: {
          // Include tag data if needed
        },
      });

      // Transform to the expected format
      return availableSlots.map((slot) => ({
        id: slot.id,
        date: slot.specificDate ?? "",
        time: slot.startTime,
        expectedEngagement: slot.expectedEngagement ?? 4.5,
        maxRevisions: slot.maxRevisions,
        blockchainSlotId: slot.blockchainSlotId ?? undefined,
        tag: slot.tag ?? undefined,
      }));
    } catch (error) {
      console.error("Error fetching available slots:", error);
      throw error;
    }
  }

  /**
   * Create a new slot in the database
   */
  static async createSlot(
    userId: string,
    slotData: {
      date: string;
      time: string;
      isRecurring: boolean;
      tag?: string;
      expectedEngagement?: number;
      maxRevisions?: number;
      day?: string;
    }
  ): Promise<string> {
    try {
      const now = new Date().toISOString();

      // For non-recurring slots, calculate day of week
      let day = slotData.day;
      if (!slotData.isRecurring && slotData.date && !day) {
        const date = new Date(slotData.date);
        day = [
          "Sunday",
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ][date.getDay()];
      }

      // Create the slot in the database
      const slot = await prismaDb.user_slots.create({
        data: {
          id: uuidv4(),
          userId,
          day: day || "Monday",
          startTime: slotData.time,
          tag: slotData.tag,
          isRecurring: slotData.isRecurring,
          specificDate: slotData.isRecurring ? null : slotData.date,
          status: "available",
          expectedEngagement: slotData.expectedEngagement ?? 4.5,
          maxRevisions: slotData.maxRevisions ?? 3,
          createdAt: now,
          updatedAt: now,
        },
      });

      return slot.id;
    } catch (error) {
      console.error("Error creating slot:", error);
      throw error;
    }
  }

  /**
   * Mark a slot as being auctioned
   */
  static async markSlotAsAuctioned(
    slotId: string,
    auctionId: string,
    blockchainSlotId?: string
  ): Promise<void> {
    try {
      await prismaDb.user_slots.update({
        where: { id: slotId },
        data: {
          status: "auctioned",
          auctionId,
          blockchainSlotId,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error marking slot as auctioned:", error);
      throw error;
    }
  }

  /**
   * Create a slot on blockchain and link it to database slot
   */
  static async linkSlotToBlockchain(
    slotId: string,
    blockchainSlotId: string
  ): Promise<void> {
    try {
      await prismaDb.user_slots.update({
        where: { id: slotId },
        data: {
          blockchainSlotId,
          updatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error linking slot to blockchain:", error);
      throw error;
    }
  }

  /**
   * Convert date and time to blockchain slot date format (seconds since epoch)
   */
  static dateTimeToBlockchainFormat(date: string, time: string): BN {
    const [hours, minutes] = time.split(":").map(Number);
    const dateObj = new Date(date);
    dateObj.setHours(hours, minutes, 0, 0);
    return new BN(Math.floor(dateObj.getTime() / 1000));
  }
}
