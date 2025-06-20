// types/twitter.ts
interface TwitterTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

export interface TwitterUserData {
  id: string;
  name: string;
  username: string;
  profile_image_url?: string;
  verified?: boolean;
  verified_type?: string;
  subscription_type?: string;
  following_count: number;
  followers_count: number;
  fetchedAt: number; // timestamp when the data was fetched
}

export interface TwitterSessionData {
  tokens: TwitterTokens;
  userData: TwitterUserData;
}
