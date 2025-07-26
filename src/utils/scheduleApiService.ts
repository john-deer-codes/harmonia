// /utils/scheduleApiService.ts
import { Content } from "@/types/drafts";

interface ScheduleMetadata {
  staggerSettings?: {
    enabled: boolean;
    intervalType: "minutes" | "hours" | "days";
    intervalValue: number;
    randomizeOffset: boolean;
    maxOffset: number;
    startImmediately?: boolean;
  };
  autoRTSettings?: {
    enabled: boolean;
    retweets: Array<{
      id: number;
      type: "hours" | "days-hours" | "days-time";
      value?: number;
      days?: number;
      hours?: number;
      time?: string;
      label: string;
      preview: string;
    }>;
  };
  crossPostingSettings?: {
    enabled: boolean;
    selectedTeams: string[];
  };
}

interface ScheduleRequest {
  content: {
    id: string;
    socialAccountId: string;
    provider: string;
    posts?: Array<{
      id: string;
      content: string;
      media?: any;
      position: number;
    }>;
    text?: string; // For LinkedIn
    mediaUrl?: string; // For LinkedIn
    videoUrl?: string; // For TikTok
    caption?: string; // For TikTok
    teamId?: string;
  };
  scheduledFor: string; // ISO string
  metadata?: ScheduleMetadata;
  mediaContent?: { [postId: string]: string[] };
}

interface ScheduledDraft {
  id: string;
  scheduledFor: Date;
  status: string;
  socialAccount: {
    id: string;
    username: string;
    displayName: string;
    provider: string;
    profileImageUrl?: string;
  };
  team?: {
    id: string;
    name: string;
  };
  content: any;
  metadata: any;
}

export class ScheduleApiService {
  private static instance: ScheduleApiService;

  static getInstance(): ScheduleApiService {
    if (!ScheduleApiService.instance) {
      ScheduleApiService.instance = new ScheduleApiService();
    }
    return ScheduleApiService.instance;
  }

  /**
   * Schedule a Twitter post/thread
   */
  async scheduleTwitterPost(
    request: ScheduleRequest
  ): Promise<{ success: boolean; draft?: any; error?: string }> {
    try {
      const response = await fetch("/api/schedule/twitter", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request),
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: data.error || "Failed to schedule Twitter post",
        };
      }

