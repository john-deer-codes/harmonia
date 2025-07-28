import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

// Check if GROQ_API_KEY is available
const groqApiKey = process.env.GROQ_API_KEY;

let openai: OpenAI | null = null;

if (groqApiKey) {
  openai = new OpenAI({
    apiKey: groqApiKey,
    baseURL: "https://api.groq.com/openai/v1",
  });
}

export const runtime = "edge";

export async function POST(req: NextRequest) {
  try {
    // Check if OpenAI client is available
    if (!openai) {
      console.warn("GROQ_API_KEY not found. Returning fallback analysis.");
      return NextResponse.json(
        {
          error: "AI analysis service not configured",
          message:
            "Please configure GROQ_API_KEY environment variable to enable AI analysis",
          fallback: true,
          analysis: {
            overallScore: 75,
            keyStrengths: [
              "Content appears well-structured",
              "Good use of social media elements",
            ],
            priorityImprovements: [
              "Configure AI analysis service for detailed feedback",
            ],
            estimatedReach: "1,000–2,000 impressions",
            totalWords: 0,
            totalCharacters: 0,
            analysis: [
              {
                category: "Content Analysis",
                score: 75,
                explanation:
                  "Basic content analysis available. Enable AI service for detailed feedback.",
                suggestions: ["Configure GROQ_API_KEY for enhanced analysis"],
              },
            ],
            amplification: {
              tagged: [],
              amplifiers: [],
              contextual: false,
              excessiveTagging: false,
              notes: "Analysis limited due to missing API configuration",
            },
            rhythm: {
              sentenceVariety: "Analysis not available",
              flow: "Analysis not available",
              provostStyle: false,
              notes: "Enable AI service for detailed rhythm analysis",
            },
          },
        },
        { status: 503 }
      );
    }

    const { user, content } = await req.json();

    // Compose the system prompt
    const systemPrompt = `
You are an expert social media content analyst. Analyze the provided user's social media post and return a detailed, actionable report in strict JSON format. Your analysis must be clear, concise, and readable in 2–3 minutes. Respond ONLY with valid JSON, no extra commentary.

Inputs:
- User details (name, handle, bio, follower count, etc.)
- Post content (text, media, tags, mentions, hashtags, thread structure, etc.)

Analyze the following areas:
1. Vocabulary: Word choice, variety, sophistication.
2. Clarity: Message clarity and understanding.
3. Style: Writing style and presentation.
4. Brand Voice: Consistency with brand identity.
5. Structure: Content organization and flow.
6. Punctuation & Grammar: Accuracy and correctness.
7. Cohesiveness: Thread flow and connection (or self-contained for single posts).
8. Engagement Potential: Likelihood of audience interaction (likes, comments, shares, calls to action, hooks).
9. Tone: Emotional tone and approach.
10. Amplification: Who is likely to amplify this post? Are at least two people tagged, and are tags relevant/contextual? Is there excessive tagging without context?
11. Rhythm: Analyze sentence length variety and flow. Is there a mix of short, medium, and long sentences (see Gary Provost's example)? Does the writing avoid monotony and keep the reader's attention?
12. Media Usage: Are images, videos, or other media used effectively?
13. Estimated Reading Time: Ensure the analysis is readable in 2–3 minutes.

Output JSON format:
{
  "overallScore": number, // 0-100
  "keyStrengths": string[],
  "priorityImprovements": string[],
  "estimatedReach": string, // e.g. "2,000–3,500 impressions"
  "totalWords": number,
  "totalCharacters": number,
  "analysis": [
    {
      "category": string,
      "score": number, // 0-100
      "explanation": string,
      "suggestions": string[]
    }
    // ... for each category above
  ],
  "amplification": {
    "tagged": string[],
    "amplifiers": string[],
    "contextual": boolean,
    "excessiveTagging": boolean,
    "notes": string
  },
  "rhythm": {
    "sentenceVariety": string,
    "flow": string,
    "provostStyle": boolean,
    "notes": string
  }
}

Be concise but thorough. Use markdown in explanations if helpful, but ensure the JSON is valid. Do not exceed 3 minutes of reading time. Always provide actionable feedback. Respond ONLY with valid JSON.
`;

    // Compose the user message
    const userMessage = `User details: ${JSON.stringify(user)}\nPost content: ${JSON.stringify(content)}`;

    const completion = await openai.chat.completions.create({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.3,
      max_tokens: 1200,
      model: "meta-llama/llama-4-maverick-17b-128e-instruct",
      max_completion_tokens: 2048,
      top_p: 1,
      stream: false,
      response_format: {
        type: "json_object",
      },
      stop: null,
    });

    // Ensure content is a string
    const contentStr = completion.choices[0].message.content;
    if (typeof contentStr !== "string") {
      return NextResponse.json(
        { error: "No content returned from LLM", raw: contentStr },
        { status: 500 }
      );
    }

    let json;
    try {
      json = JSON.parse(contentStr);
    } catch (e) {
      return NextResponse.json(
        { error: "Invalid JSON from LLM", raw: contentStr },
        { status: 500 }
      );
    }

    // console.log(json);

    return NextResponse.json(json);
  } catch (err: any) {
    console.error("Tweet analyzer error:", err);
    return NextResponse.json(
      {
        error: err?.message || "Unknown error",
        message:
          "AI analysis service encountered an error. Please try again later.",
      },
      { status: 500 }
    );
  }
}
