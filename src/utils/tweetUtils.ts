import { DraftStatus } from "@prisma/client";

export type Tab = "drafts" | "scheduled" | "published";

export function mapTabToTweetStatus(tab: Tab): DraftStatus {
  return tab === "drafts" ? "draft" : (tab as DraftStatus);
}
