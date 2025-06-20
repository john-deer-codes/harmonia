import { ThreadData, Tweet } from "@/types/drafts";
import { draftStorage } from "./localStorage";

// TODO: need to improve this for pagination;
// pull the last 10 updated stuff
export async function syncAllDraftsFromServer() {
  try {
    const response = await fetch("/api/drafts");

    if (!response.ok) {
      throw new Error("Failed to fetch drafts from server");
    }

    const data = await response.json();

    // console.dir(data, { depth: null });
    // Process tweets
    if (data.tweets && Array.isArray(data.tweets)) {
      data.tweets.forEach(async (tweet: Tweet) => {
        await draftStorage.saveTweet(tweet, false);
      });
    }

    // Process threads
    if (data.threads && Array.isArray(data.threads)) {
      data.threads.forEach(async (threadData: ThreadData) => {
        await draftStorage.saveThread(
          threadData.thread,
          threadData.tweets,
          false
        );
      });
    }

    console.log("Successfully synced all drafts from server");
    return true;
  } catch (error) {
    console.error("Error syncing drafts from server:", error);
    return false;
  }
}
