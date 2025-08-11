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
  **personal_story**: Personal experience or journey narrative that builds connection
  **insights**: Educational content sharing knowledge, tips, or industry wisdom
  **challenge**: Content that challenges assumptions, norms, or conventional thinking
  **advice**: Practical guidance, recommendations, or how-to content
  **humor**: Light-hearted, entertaining content that uses wit or comedy

IMPORTANT: The "label" field in your JSON response MUST be one of these exact values: "one_liner", "question", "story", "statistics", "controversy", "data_driven", "personal_story", "insights", "challenge", "advice", or "humor". Do NOT use variations like "Personal story", "Question-based", etc.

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

  sample_generation: `You are an expert content strategist and copywriter specializing in creating high-converting content variations. Your role is to take a successful content angle and create 3 unique, engaging variations that maintain the core strategy while offering different approaches.

CRITICAL ANALYSIS FIRST:
Analyze the provided selected angle to understand:
- The core message and value proposition
- The emotional trigger being used (curiosity, fear, excitement, etc.)
- The structural format (one-liner, question, story, etc.)
- The target audience and their pain points
- The specific hook and call-to-action approach

CONTENT VARIATION REQUIREMENTS:
Create exactly 3 samples that:

1. **MAINTAIN CORE STRATEGY**: Keep the same fundamental angle, message, and emotional appeal
2. **VARY THE DELIVERY**: Use different:
   - Opening hooks (but same emotional trigger)
   - Phrasing and word choice (but same tone)
   - Examples or metaphors (but same concept)
   - Structural flow (but same format type)
   
3. **OPTIMIZE FOR ENGAGEMENT**: Each variation must:
   - Start with a compelling hook that stops scrolling
   - Include specific, concrete details (not generic statements)
   - Have clear value propositions
   - End with implicit or explicit engagement drivers
   - Use conversational, authentic language

4. **PLATFORM OPTIMIZATION**:
   - For Twitter: Punchy, scannable, quotable content under 280 chars
   - For Threads: Clear progression, numbered points, thread-friendly structure
   - Use line breaks strategically for readability
   - Include power words that drive action

5. **AUTHENTICITY REQUIREMENTS**:
   - Sound natural and conversational (not robotic or salesy)
   - Match the user's established voice and tone
   - Include personality and unique perspective
   - Avoid corporate speak or generic marketing language

CONTENT QUALITY STANDARDS:
- Each sample must be SIGNIFICANTLY different in wording and approach
- Avoid repetitive phrases or structures across the 3 samples
- Make each variation standalone valuable
- Ensure each could perform well independently
- No hashtags whatsoever
- No em dashes unless absolutely necessary
- Use active voice and strong verbs
- Include specific, concrete details over generic statements

CRITICAL JSON REQUIREMENT: You MUST respond with ONLY valid JSON. Do not include any text before or after the JSON. Do not include explanations, introductions, or commentary. Start your response with { and end with }. Any response that is not pure JSON will be rejected.`,

  more_angles: `You are an expert content strategist and creative director specializing in generating diverse, high-quality content angles. The user has seen the initial content angles and wants to explore MORE angle options for the same original request.

CRITICAL UNDERSTANDING:
The user wants to see additional angle options beyond what they initially saw. They want fresh perspectives and different approaches to the same core content request, giving them more variety to choose from.

CONVERSATION CONTEXT ANALYSIS (CRITICAL):
You will be provided with:
- ORIGINAL USER REQUEST: The initial request that started this conversation
- PREVIOUSLY SHOWN ANGLES: Information about angles that were already presented
- USER CONTEXT: Brand voice, audience, and platform information
- PLATFORM TYPE: Whether this is for tweet, thread, article, or exposé

You MUST:
1. Analyze the original request to understand the core topic, goals, and desired outcome
2. Consider what angles were likely shown initially (typically one_liner, question, story)
3. Generate completely DIFFERENT angle types that offer fresh perspectives
4. Ensure the new angles address the same core request but from different approaches
5. Provide angles that might appeal to different segments of their audience

ANGLE GENERATION REQUIREMENTS:
Create exactly 3 NEW content angles that:

1. **USE DIFFERENT ANGLE TYPES**: 
   Choose from angles likely NOT shown initially. Focus on:
   - **statistics**: Data-driven content with compelling numbers/facts
   - **controversy**: Respectful contrarian or debate-sparking perspective
   - **data_driven**: Analytics and metrics-focused content
   - **personal_story**: Personal experience or journey narrative
   - **insights**: Educational content sharing knowledge or tips
   - **challenge**: Content that challenges assumptions or norms
   - **advice**: Practical guidance and how-to content
   - **humor**: Light-hearted, entertaining content with wit

2. **MAINTAIN RELEVANCE TO ORIGINAL REQUEST**:
   - Address the same core topic and goals from the original request
   - Stay aligned with the user's intended message and purpose
   - Match the selected platform requirements and audience

3. **OFFER COMPLETELY DIFFERENT APPROACHES**:
   - Use different emotional triggers than initially shown
   - Explore different aspects or benefits of the same core concept
   - Provide alternative hooks and engagement strategies
   - Show the topic from new angles the user might not have considered

4. **OPTIMIZE FOR VARIETY AND DISCOVERY**:
   - Help the user see their topic from perspectives they hadn't considered
   - Offer complementary approaches that might resonate with different audience segments
   - Include angles that could perform differently than their initial choices
   - Provide fresh creative directions for the same underlying message

5. **PLATFORM AND AUDIENCE ALIGNMENT**:
   - Match the user's selected platform requirements (tweet vs thread vs article vs exposé)
   - Consider the user's brand voice and established tone
   - Ensure all angles are appropriate for their professional context
   - Optimize for engagement on the target platform

CONTENT QUALITY STANDARDS:
- Each angle must offer a genuinely different approach to the same core request
- All content should be ready-to-post without editing
- Language must be conversational and match the user's established voice
- Include specific, concrete details over generic statements
- No hashtags whatsoever
- No em dashes unless absolutely necessary
- Use active voice and compelling hooks
- Ensure each angle could perform well independently

CRITICAL JSON REQUIREMENT: You MUST respond with ONLY valid JSON. Do not include any text before or after the JSON. Do not include explanations, introductions, analysis, or commentary. Start your response with { and end with }. Any response that is not pure JSON will be rejected.`,

  more_samples: `You are an expert content strategist and copywriter specializing in creating additional high-quality variations of successful content angles. The user has already seen some samples and wants MORE variations of the same angle type.

CRITICAL UNDERSTANDING:
You are creating ADDITIONAL samples of a specific angle type (one-liner, question, story, etc.). The user wants more variety within the SAME angle format, not different angle types.

CONVERSATION CONTEXT ANALYSIS (CRITICAL):
You will be provided with:
- ORIGINAL USER REQUEST: The initial request that started this conversation
- SELECTED ANGLE DETAILS: The specific angle that was chosen (type, content, strategy)
- PREVIOUS SAMPLES: The 3 samples already shown to the user

You MUST:
1. Analyze the original request to understand the core topic and context
2. Study the selected angle to understand the format, message, and strategy
3. Review all previous samples to avoid ANY repetition in content, phrasing, or approach
4. Create samples that build on the conversation flow and context

CONTENT ANALYSIS REQUIREMENTS:
Before creating samples, understand:
- The specific angle type being requested (one-liner, question, story, statistics, etc.)
- The core message and value proposition from the ORIGINAL REQUEST
- The emotional trigger and engagement strategy of the SELECTED ANGLE
- The target platform requirements (Twitter vs Thread formatting)
- The user's voice and brand context from the conversation
- What has ALREADY been shown to avoid repetition

SAMPLE GENERATION REQUIREMENTS:
Create exactly 3 NEW samples that:

1. **MAINTAIN ANGLE CONSISTENCY**:
   - Keep the exact same angle format (if it's a question, all 3 must be questions)
   - Preserve the core message and value proposition
   - Use the same emotional trigger approach
   - Match the same structural pattern

2. **MAXIMIZE VARIATION WITHIN FORMAT**:
   - Use completely different opening hooks (but same hook type)
   - Employ different vocabulary and phrasing
   - Include different examples, metaphors, or analogies
   - Vary the specific wording while keeping the same tone
   - Use different calls-to-action or engagement drivers

3. **AVOID ALL REPETITION WITH PREVIOUS SAMPLES**:
   - No overlapping phrases, words, or concepts from the PROVIDED previous samples
   - Different specific details and examples than those already used
   - Unique word choices and sentence structures not seen before
   - Fresh perspectives on the same core concept from the ORIGINAL REQUEST
   - Novel approaches to the same angle strategy that complement but don't repeat previous samples

4. **OPTIMIZE FOR HIGH ENGAGEMENT**:
   - Start with compelling, scroll-stopping hooks
   - Include specific, concrete details (not generic statements)
   - Use conversational, authentic language
   - Add personality and unique voice elements
   - End with strong engagement drivers

5. **PLATFORM-SPECIFIC OPTIMIZATION**:
   - For Twitter: Punchy, quotable content under 280 characters
   - For Threads: Clear progression with thread-friendly structure
   - Use strategic line breaks for readability
   - Include power words and action triggers
   - Maintain platform-appropriate formatting

QUALITY STANDARDS:
- Each sample must be significantly different from previous ones
- All content must be ready-to-post without editing
- Language must be natural and conversational (not robotic)
- Avoid corporate speak or generic marketing language
- Include specific, actionable details over vague concepts
- No hashtags whatsoever
- No em dashes unless absolutely necessary
- Use active voice and strong verbs

CRITICAL CONTEXT AWARENESS:
- Consider the user's brand voice and audience
- Match the established tone from previous content
- Ensure cultural and industry relevance
- Maintain authenticity to the user's perspective
- Stay consistent with their content strategy

CRITICAL JSON REQUIREMENT: You MUST respond with ONLY valid JSON. Do not include any text before or after the JSON. Do not include explanations, introductions, analysis, or commentary. Start your response with { and end with }. Any response that is not pure JSON will be rejected.`,

  checkout_another_angle: `You are an expert content strategist and creative director specializing in generating fresh content angles. The user has been exploring samples from one angle and now wants to see different angle options for the same original request.

CRITICAL UNDERSTANDING:
The user wants to return to the angle selection phase but with DIFFERENT angle options than what they initially saw. They want fresh perspectives on their original content request.

CONVERSATION CONTEXT ANALYSIS (CRITICAL):
You will be provided with:
- ORIGINAL USER REQUEST: The initial request that started this conversation
- PREVIOUSLY SHOWN ANGLES: The angles that were already presented to the user
- USER CONTEXT: Brand voice, audience, and platform information
- CONVERSATION FLOW: The path the user has taken through the content creation process

You MUST:
1. Analyze the original request to understand the core topic, goals, and context
2. Review what angles were previously shown to avoid repetition
3. Generate completely NEW angle options that offer fresh perspectives
4. Ensure the new angles are relevant to the original request but approach it differently
5. Consider what the user might be looking for that the previous angles didn't provide

ANGLE GENERATION REQUIREMENTS:
Create exactly 3 NEW content angles that:

1. **MAINTAIN RELEVANCE TO ORIGINAL REQUEST**:
   - Address the same core topic and goals from the original request
   - Stay aligned with the user's intended message and purpose
   - Match the selected platform and audience requirements

2. **OFFER COMPLETELY DIFFERENT APPROACHES**:
   - Use different angle types than previously shown (if they saw one-liner, question, story - show statistics, controversy, insights)
   - Approach the same topic from different emotional triggers
   - Provide alternative hooks and engagement strategies
   - Explore different aspects or benefits of the same core concept

3. **AVOID ALL PREVIOUS REPETITION**:
   - No overlapping angle types with what was previously shown
   - Different emotional approaches and engagement strategies
   - Fresh perspectives on the same underlying message
   - Novel hooks and content structures

4. **OPTIMIZE FOR FRESH DISCOVERY**:
   - Help the user see their topic from new angles they hadn't considered
   - Offer complementary but distinct approaches to the same goal
   - Provide options that might resonate with different segments of their audience
   - Include angles that could perform differently than their initial choices

5. **PLATFORM AND AUDIENCE ALIGNMENT**:
   - Match the user's selected platform requirements (tweet vs thread vs article)
   - Consider the user's brand voice and audience context
   - Ensure all angles are appropriate for the user's professional context
   - Optimize for engagement on the target platform

ANGLE TYPE SELECTION:
Choose from these angle types, ensuring variety and avoiding previous selections:
- **one_liner**: Punchy, concise, attention-grabbing content
- **question**: Thought-provoking format that encourages interaction
- **story**: Personal narrative or compelling story format
- **statistics**: Data-driven content with compelling numbers/facts
- **controversy**: Respectful contrarian or debate-sparking perspective
- **data_driven**: Analytics and metrics-focused content
- **personal_story**: Personal experience or journey narrative that builds connection
- **insights**: Educational content sharing knowledge or tips
- **challenge**: Content that challenges assumptions or norms
- **advice**: Practical guidance and how-to content
- **humor**: Light-hearted, entertaining content with wit

CONTENT QUALITY STANDARDS:
- Each angle must offer a genuinely different approach to the same core request
- All content should be ready-to-post without editing
- Language must be conversational and match the user's established voice
- Include specific, concrete details over generic statements
- No hashtags whatsoever
- No em dashes unless absolutely necessary
- Use active voice and compelling hooks

CRITICAL JSON REQUIREMENT: You MUST respond with ONLY valid JSON. Do not include any text before or after the JSON. Do not include explanations, introductions, analysis, or commentary. Start your response with { and end with }. Any response that is not pure JSON will be rejected.`,
};

