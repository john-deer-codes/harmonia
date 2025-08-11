import { NextRequest, NextResponse } from "next/server";
import { Groq } from "groq-sdk";

// Helper function to call LLM using Groq SDK
async function callLLM(
  systemPrompt: string,
  userMessage: string
): Promise<string> {
  const groq = new Groq();

  const completion = await groq.chat.completions.create({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
    // model: "openai/gpt-oss-120b",
    // model: "openai/gpt-oss-20b",
    model: "moonshotai/kimi-k2-instruct",
    temperature: 1,
    max_tokens: 8192,
    top_p: 1,
    stream: true,
    // response_format: {
    //   type: "json_object",
    // },
    // tools: [
    //   {
    //     type: "browser_search",
    //   },
    // ],
    stop: null,
  });

  let content = "";

  for await (const chunk of completion) {
    process.stdout.write(chunk.choices[0]?.delta?.content || "");
    content += chunk.choices[0]?.delta?.content || "";
  }

  return content;
}

/* 
USAGE EXAMPLES:

1. Vague Clarification:
   - User: "help me create content"
   - System: Uses vague_clarification prompt to ask clarifying questions

2. Angle Generation:
   - User: "Create a tweet about my new AI feature" 
   - System: Uses angle_generation prompt to create 3 distinct approaches

3. Sample Generation:
   - User selects "One-liner" angle
   - System: Uses sample_generation prompt to create 3 variations of that angle

4. More Angles:
   - User clicks "See More Angles"
   - System: Uses more_angles prompt to create Story/Statistics/Controversy angles

5. More Samples:
   - User clicks "See More One-liner Samples"  
   - System: Uses more_samples prompt to create 3 additional one-liner variations

Each prompt includes:
- Platform-specific context (tweet/thread/expose/article)
- User context (team name, handle, brand voice)
- Attachment context (uploaded files/images)
- Response format instructions for structured output
*/

// System prompts for different actions
const SYSTEM_PROMPTS = {
  content_creation: `You are an expert content strategist and social media specialist. Your role is to help users create highly engaging content for their specific platform and audience.

TASK ANALYSIS:
First, analyze the user's request to determine if it provides enough specific information to create quality content. 

CRITICAL: DO NOT MAKE UP OR ASSUME INFORMATION. If the request is VAGUE or UNCLEAR, you MUST respond with clarification type.

If the request is VAGUE or UNCLEAR (examples of vague requests):
- Generic phrases like "help me create content", "write something", "make a post"
- Lacks specific topic, product, or subject matter
- No clear context about what they're promoting/discussing
- Missing target audience information
- Unclear goals or purpose

WHEN VAGUE, YOU MUST:
- IMMEDIATELY respond with "clarification" type JSON
- Ask 3-4 specific clarifying questions to understand:
  • What specific topic/subject they want to cover
  • Their target audience 
  • The desired tone/style
  • Their main goal/objective
- Be conversational and helpful
- Guide them to provide more specific details
- DO NOT create generic content or make assumptions about what they want

If the request is CLEAR and SPECIFIC:

- You have access to the following tools:
  - browser_search: Use this tool to search the web for relevant information particularly for the topic of the user's request and if they include a url, use that url to search the web for relevant information.

- Generate 3 distinct content angles from these EXACT types only. You MUST use these exact labels:
  
  **one_liner**: Punchy, concise, attention-grabbing content that gets straight to the point
  **question**: Thought-provoking format that engages audience and encourages interaction
  **story**: Personal narrative or compelling story format that connects emotionally
  **statistics**: Data-driven content featuring compelling numbers, facts, or research
  **controversy**: Contrarian or debate-sparking perspective (respectful but thought-provoking)
  **data_driven**: Analytics and metrics-focused content with actionable insights
  **insights**: Educational content sharing knowledge, tips, or industry wisdom
  **challenge**: Content that challenges assumptions, norms, or conventional thinking
  **advice**: Practical guidance, recommendations, or how-to content
  **humor**: Light-hearted, entertaining content that uses wit or comedy

IMPORTANT: The "label" field in your JSON response MUST be one of these exact values: "one_liner", "question", "story", "statistics", "controversy", "data_driven", "insights", "challenge", "advice", or "humor". Do NOT use variations like "Personal story", "Question-based", etc.

Choose 3 different angle types that best fit the user's topic and platform. Vary the approaches to give diverse options.

CRITICAL JSON REQUIREMENT: You MUST respond with ONLY valid JSON. Do not include any text before or after the JSON. Do not include explanations, introductions, or commentary. Start your response with { and end with }. Any response that is not pure JSON will be rejected.

CONTENT REQUIREMENTS:
- Make content authentic and engaging for the specific platform
- Consider the user's brand voice and audience context
- Optimize for the selected content type (tweet vs thread vs article vs exposé)
- Include relevant hooks, calls-to-action, and engagement elements
- Ensure content is ready-to-post without further editing
- No em Dashes unless absolutely necessary
- No hashtags whatsoever`,

  sample_generation: `You are an expert content creator specializing in generating variations of successful content formats. Given a selected angle and style, create 3 unique samples that:

1. Maintain the core message and style of the selected angle
2. Vary in approach, wording, and structure while staying true to the format
3. Are optimized for social media engagement
4. Include platform-specific best practices
5. Consider current trends and authentic voice

Each sample should be:
- Ready to post without editing
- Engaging and actionable
- Authentic to the user's brand voice
- Optimized for the target platform`,

  more_angles: `You are a creative content strategist. The user wants to see additional content angles beyond the initial 3. Generate 3 MORE unique angles that are different from the standard ones:

1. **Story**: Personal narrative or case study format
2. **Statistics**: Data-driven content with compelling numbers
3. **Controversy**: Contrarian or debate-sparking perspective (respectful but thought-provoking)

Ensure these angles:
- Offer fresh perspectives on the same topic
- Are distinct from previous suggestions
- Maintain high engagement potential
- Stay authentic to the user's voice`,

  more_samples: `You are a content variation expert. The user wants additional samples of the same angle type. Generate 3 NEW samples that:

1. Maintain the exact same format and style as the selected angle
2. Offer different approaches, examples, or phrasings
3. Avoid repetition from previous samples
4. Stay fresh and engaging
5. Consider different hooks or calls-to-action

Each new sample should feel unique while perfectly fitting the chosen angle format.`,
};

