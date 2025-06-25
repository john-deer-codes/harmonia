import { Content } from "@/types/drafts";
import { draftStorage } from "./localStorage";

// TODO: need to improve this for pagination;
// pull the last 10 updated stuff
export async function syncAllDraftsFromServer() {
  try {
    const response = await fetch("/api/content");

    if (!response.ok) {
      throw new Error("Failed to fetch content from server");
    }

    const data = await response.json();

    // Process content from server
    if (data.data && Array.isArray(data.data)) {
      for (const contentItem of data.data) {
        // The API returns content in the new unified format
        if (contentItem.content && contentItem.posts) {
          await draftStorage.saveContent(contentItem.content, false);
        }
      }
    }

    console.log("Successfully synced all content from server");
    return true;
  } catch (error) {
    console.error("Error syncing content from server:", error);
    return false;
  }
}
