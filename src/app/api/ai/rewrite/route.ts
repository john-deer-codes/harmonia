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
    model: "moonshotai/kimi-k2-instruct",
    temperature: 0.7,
    max_tokens: 2048,
    top_p: 1,
    stream: true,
    stop: null,
  });

  let content = "";

  for await (const chunk of completion) {
    content += chunk.choices[0]?.delta?.content || "";
  }

  return content;
}

// System prompt for text rewriting
const REWRITE_SYSTEM_PROMPT = `You are an expert copywriter and text editor specializing in improving written content. Your role is to rewrite text based on specific user commands while preserving the core meaning and intent.

CONTEXT UNDERSTANDING:
You will receive:
1. Full content - The complete text context (entire tweet/post)
2. Selected text - The specific portion to rewrite
3. Occurrence index - Which instance of the selected text (if it appears multiple times)
4. Rewrite command - The specific instruction for how to modify the text
5. Conversation history - Previous commands and results in this rewrite session (if any)

CONVERSATION HISTORY HANDLING:
When conversation history is provided, you should:
- Consider all previous commands and results to maintain consistency
- Build upon previous improvements rather than starting fresh
- Understand the evolution of the text through previous iterations
- Apply the new command as a refinement or addition to previous work
- Maintain the intent and improvements from previous steps

CRITICAL REQUIREMENTS:
1. Always preserve the original meaning and core message of the SELECTED TEXT
2. Follow the specific rewrite instruction exactly
3. Maintain appropriate tone and style for the context
4. Consider the full content context when rewriting the selected portion
5. Ensure the rewritten text flows naturally within the full content
6. Keep the same general length unless specifically asked to make it longer or shorter
7. Preserve any important details or key points from the original selected text

REWRITE COMMANDS YOU UNDERSTAND:
- "improve grammar" - Fix grammatical errors and improve clarity
- "make more engaging" - Add hooks, energy, and compelling language
- "make more professional" - Use formal, business-appropriate language
- "make more casual" - Use conversational, relaxed tone
- "make shorter" / "make more concise" - Reduce length while keeping key points
- "make longer" / "add more details" - Expand with relevant information
- "make more humorous" - Add appropriate humor and wit
- "make more inspiring" - Add motivational and uplifting language
- "translate to English" - Convert non-English text to English
- "make more creative" - Use more imaginative and innovative language
- "make more sarcastic" - Add sarcastic tone while staying respectful
- "make more controversial" - Add thought-provoking or debate-worthy elements
- "add statistics" - Include relevant data or numbers if appropriate
- "tell a story" - Restructure as a narrative or story format
- "ask questions" - Incorporate engaging questions
- "add urgency" - Include time-sensitive language
- "simplify" - Use simpler words and shorter sentences
- Custom commands - Interpret and apply any specific instruction given

CRITICAL JSON RESPONSE FORMAT:
You MUST respond with ONLY valid JSON in this exact format:

{
  "success": true,
  "rewrittenText": "The rewritten version of the selected text that follows the command while maintaining context",
  "explanation": "Brief 1-2 sentence explanation of what was changed and why"
}

If there's an error or you cannot process the request:

{
  "success": false,
  "error": "Brief explanation of what went wrong"
}

DO NOT include any text before or after the JSON. Start with { and end with }. Any non-JSON response will cause errors.`

interface ConversationStep {
  command: string;
  result: string;
  timestamp: string;
}

interface RewriteRequestBody {
  fullContent: string;
  selectedText: string;
  command: string;
  occurrenceIndex?: number;
  conversationHistory?: ConversationStep[];
  context?: {
    platform?: string;
    audience?: string;
    tone?: string;
  };
}

interface RewriteResponse {
  success: boolean;
  rewrittenText?: string;
  explanation?: string;
  error?: string;
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<RewriteResponse>> {
  try {
    const body: RewriteRequestBody = await request.json();
    
    console.log("🔍 Rewrite request:", body);

    const { fullContent, selectedText, command, occurrenceIndex, conversationHistory, context } = body;

    // Validate required fields
    if (!fullContent || !fullContent.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: "Full content is required",
        },
        { status: 400 }
      );
    }

    if (!selectedText || !selectedText.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: "Selected text is required",
        },
        { status: 400 }
      );
    }

    if (!command || !command.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: "Rewrite command is required",
        },
        { status: 400 }
      );
    }

    // Build the user message with full context
    let userMessage = `Full content: "${fullContent}"\n\nSelected text to rewrite: "${selectedText}"\n\nRewrite command: ${command}`;
    
    if (occurrenceIndex !== undefined) {
      userMessage += `\nOccurrence index: ${occurrenceIndex} (this is the ${occurrenceIndex + 1}${occurrenceIndex === 0 ? 'st' : occurrenceIndex === 1 ? 'nd' : occurrenceIndex === 2 ? 'rd' : 'th'} occurrence of this text in the full content)`;
    }
    
    // Add conversation history if provided
    if (conversationHistory && conversationHistory.length > 0) {
      userMessage += `\n\nConversation History:`;
      conversationHistory.forEach((step, index) => {
        userMessage += `\n${index + 1}. Command: "${step.command}"`;
        userMessage += `\n   Result: "${step.result}"`;
        userMessage += `\n   Timestamp: ${step.timestamp}`;
      });
      userMessage += `\n\nNote: The current command "${command}" should build upon these previous iterations. Consider what has already been done and apply the new instruction as a refinement or addition.`;
    }
    
    if (context) {
      if (context.platform) {
        userMessage += `\nPlatform: ${context.platform}`;
      }
      if (context.audience) {
        userMessage += `\nAudience: ${context.audience}`;
      }
      if (context.tone) {
        userMessage += `\nDesired tone: ${context.tone}`;
      }
    }

    console.log("🔍 Sending to LLM:", userMessage);

    // Call LLM to rewrite the text
    const llmResponse = await callLLM(REWRITE_SYSTEM_PROMPT, userMessage);
    
    console.log("🔍 LLM Response:", llmResponse);

    // Parse JSON response from LLM
    try {
      const cleanedResponse = llmResponse.trim();
      const parsedResponse = JSON.parse(cleanedResponse);
      
      if (parsedResponse.success === false) {
        return NextResponse.json({
          success: false,
          error: parsedResponse.error || "LLM reported an error",
        }, { status: 400 });
      }
      
      if (!parsedResponse.rewrittenText) {
        return NextResponse.json({
          success: false,
          error: "LLM did not return rewritten text",
        }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        rewrittenText: parsedResponse.rewrittenText,
        explanation: parsedResponse.explanation,
      });
      
    } catch (parseError) {
      console.error("Failed to parse LLM JSON response:", parseError);
      console.error("Raw LLM response:", llmResponse);
      
      // Fallback: try to extract text from non-JSON response
      const fallbackText = llmResponse.trim();
      if (fallbackText) {
        return NextResponse.json({
          success: true,
          rewrittenText: fallbackText,
          explanation: "Fallback response (LLM didn't return JSON)",
        });
      }
      
      return NextResponse.json({
        success: false,
        error: "Failed to parse LLM response as JSON",
      }, { status: 500 });
    }

  } catch (error) {
    console.error("Error in AI rewrite API route:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}