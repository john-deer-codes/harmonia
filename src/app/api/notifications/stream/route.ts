// app/api/notifications/stream/route.ts - Fixed version with one connection per user
import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getUserData } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 5; // Limit function duration to 5 seconds

// Store only ONE active connection per user
const connections = new Map<
  string,
  {
    controller: ReadableStreamDefaultController;
    heartbeat: NodeJS.Timeout;
    createdAt: number;
  }
>();

// Simple polling endpoint instead of SSE
export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);

    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = userData.userId;

    // Get current notification count
    const count = await notificationService.getNotificationCount(userId, true);

    return NextResponse.json({
      count,
      type: "count",
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("Error fetching notification count:", error);
    return NextResponse.json(
      { error: "Failed to fetch notification count" },
      { status: 500 }
    );
  }
}

// Remove the broadcast function - we'll handle updates differently
export function broadcastNotificationUpdate(userId: string, count: number) {
  // This function is no longer needed with polling approach
  console.log(`Notification count updated for user ${userId}: ${count}`);
}

// Optional: Helper function to get connection stats
function getConnectionStats() {
  const stats = {
    totalConnections: connections.size,
    users: Array.from(connections.keys()),
    connectionAges: Array.from(connections.entries()).map(([userId, conn]) => ({
      userId,
      ageInMinutes: Math.floor((Date.now() - conn.createdAt) / 60000),
    })),
  };

  console.log(`🔥 CONNECTION STATS:`, stats);
  return stats;
}

// Optional: Cleanup stale connections (call this periodically if needed)
function cleanupStaleConnections(maxAgeMinutes: number = 60) {
  const cutoffTime = Date.now() - maxAgeMinutes * 60 * 1000;
  let cleanedCount = 0;

  for (const [userId, connection] of connections.entries()) {
    if (connection.createdAt < cutoffTime) {
      console.log(`🔥 CLEANING UP STALE CONNECTION for user ${userId}`);
      try {
        clearInterval(connection.heartbeat);
        connection.controller.close();
      } catch (error) {
        console.log(`🔥 Error cleaning up stale connection:`, error);
      }
      connections.delete(userId);
      cleanedCount++;
    }
  }

  if (cleanedCount > 0) {
    console.log(`🔥 CLEANED UP ${cleanedCount} stale connections`);
  }
}