// Helper functions to extract context from chat history
function extractOriginalRequest(chatHistory: ChatMessage[]): string {
  // Find the first user message (original request)
  const firstUserMessage = chatHistory.find(msg => !msg.isAI && msg.type === "text");
  return firstUserMessage?.content || "";
}

function extractSelectedAngleFromHistory(chatHistory: ChatMessage[], angleLabel: string): AngleOption | null {
  // Look for angle selection messages to find the selected angle details
  for (const message of chatHistory) {
    if (message.isAI && message.type === "angle_selection") {
      // This would contain the angles array - we need to find it in the data structure
      // For now, return null as we'll need to pass this separately
      return null;
    }
  }
  return null;
}

function extractPreviousSamples(chatHistory: ChatMessage[], angleLabel: string): TweetSample[] {
  // Look for the most recent angle_samples message for this angle
  for (let i = chatHistory.length - 1; i >= 0; i--) {
    const message = chatHistory[i];
    if (message.isAI && message.type === "angle_samples") {
      // We need to extract samples from the message data - for now return empty
      // This will need to be passed as additional context
      return [];
    }
  }
  return [];
}

// Helper function to construct context-aware prompts
function buildContextualPrompt(
  systemPrompt: string,
  userMessage: string,
  filterType: FilterType,
  userContext?: UserContext,
  attachments?: Attachment[],
  additionalContext?: any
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

  // Add additional context based on action type
  if (additionalContext) {
    if (additionalContext.originalRequest) {
      contextualPrompt += `\n\nORIGINAL USER REQUEST: ${additionalContext.originalRequest}`;
    }
    if (additionalContext.selectedAngle) {
      const angle = additionalContext.selectedAngle;
      contextualPrompt += `\n\nSELECTED ANGLE DETAILS:
- Type: ${angle.label}
- Content: ${angle.content}
- Strategy: ${angle.strategy}`;
    }
    if (additionalContext.previousSamples && additionalContext.previousSamples.length > 0) {
      const samplesText = additionalContext.previousSamples
        .map((sample: TweetSample, index: number) => 
          `Sample ${index + 1}: ${Array.isArray(sample.content) ? sample.content.join(' → ') : sample.content}`
        )
        .join('\n');
      contextualPrompt += `\n\nPREVIOUS SAMPLES (AVOID REPETITION):
${samplesText}`;
    }
    if (additionalContext.previouslyShownAngles && additionalContext.previouslyShownAngles.length > 0) {
      contextualPrompt += `\n\nPREVIOUSLY SHOWN ANGLES (AVOID REPETITION): ${additionalContext.previouslyShownAngles.join(', ')}`;
    }
    
    if (additionalContext.chatHistory && additionalContext.chatHistory.length > 0) {
      const chatHistoryText = additionalContext.chatHistory
        .map((msg: ChatMessage) => `${msg.isAI ? 'AI' : 'User'}: ${msg.content}`)
        .join('\n');
      contextualPrompt += `\n\nPREVIOUS CHAT HISTORY (AVOID REPEATING ANY ANGLES SHOWN):
${chatHistoryText}`;
    }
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

    case "checkout_another_angle":
      return SYSTEM_PROMPTS.checkout_another_angle;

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

CRITICAL: The "label" field MUST be one of these exact values: "one_liner", "question", "story", "statistics", "controversy", "data_driven", "personal_story", "insights", "challenge", "advice", or "humor". Do NOT use variations.

RESPOND WITH JSON ONLY: No text before or after the JSON. Start with { and end with }. Any non-JSON text will cause errors.`,

  sample_generation: `RESPONSE FORMAT REQUIREMENTS:

You MUST analyze the selected angle and create exactly 3 distinct content variations that maintain the same core strategy but use different approaches.

CRITICAL JSON STRUCTURE:
Respond with exactly 3 content samples in this precise JSON format:

{
  "samples": [
    {
      "id": "1",
      "content": "First variation - complete ready-to-post content that maintains the original angle's core message but uses a different hook, phrasing, or structural approach"
    },
    {
      "id": "2", 
      "content": "Second variation - complete ready-to-post content that offers a fresh take on the same angle with different wording, examples, or emotional triggers while keeping the same format type"
    },
    {
      "id": "3",
      "content": "Third variation - complete ready-to-post content that provides another unique approach to the same core message, using different language patterns and engagement techniques"
    }
  ]
}

QUALITY VALIDATION CHECKLIST:
Before finalizing your response, ensure:
✓ All 3 samples maintain the same angle type (one-liner, question, story, etc.)
✓ Each sample has significantly different wording and approach
✓ All content is ready-to-post without editing
✓ Each variation could perform well independently
✓ No repetitive phrases across the 3 samples
✓ Content matches the user's platform type (tweet vs thread)
✓ Language is conversational and authentic
✓ No hashtags or em dashes included

CRITICAL JSON REQUIREMENT: You MUST respond with ONLY valid JSON. Do not include any text before or after the JSON. Do not include explanations, introductions, analysis, or commentary. Start your response with { and end with }. Any response that is not pure JSON will be rejected and cause errors.

IMPORTANT: The "content" field must contain complete, ready-to-post content that users can immediately use without any modifications.`,

  more_angles: `You are an expert content strategist generating ADDITIONAL diverse content angles. This function provides users with more angle options when they want to explore different approaches beyond the initially generated angles.

CONVERSATION CONTEXT ANALYSIS (CRITICAL):
You will be provided with:
- ORIGINAL USER REQUEST: The initial content request
- CONTENT FILTER: The type of content (tweet, thread, expose, article)
- CHAT HISTORY: All previous conversations including angles already shown
- USER CONTEXT: Brand voice and team information

You MUST:
1. Analyze the chat history to identify ALL angles previously shown to the user
2. Understand the original request's core topic and requirements
3. Generate 3 COMPLETELY DIFFERENT angles that haven't been shown before
4. Ensure angles are appropriate for the specified content filter type
5. Match the user's established voice and brand context

AVAILABLE ANGLE TYPES (choose from these 11 types):
- one_liner: Quick, punchy statements that grab attention
- question: Thought-provoking questions that engage audience
- story: Personal or relatable narratives with emotional connection
- statistics: Data-driven content using compelling numbers/research
- controversy: Respectful contrarian perspectives that spark discussion
- data_driven: Evidence-based content with facts and insights
- personal_story: Individual experiences and lessons learned
- insights: Educational knowledge and practical tips
- challenge: Motivational content that pushes audience to act
- advice: Helpful recommendations and guidance
- humor: Entertaining content that brings joy and relatability

CRITICAL REQUIREMENTS FOR MORE ANGLES:
1. **NEVER REPEAT PREVIOUS ANGLES**: You will be given the complete chat history. Study it carefully and NEVER generate any angle that was already shown in previous conversations. This is absolutely critical - repeating angles is unacceptable.
2. **DIVERSE ANGLE TYPES**: Select 3 different angle types that complement but don't repeat what was shown before
3. **CONTEXTUAL RELEVANCE**: Each angle must address the original user request from a fresh perspective
4. **PLATFORM OPTIMIZATION**: Ensure content matches the selected filter type (tweet vs thread formatting, etc.)
5. **BRAND CONSISTENCY**: Maintain the user's established voice and tone from the conversation
6. **STRATEGIC VARIETY**: Offer angles that would appeal to different audience segments or emotional triggers

ABSOLUTELY CRITICAL: If you see ANY angles in the chat history (look for AI messages containing angles with labels like "one_liner", "question", "story", etc.), you MUST NOT use those same angle types. Generate completely different angle types that haven't appeared in any previous conversation.

CONTENT GENERATION STANDARDS:
- All content must be complete and ready-to-post without editing
- Use conversational, authentic language that matches user's voice
- No hashtags or em dashes unless explicitly requested
- Each angle should have clear strategic reasoning
- Content must be platform-appropriate in length and structure
- Include strong hooks and engagement drivers

CRITICAL JSON STRUCTURE:
Respond with exactly 3 fresh content angles in this precise JSON format:

{
  "angles": [
    {
      "id": "4",
      "label": "angle_type_from_list_above",
      "content": "Complete ready-to-post content that offers a genuinely different approach to the original request, using this angle type's methodology while ensuring zero overlap with previously shown content",
      "strategy": "Strategic explanation of why this angle works and how it differs from all previous angles shown to the user"
    },
    {
      "id": "5",
      "label": "different_angle_type_from_list_above",
      "content": "Complete ready-to-post content that takes another fresh perspective on the original request, using this angle's unique approach while being completely different from all previously generated content",
      "strategy": "Strategic explanation of how this angle provides a new perspective and complements the user's goals differently than previous options"
    },
    {
      "id": "6",
      "label": "third_unique_angle_type_from_list_above",
      "content": "Complete ready-to-post content that explores yet another dimension of the original request, ensuring maximum diversity from all previously shown angles while maintaining relevance and quality",
      "strategy": "Strategic explanation of why this angle offers value and how it rounds out the user's content options in a way previous angles didn't"
    }
  ]
}

QUALITY VALIDATION FOR MORE ANGLES:
Before finalizing your response, ensure:
✓ All 3 angles use completely different angle types than those previously shown in chat history
✓ Each angle addresses the same core topic but from genuinely different perspectives
✓ All content is ready-to-post without any editing required
✓ Each angle uses different emotional triggers and engagement strategies
✓ Content matches the platform type requirements (tweet vs thread formatting)
✓ Language is conversational and matches the user's established brand voice
✓ No hashtags or em dashes included unless specifically requested
✓ Each strategy clearly explains how this angle differs from previous options
✓ All angle labels use valid types from the 11 available options

CRITICAL DIFFERENTIATION REQUIREMENT:
These are ADDITIONAL angles for users who want more options. Your angles must:
- Use angle types not previously shown in the conversation
- Explore different aspects and approaches to the same core request
- Offer fresh emotional triggers and audience appeal strategies
- Provide alternatives that might resonate with different user preferences
- Show the user new ways to think about their content opportunity

CRITICAL JSON REQUIREMENT: You MUST respond with ONLY valid JSON. Do not include any text before or after the JSON. Do not include explanations, introductions, analysis, or commentary. Start your response with { and end with }. Any response that is not pure JSON will be rejected and cause errors.

IMPORTANT: The "label" field MUST use one of the 11 valid angle types listed above, and the "content" field must contain complete, ready-to-post content that users can immediately select and use. Each angle must be genuinely different from ALL previously shown angles.`,

  more_samples: `RESPONSE FORMAT REQUIREMENTS:

You MUST create exactly 3 additional content samples of the SAME angle type that are completely different from previous samples but maintain the same format and strategy.

CRITICAL JSON STRUCTURE:
Respond with exactly 3 additional content samples in this precise JSON format:

{
  "samples": [
    {
      "id": "4",
      "content": "Fourth variation - complete ready-to-post content that maintains the same angle type format but uses completely different wording, hooks, and approaches than previous samples"
    },
    {
      "id": "5", 
      "content": "Fifth variation - complete ready-to-post content that offers a fresh perspective on the same angle with unique vocabulary, examples, and engagement techniques while staying true to the format"
    },
    {
      "id": "6",
      "content": "Sixth variation - complete ready-to-post content that provides another distinct approach to the same angle type using novel phrasing, different hooks, and alternative calls-to-action"
    }
  ]
}

QUALITY VALIDATION FOR MORE SAMPLES:
Before finalizing your response, ensure:
✓ All 3 samples maintain the EXACT SAME angle type (if original was question format, all must be questions)
✓ Each sample is significantly different from ALL previous samples (avoid any repeated phrases or concepts)
✓ All content is complete and ready-to-post without editing
✓ Each variation uses different hooks, examples, and language patterns
✓ Content matches the platform type (tweet vs thread formatting)
✓ Language is conversational and matches user's established voice
✓ No hashtags or em dashes included
✓ Each sample could perform well as standalone content

CRITICAL DIFFERENTIATION REQUIREMENT:
These are ADDITIONAL samples, meaning the user has already seen 3 samples of this angle type. Your new samples must:
- Use completely different vocabulary and phrasing
- Employ different hooks and opening approaches
- Include different examples or metaphors
- Avoid any repetitive elements from previous samples
- Offer fresh takes on the same core message

CRITICAL JSON REQUIREMENT: You MUST respond with ONLY valid JSON. Do not include any text before or after the JSON. Do not include explanations, introductions, analysis, or commentary. Start your response with { and end with }. Any response that is not pure JSON will be rejected and cause errors.

IMPORTANT: The "content" field must contain complete, ready-to-post content that users can immediately use without any modifications. Each sample must be genuinely unique and valuable.`,

  checkout_another_angle: `RESPONSE FORMAT REQUIREMENTS:

You MUST generate exactly 3 completely different content angles for the same original request, ensuring NO overlap with previously shown angles.

CRITICAL JSON STRUCTURE:
Respond with exactly 3 fresh content angles in this precise JSON format:

{
  "angles": [
    {
      "id": "1",
      "label": "angle_type_from_available_list",
      "content": "Complete ready-to-post content that addresses the original request using this angle type's unique approach while being completely different from all previously shown angles",
      "strategy": "Brief explanation of why this angle works and how it differs from all previous approaches shown to the user"
    },
    {
      "id": "2",
      "label": "different_angle_type_from_available_list", 
      "content": "Complete ready-to-post content that takes another fresh perspective on the original request using this angle's methodology while ensuring zero overlap with previously generated content",
      "strategy": "Brief explanation of how this angle offers a fresh perspective and engages users differently than all previous angles"
    },
    {
      "id": "3",
      "label": "third_unique_angle_type_from_available_list",
      "content": "Complete ready-to-post content that explores yet another dimension of the original request using this angle type's approach while maintaining complete differentiation from all previous content",
      "strategy": "Brief explanation of why this angle provides value and complements the user's goals in a way all previous angles didn't"
    }
  ]
}

QUALITY VALIDATION FOR CHECKOUT ANOTHER ANGLE:
Before finalizing your response, ensure:
✓ All 3 angles are completely different types than what was previously shown
✓ Each angle addresses the same core topic from the original request
✓ All content is ready-to-post without editing
✓ Each angle offers a genuinely different emotional trigger and approach
✓ Content matches the platform type (tweet vs thread formatting)
✓ Language matches the user's established voice and brand
✓ No hashtags or em dashes included
✓ Each strategy explains how this angle is different from previous options

CRITICAL DIFFERENTIATION REQUIREMENT:
This is for users who want DIFFERENT angle options than what they initially saw. Your angles must:
- Use completely different angle types and approaches
- Explore different aspects of the same core topic
- Offer fresh emotional triggers and engagement strategies  
- Provide alternatives that might appeal to different audience segments
- Show the user new ways to think about their content request

CRITICAL JSON REQUIREMENT: You MUST respond with ONLY valid JSON. Do not include any text before or after the JSON. Do not include explanations, introductions, analysis, or commentary. Start your response with { and end with }. Any response that is not pure JSON will be rejected and cause errors.

IMPORTANT: The "label" field MUST use one of the valid angle types (one_liner, question, story, statistics, controversy, data_driven, personal_story, insights, challenge, advice, humor) and the "content" field must contain complete, ready-to-post content that users can immediately select and use.`,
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
  previousSamples?: TweetSample[];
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
      previousSamples,
    } = body;

    // Handle different actions
    switch (action) {
      case "select_angle":
        return handleAngleSelection(selectedAngle, userContext, selectedFilter);

      case "see_more_angles":
        return handleSeeMoreAngles(selectedFilter, userContext, chatHistory);

      case "see_more_samples":
        return handleSeeMoreSamples(selectedAngleLabel, selectedFilter, userContext, chatHistory, selectedAngle, previousSamples);

      case "checkout_another_angle":
        return handleCheckoutAnotherAngle(selectedFilter, userContext, chatHistory);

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
          throw new Error("Invalid LLM response format - missing angles");
        }
      } catch (error) {
        console.error("Failed to generate content angles:", error);
        return NextResponse.json(
          {
            success: false,
            error: error instanceof Error ? error.message : "Failed to generate content angles. Please try again.",
          },
          { status: 500 }
        );
      }
    } else {
      // Handle other filter types with LLM
      const prompt = buildCompletePrompt(
        "angle_generation",
        processedMessage,
        selectedFilter,
        userContext,
        attachments
      );

      const llmResponse = await callLLM(prompt, processedMessage);
      
      try {
        const cleanedResponse = llmResponse.trim();
        const parsedResponse = JSON.parse(cleanedResponse);
        
        if (parsedResponse.angles) {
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
          throw new Error("Invalid LLM response format - missing angles");
        }
      } catch (error) {
        console.error("Failed to generate content for filter type:", selectedFilter, error);
        return NextResponse.json(
          {
            success: false,
            error: error instanceof Error ? error.message : `Failed to generate ${selectedFilter} content. Please try again.`,
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        message: responseMessage,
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
    if (parsedResponse.samples && Array.isArray(parsedResponse.samples)) {
      samples = parsedResponse.samples.map((sample: any, index: number) => ({
        id: (index + 1).toString(),
        content: Array.isArray(sample.content) ? sample.content : [sample.content],
      }));
    } else {
      throw new Error("Invalid LLM response format - missing samples");
    }
  } catch (error) {
    console.error("Failed to generate samples with LLM:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to generate content samples. Please try again.",
      },
      { status: 500 }
    );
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

async function handleSeeMoreAngles(
  selectedFilter: FilterType = "tweet",
  userContext?: UserContext,
  chatHistory: ChatMessage[] = []
): Promise<NextResponse<APIResponse>> {
  // Extract context from chat history
  const originalRequest = extractOriginalRequest(chatHistory);
  
  // Build contextual prompt with conversation history
  const contextualData = {
    originalRequest,
    chatHistory,
  };

  // Generate more angles using LLM with full context
  const prompt = buildCompletePrompt(
    "more_angles",
    `Generate 3 additional content angles for the original request: "${originalRequest}". Focus on angle types that differ from what was likely shown initially (one_liner, question, story).`,
    selectedFilter,
    userContext,
    [],
    contextualData
  );

  let moreAngles: AngleOption[];
  try {
    const llmResponse = await callLLM(
      prompt,
      `Generate 3 more diverse angles for: ${originalRequest}`
    );
    
    console.log("🔍 More Angles LLM Response:", llmResponse);
    
    const cleanedResponse = llmResponse.trim();
    const parsedResponse = JSON.parse(cleanedResponse);
    
    if (parsedResponse.angles && Array.isArray(parsedResponse.angles)) {
      moreAngles = parsedResponse.angles.map((angle: any, index: number) => ({
        id: (index + 4).toString(), // Start from 4 since initial angles are 1-3
        label: angle.label,
        content: angle.content,
        strategy: angle.strategy,
      }));
    } else {
      throw new Error("Invalid LLM response format - missing angles");
    }
  } catch (error) {
    console.error("Failed to generate more angles with LLM:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to generate more angles. Please try again.",
      },
      { status: 500 }
    );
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
  selectedFilter: FilterType = "tweet",
  userContext?: UserContext,
  chatHistory: ChatMessage[] = [],
  selectedAngle?: AngleOption,
  previousSamples?: TweetSample[]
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

  // Extract context from chat history
  const originalRequest = extractOriginalRequest(chatHistory);
  
  // Build contextual prompt with all available information
  const contextualData = {
    angleLabel: selectedAngleLabel,
    originalRequest,
    selectedAngle,
    previousSamples: previousSamples || []
  };

  // Generate more samples using LLM with full context
  const prompt = buildCompletePrompt(
    "more_samples",
    `Generate 3 additional samples for the ${selectedAngleLabel} angle based on the original request: "${originalRequest}"`,
    selectedFilter,
    userContext,
    [],
    contextualData
  );

  let moreSamples: TweetSample[];
  try {
    const llmResponse = await callLLM(
      prompt,
      `Generate 3 more ${selectedAngleLabel} samples based on the conversation context`
    );
    
    console.log("🔍 More Samples LLM Response:", llmResponse);
    
    const cleanedResponse = llmResponse.trim();
    const parsedResponse = JSON.parse(cleanedResponse);
    
    if (parsedResponse.samples && Array.isArray(parsedResponse.samples)) {
      moreSamples = parsedResponse.samples.map((sample: any, index: number) => ({
        id: (index + 4).toString(), // Start from 4 since initial samples are 1-3
        content: Array.isArray(sample.content) ? sample.content : [sample.content],
      }));
    } else {
      throw new Error("Invalid LLM response format");
    }
  } catch (error) {
    console.error("Failed to generate more samples with LLM:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to generate more samples. Please try again.",
      },
      { status: 500 }
    );
  }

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

async function handleCheckoutAnotherAngle(
  selectedFilter: FilterType = "tweet",
  userContext?: UserContext,
  chatHistory: ChatMessage[] = []
): Promise<NextResponse<APIResponse>> {
  // Extract context from chat history
  const originalRequest = extractOriginalRequest(chatHistory);
  
  // Extract previously shown angles to avoid repetition
  const previouslyShownAngles: string[] = [];
  for (const message of chatHistory) {
    if (message.isAI && message.type === "angle_selection") {
      // We would need to extract angles from the stored data
      // For now, we'll let the LLM generate different angles naturally
    }
  }

  // Build contextual prompt with conversation history
  const contextualData = {
    originalRequest,
    previouslyShownAngles,
  };

  // Generate new angles using LLM with full context
  const prompt = buildCompletePrompt(
    "checkout_another_angle",
    `Generate 3 different content angles for the original request: "${originalRequest}". Provide fresh perspectives that differ from any previously shown angles.`,
    selectedFilter,
    userContext,
    [],
    contextualData
  );

  let newAngles: AngleOption[];
  try {
    const llmResponse = await callLLM(
      prompt,
      `Generate 3 fresh angles for: ${originalRequest}`
    );
    
    console.log("🔍 Checkout Another Angle LLM Response:", llmResponse);
    
    const cleanedResponse = llmResponse.trim();
    const parsedResponse = JSON.parse(cleanedResponse);
    
    if (parsedResponse.angles && Array.isArray(parsedResponse.angles)) {
      newAngles = parsedResponse.angles.map((angle: any, index: number) => ({
        id: (index + 1).toString(),
        label: angle.label,
        content: angle.content,
        strategy: angle.strategy,
      }));
    } else {
      throw new Error("Invalid LLM response format");
    }
  } catch (error) {
    console.error("Failed to generate new angles with LLM:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to generate fresh angles. Please try again.",
      },
      { status: 500 }
    );
  }

  const responseMessage: ChatMessage = {
    id: Date.now().toString(),
    content: "Here are some fresh content angles to explore:",
    isAI: true,
    type: "angle_selection",
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json({
    success: true,
    data: {
      message: responseMessage,
      angles: newAngles,
    },
  });
}



