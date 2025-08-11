import { NextRequest, NextResponse } from "next/server";
import { OpenAI } from "openai";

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

interface RequestBody {
  message: string;
  inputMode: InputMode;
  selectedFilter: FilterType;
  attachments: Attachment[];
  chatHistory?: ChatMessage[];
  userContext?: UserContext;
  sessionId?: string;
  action?: "send_message" | "select_angle" | "see_more_angles" | "see_more_samples" | "checkout_another_angle";
  selectedAngle?: AngleOption;
  selectedAngleLabel?: string;
}

interface AngleOption {
  id: string;
  label: string;
  preview: string;
  fullContent: string;
}

interface TweetSample {
  id: string;
  content: string;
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

export async function POST(request: NextRequest): Promise<NextResponse<APIResponse>> {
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
      selectedAngleLabel
    } = body;

    // Handle different actions
    switch (action) {
      case "select_angle":
        return handleAngleSelection(selectedAngle, userContext);
      
      case "see_more_angles":
        return handleSeeMoreAngles();
      
      case "see_more_samples":
        return handleSeeMoreSamples(selectedAngleLabel);
      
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
          error: "Message is required" 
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
          processedMessage += `\nAttachments: ${attachments.map(a => a.name).join(", ")}`;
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
        .map(att => `${att.name}: ${att.content.substring(0, 500)}${att.content.length > 500 ? '...' : ''}`)
        .join('\n\n');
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
        content: "I'd love to help you create great content! To give you the best suggestions, could you help me understand:\n\n• What type of content are you looking to create? (tweet, thread, story, etc.)\n• What specific topic or subject should this be about?\n• Who is your target audience?\n• What tone would you like? (professional, casual, inspiring, etc.)\n\nJust reply with the details and I'll create tailored content for you!",
        isAI: true,
        type: "text",
        timestamp: new Date().toISOString()
      };
    } else if (selectedFilter === "tweet" || selectedFilter === "thread") {
      angles = generateContentAngles(processedMessage, selectedFilter, userContext);
      responseMessage = {
        id: Date.now().toString(),
        content: `I've generated ${angles.length} different angles for your ${selectedFilter}. Select the one that resonates most with you:`,
        isAI: true,
        type: "angle_selection",
        timestamp: new Date().toISOString()
      };
    } else {
      // Handle other filter types
      let content = "";
      switch (selectedFilter) {
        case "expose":
          content = "I'll help you create an exposé-style breakdown that reveals insights and gets people talking.";
          break;
        case "article":
          content = "Let me help you structure this into a well-formatted article with proper flow and engagement.";
          break;
        default:
          content = "I'm here to help you with your content! What would you like assistance with?";
      }
      
      responseMessage = {
        id: Date.now().toString(),
        content,
        isAI: true,
        type: "text",
        timestamp: new Date().toISOString()
      };
    }

    return NextResponse.json({
      success: true,
      data: {
        message: responseMessage,
        suggestions: generateSuggestions(selectedFilter, userContext),
        angles
      }
    });

  } catch (error) {
    console.error("Error in tweet-generator API route:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: "Internal server error" 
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

function generateContentAngles(message: string, filterType: FilterType, userContext?: UserContext): AngleOption[] {
  // Generate realistic angles based on the actual frontend logic
  return [
    {
      id: "1",
      label: "One-liner",
      preview: "I just wired in an AI chat mode to SuperX and it's basically like having a growth whisperer in your pocket now",
      fullContent: "I just wired in an AI chat mode to SuperX and it's basically like having a growth whisperer in your pocket now",
    },
    {
      id: "2",
      label: "Paragraph", 
      preview: "Building SuperX out loud means adding things that actually move the needle—today that's the new AI chat...",
      fullContent: "Building SuperX out loud means adding things that actually move the needle—today that's the new AI chat mode that reads your growth and spits back what works",
    },
    {
      id: "3",
      label: "Question",
      preview: "What if you could just ask your growth data what your followers want and get an answer right away?...",
      fullContent: "What if you could just ask your growth data what your followers want, and it actually told you?\n\nThat's the AI chat mode I just dropped into SuperX.\n\nWhy keep guessing what works when you can just...ask?\n\nSeriously, it's wild.\n\nTry it and see what your own data says.",
    },
  ];
}

function generateSuggestions(filterType: FilterType, userContext?: UserContext): string[] {
  const suggestions: Record<FilterType, string[]> = {
    tweet: ["Add emojis", "Include a call-to-action", "Tag relevant accounts"],
    thread: ["Break into numbered points", "Add hook at the beginning", "End with a question"],
    expose: ["Include data/statistics", "Use revealing language", "Structure as revelation"],
    article: ["Add subheadings", "Include examples", "End with takeaways"]
  };
  
  return suggestions[filterType] || [];
}

async function handleAngleSelection(selectedAngle?: AngleOption, userContext?: UserContext): Promise<NextResponse<APIResponse>> {
  if (!selectedAngle) {
    return NextResponse.json({
      success: false,
      error: "Selected angle is required"
    }, { status: 400 });
  }

  const samples = generateSamples(selectedAngle);
  
  const responseMessage: ChatMessage = {
    id: Date.now().toString(),
    content: `Here are 3 samples of the ${selectedAngle.label} angle:`,
    isAI: true,
    type: "angle_samples",
    timestamp: new Date().toISOString()
  };

  return NextResponse.json({
    success: true,
    data: {
      message: responseMessage,
      samples,
    }
  });
}

async function handleSeeMoreAngles(): Promise<NextResponse<APIResponse>> {
  const moreAngles = generateMoreAngles();
  
  const responseMessage: ChatMessage = {
    id: Date.now().toString(),
    content: "Here are 3 more angles for your content:",
    isAI: true,
    type: "angle_selection",
    timestamp: new Date().toISOString()
  };

  return NextResponse.json({
    success: true,
    data: {
      message: responseMessage,
      angles: moreAngles,
    }
  });
}

async function handleSeeMoreSamples(selectedAngleLabel?: string): Promise<NextResponse<APIResponse>> {
  if (!selectedAngleLabel) {
    return NextResponse.json({
      success: false,
      error: "Selected angle label is required"
    }, { status: 400 });
  }

  const moreSamples = generateMoreSamples(selectedAngleLabel);
  
  const responseMessage: ChatMessage = {
    id: Date.now().toString(),
    content: `Here are 3 more samples of the ${selectedAngleLabel} angle:`,
    isAI: true,
    type: "angle_samples",
    timestamp: new Date().toISOString()
  };

  return NextResponse.json({
    success: true,
    data: {
      message: responseMessage,
      samples: moreSamples,
    }
  });
}

async function handleCheckoutAnotherAngle(): Promise<NextResponse<APIResponse>> {
  const originalAngles = generateContentAngles("", "tweet");
  
  const responseMessage: ChatMessage = {
    id: Date.now().toString(),
    content: "Here are the main content angles to choose from:",
    isAI: true,
    type: "angle_selection",
    timestamp: new Date().toISOString()
  };

  return NextResponse.json({
    success: true,
    data: {
      message: responseMessage,
      angles: originalAngles,
    }
  });
}

function generateSamples(selectedAngle: AngleOption): TweetSample[] {
  switch (selectedAngle.label) {
    case "One-liner":
      return [
        {
          id: "1",
          content: "I just wired in an AI chat mode to SuperX and it's basically like having a growth whisperer in your pocket now",
        },
        {
          id: "2", 
          content: "Added AI chat to SuperX today. It's like having a personal growth consultant that actually knows your data.",
        },
        {
          id: "3",
          content: "New AI chat feature in SuperX = growth insights on tap. No more guessing what content works.",
        },
      ];
    case "Paragraph":
      return [
        {
          id: "1",
          content: "Building SuperX out loud means adding things that actually move the needle—today that's the new AI chat mode that reads your growth and spits back what works",
        },
        {
          id: "2",
          content: "The problem with most AI tools? They don't understand your specific audience. That's why I built an AI chat for SuperX that analyzes YOUR growth data and tells you exactly what YOUR followers want to see.",
        },
        {
          id: "3",
          content: "Every creator faces the same problem: what content should I make next? I just solved this with an AI chat mode that reads your performance data and gives you the exact angles that convert for your audience.",
        },
      ];
    case "Question":
      return [
        {
          id: "1",
          content: "What if you could just ask your growth data what your followers want, and it actually told you?\n\nThat's the AI chat mode I just dropped into SuperX.\n\nWhy keep guessing what works when you can just...ask?\n\nSeriously, it's wild.\n\nTry it and see what your own data says.",
        },
        {
          id: "2",
          content: 'What if I told you there\'s a way to never guess what content to make again?\n\nJust shipped AI chat to SuperX.\n\nAsk it: "What should I post next?"\n\nGet answers based on your actual performance data.\n\nNo more shooting in the dark.',
        },
        {
          id: "3",
          content: 'Why are we all playing the content guessing game?\n\nYour data already knows what works.\n\nI just built AI chat for SuperX that lets you ASK your data directly.\n\n"What angle should I try?"\n"What topics perform best?"\n"When should I post?"\n\nGet real answers, not generic advice.',
        },
      ];
    default:
      return [
        {
          id: "1",
          content: selectedAngle.fullContent,
        },
        {
          id: "2",
          content: selectedAngle.fullContent + " (Variation 2)",
        },
        {
          id: "3",
          content: selectedAngle.fullContent + " (Variation 3)",
        },
      ];
  }
}

function generateMoreAngles(): AngleOption[] {
  return [
    {
      id: "4",
      label: "Story",
      preview: "Last month I was stuck with the same growth problem everyone has—how do you actually know what works?...",
      fullContent: "Last month I was stuck with the same growth problem everyone has—how do you actually know what works?\n\nThen I built this AI chat that reads your growth data and tells you exactly what your audience wants.\n\nIt's like having a crystal ball for content.\n\nJust dropped it into SuperX and the results are wild.",
    },
    {
      id: "5",
      label: "Statistics",
      preview: "73% of creators guess what content will work. I just built something that eliminates the guesswork entirely...",
      fullContent: "73% of creators guess what content will work.\n\nI just built something that eliminates the guesswork entirely.\n\nAI chat mode that reads your growth data → tells you exactly what your followers want → gives you the content that works.\n\nNo more shooting in the dark.\n\nTry it: [link]",
    },
    {
      id: "6",
      label: "Controversy",
      preview: "Everyone's building AI tools that nobody asked for. I built one that actually solves a real problem...",
      fullContent: "Everyone's building AI tools that nobody asked for.\n\nI built one that actually solves a real problem.\n\nInstead of guessing what content works → ask your data directly → get answers that actually convert.\n\nJust shipped this to SuperX.\n\nThe difference is night and day.",
    },
  ];
}

function generateMoreSamples(angleLabel: string): TweetSample[] {
  switch (angleLabel) {
    case "One-liner":
      return [
        {
          id: "4",
          content: "SuperX now has AI chat that reads your growth data and tells you exactly what to post next. Game changer.",
        },
        {
          id: "5",
          content: "Built an AI chat for SuperX that turns your analytics into actionable content advice. No more guesswork.",
        },
        {
          id: "6",
          content: "Your growth data just got a voice. New AI chat in SuperX tells you what content actually works.",
        },
      ];
    case "Paragraph":
      return [
        {
          id: "4",
          content: "Here's the thing about content creation—everyone's flying blind. You post, hope for the best, repeat. I just changed that game entirely with AI chat for SuperX that analyzes your data and tells you exactly what angles drive engagement.",
        },
        {
          id: "5",
          content: "Most creators are stuck in a loop: create content → check analytics → wonder why it didn't work → repeat. I built something that breaks this cycle: AI chat that reads your performance data and gives you the insights you need before you create.",
        },
        {
          id: "6",
          content: "The difference between successful creators and everyone else? They know what works before they post it. That's why I built AI chat for SuperX—it gives you the same advantage by reading your data and telling you exactly what your audience wants.",
        },
      ];
    case "Question":
      return [
        {
          id: "4",
          content: 'What if your analytics could talk?\n\nNot just show you charts and numbers, but actually tell you:\n\n"Post this type of content"\n"Use this angle"\n"Your audience loves when you..."\n\nThat\'s what I just built for SuperX.\n\nAI chat that makes your data useful.',
        },
        {
          id: "5",
          content: "Remember when you had to guess what content would work?\n\nThose days are over.\n\nNew AI chat in SuperX reads your growth patterns and tells you:\n\n→ What topics perform best\n→ Which angles get engagement\n→ When your audience is most active\n\nWhy guess when you can know?",
        },
        {
          id: "6",
          content: 'Ever wonder what your top-performing posts have in common?\n\nI built AI chat for SuperX that figures it out for you.\n\nAsk: "What makes my best content work?"\n\nGet specific, actionable answers based on your actual data.\n\nNo more content roulette.',
        },
      ];
    default:
      return [
        {
          id: "4",
          content: `More ${angleLabel} sample 1`,
        },
        {
          id: "5",
          content: `More ${angleLabel} sample 2`,
        },
        {
          id: "6",
          content: `More ${angleLabel} sample 3`,
        },
      ];
  }
}
