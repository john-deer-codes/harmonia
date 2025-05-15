// /lib/init.ts
import { startAuctionScheduler } from "./cron/auctionScheduler";
import { startScheduler as startScheduledDraftScheduler } from "./cron/scheduler";

export function initializeAppWideServices() {
  // Start the scheduler
  startScheduledDraftScheduler();
  startAuctionScheduler();

  console.log("📅 Tweet scheduler started");
}
