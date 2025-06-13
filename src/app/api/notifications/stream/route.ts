// app/api/notifications/stream/route.ts - Fixed version with one connection per user
import { NextRequest, NextResponse } from "next/server";
import { notificationService } from "@/lib/db/services";
import { getUserData } from "@/lib/session";

export const dynamic = "force-dynamic";

// Store only ONE active connection per user
const connections = new Map<
  string,
  {
    controller: ReadableStreamDefaultController;
    heartbeat: NodeJS.Timeout;
    createdAt: number;
  }
>();

export async function GET(req: NextRequest) {
  try {
    const userData = await getUserData(req);

    if (!userData) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = userData.userId;

    // Check if user already has an active connection
    const existingConnection = connections.get(userId);
    if (existingConnection) {
      // console.log(`🔥 CLOSING EXISTING CONNECTION for user ${userId}`);

      // Clean up existing connection
      try {
        clearInterval(existingConnection.heartbeat);
        existingConnection.controller.close();
      } catch (error) {
        // console.log(`🔥 Error closing existing connection:`, error);
      }

      connections.delete(userId);
    }

    // console.log(`🔥 NEW SSE CONNECTION for user ${userId}`);

    // Create SSE stream
    const stream = new ReadableStream({
      start(controller) {
        // Send initial count
        const sendInitialCount = async () => {
          try {
            const count = await notificationService.getNotificationCount(
              userId,
              true
            );
            const message = `data: ${JSON.stringify({ count, type: "count" })}\n\n`;
            // console.log(`🔥 SENDING INITIAL COUNT to user ${userId}:`, count);
            controller.enqueue(message);
          } catch (error) {
            // console.error("🔥 Error sending initial count:", error);
          }
        };

        sendInitialCount();

        // Send heartbeat every 30 seconds
        const heartbeat = setInterval(() => {
          try {
            const message = `data: ${JSON.stringify({ type: "heartbeat" })}\n\n`;
            // console.log(`🔥 SENDING HEARTBEAT to user ${userId}`);
            controller.enqueue(message);
          } catch (error) {
            // console.error(`🔥 HEARTBEAT FAILED for user ${userId}:`, error);
            clearInterval(heartbeat);
            connections.delete(userId);
          }
        }, 30000);

        // Store this connection (replacing any existing one)
        connections.set(userId, {
          controller,
          heartbeat,
          createdAt: Date.now(),
        });

        // console.log(
        //   `🔥 STORED CONNECTION for user ${userId}`,
        //   connections.size,
        //   "total active users"
        // );

        // Clean up on close
        req.signal.addEventListener("abort", () => {
          // console.log(`🔥 CONNECTION ABORTED for user ${userId}`);
          const connection = connections.get(userId);
          if (connection) {
            clearInterval(connection.heartbeat);
            connections.delete(userId);
          }
          try {
            controller.close();
          } catch (error) {
            console.log(
              `🔥 Error closing controller for user ${userId}:`,
              error
            );
          }
        });
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Cache-Control",
      },
    });
  } catch (error) {
    console.error("🔥 Error in notification stream:", error);
    return NextResponse.json(
      { error: "Failed to establish notification stream" },
      { status: 500 }
    );
  }
}

// Broadcast function that sends to the single connection per user
export function broadcastNotificationUpdate(userId: string, count: number) {
  // console.log(`🔥 BROADCASTING COUNT UPDATE: ${count} to user ${userId}`);

  const connection = connections.get(userId);
  if (!connection) {
    console.log(`🔥 NO ACTIVE CONNECTION for user ${userId}`);
    return;
  }

  try {
    const message = `data: ${JSON.stringify({ count, type: "count" })}\n\n`;
    console.log(`🔥 SENDING TO USER ${userId}:`, message.trim());
    connection.controller.enqueue(message);
    console.log(`🔥 BROADCAST SUCCESS to user ${userId}`);
  } catch (error) {
    console.error(`🔥 BROADCAST FAILED to user ${userId}:`, error);
    // Clean up failed connection
    clearInterval(connection.heartbeat);
    connections.delete(userId);
  }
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
