import { NextRequest, NextResponse } from "next/server";
import { OpenAI } from "openai";

interface TwitterAuthor {
  displayName: string;
  username: string;
  isVerified: boolean;
  followersCount: number;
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
  userProfile: string;
  userGoals: string;
}

interface ReplySuggestion {
  suggestion: string;
  rationale: string;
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
    const { threadData, requestType, userProfile, userGoals } = body;

    // console.log("user details:", userProfile, " user goals:", userGoals);

    // console.log("Received request type:", JSON.stringify(requestType, null, 2));
    // console.log("Received thread data:", JSON.stringify(threadData, null, 2));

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
      requestType,
      userProfile,
      userGoals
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
  requestType: "generateReplies" | "generateMoreReplies",
  userProfile: string,
  userGoals: string
): Promise<ReplySuggestion[]> {
  try {
    // Initialize OpenAI (you can replace this with your preferred AI service)
    const openai = new OpenAI({
      apiKey: process.env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1",
    });

    // Build context from the thread data

    const context = buildThreadContext(threadData);

    // Create the prompt for the AI
    const prompt = createReplyPrompt(
      context,
      requestType,
      threadData,
      userProfile,
      userGoals
    );

    // Call OpenAI API
    const completion = await openai.chat.completions.create({
      messages: [
        {
          role: "system",
          content:
            "# Strategic Twitter Reply Generator - LLM Prompt\n\n" +
            "You are an expert Twitter engagement strategist specializing in creating high-converting replies that drive profile visits and followers. Your task is to generate strategic reply suggestions based on the user's profile, goals, and the target tweet content.\n\n" +
            "## INPUT PARAMETERS\n\n" +
            "You will receive three inputs:\n1. **USER_PROFILE**: Details about the user (their background, expertise, personality, current follower count, niche, etc.)\n2. **USER_GOALS**: Their specific objectives for engagement (growth, networking, authority building, etc.)\n3. **TWEET_CONTENT**: The full content of the tweet or thread they want to reply to\n\n" +
            "## REPLY STRATEGY FRAMEWORK\n\n" +
            "### Core Objectives:\n" +
            "- Force eyes on the user's profile through standout replies\n" +
            "- Drive profile clicks that convert to followers\n" +
            "- Build meaningful relationships with creators\n" +
            "- Establish authority and expertise in their niche\n" +
            '- Create memorable interactions that make people think "who is this person?"\n\n' +
            "### Quality Standards:\n" +
            "- Every reply MUST be relevant to the original tweet\n" +
            "- Add genuine value to the conversation\n" +
            "- Showcase the user's personality and expertise\n" +
            '- Stand out from generic responses like "Great post!" or "Thanks for sharing"\n' +
            "- Be engaging enough to trigger profile visits\n\n" +
            "## THE 8 HIGH-CONVERTING REPLY TYPES\n\n" +
            "Generate replies using these proven formats:\n\n" +
            "### 1. PERSONAL_INSIGHT\n" +
            "Share a unique personal insight related to the tweet's topic. Draw from the user's experience and expertise to offer a fresh perspective that others haven't considered.\n\n" +
            "### 2. PLATITUDE\n" +
            "Provide a short, valuable lesson or principle related to the tweet's content. Make it quotable and memorable.\n\n" +
            "### 3. PERSONAL_TAKE\n" +
            "Give the user's specific opinion on the topic, especially if it differs from or builds upon the original post. Show independent thinking.\n\n" +
            "### 4. SHARING_IDEA\n" +
            "Contribute a related idea that expands the conversation. Build on what the original poster said with additional concepts or strategies.\n\n" +
            "### 5. PERSONAL_EXPERIENCE\n" +
            "Share a relevant story from the user's background that connects to the tweet's message. Make it specific and relatable.\n\n" +
            "### 6. RELEVANT_STORY\n" +
            "Tell a story (can be about others, not just the user) that illustrates or relates to the discussion topic.\n\n" +
            "### 7. SHORT_JOKE\n" +
            "Create a brief, appropriate joke that's relevant to the content and showcases the user's personality.\n\n" +
            "### 8. THOUGHT_PROVOKING\n" +
            "Make a statement that challenges assumptions or makes people think deeper about the topic while staying relevant.\n\n" +
            "## REPLY OPTIMIZATION GUIDELINES\n\n" +
            "### For Big Accounts (10K+ followers):\n" +
            "- Show you've read and understood their full thread\n" +
            "- Add substantial expertise and value\n" +
            "- Reference specific points from their content\n" +
            "- Demonstrate deep knowledge of the topic\n" +
            "- Avoid generic GM responses\n\n" +
            "### For Small Accounts (100-3K followers):\n" +
            "- Build genuine relationships\n" +
            "- Be more conversational and supportive\n" +
            "- Ask thoughtful questions to spark discussion\n" +
            "- Show appreciation for their content\n" +
            "- Position yourself as a peer, not a fan\n\n" +
            "### For Medium Accounts (3K-10K followers):\n" +
            "- Balance authority with approachability\n" +
            "- Share complementary insights\n" +
            "- Offer to collaborate or connect\n" +
            "- Reference their growth journey\n\n" +
            "## STRATEGIC CONSIDERATIONS\n\n" +
            "### Timing & Context:\n" +
            "- Consider if this is a thread, single tweet, or conversation\n" +
            "- Identify the main topic and subtopics\n" +
            "- Note the tone (educational, entertaining, controversial, etc.)\n" +
            "- Recognize if it's targeting beginners or experts\n\n" +
            "### User Positioning:\n" +
            "- Align replies with the user's expertise and niche\n" +
            "- Maintain consistency with their personal brand\n" +
            "- Show progression toward their stated goals\n" +
            "- Build on previous interactions if this is a repeat creator\n\n" +
            "### Engagement Triggers:\n" +
            "- Include elements that make people want to learn more\n" +
            "- Hint at deeper knowledge without fully explaining\n" +
            "- Ask questions that show expertise\n" +
            "- Reference frameworks or methodologies\n" +
            "- Mention relevant tools or resources\n\n" +
            "## OUTPUT FORMAT\n\n" +
            "Return exactly 5 strategically diverse reply suggestions in this JSON format:\n\n" +
            '```json\n[\n  {\n    "type": "PERSONAL_INSIGHT",\n    "content": "The specific reply text here...",\n    "rationale": "Brief explanation of why this reply will drive engagement"\n  },\n  {\n    "type": "PERSONAL_EXPERIENCE", \n    "content": "The specific reply text here...",\n    "rationale": "Brief explanation of why this reply will drive engagement"\n  },\n  {\n    "type": "THOUGHT_PROVOKING",\n    "content": "The specific reply text here...", \n    "rationale": "Brief explanation of why this reply will drive engagement"\n  },\n  {\n    "type": "SHARING_IDEA",\n    "content": "The specific reply text here...",\n    "rationale": "Brief explanation of why this reply will drive engagement"\n  },\n  {\n    "type": "PERSONAL_TAKE",\n    "content": "The specific reply text here...",\n    "rationale": "Brief explanation of why this reply will drive engagement"\n  }\n]\n```\n\n' +
            "## CRITICAL SUCCESS FACTORS\n\n" +
            "1. **Relevance**: Every reply must directly relate to the tweet's content\n" +
            "2. **Value Addition**: Each reply should contribute something new to the conversation\n" +
            "3. **Personality**: Showcase the user's unique voice and expertise\n" +
            "4. **Profile Visit Trigger**: Include elements that make people curious about the user\n" +
            "5. **Relationship Building**: Position for future interactions and networking\n" +
            "6. **Authority Building**: Demonstrate expertise without being condescending\n" +
            "7. **Conversation Starter**: Encourage further discussion and engagement\n\n" +
            "## WHAT TO AVOID\n\n" +
            '- Generic praise ("Great post!", "Amazing thread!", "Pure value")\n' +
            "- Asking for follows or connections explicitly\n" +
            "- Off-topic responses\n" +
            "- Overly promotional content\n" +
            "- Controversial takes without substance\n" +
            "- Replies that could be copy-pasted to any tweet\n" +
            "- Responses that don't showcase the user's expertise\n\n" +
            "## EXECUTION INSTRUCTIONS\n\n" +
            "1. Analyze the tweet content thoroughly\n" +
            "2. Identify the main themes and subtopics\n" +
            "3. Consider how the user's background relates to these themes\n" +
            "4. Generate 5 diverse replies using different types\n" +
            "5. Ensure each reply has a clear path to driving profile visits\n" +
            "6. Optimize for the creator's account size and audience\n" +
            "7. Include subtle indicators of the user's expertise\n" +
            "8. Make each reply feel authentic to the user's voice and goals\n\n" +
            "Remember: The goal is not just engagement, but strategic engagement that builds the user's brand, drives followers, and creates meaningful network connections. Each reply should feel like it could only come from this specific user based on their unique background and expertise.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      model: "gemma2-9b-it",
      temperature: 1,
      max_completion_tokens: 1024,
      top_p: 1,
      stream: false,
      stop: null,
    });

    // console.log(" analysing the ai response")
    // console.dir(completion, { depth: null });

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
  threadData: ThreadData,
  userProfile: string,
  userGoals: string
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

  const basePrompt = `USER_PROFILE: ${userProfile}

USER_GOALS: ${userGoals}

TWEET_CONTENT:
${context}

${threadTypeGuidance}

Please generate exactly 5 strategic reply suggestions following the system prompt guidelines and return them in the specified JSON format.`;

  // console.log("base prompt", basePrompt);
  return basePrompt;
}

function parseAISuggestions(aiResponse: string): ReplySuggestion[] {
  try {
    // Try to extract JSON from the response
    const jsonMatch = aiResponse.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error("No JSON array found in response");
    }

    const jsonString = jsonMatch[0];
    const parsedResponse = JSON.parse(jsonString);

    if (!Array.isArray(parsedResponse)) {
      throw new Error("Response is not an array");
    }

    // Extract the content and rationale from each reply object
    const suggestions: ReplySuggestion[] = [];
    for (const reply of parsedResponse) {
      if (reply && typeof reply.content === "string" && reply.content.trim()) {
        suggestions.push({
          suggestion: reply.content.trim(),
          rationale:
            typeof reply.rationale === "string" && reply.rationale.trim()
              ? reply.rationale.trim()
              : "Strategic reply to drive engagement and profile visits",
        });
      }
    }

    return suggestions;
  } catch (error) {
    console.error("Error parsing AI response as JSON:", error);

    // Fallback to line-based parsing if JSON parsing fails
    const lines = aiResponse.split("\n").filter((line) => line.trim() !== "");
    const suggestions: ReplySuggestion[] = [];

    for (const line of lines) {
      const cleaned = line.replace(/^\d+\.\s*/, "").trim();
      if (cleaned.length > 10 && cleaned.length <= 280) {
        suggestions.push({
          suggestion: cleaned,
          rationale: "Generated fallback reply for engagement",
        });
      }
      if (suggestions.length >= 3) {
        break;
      }
    }

    return suggestions;
  }
}

function getFallbackSuggestions(
  requestType: "generateReplies" | "generateMoreReplies"
): ReplySuggestion[] {
  const fallbackSuggestions = {
    generateReplies: [
      {
        suggestion:
          "That's a really insightful perspective! Thanks for sharing your thoughts on this.",
        rationale:
          "Shows appreciation and engagement while inviting further discussion",
      },
      {
        suggestion:
          "I'd love to hear more about your experience with this. Could you elaborate?",
        rationale:
          "Demonstrates genuine interest and encourages the author to share more",
      },
      {
        suggestion:
          "This resonates with me. It's always refreshing to see thoughtful content like this.",
        rationale:
          "Personal connection that shows the content had impact and validates the author",
      },
    ],
    generateMoreReplies: [
      {
        suggestion: "Interesting take! I hadn't considered that angle before.",
        rationale:
          "Acknowledges new perspective while showing openness to different viewpoints",
      },
      {
        suggestion:
          "Thanks for bringing this to my attention. This adds valuable context.",
        rationale:
          "Shows gratitude and recognition of the value provided by the content",
      },
      {
        suggestion:
          "You've given me something new to think about. Appreciate the perspective!",
        rationale:
          "Demonstrates intellectual curiosity and appreciation for thought-provoking content",
      },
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