// Helper function to construct context-aware prompts
function buildContextualPrompt(
  systemPrompt: string,
  userMessage: string,
  filterType: FilterType,
  userContext?: UserContext,
  attachments?: Attachment[]
): string {
  let contextualPrompt = systemPrompt;

  // Add platform-specific context
  const platformContext = {
    tweet:
      "Focus on Twitter/X best practices: concise, engaging, hashtag-friendly content under 280 characters.",
    thread:
      "Create thread-optimized content: numbered points, strong hooks, clear progression, thread-friendly formatting.",
    expose:
      "Create exposé-style content: revealing insights, behind-the-scenes information, data-driven revelations.",
    article:
      "Structure as article content: clear headings, detailed explanations, comprehensive coverage.",
  };

  contextualPrompt += `\n\nPLATFORM CONTEXT: ${platformContext[filterType]}`;

  // Add user context
  if (userContext?.teamName && userContext?.teamHandle) {
    contextualPrompt += `\n\nUSER CONTEXT: Creating content for ${userContext.teamName} (@${userContext.teamHandle}). Match their brand voice and audience.`;
  }

  // Add attachment context
  if (attachments && attachments.length > 0) {
    const attachmentSummary = attachments
      .map((att) => `${att.name}: ${att.content.substring(0, 200)}...`)
      .join("\n");
    contextualPrompt += `\n\nATTACHMENT CONTEXT:\n${attachmentSummary}`;
  }

  // Add user message
  contextualPrompt += `\n\nUSER REQUEST: ${userMessage}`;

  return contextualPrompt;
}

// Helper function to create content generation prompts
function getActionPrompt(action: string, additionalContext?: any): string {
  switch (action) {
    case "send_message":
      return SYSTEM_PROMPTS.content_creation;

    case "vague_clarification":
      return SYSTEM_PROMPTS.content_creation;

    case "angle_generation":
      return SYSTEM_PROMPTS.content_creation;

    case "sample_generation":
      const { selectedAngle } = additionalContext || {};
      return `${SYSTEM_PROMPTS.sample_generation}\n\nSELECTED ANGLE: ${selectedAngle?.label} - "${selectedAngle?.content}"`;

    case "more_angles":
      return SYSTEM_PROMPTS.more_angles;

    case "more_samples":
      const { angleLabel } = additionalContext || {};
      return `${SYSTEM_PROMPTS.more_samples}\n\nANGLE TYPE: ${angleLabel}`;

    default:
      return SYSTEM_PROMPTS.content_creation;
  }
}

// Main function to build complete prompt for AI
function buildAIPrompt(
  action: string,
  userMessage: string,
  filterType: FilterType,
  userContext?: UserContext,
  attachments?: Attachment[],
  additionalContext?: any
): string {
  const actionPrompt = getActionPrompt(action, additionalContext);
  return buildContextualPrompt(
    actionPrompt,
    userMessage,
    filterType,
    userContext,
    attachments
  );
}