      return { success: true, draft: data.draft };
    } catch (error) {
      console.error("Error scheduling Twitter post:", error);
      return { success: false, error: "Network error occurred" };
    }
  }

  /**
   * Schedule a LinkedIn post
   */
  async scheduleLinkedInPost(
    request: ScheduleRequest
  ): Promise<{ success: boolean; draft?: any; error?: string }> {
    try {
      const response = await fetch("/api/schedule/linkedin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request),
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: data.error || "Failed to schedule LinkedIn post",
        };
      }

      return { success: true, draft: data.draft };
    } catch (error) {
      console.error("Error scheduling LinkedIn post:", error);
      return { success: false, error: "Network error occurred" };
    }
  }

  /**
   * Schedule a TikTok video
   */
  async scheduleTikTokPost(
    request: ScheduleRequest
  ): Promise<{ success: boolean; draft?: any; error?: string }> {
    try {
      const response = await fetch("/api/schedule/tiktok", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request),
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: data.error || "Failed to schedule TikTok post",
        };
      }

      return { success: true, draft: data.draft };
    } catch (error) {
      console.error("Error scheduling TikTok post:", error);
      return { success: false, error: "Network error occurred" };
    }
  }

  /**
   * Generic schedule method that routes to the appropriate platform
   */
  async schedulePost(
    request: ScheduleRequest
  ): Promise<{ success: boolean; draft?: any; error?: string }> {
    const provider = request.content.provider.toLowerCase();

    switch (provider) {
      case "twitter":
        return this.scheduleTwitterPost(request);
      case "linkedIn":
        return this.scheduleLinkedInPost(request);
      case "tiktok":
        return this.scheduleTikTokPost(request);
      default:
        return { success: false, error: `Unsupported provider: ${provider}` };
    }
  }

  /**
   * Get scheduled drafts
   */
  async getScheduledDrafts(options?: {
    teamId?: string;
    provider?: string;
    status?: string;
    limit?: number;
    includeStats?: boolean;
  }): Promise<{
    success: boolean;
    drafts?: ScheduledDraft[];
    stats?: any;
    error?: string;
  }> {
    try {
      const params = new URLSearchParams();

      if (options?.teamId) params.append("teamId", options.teamId);
      if (options?.provider) params.append("provider", options.provider);
      if (options?.status) params.append("status", options.status);
      if (options?.limit) params.append("limit", options.limit.toString());
      if (options?.includeStats) params.append("includeStats", "true");

      const response = await fetch(`/api/schedule?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: data.error || "Failed to fetch scheduled drafts",
        };
      }

      return { success: true, drafts: data.drafts, stats: data.stats };
    } catch (error) {
      console.error("Error fetching scheduled drafts:", error);
      return { success: false, error: "Network error occurred" };
    }
  }

  /**
   * Update a scheduled draft
   */
  async updateScheduledDraft(
    draftId: string,
    updates: {
      scheduledFor?: string;
      metadata?: ScheduleMetadata;
    }
  ): Promise<{ success: boolean; draft?: any; error?: string }> {
    try {
      const response = await fetch("/api/schedule", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          draftId,
          ...updates,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: data.error || "Failed to update scheduled draft",
        };
      }

      return { success: true, draft: data.draft };
    } catch (error) {
      console.error("Error updating scheduled draft:", error);
      return { success: false, error: "Network error occurred" };
    }
  }

  /**
   * Cancel a scheduled draft
   */
  async cancelScheduledDraft(
    draftId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch(`/api/schedule?draftId=${draftId}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: data.error || "Failed to cancel scheduled draft",
        };
      }

      return { success: true };
    } catch (error) {
      console.error("Error cancelling scheduled draft:", error);
      return { success: false, error: "Network error occurred" };
    }
  }

  /**
   * Build schedule request from SchedulePicker data
   */
  buildScheduleRequest(
    content: any,
    scheduledFor: Date,
    metadata?: {
      staggerSettings?: any;
      autoRTSettings?: any;
      crossPostingSettings?: any;
    },
    mediaContent?: any
  ): ScheduleRequest {
    return {
      content: {
        id: content.id || `draft-${Date.now()}`,
        socialAccountId: content.socialAccountId,
        provider: content.provider,
        teamId: content.teamId,
        // Platform-specific content
        ...(content.posts && { posts: content.posts }), // Twitter
        ...(content.text && { text: content.text }), // LinkedIn
        ...(content.mediaUrl && { mediaUrl: content.mediaUrl }), // LinkedIn
        ...(content.videoUrl && { videoUrl: content.videoUrl }), // TikTok
        ...(content.caption && { caption: content.caption }), // TikTok
      },
      scheduledFor: scheduledFor.toISOString(),
      metadata: metadata,
      mediaContent: mediaContent,
    };
  }

  /**
   * Validate schedule request before sending
   */
  validateScheduleRequest(request: ScheduleRequest): {
    valid: boolean;
    error?: string;
  } {
    if (!request.content) {
      return { valid: false, error: "Content is required" };
    }

    if (!request.content.provider) {
      return { valid: false, error: "Provider is required" };
    }

    if (!request.scheduledFor) {
      return { valid: false, error: "Scheduled time is required" };
    }

    const scheduledDate = new Date(request.scheduledFor);
    if (isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
      return { valid: false, error: "Scheduled time must be in the future" };
    }

    // Platform-specific validation
    const provider = request.content.provider.toLowerCase();

    if (provider === "twitter") {
      if (!request.content.posts || request.content.posts.length === 0) {
        return { valid: false, error: "Twitter posts are required" };
      }
    }

    if (provider === "linkedIn") {
      if (!request.content.text?.trim()) {
        return { valid: false, error: "LinkedIn text content is required" };
      }
    }

    if (provider === "tiktok") {
      if (!request.content.videoUrl || !request.content.caption?.trim()) {
        return {
          valid: false,
          error: "TikTok video URL and caption are required",
        };
      }
      if (request.content.caption && request.content.caption.length > 150) {
        return {
          valid: false,
          error: "TikTok caption must be 150 characters or less",
        };
      }
    }

    return { valid: true };
  }
}

/**
 * Schedules a Twitter draft by making a POST request to /api/schedule/twitter
 * @param {object} draft - The draft object (Content)
 * @param {object} slot - The slot info (should contain startTime and date info)
 * @param {string} teamId - The team ID
 * @returns {Promise<object>} - The API response JSON
 */
export async function scheduleTwitterDraft({
  draft,
  slot,
  teamId,
  scheduledFor,
  metadata,
}: {
  draft: Content;
  slot?: {
    specificDate?: string;
    date?: string;
    startTime?: string;
    [key: string]: any;
  };
  teamId?: string;
  scheduledFor?: string | Date;
  metadata?: any;
}): Promise<any> {
  console.log("draft", draft);
  console.log("slot", slot);
  console.log("teamId", teamId);
  console.log("scheduledFor", scheduledFor);
  console.log("metadata", metadata);

  // Compose the scheduledFor datetime from slot and date
  let scheduledDate;
  if (scheduledFor) {
    scheduledDate = new Date(scheduledFor);
  } else if (slot && (slot.specificDate || slot.date) && slot.startTime) {
    // slot.specificDate or slot.date: yyyy-mm-dd, slot.startTime: HH:mm
    const dateStr = slot.specificDate || slot.date;
    scheduledDate = new Date(`${dateStr}T${slot.startTime}:00`);
    // Debug log
    if (typeof window !== "undefined") {
      console.debug("scheduleTwitterDraft slot:", slot);
      console.debug(
        "scheduleTwitterDraft scheduledDate:",
        scheduledDate.toISOString()
      );
    }
  } else {
    throw new Error("Missing scheduledFor or slot info");
  }

  const res = await fetch("/api/schedule/twitter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...draft,
      status: "scheduled",
      teamSlotId: slot?.id,
      scheduledFor: scheduledDate.toISOString(),
      scheduledAt: new Date(),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to schedule draft");
  }
  return data;
}

// Export singleton instance
export const scheduleApiService = ScheduleApiService.getInstance();
