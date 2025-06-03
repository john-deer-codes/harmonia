import { Tweet, Thread, ThreadWithTweets } from "@/types/drafts";
import { tweetStorage } from "@/utils/localStorage";
import { v4 as uuidv4 } from "uuid";

// Convert shared draft date strings to Date objects
const convertDates = (obj: any): any => {
  if (obj.createdAt && typeof obj.createdAt === "string") {
    obj.createdAt = new Date(obj.createdAt);
  }
  if (obj.scheduledFor && typeof obj.scheduledFor === "string") {
    obj.scheduledFor = new Date(obj.scheduledFor);
  }
  return obj;
};

export const importSharedTweet = async (sharedTweet: any): Promise<string> => {
  // Create new ID for the imported tweet
  const newId = `tweet-${uuidv4()}`;

  // Convert the shared tweet to a local tweet format
  const tweet: Tweet = convertDates({
    ...sharedTweet,
    id: newId,
    status: "draft", // Always import as draft
    isSubmitted: false,
  });

  // Save to local storage
  await tweetStorage.saveTweet(tweet, true);

  return newId;
};

export const importSharedThread = async (
  sharedThread: any
): Promise<string> => {
  // Create new ID for the imported thread
  const newThreadId = `thread-${uuidv4()}`;

  // Create new tweet IDs and map them
  const oldToNewIdMap = new Map<string, string>();

  // Process tweets first
  const newTweets = sharedThread.tweets.map((tweet: any, index: number) => {
    const newTweetId = `tweet-${uuidv4()}`;
    oldToNewIdMap.set(tweet.id, newTweetId);

    return convertDates({
      ...tweet,
      id: newTweetId,
      threadId: newThreadId,
      position: index,
      status: "draft", // Always import as draft
      isSubmitted: false,
    });
  });

  // Create the new thread
  const thread: Thread = convertDates({
    id: newThreadId,
    tweetIds: newTweets.map((t: Tweet) => t.id),
    createdAt: new Date(),
    status: "draft",
  });

  // Save to local storage
  await tweetStorage.saveThread(thread, newTweets, true);

  return newThreadId;
};