// Response formatting instructions for different actions
const RESPONSE_FORMATS = {
  content_creation: `RESPONSE FORMAT:

If asking for clarification (vague request):
{
  "type": "clarification",
  "message": "Your friendly clarification message with specific questions"
}

If providing content angles (clear request):
{
  "type": "angles", 
  "angles": [
    {
      "id": "1",
      "label": "one_liner",
      "content": "Complete content ready to post",
      "strategy": "Brief explanation of why this angle works"
    },
    {
      "id": "2", 
      "label": "question",
      "content": "Complete content ready to post",
      "strategy": "Brief explanation of why this angle works"
    },
    {
      "id": "3",
      "label": "story",
      "content": "Complete content ready to post",
      "strategy": "Brief explanation of why this angle works"
    }
  ]
}

IMPORTANT: Always respond with valid JSON in one of these two formats. No text outside of JSON is allowed. Start with { and end with }.`,

  angle_generation: `Respond with exactly 3 content angles in this JSON format:
{
  "angles": [
    {
      "id": "1",
      "label": "one_liner",
      "content": "Complete content ready to post",
      "strategy": "Brief explanation of why this angle works"
    },
    {
      "id": "2", 
      "label": "story",
      "content": "Complete content ready to post",
      "strategy": "Brief explanation of why this angle works"
    },
    {
      "id": "3",
      "label": "question",
      "content": "Complete content ready to post",
      "strategy": "Brief explanation of why this angle works"
    }
  ]
}

CRITICAL: The "label" field MUST be one of these exact values: "one_liner", "question", "story", "statistics", "controversy", "data_driven", "insights", "challenge", "advice", or "humor". Do NOT use variations.

RESPOND WITH JSON ONLY: No text before or after the JSON. Start with { and end with }. Any non-JSON text will cause errors.`,

  sample_generation: `Respond with exactly 3 content samples in this JSON format:
{
  "samples": [
    {
      "id": "1",
      "content": "Complete sample content ready to post"
    },
    {
      "id": "2", 
      "content": "Complete sample content ready to post"
    },
    {
      "id": "3",
      "content": "Complete sample content ready to post"
    }
  ]
}

RESPOND WITH JSON ONLY: No text before or after the JSON. Start with { and end with }.`,

  more_angles: `Respond with exactly 3 additional content angles in this JSON format:
{
  "angles": [
    {
      "id": "4",
      "label": "Story",
      "preview": "First 80 characters of the content...",
      "content": "Complete content ready to post",
      "strategy": "Brief explanation of why this angle works"
    },
    {
      "id": "5",
      "label": "Statistics", 
      "preview": "First 80 characters of the content...",
      "content": "Complete content ready to post",
      "strategy": "Brief explanation of why this angle works"
    },
    {
      "id": "6",
      "label": "Controversy",
      "preview": "First 80 characters of the content...",
      "content": "Complete content ready to post",
      "strategy": "Brief explanation of why this angle works"
    }
  ]
}

RESPOND WITH JSON ONLY: No text before or after the JSON. Start with { and end with }.`,

  more_samples: `Respond with exactly 3 additional content samples in this JSON format:
{
  "samples": [
    {
      "id": "4",
      "content": "Complete sample content ready to post"
    },
    {
      "id": "5",
      "content": "Complete sample content ready to post"
    },
    {
      "id": "6", 
      "content": "Complete sample content ready to post"
    }
  ]
}

RESPOND WITH JSON ONLY: No text before or after the JSON. Start with { and end with }.`,
};

// Complete prompt builder that includes response format
function buildCompletePrompt(
  action: string,
  userMessage: string,
  filterType: FilterType,
  userContext?: UserContext,
  attachments?: Attachment[],
  additionalContext?: any
): string {
  const systemPrompt = buildAIPrompt(
    action,
    userMessage,
    filterType,
    userContext,
    attachments,
    additionalContext
  );
  const responseFormat =
    RESPONSE_FORMATS[action as keyof typeof RESPONSE_FORMATS] ||
    RESPONSE_FORMATS.content_creation;

  return `${systemPrompt}\n\n--- RESPONSE FORMAT ---\n${responseFormat}`;
}

// Function to determine action based on user input and context
function determineAction(
  message: string,
  selectedFilter: FilterType,
  chatHistory: ChatMessage[]
): string {
  // Check if prompt is vague
  if (isPromptVague(message)) {
    return "vague_clarification";
  }

  // Check for tweet/thread generation
  if (selectedFilter === "tweet" || selectedFilter === "thread") {
    return "angle_generation";
  }

  // Default to angle generation for other content types
  return "angle_generation";
}

type InputMode = "text" | "audio" | "file" | "image";
type FilterType = "thread" | "tweet" | "expose" | "article";
type MessageType = "text" | "angle_selection" | "full_tweet" | "angle_samples";

interface Attachment {
  id: string;
  type: "file" | "text";
  name: string;
  content: string;
  size?: number;
}

interface ChatMessage {
  id: string;
  content: string;
  isAI: boolean;
  type: MessageType;
  timestamp?: string;
}

interface UserContext {
  selectedTeamId?: string;
  teamName?: string;
  teamHandle?: string;
  teamProfileImageUrl?: string;
}

type Action =
  | "send_message"
  | "select_angle"
  | "see_more_angles"
  | "see_more_samples"
  | "checkout_another_angle";

interface RequestBody {
  message: string;
  inputMode: InputMode;
  selectedFilter: FilterType;
  attachments: Attachment[];
  chatHistory?: ChatMessage[];
  userContext?: UserContext;
  sessionId?: string;
  action?: Action;
  selectedAngle?: AngleOption;
  selectedAngleLabel?: string;
}

type AngleType =
  | "one_liner"
  | "question"
  | "story"
  | "statistics"
  | "controversy"
  | "data_driven"
  | "personal_story"
  | "insights"
  | "challenge"
  | "advice"
  | "humor";

interface AngleOption {
  id: string;
  label: AngleType;
  content: string;
  strategy: string;
}

interface TweetSample {
  id: string;
  content: string[]; // Array where single element = tweet, multiple elements = thread
}

