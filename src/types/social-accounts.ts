// Types for social account metadata from different providers

export interface TwitterMetadata {
  verified?: boolean;
  subscription_type?: string;
  followers_count?: number;
  following_count?: number;
  profile_banner_url?: string;
  profile_image_url?: string;
  location?: string;
  description?: string;
  public_metrics?: {
    followers_count: number;
    following_count: number;
    tweet_count: number;
    listed_count: number;
  };
  verified_type?: "none" | "blue" | "government" | "business" | null;
}

export interface GoogleMetadata {
  verified_email?: boolean;
  locale?: string;
  picture?: string;
  given_name?: string;
  family_name?: string;
}

export interface LinkedInMetadata {
  verified?: boolean;
  headline?: string;
  industry?: string;
  location?: {
    country: string;
    region: string;
  };
  num_connections?: number;
  profile_picture?: {
    displayImage: string;
  };
}

export interface TikTokMetadata {
  verified?: boolean;
  follower_count?: number;
  following_count?: number;
  likes_count?: number;
  video_count?: number;
  bio_description?: string;
  avatar_url?: string;
}

export interface InstagramMetadata {
  verified?: boolean;
  followers_count?: number;
  following_count?: number;
  media_count?: number;
  biography?: string;
  profile_picture_url?: string;
  business_account?: boolean;
  account_type?: "BUSINESS" | "CREATOR" | "PERSONAL";
}

// Union type for all metadata types
export type SocialAccountMetadata =
  | TwitterMetadata
  | GoogleMetadata
  | LinkedInMetadata
  | TikTokMetadata
  | InstagramMetadata;

// Helper type for provider-specific metadata
export type ProviderMetadata<T extends string> = T extends "twitter"
  ? TwitterMetadata
  : T extends "google"
    ? GoogleMetadata
    : T extends "linkedIn"
      ? LinkedInMetadata
      : T extends "tiktok"
        ? TikTokMetadata
        : T extends "instagram"
          ? InstagramMetadata
          : SocialAccountMetadata;

// User content preferences type
export interface UserContentPreferences {
  timezone?: string;
  defaultPostTime?: string;
  autoApproval?: boolean;
  notificationSettings?: {
    email?: boolean;
    push?: boolean;
    mentions?: boolean;
    teamInvites?: boolean;
  };
  contentSettings?: {
    autoHashtags?: boolean;
    defaultVisibility?: "public" | "private";
    schedulingBuffer?: number; // minutes
  };
  platformSettings?: {
    [key: string]: {
      enabled?: boolean;
      defaultAccount?: string;
      postSettings?: Record<string, any>;
    };
  };
}

// Helper functions for type-safe metadata access
export function getTwitterMetadata(metadata: any): TwitterMetadata | null {
  if (!metadata || typeof metadata !== "object") return null;
  return metadata as TwitterMetadata;
}

export function getGoogleMetadata(metadata: any): GoogleMetadata | null {
  if (!metadata || typeof metadata !== "object") return null;
  return metadata as GoogleMetadata;
}

export function getLinkedInMetadata(metadata: any): LinkedInMetadata | null {
  if (!metadata || typeof metadata !== "object") return null;
  return metadata as LinkedInMetadata;
}

export function getTikTokMetadata(metadata: any): TikTokMetadata | null {
  if (!metadata || typeof metadata !== "object") return null;
  return metadata as TikTokMetadata;
}

export function getInstagramMetadata(metadata: any): InstagramMetadata | null {
  if (!metadata || typeof metadata !== "object") return null;
  return metadata as InstagramMetadata;
}

export function getUserContentPreferences(
  preferences: any
): UserContentPreferences | null {
  if (!preferences || typeof preferences !== "object") return null;
  return preferences as UserContentPreferences;
}
