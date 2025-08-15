// call-expired-auctions-cron.js

const API_URL = "http://localhost:3000/api/cron/auctions/expired"; // Change if needed
const CRON_SECRET = "your-super-secret-cron-key-here"; // Change to match your .env

async function callExpiredAuctionsEndpoint() {
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${CRON_SECRET}`,
        "Content-Type": "application/json",
      },
    });

    const data = await res.json();
    const now = new Date().toISOString();
    console.log(`[${now}] Status: ${res.status} | Response:`, data);
  } catch (err) {
    const now = new Date().toISOString();
    console.error(`[${now}] Error calling endpoint:`, err);
  }
}

// Call immediately, then every 60 seconds
callExpiredAuctionsEndpoint();
const interval = setInterval(callExpiredAuctionsEndpoint, 60 * 1000);

// Optional: Clean exit on Ctrl+C
process.on("SIGINT", () => {
  clearInterval(interval);
  console.log("\nStopped cron script.");
  process.exit();
});