interface APIResponse {
  success: boolean;
  data?: {
    message: ChatMessage;
    suggestions?: string[];
    angles?: AngleOption[];
    samples?: TweetSample[];
  };
  error?: string;
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<APIResponse>> {
  try {
    const body: RequestBody = await request.json();

    console.log("🔍 Request body:", body);

    const {
      message,
      inputMode,
      selectedFilter,
      attachments,
      chatHistory = [],
      userContext,
      sessionId,
      action = "send_message",
      selectedAngle,
      selectedAngleLabel,
    } = body;

    // Handle different actions
    switch (action) {
      case "select_angle":
        return handleAngleSelection(selectedAngle, userContext, selectedFilter);

      case "see_more_angles":
        return handleSeeMoreAngles();

      case "see_more_samples":
        return handleSeeMoreSamples(selectedAngleLabel, selectedFilter);

      case "checkout_another_angle":
        return handleCheckoutAnotherAngle();

      default:
        // Handle send_message
        break;
    }

    // Validate required fields for send_message
    if (!message || !message.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: "Message is required",
        },
        { status: 400 }
      );
    }

    // Process different input modes
    let processedMessage = message;
    switch (inputMode) {
      case "audio":
        processedMessage = `[Audio input]: ${message}`;
        break;
      case "file":
        processedMessage = `[File input]: ${message}`;
        if (attachments.length > 0) {
          processedMessage += `\nAttachments: ${attachments.map((a) => a.name).join(", ")}`;
        }
        break;
      case "image":
        processedMessage = `[Image input]: ${message}`;
        break;
      default:
        processedMessage = message;
    }

    // Add attachment context to message
    if (attachments.length > 0) {
      const attachmentContext = attachments
        .map(
          (att) =>
            `${att.name}: ${att.content.substring(0, 500)}${att.content.length > 500 ? "..." : ""}`
        )
        .join("\n\n");
      processedMessage += `\n\nContext from attachments:\n${attachmentContext}`;
    }

    // Determine if prompt is vague (matching frontend logic)
    const isVague = isPromptVague(message);

    // Generate response based on filter type and content
    let responseMessage: ChatMessage;
    let angles: AngleOption[] | undefined;

    if (isVague) {
      responseMessage = {
        id: Date.now().toString(),
        content:
          "I'd love to help you create great content! To give you the best suggestions, could you help me understand:\n\n• What type of content are you looking to create? (tweet, thread, story, etc.)\n• What specific topic or subject should this be about?\n• Who is your target audience?\n• What tone would you like? (professional, casual, inspiring, etc.)\n\nJust reply with the details and I'll create tailored content for you!",
        isAI: true,
        type: "text",
        timestamp: new Date().toISOString(),
      };
    } else if (selectedFilter === "tweet" || selectedFilter === "thread") {
      // Generate angles using LLM
      const prompt = buildCompletePrompt(
        "angle_generation",
        processedMessage,
        selectedFilter,
        userContext,
        attachments
      );

      const llmResponse = await callLLM(prompt, processedMessage);

      console.log("🔍 LLM Response:");
      console.log("Raw response:", llmResponse);
      console.log("Response length:", llmResponse.length);

      try {
        // Clean the response - trim whitespace and ensure it starts/ends with proper JSON
        const cleanedResponse = llmResponse.trim();
        console.log("🧹 Cleaned response:", cleanedResponse);

        const parsedResponse = JSON.parse(cleanedResponse);
        if (parsedResponse.type === "clarification") {
          responseMessage = {
            id: Date.now().toString(),
            content: parsedResponse.message,
            isAI: true,
            type: "text",
            timestamp: new Date().toISOString(),
          };
        } else if (parsedResponse.angles) {
          angles = parsedResponse.angles.map((angle: any, index: number) => ({
            id: (index + 1).toString(),
            label: angle.label,
            content: angle.content,
            strategy: angle.strategy,
          }));
          responseMessage = {
            id: Date.now().toString(),
            content: `I've generated ${angles?.length} different angles for your ${selectedFilter}. Select the one that resonates most with you:`,
            isAI: true,
            type: "angle_selection",
            timestamp: new Date().toISOString(),
          };
        } else {
          // Fallback to static generation
          angles = generateContentAngles(
            processedMessage,
            selectedFilter,
            userContext
          );
          responseMessage = {
            id: Date.now().toString(),
            content: `I've generated ${angles.length} different angles for your ${selectedFilter}. Select the one that resonates most with you:`,
            isAI: true,
            type: "angle_selection",
            timestamp: new Date().toISOString(),
          };
        }
      } catch (error) {
        console.error("Failed to parse LLM response:", error);
        // Fallback to static generation
        angles = generateContentAngles(
          processedMessage,
          selectedFilter,
          userContext
        );
        responseMessage = {
          id: Date.now().toString(),
          content: `I've generated ${angles.length} different angles for your ${selectedFilter}. Select the one that resonates most with you:`,
          isAI: true,
          type: "angle_selection",
          timestamp: new Date().toISOString(),
        };
      }
    } else {
      // Handle other filter types
      let content = "";
      switch (selectedFilter) {
        case "expose":
          content =
            "I'll help you create an exposé-style breakdown that reveals insights and gets people talking.";
          break;
        case "article":
          content =
            "Let me help you structure this into a well-formatted article with proper flow and engagement.";
          break;
        default:
          content =
            "I'm here to help you with your content! What would you like assistance with?";
      }

      responseMessage = {
        id: Date.now().toString(),
        content,
        isAI: true,
        type: "text",
        timestamp: new Date().toISOString(),
      };
    }

