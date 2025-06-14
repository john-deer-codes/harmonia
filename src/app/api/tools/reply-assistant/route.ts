import { NextRequest, NextResponse } from "next/server";
import { OpenAI } from "openai";

// Initialize OpenAI (you can replace this with your preferred AI service)
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface TwitterAuthor {
  displayName: string;
  username: string;
  isVerified: boolean;
}

interface TweetMetrics {
  replies?: number;
  reposts?: number;
  likes?: number;
}

interface Tweet {
  text: string;
  author: TwitterAuthor | null;
  timestamp: string;
  hasMedia: boolean;
  isRetweet: boolean;
  isReply: boolean;
  metrics: TweetMetrics | null;
  tweetId: string | null;
  mediaTypes: string[];
  position: number;
  isOriginalTweet: boolean;
}

interface ThreadMetadata {
  url: string;
  timestamp: string;
  totalTweets: number;
  isConversation: boolean;
  hasMoreReplies: boolean;
  threadType: "single" | "conversation" | "thread";
}

interface Thread {
  tweets: Tweet[];
  metadata: ThreadMetadata;
}

interface ThreadData {
  thread: Thread;
}

interface RequestBody {
  threadData: ThreadData;
  requestType: "generateReplies" | "generateMoreReplies";
}

// CORS headers for Chrome extension
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 200, headers: corsHeaders });
}

export async function POST(request: NextRequest) {
  try {
    const body: RequestBody = await request.json();
    const { threadData, requestType } = body;

    console.log("Received thread data:", JSON.stringify(threadData, null, 2));

    // Validate the request
    if (!threadData || !requestType) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400, headers: corsHeaders }
      );
    }

    // Generate contextual replies based on the thread data
    const suggestions = await generateContextualReplies(
      threadData,
      requestType
    );

    return NextResponse.json(
      { suggestions },
      { status: 200, headers: corsHeaders }
    );
  } catch (error) {
    console.error("Error in reply assistant API:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: corsHeaders }
    );
  }
}

