// /app/api/cron/team/cleanup-expired-invites/route.ts
import { NextRequest, NextResponse } from "next/server";
import { logToFile, logError } from "../../../../../utils/logger";
import { teamInvitesService } from "../../../../../lib/db/services";

export async function POST(request: NextRequest) {
  try {
    // Optional: Add authentication/authorization here
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    logToFile("Starting expired team invites cleanup");

    const deletedCount = await teamInvitesService.cleanupExpiredInvites();

    logToFile(`Cleaned up ${deletedCount || 0} expired invites`);

    return NextResponse.json({
      success: true,
      message: `Cleaned up ${deletedCount || 0} expired invites`,
      deletedCount: deletedCount || 0,
    });
  } catch (error) {
    logError(error, "Error cleaning up expired invites");
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