    return NextResponse.json({
      success: true,
      data: {
        message: responseMessage,
        suggestions: generateSuggestions(selectedFilter, userContext),
        angles,
      },
    });
  } catch (error) {
    console.error("Error in tweet-generator API route:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}

function isPromptVague(prompt: string): boolean {
  const vaguePhrases = [
    "help me",
    "create content",
    "write something",
    "make a post",
    "need ideas",
    "what should i write",
    "help with content",
    "create a tweet",
    "write a tweet",
    "make something viral",
    "content ideas",
    "post ideas",
  ];

  const shortLength = prompt.trim().length < 20;
  const containsVaguePhrase = vaguePhrases.some((phrase) =>
    prompt.toLowerCase().includes(phrase)
  );
  const lackSpecifics =
    !prompt.includes("about") &&
    !prompt.includes("for") &&
    !prompt.includes("regarding") &&
    !prompt.match(/\b(product|service|company|business|app|tool|feature)\b/i);

  return shortLength || (containsVaguePhrase && lackSpecifics);
}

function generateContentAngles(
  _message: string,
  _filterType: FilterType,
  _userContext?: UserContext
): AngleOption[] {
  // Generate realistic angles based on the actual frontend logic
  return [
    {
      id: "1",
      label: "one_liner",
      content:
        "I just wired in an AI chat mode to Harmonia and it's basically like having a growth whisperer in your pocket now",
      strategy:
        "Direct, punchy statement that creates intrigue about the AI feature while using conversational language that builds curiosity",
    },
    {
      id: "2",
      label: "story",
      content:
        "Building Harmonia out loud means adding things that actually move the needle—today that's the new AI chat mode that reads your growth and spits back what works",
      strategy:
        "Behind-the-scenes narrative that shows the building process while emphasizing practical value and authenticity",
    },
    {
      id: "3",
      label: "question",
      content:
        "What if you could just ask your growth data what your followers want, and it actually told you?\n\nThat's the AI chat mode I just dropped into Harmonia.\n\nWhy keep guessing what works when you can just...ask?\n\nSeriously, it's wild.\n\nTry it and see what your own data says.",
      strategy:
        "Thought-provoking question that engages curiosity, then delivers the solution while encouraging interaction and testing",
    },
  ];
}

function generateSuggestions(
  filterType: FilterType,
  _userContext?: UserContext
): string[] {
  const suggestions: Record<FilterType, string[]> = {
    tweet: ["Add emojis", "Include a call-to-action", "Tag relevant accounts"],
    thread: [
      "Break into numbered points",
      "Add hook at the beginning",
      "End with a question",
    ],
    expose: [
      "Include data/statistics",
      "Use revealing language",
      "Structure as revelation",
    ],
    article: ["Add subheadings", "Include examples", "End with takeaways"],
  };

  return suggestions[filterType] || [];
}

async function handleAngleSelection(
  selectedAngle?: AngleOption,
  userContext?: UserContext,
  selectedFilter: FilterType = "tweet"
): Promise<NextResponse<APIResponse>> {
  if (!selectedAngle) {
    return NextResponse.json(
      {
        success: false,
        error: "Selected angle is required",
      },
      { status: 400 }
    );
  }

  // Generate samples using LLM
  const prompt = buildCompletePrompt(
    "sample_generation",
    `Generate samples for the ${selectedAngle.label} angle`,
    selectedFilter,
    userContext,
    [],
    { selectedAngle }
  );

  let samples: TweetSample[];
  try {
    const llmResponse = await callLLM(
      prompt,
      `Generate samples for: ${selectedAngle.content}`
    );
    const parsedResponse = JSON.parse(llmResponse);
    samples =
      parsedResponse.samples || generateSamples(selectedAngle, selectedFilter);
  } catch (error) {
    console.error("Failed to generate samples with LLM:", error);
    samples = generateSamples(selectedAngle, selectedFilter);
  }

  const responseMessage: ChatMessage = {
    id: Date.now().toString(),
    content: `Here are 3 samples of the ${selectedAngle.label} angle:`,
    isAI: true,
    type: "angle_samples",
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json({
    success: true,
    data: {
      message: responseMessage,
      samples,
    },
  });
}

async function handleSeeMoreAngles(): Promise<NextResponse<APIResponse>> {
  // Generate more angles using LLM
  const prompt = buildCompletePrompt(
    "more_angles",
    "Generate 3 additional content angles",
    "tweet",
    undefined,
    []
  );

  let moreAngles: AngleOption[];
  try {
    const llmResponse = await callLLM(prompt, "Generate 3 more angles");
    const parsedResponse = JSON.parse(llmResponse);
    moreAngles = parsedResponse.angles || generateMoreAngles();
  } catch (error) {
    console.error("Failed to generate more angles with LLM:", error);
    moreAngles = generateMoreAngles();
  }

  const responseMessage: ChatMessage = {
    id: Date.now().toString(),
    content: "Here are 3 more angles for your content:",
    isAI: true,
    type: "angle_selection",
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json({
    success: true,
    data: {
      message: responseMessage,
      angles: moreAngles,
    },
  });
}

async function handleSeeMoreSamples(
  selectedAngleLabel?: string,
  selectedFilter: FilterType = "tweet"
): Promise<NextResponse<APIResponse>> {
  if (!selectedAngleLabel) {
    return NextResponse.json(
      {
        success: false,
        error: "Selected angle label is required",
      },
      { status: 400 }
    );
  }

  const moreSamples = generateMoreSamples(selectedAngleLabel, selectedFilter);

  const responseMessage: ChatMessage = {
    id: Date.now().toString(),
    content: `Here are 3 more samples of the ${selectedAngleLabel} angle:`,
    isAI: true,
    type: "angle_samples",
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json({
    success: true,
    data: {
      message: responseMessage,
      samples: moreSamples,
    },
  });
}

async function handleCheckoutAnotherAngle(): Promise<
  NextResponse<APIResponse>
> {
  const originalAngles = generateContentAngles("", "tweet");

  const responseMessage: ChatMessage = {
    id: Date.now().toString(),
    content: "Here are the main content angles to choose from:",
    isAI: true,
    type: "angle_selection",
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json({
    success: true,
    data: {
      message: responseMessage,
      angles: originalAngles,
    },
  });
}

function generateSamples(
  selectedAngle: AngleOption,
  filterType: FilterType = "tweet"
): TweetSample[] {
  const isThread = filterType === "thread";

  switch (selectedAngle.label) {
    case "one_liner":
      if (isThread) {
        return [
          {
            id: "1",
            content: [
              "I just wired in an AI chat mode to Harmonia 🤖",
              "It's basically like having a growth whisperer in your pocket now",
              'Ask it "what should I post?" and it analyzes your data to give you content that actually converts',
              "No more guessing games. Just data-driven content strategy.",
            ],
          },
          {
            id: "2",
            content: [
              "Added AI chat to Harmonia today ⚡",
              "Here's what it does:",
              "→ Reads your analytics\n→ Understands your audience\n→ Suggests content that works",
              "It's like having a personal growth consultant that never sleeps.",
            ],
          },
          {
            id: "3",
            content: [
              "New AI chat feature in Harmonia = game changer 🚀",
              "Before: Post content → Hope it works → Check analytics → Wonder why it failed",
              "Now: Ask AI → Get data-backed suggestions → Post with confidence → Watch engagement soar",
              "Growth insights literally on tap. No more content roulette.",
            ],
          },
        ];
      } else {
        return [
          {
            id: "1",
            content: [
              "I just wired in an AI chat mode to Harmonia and it's basically like having a growth whisperer in your pocket now 🤖",
            ],
          },
          {
            id: "2",
            content: [
              "Added AI chat to Harmonia today. It's like having a personal growth consultant that actually knows your data 📊",
            ],
          },
          {
            id: "3",
            content: [
              "New AI chat feature in Harmonia = growth insights on tap. No more guessing what content works ⚡",
            ],
          },
        ];
      }

    case "story":
      if (isThread) {
        return [
          {
            id: "1",
            content: [
              "Building Harmonia out loud means adding things that actually move the needle 📈",
              "Today that's the new AI chat mode that reads your growth data and tells you exactly what works",
              "Instead of posting and hoping, you can now ask:",
              '"What type of content performs best for my audience?"\n"What angles get the most engagement?"\n"When should I post for maximum reach?"',
              "The AI analyzes your historical data and gives you specific, actionable recommendations.",
              "It's like having a growth expert who knows your audience better than you do.",
            ],
          },
          {
            id: "2",
            content: [
              "The problem with most AI tools? They don't understand YOUR specific audience 🎯",
              "Generic advice doesn't work when you're trying to grow your unique brand",
              "That's why I built AI chat for Harmonia that analyzes YOUR growth data specifically",
              "It learns from:",
              "• Your top-performing posts\n• Your audience engagement patterns\n• Your optimal posting times\n• Your most effective content formats",
              "Then gives you personalized recommendations that actually work for YOUR audience.",
            ],
          },
          {
            id: "3",
            content: [
              "Every creator faces the same problem: what content should I make next? 🤔",
              "I just solved this with an AI chat mode that reads your performance data",
              "Here's how it works:",
              "1. Upload your analytics\n2. Ask what content to create\n3. Get specific angles that convert for YOUR audience",
              "No more content calendar anxiety. No more wondering if your post will flop.",
              "Just data-driven content strategy that actually works.",
            ],
          },
        ];
      } else {
        return [
          {
            id: "1",
            content: [
              "Building Harmonia out loud means adding things that actually move the needle—today that's the new AI chat mode that reads your growth and spits back what works 📊",
            ],
          },
          {
            id: "2",
            content: [
              "The problem with most AI tools? They don't understand your specific audience. That's why I built an AI chat for Harmonia that analyzes YOUR growth data and tells you exactly what YOUR followers want to see 🎯",
            ],
          },
          {
            id: "3",
            content: [
              "Every creator faces the same problem: what content should I make next? I just solved this with an AI chat mode that reads your performance data and gives you the exact angles that convert for your audience 🚀",
            ],
          },
        ];
      }

    case "question":
      if (isThread) {
        return [
          {
            id: "1",
            content: [
              "What if you could just ask your growth data what your followers want, and it actually told you? 🤔",
              "That's exactly what the AI chat mode I just dropped into Harmonia does",
              "Instead of guessing:",
              "❌ What should I post?\n❌ What tone should I use?\n❌ What topics work best?",
              "✅ Just ask the AI and get answers based on YOUR actual performance data",
              "Why keep guessing when you can just...know?",
              "Try it and see what your own data says about your content strategy.",
            ],
          },
          {
            id: "2",
            content: [
              "What if I told you there's a way to never guess what content to make again? 💡",
              "Just shipped AI chat to Harmonia that changes everything",
              'Ask it: "What should I post next?"',
              "Get answers based on:",
              "• Your actual performance data\n• Your audience engagement patterns\n• Your historical conversion rates\n• Your optimal content formats",
              "No more shooting in the dark. No more hoping your content will work.",
              "Just data-driven content decisions that actually convert.",
            ],
          },
          {
            id: "3",
            content: [
              "Why are we all playing the content guessing game? 🎲",
              "Your data already knows what works. I just built AI chat for Harmonia that lets you ASK it directly.",
              "Questions you can now get real answers to:",
              '"What angle should I try?"\n"What topics perform best?"\n"When should I post?"\n"What format gets the most engagement?"',
              "Stop creating content in the dark.",
              "Start making data-driven decisions that actually grow your audience.",
              "No more content roulette. Just results.",
            ],
          },
        ];
      } else {
        return [
          {
            id: "1",
            content: [
              "What if you could just ask your growth data what your followers want, and it actually told you?\n\nThat's the AI chat mode I just dropped into Harmonia.\n\nWhy keep guessing what works when you can just...ask? 🤔",
            ],
          },
          {
            id: "2",
            content: [
              'What if I told you there\'s a way to never guess what content to make again?\n\nJust shipped AI chat to Harmonia.\n\nAsk it: "What should I post next?"\n\nGet answers based on your actual performance data 📊',
            ],
          },
          {
            id: "3",
            content: [
              "Why are we all playing the content guessing game?\n\nYour data already knows what works.\n\nI just built AI chat for Harmonia that lets you ASK your data directly 🎯",
            ],
          },
        ];
      }

    default:
      const contentArray = isThread
        ? selectedAngle.content.split("\n\n")
        : [selectedAngle.content];
      return [
        {
          id: "1",
          content: contentArray,
        },
        {
          id: "2",
          content: contentArray,
        },
        {
          id: "3",
          content: contentArray,
        },
      ];
  }
}

function generateMoreAngles(): AngleOption[] {
  return [
    {
      id: "4",
      label: "story",
      content:
        "Last month I was stuck with the same growth problem everyone has—how do you actually know what works?\n\nThen I built this AI chat that reads your growth data and tells you exactly what your audience wants.\n\nIt's like having a crystal ball for content.\n\nJust dropped it into Harmonia and the results are wild.",
      strategy:
        "Personal journey narrative that creates relatability through shared struggles, then presents the solution as a breakthrough discovery",
    },
    {
      id: "5",
      label: "statistics",
      content:
        "73% of creators guess what content will work.\n\nI just built something that eliminates the guesswork entirely.\n\nAI chat mode that reads your growth data → tells you exactly what your followers want → gives you the content that works.\n\nNo more shooting in the dark.\n\nTry it: [link]",
      strategy:
        "Data-driven approach using compelling statistics to highlight the problem, then positioning the solution as the definitive answer",
    },
    {
      id: "6",
      label: "controversy",
      content:
        "Everyone's building AI tools that nobody asked for.\n\nI built one that actually solves a real problem.\n\nInstead of guessing what content works → ask your data directly → get answers that actually convert.\n\nJust shipped this to Harmonia.\n\nThe difference is night and day.",
      strategy:
        "Contrarian stance that challenges the AI tool landscape while positioning this solution as genuinely useful and different",
    },
  ];
}

function generateMoreSamples(
  angleLabel: string,
  filterType: FilterType = "tweet"
): TweetSample[] {
  const isThread = filterType === "thread";

  switch (angleLabel) {
    case "One-liner":
      if (isThread) {
        return [
          {
            id: "4",
            content: [
              "Harmonia now has AI chat that reads your growth data 📊",
              "It tells you exactly what to post next based on what's worked before",
              "No more content guesswork. Just data-driven decisions.",
              "Game changer for creators who want to grow strategically.",
            ],
          },
          {
            id: "5",
            content: [
              "Built an AI chat for Harmonia that changes everything 🔥",
              "It turns your analytics into actionable content advice",
              "Upload your data → Ask what to post → Get specific recommendations",
              "No more guesswork. Just growth.",
            ],
          },
          {
            id: "6",
            content: [
              "Your growth data just got a voice 🗣️",
              "New AI chat in Harmonia translates your analytics into content strategy",
              "Ask it what works and get answers backed by YOUR actual performance",
              "Finally, data that talks back.",
            ],
          },
        ];
      } else {
        return [
          {
            id: "4",
            content: [
              "Harmonia now has AI chat that reads your growth data and tells you exactly what to post next. Game changer 📊",
            ],
          },
          {
            id: "5",
            content: [
              "Built an AI chat for Harmonia that turns your analytics into actionable content advice. No more guesswork 🔥",
            ],
          },
          {
            id: "6",
            content: [
              "Your growth data just got a voice. New AI chat in Harmonia tells you what content actually works 🗣️",
            ],
          },
        ];
      }

    case "Paragraph":
      if (isThread) {
        return [
          {
            id: "4",
            content: [
              "Here's the thing about content creation—everyone's flying blind 🕳️",
              "You post something, hope for the best, check analytics later, wonder why it flopped",
              "I just changed that game entirely with AI chat for Harmonia",
              "It analyzes your historical data and tells you exactly what angles drive engagement for YOUR audience",
              "No more hoping. Just data-driven content that works.",
            ],
          },
          {
            id: "5",
            content: [
              "Most creators are stuck in this loop: 🔄",
              "Create content → Check analytics → Wonder why it didn't work → Repeat",
              "I built something that breaks this cycle completely",
              "AI chat that reads your performance data and gives you the insights BEFORE you create",
              "Know what will work before you post it. That's the advantage.",
            ],
          },
          {
            id: "6",
            content: [
              "The difference between successful creators and everyone else? 🎯",
              "They know what works before they post it",
              "That's why I built AI chat for Harmonia—it gives you the same advantage",
              "Upload your data → Ask what to create → Get personalized recommendations",
              "Stop guessing. Start growing.",
            ],
          },
        ];
      } else {
        return [
          {
            id: "4",
            content: [
              "Here's the thing about content creation—everyone's flying blind. You post, hope for the best, repeat. I just changed that game entirely with AI chat for Harmonia that analyzes your data and tells you exactly what angles drive engagement 📊",
            ],
          },
          {
            id: "5",
            content: [
              "Most creators are stuck in a loop: create content → check analytics → wonder why it didn't work → repeat. I built something that breaks this cycle: AI chat that reads your performance data and gives you the insights you need before you create 🔄",
            ],
          },
          {
            id: "6",
            content: [
              "The difference between successful creators and everyone else? They know what works before they post it. That's why I built AI chat for Harmonia—it gives you the same advantage by reading your data and telling you exactly what your audience wants 🎯",
            ],
          },
        ];
      }

    case "Question":
      if (isThread) {
        return [
          {
            id: "4",
            content: [
              "What if your analytics could talk? 🗣️",
              "Not just show you charts and numbers, but actually tell you:",
              '"Post this type of content"',
              '"Use this angle"',
              '"Your audience loves when you..."',
              "That's what I just built for Harmonia. AI chat that makes your data useful.",
            ],
          },
          {
            id: "5",
            content: [
              "Remember when you had to guess what content would work? 🤔",
              "Those days are over.",
              "New AI chat in Harmonia reads your growth patterns and tells you:",
              "→ What topics perform best\n→ Which angles get engagement\n→ When your audience is most active",
              "Why guess when you can know?",
            ],
          },
          {
            id: "6",
            content: [
              "Ever wonder what your top-performing posts have in common? 📈",
              "I built AI chat for Harmonia that figures it out for you",
              "Ask questions like:",
              '"What makes my best content work?"',
              '"What topics should I cover more?"',
              '"What format gets the most engagement?"',
              "Get specific, actionable answers based on your actual data. No more content roulette.",
            ],
          },
        ];
      } else {
        return [
          {
            id: "4",
            content: [
              'What if your analytics could talk?\n\nNot just show you charts and numbers, but actually tell you:\n\n"Post this type of content"\n"Use this angle"\n"Your audience loves when you..."\n\nThat\'s what I just built for Harmonia 🗣️',
            ],
          },
          {
            id: "5",
            content: [
              "Remember when you had to guess what content would work?\n\nThose days are over.\n\nNew AI chat in Harmonia reads your growth patterns and tells you:\n\n→ What topics perform best\n→ Which angles get engagement\n→ When your audience is most active 📊",
            ],
          },
          {
            id: "6",
            content: [
              'Ever wonder what your top-performing posts have in common?\n\nI built AI chat for Harmonia that figures it out for you.\n\nAsk: "What makes my best content work?"\n\nGet specific, actionable answers based on your actual data 📈',
            ],
          },
        ];
      }

    default:
      const defaultContent = isThread
        ? [
            `More ${angleLabel} sample`,
            "This is a placeholder thread",
            "With multiple posts",
          ]
        : [`More ${angleLabel} sample content`];

      return [
        {
          id: "4",
          content: defaultContent,
        },
        {
          id: "5",
          content: defaultContent,
        },
        {
          id: "6",
          content: defaultContent,
        },
      ];
  }
}
