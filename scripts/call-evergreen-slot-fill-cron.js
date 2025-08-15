// call-evergreen-slot-fill-cron.js

const API_URL = "http://localhost:3000/api/cron/evergreen/fill-empty-slots"; // Change if needed
const CRON_SECRET = "your-super-secret-cron-key-here"; // Change to match your .env

async function callEvergreenSlotFillEndpoint() {
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${CRON_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        lookAheadHours: 24, // Look ahead 24 hours
        dryRun: false, // Set to true for testing without actually filling slots
      }),
    });

    const data = await res.json();
    const now = new Date().toISOString();
    console.log(`[${now}] Status: ${res.status} | Response:`, data);

    if (data.stats) {
      console.log(
        `[${now}] Stats: ${data.stats.totalEmptySlots} empty slots, ${data.stats.slotsNeedingEvergreen} need evergreen content`
      );
    }

    if (data.filledSlots && data.filledSlots.length > 0) {
      console.log(`[${now}] Filled ${data.filledSlots.length} slots:`);
      data.filledSlots.forEach((slot) => {
        console.log(
          `  - Slot ${slot.slotId} scheduled for ${slot.scheduledFor}`
        );
      });
    }
  } catch (err) {
    const now = new Date().toISOString();
    console.error(`[${now}] Error calling endpoint:`, err);
  }
}

// Call immediately, then every 60 seconds
callEvergreenSlotFillEndpoint();
const interval = setInterval(callEvergreenSlotFillEndpoint, 60 * 1000);

// Optional: Clean exit on Ctrl+C
process.on("SIGINT", () => {
  clearInterval(interval);
  console.log("\nStopped evergreen slot fill cron script.");
  process.exit();
});