async function generateContextualReplies(
  threadData: ThreadData,
  requestType: "generateReplies" | "generateMoreReplies"
): Promise<string[]> {
  try {
    // Build context from the thread data
    const context = buildThreadContext(threadData);

    // Create the prompt for the AI
    const prompt = createReplyPrompt(context, requestType, threadData);

    // Call OpenAI API
    const completion = await openai.chat.completions.create({
      model: "gpt-4", // or "gpt-3.5-turbo" for faster/cheaper responses
      messages: [
        {
          role: "system",
          content:
            "You are a helpful assistant that generates contextual, engaging, and appropriate Twitter replies. The replies should be authentic, thoughtful, and encourage meaningful conversation. Avoid generic responses and tailor each reply to the specific content and context provided. Consider the thread type (single tweet, conversation, or thread) and respond appropriately.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.8,
      max_tokens: 800,
    });

    const aiResponse = completion.choices[0]?.message?.content;

    if (!aiResponse) {
      throw new Error("No response from AI");
    }

    // Parse the AI response into individual suggestions
    const suggestions = parseAISuggestions(aiResponse);

    return suggestions.length > 0
      ? suggestions
      : getFallbackSuggestions(requestType);
  } catch (error) {
    console.error("Error generating AI replies:", error);
    return getFallbackSuggestions(requestType);
  }
}

function buildThreadContext(threadData: ThreadData): string {
  let context = "";
  const { thread } = threadData;
  const { tweets, metadata } = thread;

  // Add thread metadata
  context += `Thread Type: ${metadata.threadType}\n`;
  context += `Total Tweets in Thread: ${metadata.totalTweets}\n`;
  context += `Is Conversation: ${metadata.isConversation ? "Yes" : "No"}\n`;
  context += `Has More Replies: ${metadata.hasMoreReplies ? "Yes" : "No"}\n\n`;

  if (tweets.length === 0) {
    context += "No tweets found in thread.\n";
    return context;
  }

  // Add thread context based on type
  if (metadata.threadType === "single") {
    context += `Single Tweet:\n`;
  } else if (metadata.threadType === "conversation") {
    context += `Conversation Thread (${tweets.length} tweets from different users):\n`;
  } else {
    context += `Thread (${tweets.length} tweets from same user):\n`;
  }

  // Add each tweet with context
  tweets.forEach((tweet, index) => {
    const position = tweet.isOriginalTweet
      ? "Original Tweet"
      : `Tweet ${tweet.position}`;
    context += `\n${position}:\n`;
    context += `Author: ${tweet.author?.displayName || "Unknown"} (${tweet.author?.username || "unknown"})${tweet.author?.isVerified ? " ✓" : ""}\n`;
    context += `Text: "${tweet.text}"\n`;

    if (tweet.hasMedia && tweet.mediaTypes.length > 0) {
      context += `Media: ${tweet.mediaTypes.join(", ")}\n`;
    }

    if (tweet.isRetweet) {
      context += `Type: Retweet\n`;
    } else if (tweet.isReply) {
      context += `Type: Reply\n`;
    }

    if (tweet.metrics) {
      const metricsStr = [];
      if (tweet.metrics.likes) metricsStr.push(`${tweet.metrics.likes} likes`);
      if (tweet.metrics.reposts)
        metricsStr.push(`${tweet.metrics.reposts} reposts`);
      if (tweet.metrics.replies)
        metricsStr.push(`${tweet.metrics.replies} replies`);
      if (metricsStr.length > 0) {
        context += `Engagement: ${metricsStr.join(", ")}\n`;
      }
    }

    if (tweet.timestamp) {
      context += `Posted: ${tweet.timestamp}\n`;
    }
  });

  return context;
}

function createReplyPrompt(
  context: string,
  requestType: string,
  threadData: ThreadData
): string {
  const { thread } = threadData;
  const { metadata } = thread;

  // Customize prompt based on thread type
  let threadTypeGuidance = "";
  switch (metadata.threadType) {
    case "single":
      threadTypeGuidance =
        "This is a single tweet. Generate replies that engage with the main topic or ask thoughtful questions.";
      break;
    case "conversation":
      threadTypeGuidance =
        "This is a conversation between multiple users. Generate replies that contribute meaningfully to the ongoing discussion and consider all perspectives shared.";
      break;
    case "thread":
      threadTypeGuidance =
        "This is a thread from a single author. Generate replies that acknowledge the full thread context and respond to the overall narrative or specific points.";
      break;
  }

  const basePrompt = `Based on the following Twitter thread context, generate ${requestType === "generateReplies" ? "3" : "3"} appropriate reply suggestions.

${threadTypeGuidance}

Guidelines:
1. Consider the ENTIRE thread context, not just the first tweet
2. Be contextually relevant to the thread type and content
3. Make replies engaging and likely to generate positive interaction
4. Keep replies authentic and conversational (not overly formal or robotic)
5. Be respectful and appropriate for a public social media platform
6. Vary the tone and approach (e.g., one supportive, one questioning, one adding value)
7. If it's a conversation, acknowledge multiple viewpoints
8. If it's a thread, respond to the overall narrative

Thread Context:
${context}

Please provide exactly 3 reply suggestions, each on a new line, numbered 1-3. Keep each reply under 280 characters and make them feel natural and human-like.

Examples of good reply styles for different thread types:
- Single tweets: Asking thoughtful follow-up questions, sharing related experiences
- Conversations: Building on others' points, offering different perspectives respectfully
- Threads: Responding to the main argument, asking about specific details mentioned

Reply suggestions:`;

  return basePrompt;
}

function parseAISuggestions(aiResponse: string): string[] {
  // Split by lines and filter out empty lines
  const lines = aiResponse.split("\n").filter((line) => line.trim() !== "");

  const suggestions: string[] = [];

  for (const line of lines) {
    // Remove numbering (1., 2., 3., etc.) and clean up the text
    const cleaned = line.replace(/^\d+\.\s*/, "").trim();

    // Skip very short or very long responses
    if (cleaned.length > 10 && cleaned.length <= 280) {
      suggestions.push(cleaned);
    }

    // Stop at 3 suggestions
    if (suggestions.length >= 3) {
      break;
    }
  }

  return suggestions;
}

function getFallbackSuggestions(
  requestType: "generateReplies" | "generateMoreReplies"
): string[] {
  const fallbackSuggestions = {
    generateReplies: [
      "That's a really insightful perspective! Thanks for sharing your thoughts on this.",
      "I'd love to hear more about your experience with this. Could you elaborate?",
      "This resonates with me. It's always refreshing to see thoughtful content like this.",
    ],
    generateMoreReplies: [
      "Interesting take! I hadn't considered that angle before.",
      "Thanks for bringing this to my attention. This adds valuable context.",
      "You've given me something new to think about. Appreciate the perspective!",
    ],
  };

  return (
    fallbackSuggestions[requestType] || fallbackSuggestions.generateReplies
  );
}

// Helper function to validate thread data structure
function isValidThreadData(data: any): data is ThreadData {
  return (
    typeof data === "object" &&
    data !== null &&
    typeof data.thread === "object" &&
    data.thread !== null &&
    Array.isArray(data.thread.tweets) &&
    typeof data.thread.metadata === "object" &&
    typeof data.thread.metadata.url === "string" &&
    typeof data.thread.metadata.threadType === "string"
  );
}

// Advanced context analysis for better reply generation
function analyzeThreadSentiment(
  threadData: ThreadData
): "positive" | "negative" | "neutral" | "mixed" {
  const tweets = threadData.thread.tweets;

  if (tweets.length === 0) return "neutral";

  const positiveWords = [
    "great",
    "awesome",
    "amazing",
    "love",
    "excellent",
    "wonderful",
    "fantastic",
    "brilliant",
    "excited",
    "happy",
    "thank",
    "appreciate",
  ];
  const negativeWords = [
    "terrible",
    "awful",
    "hate",
    "horrible",
    "worst",
    "disappointed",
    "frustrated",
    "angry",
    "sad",
    "wrong",
    "bad",
    "problem",
  ];

  let positiveCount = 0;
  let negativeCount = 0;

  tweets.forEach((tweet) => {
    const lowerText = tweet.text.toLowerCase();
    positiveCount += positiveWords.filter((word) =>
      lowerText.includes(word)
    ).length;
    negativeCount += negativeWords.filter((word) =>
      lowerText.includes(word)
    ).length;
  });

  if (positiveCount > negativeCount && positiveCount > 0) {
    return "positive";
  } else if (negativeCount > positiveCount && negativeCount > 0) {
    return "negative";
  } else if (positiveCount > 0 && negativeCount > 0) {
    return "mixed";
  }

  return "neutral";
}

function getThreadTopics(threadData: ThreadData): string[] {
  const allText = threadData.thread.tweets.map((tweet) => tweet.text).join(" ");
  const categories: string[] = [];

  // Technology
  if (
    /\b(AI|tech|software|code|programming|developer|startup|SaaS|data|machine learning|crypto|blockchain)\b/i.test(
      allText
    )
  ) {
    categories.push("technology");
  }

  // Business
  if (
    /\b(business|entrepreneur|marketing|sales|revenue|growth|strategy|company|startup)\b/i.test(
      allText
    )
  ) {
    categories.push("business");
  }

  // Personal Development
  if (
    /\b(learning|growth|development|skill|career|productivity|goal|education|success)\b/i.test(
      allText
    )
  ) {
    categories.push("personal-development");
  }

  // News/Current Events
  if (
    /\b(news|breaking|update|announcement|report|study|research|politics|economy)\b/i.test(
      allText
    )
  ) {
    categories.push("news");
  }

  // Opinion/Discussion
  if (
    /\b(think|believe|opinion|thoughts|discussion|debate|perspective|view|feel)\b/i.test(
      allText
    )
  ) {
    categories.push("discussion");
  }

  // Social Issues
  if (
    /\b(social|community|society|justice|equality|rights|climate|environment)\b/i.test(
      allText
    )
  ) {
    categories.push("social-issues");
  }

  return categories;
}

// Rate limiting helper (optional, for production use)
const rateLimitMap = new Map();

function checkRateLimit(
  identifier: string,
  limit: number = 10,
  windowMs: number = 60000
): boolean {
  const now = Date.now();
  const windowStart = now - windowMs;

  if (!rateLimitMap.has(identifier)) {
    rateLimitMap.set(identifier, []);
  }

  const requests = rateLimitMap
    .get(identifier)
    .filter((time: number) => time > windowStart);

  if (requests.length >= limit) {
    return false;
  }

  requests.push(now);
  rateLimitMap.set(identifier, requests);

  return true;
}

// Environment validation
function validateEnvironment(): void {
  if (!process.env.OPENAI_API_KEY) {
    console.warn("OPENAI_API_KEY not found. Using fallback suggestions.");
  }
}

// Initialize environment validation
validateEnvironment();
