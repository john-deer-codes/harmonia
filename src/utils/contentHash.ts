import { Tweet } from "@/types/drafts";

// /utils/contentHash.ts
export function createContentHash(content: any): string {
  // Simple hash function - you can replace with crypto.subtle.digest for better hashing
  const str = JSON.stringify(content, Object.keys(content).sort());
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return hash.toString(36);
}

export function getContentForHashing(tweet: Tweet): any {
  // Extract only the content-relevant fields for hashing
  return {
    content: tweet.content,
    mediaIds: tweet.media?.mediaIds || [],
    taggedUsers: tweet.media?.taggedUsers || {},
    descriptions: tweet.media?.descriptions || {},
    tags: tweet.tags || [],
    scheduledFor: tweet.scheduledFor,
  };
}

export function getThreadContentForHashing(tweets: Tweet[]): any {
  return {
    tweets: tweets.map(getContentForHashing),
    threadLength: tweets.length,
  };
}
