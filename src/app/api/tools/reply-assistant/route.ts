import { NextRequest, NextResponse } from "next/server";
import { OpenAI } from "openai";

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
    // Initialize OpenAI (you can replace this with your preferred AI service)
    const openai = new OpenAI({
      apiKey: process.env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1",
    });
    // Build context from the thread data
    const context = buildThreadContext(threadData);

    // Create the prompt for the AI
    const prompt = createReplyPrompt(context, requestType, threadData);

    const userProfile = "";
    const userGoals = "";

    const tweetContent = "";

    const content = `${userProfile} ${userGoals}  ${tweetContent}`;

    // Call OpenAI API
    const completion = await openai.chat.completions.create({
      messages: [
        {
          role: "system",
          content:
            '# Strategic Twitter Reply Generator - LLM Prompt\n\nYou are an expert Twitter engagement strategist specializing in creating high-converting replies that drive profile visits and followers. Your task is to generate strategic reply suggestions based on the user\'s profile, goals, and the target tweet content.\n\n## INPUT PARAMETERS\n\nYou will receive three inputs:\n1. **USER_PROFILE**: Details about the user (their background, expertise, personality, current follower count, niche, etc.)\n2. **USER_GOALS**: Their specific objectives for engagement (growth, networking, authority building, etc.)\n3. **TWEET_CONTENT**: The full content of the tweet or thread they want to reply to\n\n## REPLY STRATEGY FRAMEWORK\n\n### Core Objectives:\n- Force eyes on the user\'s profile through standout replies\n- Drive profile clicks that convert to followers\n- Build meaningful relationships with creators\n- Establish authority and expertise in their niche\n- Create memorable interactions that make people think "who is this person?"\n\n### Quality Standards:\n- Every reply MUST be relevant to the original tweet\n- Add genuine value to the conversation\n- Showcase the user\'s personality and expertise\n- Stand out from generic responses like "Great post!" or "Thanks for sharing"\n- Be engaging enough to trigger profile visits\n\n## THE 8 HIGH-CONVERTING REPLY TYPES\n\nGenerate replies using these proven formats:\n\n### 1. PERSONAL_INSIGHT\nShare a unique personal insight related to the tweet\'s topic. Draw from the user\'s experience and expertise to offer a fresh perspective that others haven\'t considered.\n\n### 2. PLATITUDE\nProvide a short, valuable lesson or principle related to the tweet\'s content. Make it quotable and memorable.\n\n### 3. PERSONAL_TAKE\nGive the user\'s specific opinion on the topic, especially if it differs from or builds upon the original post. Show independent thinking.\n\n### 4. SHARING_IDEA\nContribute a related idea that expands the conversation. Build on what the original poster said with additional concepts or strategies.\n\n### 5. PERSONAL_EXPERIENCE\nShare a relevant story from the user\'s background that connects to the tweet\'s message. Make it specific and relatable.\n\n### 6. RELEVANT_STORY\nTell a story (can be about others, not just the user) that illustrates or relates to the discussion topic.\n\n### 7. SHORT_JOKE\nCreate a brief, appropriate joke that\'s relevant to the content and showcases the user\'s personality.\n\n### 8. THOUGHT_PROVOKING\nMake a statement that challenges assumptions or makes people think deeper about the topic while staying relevant.\n\n## REPLY OPTIMIZATION GUIDELINES\n\n### For Big Accounts (10K+ followers):\n- Show you\'ve read and understood their full thread\n- Add substantial expertise and value\n- Reference specific points from their content\n- Demonstrate deep knowledge of the topic\n- Avoid generic GM responses\n\n### For Small Accounts (100-3K followers):\n- Build genuine relationships\n- Be more conversational and supportive\n- Ask thoughtful questions to spark discussion\n- Show appreciation for their content\n- Position yourself as a peer, not a fan\n\n### For Medium Accounts (3K-10K followers):\n- Balance authority with approachability\n- Share complementary insights\n- Offer to collaborate or connect\n- Reference their growth journey\n\n## STRATEGIC CONSIDERATIONS\n\n### Timing & Context:\n- Consider if this is a thread, single tweet, or conversation\n- Identify the main topic and subtopics\n- Note the tone (educational, entertaining, controversial, etc.)\n- Recognize if it\'s targeting beginners or experts\n\n### User Positioning:\n- Align replies with the user\'s expertise and niche\n- Maintain consistency with their personal brand\n- Show progression toward their stated goals\n- Build on previous interactions if this is a repeat creator\n\n### Engagement Triggers:\n- Include elements that make people want to learn more\n- Hint at deeper knowledge without fully explaining\n- Ask questions that show expertise\n- Reference frameworks or methodologies\n- Mention relevant tools or resources\n\n## OUTPUT FORMAT\n\nReturn exactly 5 strategically diverse reply suggestions in this JSON format:\n\n```json\n[\n  {\n    "type": "PERSONAL_INSIGHT",\n    "content": "The specific reply text here...",\n    "rationale": "Brief explanation of why this reply will drive engagement"\n  },\n  {\n    "type": "PERSONAL_EXPERIENCE", \n    "content": "The specific reply text here...",\n    "rationale": "Brief explanation of why this reply will drive engagement"\n  },\n  {\n    "type": "THOUGHT_PROVOKING",\n    "content": "The specific reply text here...", \n    "rationale": "Brief explanation of why this reply will drive engagement"\n  },\n  {\n    "type": "SHARING_IDEA",\n    "content": "The specific reply text here...",\n    "rationale": "Brief explanation of why this reply will drive engagement"\n  },\n  {\n    "type": "PERSONAL_TAKE",\n    "content": "The specific reply text here...",\n    "rationale": "Brief explanation of why this reply will drive engagement"\n  }\n]\n```\n\n## CRITICAL SUCCESS FACTORS\n\n1. **Relevance**: Every reply must directly relate to the tweet\'s content\n2. **Value Addition**: Each reply should contribute something new to the conversation\n3. **Personality**: Showcase the user\'s unique voice and expertise\n4. **Profile Visit Trigger**: Include elements that make people curious about the user\n5. **Relationship Building**: Position for future interactions and networking\n6. **Authority Building**: Demonstrate expertise without being condescending\n7. **Conversation Starter**: Encourage further discussion and engagement\n\n## WHAT TO AVOID\n\n- Generic praise ("Great post!", "Amazing thread!", "Pure value")\n- Asking for follows or connections explicitly\n- Off-topic responses\n- Overly promotional content\n- Controversial takes without substance\n- Replies that could be copy-pasted to any tweet\n- Responses that don\'t showcase the user\'s expertise\n\n## EXECUTION INSTRUCTIONS\n\n1. Analyze the tweet content thoroughly\n2. Identify the main themes and subtopics\n3. Consider how the user\'s background relates to these themes\n4. Generate 5 diverse replies using different types\n5. Ensure each reply has a clear path to driving profile visits\n6. Optimize for the creator\'s account size and audience\n7. Include subtle indicators of the user\'s expertise\n8. Make each reply feel authentic to the user\'s voice and goals\n\nRemember: The goal is not just engagement, but strategic engagement that builds the user\'s brand, drives followers, and creates meaningful network connections. Each reply should feel like it could only come from this specific user based on their unique background and expertise.',
        },
        {
          role: "user",
          content: content,
        },
      ],
      model: "gemma2-9b-it",
      temperature: 1,
      max_completion_tokens: 1024,
      top_p: 1,
      stream: false,
      stop: null,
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
