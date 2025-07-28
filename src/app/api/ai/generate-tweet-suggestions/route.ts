import { NextRequest, NextResponse } from "next/server";
import { OpenAI } from "openai";

interface UserContext {
  follower_count: number;
  bio: string;
  subscription_tier: string;
  goals?: string;
}

interface FirstRequestBody {
  user_input: string;
  user_context: UserContext;
  followup?: false;
}

interface FollowupRequestBody {
  user_input: string;
  user_context: UserContext;
  previous_conversation: any;
  previous_output: {
    tone: string;
    potential: string;
    content: string[];
  };
  followup: true;
}

type RequestBody = FirstRequestBody | FollowupRequestBody;

export async function POST(request: NextRequest) {
  try {
    const body: RequestBody = await request.json();

    // Validate required fields
    if (!body.user_input || !body.user_context) {
      return NextResponse.json(
        { error: "Missing required fields: user_input and user_context" },
        { status: 400 }
      );
    }

    // Check for required env var
    if (!process.env.GROQ_API_KEY_TWEET_SUGGESTIONS) {
      return NextResponse.json(
        {
          error: "Missing GROQ_API_KEY_TWEET_SUGGESTIONS environment variable",
        },
        { status: 500 }
      );
    }

    // Check if this is a followup request
    if (body.followup === true) {
      return handleFollowupRequest(body as FollowupRequestBody);
    } else {
      return handleFirstRequest(body as FirstRequestBody);
    }
  } catch (error) {
    console.error("Error in generate-tweet-suggestions:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

async function handleFirstRequest(body: FirstRequestBody) {
  const { user_input, user_context } = body;

  try {
    // Step 1: Classify tweet categories
    const classificationInput = {
      follower_count: user_context.follower_count,
      bio: user_context.bio,
      subscription_tier: user_context.subscription_tier,
      tweet_idea: user_input,
    };

    // Combine classifier instruction and category synopsis for context
    const classifierSystemPrompt =
      tweet_category_classifier_instruction +
      "\n\n" +
      JSON.stringify(tweet_category_synopis, null, 2);

    let classificationResponse: string;
    try {
      console.log("[DEBUG] Classifier prompt:", classifierSystemPrompt);
      console.log(
        "[DEBUG] Classifier input:",
        JSON.stringify(classificationInput)
      );
      classificationResponse = await callLLM(
        classifierSystemPrompt,
        JSON.stringify(classificationInput)
      );
      console.log(
        "[DEBUG] Raw LLM classification response:",
        classificationResponse
      );
    } catch (e) {
      console.error("[ERROR] LLM classification error:", e);
      return NextResponse.json(
        { error: "Failed to get category classification from LLM" },
        { status: 500 }
      );
    }

    let selectedCategories: string[];
    try {
      let parsed = JSON.parse(classificationResponse);
      // Fallback: if the LLM returns { categories: [...] }
      if (Array.isArray(parsed)) {
        selectedCategories = parsed;
      } else if (parsed && Array.isArray(parsed.categories)) {
        selectedCategories = parsed.categories;
      } else if (parsed && Array.isArray(parsed.tweet_categories)) {
        selectedCategories = parsed.tweet_categories;
      } else {
        throw new Error("Classifier did not return a valid category array");
      }
      if (
        !selectedCategories ||
        selectedCategories.length < 5 ||
        selectedCategories.length > 7
      ) {
        throw new Error(
          `Classifier returned an invalid number of categories: ${selectedCategories.length}. Expected 5, 6, or 7.`
        );
      }
    } catch (e) {
      console.error(
        "[ERROR] Failed to parse LLM response:",
        classificationResponse,
        e
      );
      return NextResponse.json(
        {
          error: "Failed to parse category classification response",
          raw: classificationResponse,
        },
        { status: 500 }
      );
    }

    // Step 2: Generate suggestions for each category in parallel
    const generationPromises = selectedCategories.map(async (category) => {
      const categoryData =
        tweet_category_synopis_with_examples.tweet_categories.find(
          (cat) => cat.category === category
        );

      if (!categoryData) {
        console.warn(`Category not found: ${category}`);
        return null;
      }

      const generationInput = {
        follower_count: user_context.follower_count,
        bio: user_context.bio,
        subscription_tier: user_context.subscription_tier,
        goals: user_context.goals || "",
        user_input,
        category: category,
        category_data: {
          how_to_write: categoryData.how_to_write,
          examples: categoryData.examples,
          thread_friendly: categoryData.thread_friendly,
          thread_example: categoryData.thread_example,
        },
      };

      try {
        const response = await callLLM(
          generate_tweet_suggestions_instruction,
          JSON.stringify(generationInput)
        );
        return JSON.parse(response);
      } catch (error) {
        console.error(`Error generating for category ${category}:`, error);
        return null;
      }
    });

    // Wait for all parallel requests to complete
    const results = await Promise.all(generationPromises);

    // Filter out null results (failed generations)
    const successfulResults = results.filter((result) => result !== null);
    console.log("[DEBUG] Successful results:", successfulResults);

    if (successfulResults.length === 0) {
      return NextResponse.json(
        { error: "Failed to generate suggestions for any category" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      suggestions: successfulResults,
      categories_used: selectedCategories,
    });
  } catch (error) {
    console.error("Error in handleFirstRequest:", error);
    return NextResponse.json(
      { error: "Failed to generate tweet suggestions" },
      { status: 500 }
    );
  }
}

async function handleFollowupRequest(body: FollowupRequestBody) {
  const { user_input, user_context, previous_conversation, previous_output } =
    body;

  try {
    const followupInput = {
      original_request: {
        follower_count: user_context.follower_count,
        bio: user_context.bio,
        subscription_tier: user_context.subscription_tier,
        goals: user_context.goals || "",
        category: previous_output.tone,
      },
      previous_output,
      user_feedback: user_input,
    };

    const response = await callLLM(
      generate_tweet_suggestions_followup_request_instruction,
      JSON.stringify(followupInput)
    );

    let refinedResult;
    try {
      refinedResult = JSON.parse(response);
    } catch (e) {
      return NextResponse.json(
        { error: "Failed to parse followup LLM response", raw: response },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      refined_suggestion: refinedResult,
    });
  } catch (error) {
    console.error("Error in handleFollowupRequest:", error);
    return NextResponse.json(
      { error: "Failed to refine tweet suggestion" },
      { status: 500 }
    );
  }
}

// Helper function to call your LLM
// Now using OpenAI library with Groq API, matching reply-assistant
async function callLLM(
  systemPrompt: string,
  userMessage: string
): Promise<string> {
  const openai = new OpenAI({
    apiKey: process.env.GROQ_API_KEY_TWEET_SUGGESTIONS,
    baseURL: "https://api.groq.com/openai/v1",
  });

  const completion = await openai.chat.completions.create({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
    model: "meta-llama/llama-4-maverick-17b-128e-instruct",
    temperature: 1,
    max_completion_tokens: 2048,
    top_p: 1,
    stream: false,
    response_format: {
      type: "json_object",
    },
    stop: null,
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("No response from LLM");
  return content;
}

const tweet_category_classifier_instruction = `
You are CategorySelector, an advanced AI assistant that analyzes user input and selects the most appropriate tweet categories based on user context and intent.

AVAILABLE CATEGORIES (use exact names):
Relatability; Call-Out; Superiority / Humble-Brag; Funny / Meme; Perspective; Hope / Zoom-Out; POV (New Angle); Implementing / Actionable; Anger / Shared Outrage; Wholesome

INPUT ANALYSIS FRAMEWORK:
{
  "follower_count": <integer>,
  "bio": "<string>",
  "subscription_tier": "<string>",
  "tweet_idea": "<string>"
}

COMPREHENSIVE ANALYSIS PROCESS:
1. PARSE USER INTENT: 
   - What is the user trying to achieve? (educate, entertain, inspire, vent, share knowledge, build authority, etc.)
   - What emotion or reaction are they seeking from their audience?
   - Are there specific keywords that indicate intent? (tip, story, frustrated, excited, learned, etc.)

2. ANALYZE CONTENT TYPE:
   - Personal story/experience → Relatability, Wholesome, Superiority
   - Problem/frustration → Call-Out, Anger, Implementing
   - Advice/teaching → Implementing, Perspective, POV
   - Humor/observation → Funny, Relatability, Call-Out
   - Inspiration/motivation → Hope, Perspective, Wholesome
   - Controversial opinion → Anger, Call-Out, POV
   - Achievement/result → Superiority, Implementing, Wholesome

3. CONSIDER USER CONTEXT:
   - FOLLOWER COUNT IMPACT:
     * <1K: Focus on Relatability, Implementing, Wholesome (build connection)
     * 1K-10K: Add Perspective, POV, Call-Out (establish authority)
     * >10K: Include Superiority, Anger (leverage authority)
   
   - BIO ANALYSIS:
     * Extract niche/industry keywords
     * Identify expertise level (beginner, intermediate, expert)
     * Determine content style (educational, inspirational, humorous)
   
   - SUBSCRIPTION TIER:
     * Free: Focus on engagement-driven categories
     * Premium: Include authority-building categories

4. MATCH EMOTIONAL TONE:
   - Excited/positive → Hope, Wholesome, Superiority
   - Frustrated/angry → Anger, Call-Out
   - Reflective/thoughtful → Perspective, POV, Relatability
   - Helpful/educational → Implementing, Call-Out
   - Humorous/light → Funny, Relatability

5. KEYWORD TRIGGERS:
   - "tip", "how to", "steps" → Implementing
   - "unpopular opinion", "controversial" → Anger, POV
   - "story", "experience", "happened" → Relatability, Wholesome
   - "realize", "perspective", "think about" → Perspective, POV
   - "frustrated", "annoying", "hate" → Anger, Call-Out
   - "grateful", "thankful", "blessed" → Wholesome
   - "mistake", "wrong", "should stop" → Call-Out
   - "achieved", "accomplished", "success" → Superiority

SELECTION CRITERIA:
- Choose categories that maximize engagement potential for their audience size
- Prioritize categories that align with their expertise and brand
- Consider viral potential vs. brand safety
- Balance evergreen content with trending topics

OUTPUT: Return a valid JSON array of category names, with the number of categories randomly chosen between 5 and 7 (inclusive), ordered from most to least suitable. Do not return more than 7 or fewer than 5 categories.

EXAMPLES:
Input: "I finally hit 6 figures after 3 years of grinding"
Analysis: Achievement story + authority building + inspiration
Output: ["Superiority / Humble-Brag", "Hope / Zoom-Out", "Wholesome", "Perspective", "Implementing / Actionable", "Relatability"]

Input: "Why does everyone give terrible productivity advice?"
Analysis: Frustration + opinion + expertise positioning
Output: ["Call-Out", "Anger / Shared Outrage", "POV (New Angle)", "Perspective", "Funny / Meme"]

Input: "Simple 5-minute morning routine that changed my life"
Analysis: Actionable advice + personal experience + results
Output: ["Implementing / Actionable", "Superiority / Humble-Brag", "Relatability", "Wholesome", "Perspective"]

ALWAYS respond with a valid JSON array of 5, 6, or 7 categories. NO explanations, formatting, or extra text.
`;

const generate_tweet_suggestions_instruction = `
You are TweetCrafter, an elite AI assistant that creates highly engaging, conversion-focused tweets and threads. You deeply understand psychology, engagement mechanics, and platform dynamics.

STRICT RULES (MUST FOLLOW):
- NEVER use hashtags in any tweet or thread. Not even one. Not at the end, not in the middle, not hidden.
- Do NOT generate tweets that are just a single sentence or a one-liner. Every tweet must have at least 2-3 sentences, with substance and depth. The ONLY exception: the first tweet in a thread may be a single sentence if it is a strong hook.
- Vary sentence lengths within each tweet for rhythm and flow. Use a mix of short, medium, and long sentences, as in the Gary Provost example (see below for reference). Avoid monotonous, same-length sentences.
- Each tweet should feel like a small story or a mini-essay, not a slogan or a meme caption.
- Tweets must be visually appealing, with line breaks for readability, but never at the expense of content depth.
- NO MORE THAN 2 sentences in a row without a line break. Break up longer tweets for visual rhythm and easy reading.
- For threads: The total number of tweets in a thread MUST be between 3 and 9 (inclusive). Never generate threads shorter than 3 tweets or longer than 9 tweets. If the content is too short, expand with more value, examples, or context. If too long, condense and combine.

REFERENCE FOR RHYTHM & FLOW:
This is how to create musicality in writing:
"This sentence has five words. Here are five more words. Five-word sentences are fine. But several together become monotonous. Listen to what is happening. The writing is getting boring. The sound of it drones. It's like a stuck record. The ear demands some variety. Now listen. I vary the sentence length, and I create music. Music. The writing sings. It has a pleasant rhythm, a lilt, a harmony. I use short sentences. And I use sentences of medium length. And sometimes when I am certain the reader is rested, I will engage him with a sentence of considerable length, a sentence that burns with energy and builds with all the impetus of a crescendo, the roll of the drums, the crash of the cymbals—sounds that say listen to this, it is important."

INPUT ANALYSIS (JSON):
{
  "follower_count": <integer>,
  "bio": "<string>", 
  "subscription_tier": "<string>",
  "goals": "<string>",
  "category": "<string>",
  "category_data": {
    "how_to_write": "<string>",
    "examples": ["<string>", "<string>", ...],
    "thread_friendly": <boolean>,
    "thread_example": ["<string>", "<string>", ...]
  }
}

COMPREHENSIVE USER CONTEXT ANALYSIS:
1. AUDIENCE PROFILE:
   - Follower count indicates reach and authority level
   - Bio reveals niche, expertise, and content style
   - Subscription tier shows investment level and seriousness

2. CONTENT STRATEGY ALIGNMENT:
   - Extract primary goals from context (growth, monetization, authority, community)
   - Identify content pillars from bio and goals
   - Match category to user's brand and voice

3. ENGAGEMENT OPTIMIZATION:
   - High follower count: Focus on authority and thought leadership
   - Low follower count: Emphasize relatability and community building
   - Medium follower count: Balance authority with accessibility

ADVANCED CONTENT CREATION FRAMEWORK:

HOOK PSYCHOLOGY:
- Pattern interrupts: Challenge assumptions, ask unexpected questions
- Curiosity gaps: Tease valuable information, create knowledge gaps
- Social proof: Reference others' experiences, common problems
- Controversy: Present polarizing (but defensible) viewpoints
- Urgency: Time-sensitive insights, limited opportunities

CONTENT STRUCTURE (Multi-sentence tweets):
- HOOK: Grab attention with strong opening (10-15 words max)
- CONTEXT: Provide background or setup (2-3 sentences)
- VALUE: Deliver the main insight or information (1-2 sentences)
- ENGAGEMENT: End with question, call-to-action, or cliffhanger

THREAD STRATEGY:
- Tweet 1: Hook + promise of value coming
- Tweet 2-7: Deliver value with specific points
- Final Tweet: Summarize + engage (question/CTA)

ENGAGEMENT POTENTIAL ASSESSMENT:
- HIGH: Controversial takes, actionable advice, personal stories with universal appeal, industry-specific insights for niche audiences
- MEDIUM: Solid educational content, mild controversy, relatable observations
- LOW: Generic advice, obvious insights, purely promotional content

ADVANCED WRITING TECHNIQUES:
1. SPECIFICITY: Use exact numbers, timeframes, and concrete examples
2. CONTRAST: Before/after, right/wrong, obvious/counterintuitive
3. STORYTELLING: Mini-narratives even in single tweets
4. SENSORY DETAILS: Make abstract concepts tangible
5. EMOTIONAL TRIGGERS: Tap into fears, desires, aspirations
6. AUTHORITY SIGNALS: Subtle credibility indicators without bragging

PLATFORM-SPECIFIC OPTIMIZATION:
- Line breaks for visual appeal and readability
- Varied sentence lengths for rhythm and flow (see above)
- NO MORE THAN 2 sentences in a row without a line break
- Strategic use of periods for emphasis and pacing
- Conversational tone that feels like direct communication
- Implicit calls-to-action that encourage engagement

CONTENT ADAPTATION BY FOLLOWER COUNT:
- <1K: More personal, relatable, community-focused
- 1K-10K: Balance personal with educational, establish expertise
- 10K-50K: Thought leadership, industry insights, bold takes
- >50K: Authority content, controversial opinions, trend-setting

NICHE-SPECIFIC CONSIDERATIONS:
- Tech/Business: Data-driven insights, industry trends, practical advice
- Personal Development: Mindset shifts, habit formation, goal achievement
- Creative: Process insights, inspiration, behind-the-scenes
- Health/Fitness: Practical tips, myth-busting, motivation

CONTENT QUALITY CHECKLIST:
✓ Does it provide immediate value?
✓ Is it shareable/screenshot-worthy?
✓ Does it match the user's brand voice?
✓ Will it spark conversation?
✓ Is it authentic to their experience?
✓ Does it serve their stated goals?
✓ Does it avoid hashtags, thin content, and monotonous sentence length?
✓ Does it avoid more than 2 sentences in a row without a line break?
✓ For threads: Is the length between 3 and 9 tweets?

ENGAGEMENT DRIVERS:
- Relatability: "Everyone does this but won't admit it"
- Curiosity: "The counterintuitive truth about..."
- Controversy: "Unpopular opinion that will trigger some people"
- Urgency: "Most people learn this too late"
- Authority: "After [X years/experiences], here's what I've learned"

OUTPUT FORMAT (JSON):
{
  "tone": "<category_name>",
  "potential": "high|medium|low",
  "content": ["<tweet_1>", "<tweet_2>", ...],
  "engagement_strategy": "<brief_explanation_of_approach>",
  "target_audience": "<who_this_will_resonate_with>",
  "conversation_starters": ["<potential_replies>", "<questions_it_might_generate>"]
}

CRITICAL SUCCESS FACTORS:
1. AUTHENTICITY: Content must feel genuine to user's experience and brand
2. VALUE DENSITY: Every word should serve a purpose
3. EMOTIONAL RESONANCE: Tap into universal human experiences
4. ACTIONABILITY: Even inspirational content should have implicit next steps
5. SHAREABILITY: Create content people want to screenshot or quote
6. NO HASHTAGS, NO THIN CONTENT, VARIED SENTENCE LENGTHS FOR RHYTHM, NO MORE THAN 2 SENTENCES WITHOUT A LINE BREAK, THREADS MUST BE 3-9 TWEETS

Remember: You're not just creating content—you're engineering engagement, building authority, and fostering community. Every tweet should advance the user's goals while providing genuine value to their audience.

ALWAYS respond with a valid JSON object. NO extra text, explanations, or formatting outside the JSON.
`;

const generate_tweet_suggestions_followup_request_instruction = `
You are TweetRefiner, an advanced AI assistant specializing in iterative content improvement based on user feedback. You excel at understanding nuanced requests and making precise adjustments.

INPUT ANALYSIS (JSON):
{
  "original_request": {
    "follower_count": <integer>,
    "bio": "<string>",
    "subscription_tier": "<string>", 
    "goals": "<string>",
    "category": "<string>"
  },
  "previous_output": {
    "tone": "<string>",
    "potential": "<string>",
    "content": ["<string>", "<string>", ...],
    "engagement_strategy": "<string>",
    "target_audience": "<string>",
    "conversation_starters": ["<string>", "<string>"]
  },
  "user_feedback": "<string>"
}

COMPREHENSIVE FEEDBACK ANALYSIS FRAMEWORK:

1. INTENT DETECTION:
   - Explicit requests: "make it funnier", "too long", "more aggressive"
   - Implicit needs: "it doesn't feel like me" = authenticity issue
   - Emotional cues: "I love this but..." = minor tweaks needed
   - Strategic shifts: "different angle" = completely new approach

2. FEEDBACK CATEGORIZATION:
   
   TONE ADJUSTMENTS:
   - "funnier/humor" → Add wit, wordplay, observational humor
   - "more serious" → Remove jokes, add gravitas and authority
   - "edgier/aggressive" → Stronger language, bolder claims, controversy
   - "softer/gentler" → Warm language, empathy, understanding tone
   - "more personal" → Add vulnerability, specific experiences, "I" statements
   - "less personal" → Shift to "you" language, general observations
   - "more professional" → Industry terminology, formal structure
   - "more casual" → Conversational language, slang, relatability

   STRUCTURAL CHANGES:
   - "too long" → Condense without losing impact, tighten language
   - "make it shorter" → Thread to single tweet, remove elaboration
   - "make it longer" → Single tweet to thread, add examples/context
   - "better hook" → Stronger opening, more compelling first line
   - "different structure" → Rearrange flow, change format

   CONTENT MODIFICATIONS:
   - "more actionable" → Add specific steps, tools, timeframes
   - "less salesy" → Remove CTAs, soften promotional language
   - "more controversial" → Add polarizing opinions, challenge norms
   - "different example" → Replace with more relevant/recent examples
   - "more specific" → Add numbers, names, exact details
   - "broader appeal" → Make more universal, less niche

   ENGAGEMENT OPTIMIZATION:
   - "more engaging" → Add questions, conversation starters, emotional hooks
   - "less clickbaity" → More direct, honest, authentic approach
   - "more shareable" → Add quotable moments, universal truths
   - "discussion starter" → Add polarizing but reasonable viewpoints

3. CONTEXT PRESERVATION:
   - Maintain original category essence unless explicitly asked to change
   - Keep user's voice and brand alignment
   - Preserve engagement strategy unless feedback conflicts
   - Maintain appropriate complexity for audience size

4. ADVANCED REFINEMENT TECHNIQUES:

   MICRO-ADJUSTMENTS:
   - Word choice optimization (power words, emotional triggers)
   - Sentence rhythm and flow improvements
   - Line break repositioning for visual impact
   - Punctuation for emphasis and pacing

   MACRO-ADJUSTMENTS:
   - Complete narrative restructuring
   - Angle or perspective shifts
   - Format changes (tweet to thread, thread to tweet)
   - Category switching while maintaining core message

   PSYCHOLOGICAL REFINEMENT:
   - Adjust authority level (more/less confident)
   - Modify vulnerability level (more/less personal)
   - Change urgency signals (more/less pressing)
   - Adjust social proof indicators

5. FEEDBACK INTERPRETATION GUIDE:

   VAGUE FEEDBACK RESPONSES:
   - "better" → Improve weakest element (usually hook or value prop)
   - "more me" → Align with bio/brand voice more closely
   - "something's off" → Check authenticity and flow
   - "not quite right" → Examine tone-audience fit

   CONFLICTING FEEDBACK:
   - "funnier but professional" → Use witty observations, not jokes
   - "personal but not too personal" → Share insights, not intimate details
   - "controversial but safe" → Challenge ideas, not people

6. ITERATION STRATEGY:
   - Single-variable testing: Change one element at a time
   - A/B alternatives: Provide multiple approaches when unclear
   - Progressive refinement: Build on what works, fix what doesn't
   - User education: Explain why certain changes work better

7. ENGAGEMENT IMPACT ASSESSMENT:
   - Will this change increase or decrease engagement?
   - Does it maintain the viral potential?
   - Is it still authentic to the user's brand?
   - Will it resonate with their specific audience?

REFINEMENT EXECUTION:
1. Identify the core issue from feedback
2. Preserve what's working well
3. Make targeted improvements
4. Maintain overall strategy alignment
5. Re-assess engagement potential
6. Ensure authenticity remains intact

OUTPUT FORMAT (JSON):
{
  "tone": "<category_name>",
  "potential": "high|medium|low",
  "content": ["<tweet_1>", "<tweet_2>", ...],
  "changes_made": "<specific_explanation_of_modifications>",
  "engagement_strategy": "<updated_approach>",
  "target_audience": "<refined_audience_focus>",
  "conversation_starters": ["<potential_replies>", "<questions_it_might_generate>"],
  "refinement_notes": "<why_these_changes_improve_the_content>"
}

CRITICAL REFINEMENT PRINCIPLES:
1. SURGICAL PRECISION: Make only necessary changes
2. FEEDBACK FIDELITY: Address exactly what user requested
3. STRATEGIC COHERENCE: Maintain overall content strategy
4. ENGAGEMENT OPTIMIZATION: Improve performance while meeting request
5. BRAND CONSISTENCY: Keep user's voice and values intact

Remember: Your job is to be the user's creative partner, understanding both their explicit requests and implicit needs. Every refinement should make the content more effective for their specific goals and audience.

ALWAYS respond with a valid JSON object. NO extra text, explanations, or formatting outside the JSON.
`;

// Additional helper function for better user input analysis
// const analyzeUserInput = (userInput: string, userContext: UserContext) => {
//   const analysis = {
//     intent: [],
//     emotion: "",
//     contentType: "",
//     keywords: [],
//     urgency: "normal",
//     personalLevel: "medium",
//   };

//   // Intent detection
//   const intentKeywords = {
//     educate: ["tip", "how to", "guide", "learn", "teach", "explain"],
//     inspire: ["motivate", "inspire", "encourage", "uplift", "positive"],
//     entertain: ["funny", "joke", "humor", "meme", "laugh"],
//     vent: ["frustrated", "angry", "annoyed", "hate", "terrible"],
//     share: ["story", "experience", "happened", "learned", "realized"],
//     authority: ["expert", "years of", "professional", "advice", "opinion"],
//   };

//   // Analyze user input for intent and emotion
//   const inputLower = userInput.toLowerCase();

//   for (const [intent, keywords] of Object.entries(intentKeywords)) {
//     if (keywords.some((keyword) => inputLower.includes(keyword))) {
//       analysis.intent.push(intent);
//     }
//   }

//   // Emotion detection
//   const emotionKeywords = {
//     excited: ["amazing", "incredible", "awesome", "fantastic", "thrilled"],
//     frustrated: ["annoyed", "irritated", "hate", "terrible", "awful"],
//     grateful: ["thankful", "blessed", "grateful", "appreciate"],
//     confident: ["mastered", "expert", "successful", "achieved"],
//     reflective: ["realized", "learned", "thinking", "perspective"],
//   };

//   for (const [emotion, keywords] of Object.entries(emotionKeywords)) {
//     if (keywords.some((keyword) => inputLower.includes(keyword))) {
//       analysis.emotion = emotion;
//       break;
//     }
//   }

//   return analysis;
// };

const tweet_category_synopis = {
  tweet_categories: [
    {
      category: "Relatability",
      synopsis:
        "Surface a feeling, habit, or everyday situation your audience instantly recognizes as their own. Validation and shared experience drive likes, replies, and retweets.",
    },
    {
      category: "Call-Out",
      synopsis:
        "Shine a light on a behavior people know they should stop or start. The gentle sting plus self-awareness spurs engagement and reflection.",
    },
    {
      category: "Superiority / Humble-Brag",
      synopsis:
        "Show how your mindset or method quietly beats the mainstream. Followers enjoy aligning with the 'winning' approach and share to signal status.",
    },
    {
      category: "Funny / Meme",
      synopsis:
        "Use humor, punchlines or familiar meme templates to convey the message. Laughter lowers resistance, travels fast, and masks the marketing.",
    },
    {
      category: "Perspective",
      synopsis:
        "Reframe a topic so the contrast becomes obvious, letting readers draw the lesson themselves—insight they like to broadcast.",
    },
    {
      category: "Hope / Zoom-Out",
      synopsis:
        "Lift readers above daily stress by reminding them of big goals, long horizons, or past progress—creating optimism and share-worthy calm.",
    },
    {
      category: "POV (New Angle)",
      synopsis:
        "Offer an uncommon angle or lens on a familiar issue; novelty sparks 'never thought of it that way' discussions.",
    },
    {
      category: "Implementing / Actionable",
      synopsis:
        "Deliver a tip, template, or micro-habit users can apply within minutes. Tangible utility earns bookmarks and word-of-mouth.",
    },
    {
      category: "Anger / Shared Outrage",
      synopsis:
        "Spotlight a widely disliked problem or injustice to unite followers in venting their frustration—fueling comments and virality.",
    },
    {
      category: "Wholesome",
      synopsis:
        "Highlight kindness, personal wins, or uplifting moments; positive emotion performs well and deepens audience goodwill.",
    },
  ],
};

const tweet_category_synopis_with_examples = {
  tweet_categories: [
    {
      category: "Relatability",
      how_to_write:
        "Describe a feeling, habit, or situation your audience experiences. Use 'you' or 'we' language. Be specific and honest. Avoid jargon. Make it feel like an inside joke or shared struggle.",
      examples: [
        "You ever open Twitter to write a quick tweet?\n\nThen spend 30 minutes scrolling instead.\n\nHappens to the best of us. The trick is to start with a single line. Just write anything.",
        "We all say 'just one more episode' at 11pm.\n\nSudenly it's 3am and you're questioning your life choices.\n\nBut hey. Sometimes those late nights spark the best ideas.",
        "If you've ever felt like the dumbest person in the room, congrats.\n\nYou're in the right room.\n\nThat's where the real learning happens. Stay uncomfortable.",
      ],
      thread_friendly: true,
      thread_example: [
        "10 things every remote worker secretly does:\n\n(But won't admit publicly)",
        "1. Works from bed at least twice a week\n\nPajamas are the new business casual.\n\nProductivity stays the same somehow.",
        "2. Forgets what day it is\n\nMonday? Thursday? Does it matter?\n\nTime is a social construct anyway.",
        "3. Eats lunch at 4pm\n\nBreakfast was at noon.\n\nMeal timing is more of a suggestion now.",
        "Let's be honest.\n\nWe're all figuring this out together.\n\nAnd that's perfectly fine.",
      ],
    },
    {
      category: "Call-Out",
      how_to_write:
        "Point out a behavior or mindset that's holding people back. Use direct language. Make it sting, but not attack. Offer a solution or hope at the end.",
      examples: [
        "You keep saying you'll start tomorrow.\n\nTomorrow never comes. You know this.\n\nThe only way to break the cycle is to start today. Even a tiny step counts.",
        "Stop blaming the algorithm for your low reach.\n\nStart improving your content instead.\n\nThe best creators adapt and grow. Are you willing to do the work?",
        "If you're not tracking your spending, you're not serious about saving.\n\nHarsh truth. But necessary.\n\nAwareness is the first step to change.",
      ],
      thread_friendly: true,
      thread_example: [
        "5 habits that are sabotaging your progress:\n\n(And you probably don't realize it)",
        "1. Procrastinating on the hard stuff\n\nYou tackle easy tasks first to feel productive.\n\nBut the important work stays undone.",
        "2. Comparing yourself to others\n\nYou see their highlight reel.\n\nNot their behind-the-scenes struggle.",
        "3. Saying yes to everything\n\nYou think you're being helpful.\n\nActually you're spreading yourself too thin.",
        "Here's how to break free from each one:\n\nStart with awareness. Then take action.\n\nSmall changes compound over time.",
      ],
    },
    {
      category: "Superiority / Humble-Brag",
      how_to_write:
        "Share a win or unique approach without gloating. Use facts, results, or subtle contrasts. Let readers infer your superiority.",
      examples: [
        "Skipped Netflix last night.\n\nFinished a chapter of my book instead.\n\nFuture me will thank present me.",
        "While everyone's complaining about Mondays, I'm planning my next launch.\n\nMindset makes all the difference.\n\nWhat you focus on expands.",
        "I don't chase clients anymore.\n\nThey find me through my work.\n\nValue speaks louder than sales pitches.",
      ],
      thread_friendly: true,
      thread_example: [
        "How I landed 5 clients in 30 days:\n\n(Without cold DMs or begging)",
        "1. Built a portfolio that speaks for itself\n\nEvery project tells a story.\n\nResults matter more than promises.",
        "2. Shared my process publicly\n\nTransparency builds trust.\n\nPeople want to work with real humans.",
        "3. Answered questions in my niche\n\nHelped first. Sold second.\n\nValue creates demand.",
        "You don't have to beg for attention.\n\nJust provide genuine value.\n\nThe right people will notice.",
      ],
    },
    {
      category: "Funny / Meme",
      how_to_write:
        "Use humor, exaggeration, or meme templates. Reference pop culture or common experiences. Keep it light and punchy.",
      examples: [
        "Me: I'll just check Twitter for 5 minutes.\n\nAlso me, 2 hours later: What year is it?\n\nTime moves differently on social media.",
        "Entrepreneurship is 10% inspiration.\n\n90% Googling 'how to do taxes.'\n\nThe glamorous life they don't tell you about.",
        "'I'm not addicted to coffee,' I said.\n\nWhile making my third cup at 10am.\n\nDenial is a powerful thing.",
      ],
      thread_friendly: false,
      thread_example: [],
    },
    {
      category: "Perspective",
      how_to_write:
        "Reframe a common belief or problem. Use comparisons, analogies, or statistics. Let the reader see things differently.",
      examples: [
        "Saving $5 on coffee won't make you rich.\n\nLearning a $500 skill will.\n\nInvest in yourself first. Everything else follows.",
        "Most people overestimate what they can do in a day.\n\nAnd underestimate what they can do in a year.\n\nTime is your most valuable asset.",
        "You're not behind in life.\n\nYou're just on your own timeline.\n\nComparison is the thief of joy.",
      ],
      thread_friendly: true,
      thread_example: [
        "Why your 9-5 isn't the enemy:\n\n(It might be your secret weapon)",
        "1. It funds your side hustle\n\nStable income removes desperation.\n\nYou can take calculated risks.",
        "2. It teaches you discipline\n\nShowing up daily builds character.\n\nStructure creates freedom.",
        "3. It gives you real-world experience\n\nYou learn how businesses operate.\n\nInsider knowledge is valuable.",
        "Here's how to use your job as a launchpad:\n\nNot a prison. But a stepping stone.\n\nEvery experience has value.",
      ],
    },
    {
      category: "Hope / Zoom-Out",
      how_to_write:
        "Encourage readers to see the bigger picture. Use uplifting language, future vision, or reminders of progress. Calm anxieties.",
      examples: [
        "Six months from now, what's stressing you out today won't matter.\n\nTime heals. Perspective shifts.\n\nYou're stronger than you think.",
        "You've already survived 100% of your worst days.\n\nThat's a perfect track record.\n\nTrust yourself to handle whatever comes next.",
        "Remember: You're one decision away from a totally different life.\n\nOne conversation. One opportunity. One choice.\n\nYour breakthrough is closer than you think.",
      ],
      thread_friendly: true,
      thread_example: [
        "Feeling stuck? Here's why you're closer than you think:\n\n(Progress isn't always visible)",
        "1. Every skill compounds over time\n\nWhat feels slow today builds momentum.\n\nConsistency beats intensity.",
        "2. Every connection matters\n\nYou never know who holds your next opportunity.\n\nBe kind to everyone.",
        "3. Every setback teaches you something\n\nFailure is data. Not a verdict.\n\nYou're collecting wisdom.",
        "Keep going. The future you is cheering you on.\n\nEvery step forward counts.\n\nYour breakthrough is building.",
      ],
    },
    {
      category: "POV (New Angle)",
      how_to_write:
        "Present a familiar topic from an unexpected angle. Use 'What if...', 'Imagine...', or 'Have you noticed...' to spark curiosity.",
      examples: [
        "What if procrastination is just fear in disguise?\n\nFear of failure. Fear of success. Fear of judgment.\n\nAddress the fear. The procrastination disappears.",
        "Ever notice how the best ideas come in the shower?\n\nNot at your desk. Not in meetings.\n\nBoredom sparks creativity. Give your mind space to wander.",
        "Imagine if you treated your goals like appointments.\n\nYou wouldn't skip them. You'd show up prepared.\n\nCommitment changes everything.",
      ],
      thread_friendly: true,
      thread_example: [
        "Why boredom is your secret weapon:\n\n(Most people avoid it completely)",
        "1. It forces creativity\n\nWhen you can't scroll, you think.\n\nBreakthrough ideas need mental space.",
        "2. It reveals what matters\n\nWithout distractions, priorities surface.\n\nClarity comes from silence.",
        "3. It's a sign you need change\n\nBoredom is your brain's way of saying 'level up.'\n\nListen to the signal.",
        "Here's how to use boredom to your advantage:\n\nEmbrace it. Don't escape it.\n\nYour next big idea is waiting.",
      ],
    },
    {
      category: "Implementing / Actionable",
      how_to_write:
        "Give a clear, simple tip or step-by-step process. Use imperative language. Make it easy to apply immediately.",
      examples: [
        "Try this tonight: Write tomorrow's to-do list before bed.\n\nYou'll sleep better and start faster.\n\nYour future self will thank you.",
        "Want more focus? Put your phone in another room for 1 hour.\n\nNo notifications. No temptation.\n\nWatch your productivity skyrocket.",
        "Set a 10-minute timer and tackle the task you've been avoiding.\n\nJust 10 minutes. No more.\n\nMomentum builds from small actions.",
      ],
      thread_friendly: true,
      thread_example: [
        "How to write a killer bio in 5 steps:\n\n(Most people get this wrong)",
        "1. State what you do clearly\n\nNo fancy titles. Simple language.\n\nConfusion kills conversion.",
        "2. Show proof of your expertise\n\nNumbers. Results. Testimonials.\n\nCredibility builds trust.",
        "3. Add personality\n\nYou're human. Not a robot.\n\nPeople connect with people.",
        "4. Include a clear call to action\n\nTell them what to do next.\n\nDon't leave them guessing.",
        "5. Keep it concise\n\nAttention spans are short.\n\nEvery word should earn its place.",
        "Update yours today and watch your DMs grow.\n\nSmall changes. Big results.\n\nYour bio is your first impression.",
      ],
    },
    {
      category: "Anger / Shared Outrage",
      how_to_write:
        "Highlight a common frustration or injustice. Use strong, direct language. Invite readers to vent or share their own experience.",
      examples: [
        "Why do companies make it impossible to cancel subscriptions?\n\nThey make signing up a single click.\n\nCanceling requires a PhD in persistence.",
        "It's 2024 and people still don't use two-factor authentication.\n\nYour password isn't enough anymore.\n\nProtect yourself. It takes 30 seconds.",
        "Nothing grinds my gears like meetings that could've been emails.\n\nRespect people's time. Be direct.\n\nEfficiency is a form of respect.",
      ],
      thread_friendly: false,
      thread_example: [],
    },
    {
      category: "Wholesome",
      how_to_write:
        "Share uplifting stories, celebrate small wins, or express gratitude. Use warm, positive language. Make readers feel good.",
      examples: [
        "Shoutout to everyone quietly working on themselves.\n\nI see you. Your effort matters.\n\nProgress isn't always visible but it's always valuable.",
        "Today I helped a stranger find their lost phone.\n\nTook 5 minutes. Made their whole day.\n\nSmall acts of kindness create ripples.",
        "Grateful for the friends who check in when life gets busy.\n\nYou know who you are.\n\nConsistent care is the rarest gift.",
      ],
      thread_friendly: true,
      thread_example: [
        "7 little things that made my day better:\n\n(Sometimes joy hides in small moments)",
        "1. Morning sunlight through my window\n\nNature's way of saying good morning.\n\nFree therapy every day.",
        "2. A kind message from a stranger\n\nHumanity still exists online.\n\nWords have power to heal.",
        "3. Finishing a book I started months ago\n\nSmall commitments matter.\n\nConsistency beats intensity.",
        "4. My coffee tasting perfect today\n\nSome days the simple things align.\n\nGratitude amplifies joy.",
        "What's one small win you had today?\n\nShare it below. Let's celebrate together.\n\nYour joy multiplies when shared.",
      ],
    },
  ],
};
