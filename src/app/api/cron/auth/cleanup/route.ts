// src/app/api/cron/auth/cleanup

import { NextRequest, NextResponse } from "next/server";
import { prismaDb } from "@/lib/db/prisma_service";
import { VerificationCodeService } from "@/lib/db/services/verification_codes";

export const dynamic = "force-dynamic";

const verificationService = new VerificationCodeService(prismaDb);

export async function GET(req: NextRequest) {
  try {
    // Verify this is a cron job or authorized request
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Clean up expired verification codes
    const deletedCount = await verificationService.cleanupExpired();

    console.log(`Cleaned up ${deletedCount} expired verification codes`);

    return NextResponse.json({
      success: true,
      deletedCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error in cleanup cron job:", error);
    return NextResponse.json({ error: "Cleanup failed" }, { status: 500 });
  }
}
