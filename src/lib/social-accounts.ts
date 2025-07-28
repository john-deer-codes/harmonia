import { prismaDb } from "./db/prisma_service";
import { teamService } from "./db/services";

export interface SocialAccountData {
  provider: string;
  providerUserId: string;
  username?: string;
  displayName?: string;
  profileImageUrl?: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  metadata?: any;
  alias?: string;
}

export interface ConnectSocialAccountParams extends SocialAccountData {
  userId: string;
  setAsDefault?: boolean;
}

/**
 * Connect a new social media account to a user
 */
export async function connectSocialAccount(params: ConnectSocialAccountParams) {
  const {
    userId,
    provider,
    providerUserId,
    username,
    displayName,
    profileImageUrl,
    accessToken,
    refreshToken,
    expiresAt,
    metadata,
    alias,
    setAsDefault = false,
  } = params;

  try {
    // If setting as default, unset other default accounts for this provider
    if (setAsDefault) {
      await prismaDb.social_accounts.updateMany({
        where: {
          userId,
          provider,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });
    }

    // Create or update the social account
    const socialAccount = await prismaDb.social_accounts.upsert({
      where: {
        provider_providerUserId: {
          provider,
          providerUserId,
        },
      },
      update: {
        username,
        displayName,
        profileImageUrl,
        accessToken,
        refreshToken,
        expiresAt,
        metadata,
        alias,
        isDefault: setAsDefault,
        isActive: true,
        updatedAt: new Date(),
      },
      create: {
        userId,
        provider,
        providerUserId,
        username,
        displayName,
        profileImageUrl,
        accessToken,
        refreshToken,
        expiresAt,
        metadata,
        alias: alias || `${provider} Account`,
        isDefault: setAsDefault,
        isActive: true,
      },
    });

    // Automatically create a team for this social account if one doesn't exist
    await teamService.ensureTeamForSocialAccount(socialAccount.id);

    return socialAccount;
  } catch (error) {
    console.error("Error connecting social account:", error);
    throw new Error("Failed to connect social account");
  }
}

/**
 * Disconnect a social media account
 */
export async function disconnectSocialAccount(
  userId: string,
  socialAccountId: string
) {
  try {
    // Verify the account belongs to the user
    const socialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: socialAccountId,
        userId,
      },
    });

    if (!socialAccount) {
      throw new Error("Social account not found or doesn't belong to user");
    }

    // Don't allow disconnecting Google account (primary auth)
    if (socialAccount.provider === "google") {
      throw new Error("Cannot disconnect primary Google authentication");
    }

    // Soft delete by setting isActive to false
    await prismaDb.social_accounts.update({
      where: {
        id: socialAccountId,
      },
      data: {
        isActive: false,
        updatedAt: new Date(),
      },
    });

    return { success: true };
  } catch (error) {
    console.error("Error disconnecting social account:", error);
    throw error;
  }
}

/**
 * Set a social account as the default for its provider
 */
export async function setDefaultSocialAccount(
  userId: string,
  socialAccountId: string
) {
  try {
    const socialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: socialAccountId,
        userId,
        isActive: true,
      },
    });

    if (!socialAccount) {
      throw new Error("Social account not found");
    }

    // Unset other default accounts for this provider
    await prismaDb.social_accounts.updateMany({
      where: {
        userId,
        provider: socialAccount.provider,
        isDefault: true,
      },
      data: {
        isDefault: false,
      },
    });

    // Set this account as default
    await prismaDb.social_accounts.update({
      where: {
        id: socialAccountId,
      },
      data: {
        isDefault: true,
        updatedAt: new Date(),
      },
    });

    return { success: true };
  } catch (error) {
    console.error("Error setting default social account:", error);
    throw error;
  }
}

/**
 * Get all social accounts for a user
 */
export async function getUserSocialAccounts(
  userId: string,
  options?: {
    provider?: string;
    includeInactive?: boolean;
  }
) {
  const { provider, includeInactive = false } = options || {};

  return await prismaDb.social_accounts.findMany({
    where: {
      userId,
      ...(provider && { provider }),
      ...(includeInactive ? {} : { isActive: true }),
    },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });
}

/**
 * Get the default social account for a specific provider
 */
export async function getDefaultSocialAccount(
  userId: string,
  provider: string
) {
  return await prismaDb.social_accounts.findFirst({
    where: {
      userId,
      provider,
      isDefault: true,
      isActive: true,
    },
  });
}

/**
 * Update social account metadata (followers, verification status, etc.)
 */
export async function updateSocialAccountMetadata(
  socialAccountId: string,
  metadata: any
) {
  try {
    await prismaDb.social_accounts.update({
      where: {
        id: socialAccountId,
      },
      data: {
        metadata,
        updatedAt: new Date(),
      },
    });

    return { success: true };
  } catch (error) {
    console.error("Error updating social account metadata:", error);
    throw error;
  }
}

/**
 * Update social account tokens (for token refresh)
 */
export async function updateSocialAccountTokens(
  socialAccountId: string,
  tokens: {
    accessToken: string;
    refreshToken?: string;
    expiresAt?: Date;
  }
) {
  try {
    await prismaDb.social_accounts.update({
      where: {
        id: socialAccountId,
      },
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt,
        updatedAt: new Date(),
      },
    });

    return { success: true };
  } catch (error) {
    console.error("Error updating social account tokens:", error);
    throw error;
  }
}

/**
 * Check if a social account needs token refresh
 */
export async function shouldRefreshToken(socialAccountId: string) {
  const account = await prismaDb.social_accounts.findUnique({
    where: { id: socialAccountId },
    select: { expiresAt: true, refreshToken: true },
  });

  if (!account || !account.expiresAt || !account.refreshToken) {
    return false;
  }

  // Check if token expires within the next 5 minutes
  const expiresIn = account.expiresAt.getTime() - Date.now();
  return expiresIn < 5 * 60 * 1000; // 5 minutes in milliseconds
}

/**
 * Update social account alias
 */
export async function updateSocialAccountAlias(
  userId: string,
  socialAccountId: string,
  alias: string
) {
  try {
    // Verify the account belongs to the user
    const socialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: socialAccountId,
        userId,
      },
    });

    if (!socialAccount) {
      throw new Error("Social account not found or doesn't belong to user");
    }

    await prismaDb.social_accounts.update({
      where: {
        id: socialAccountId,
      },
      data: {
        alias,
        updatedAt: new Date(),
      },
    });

    return { success: true };
  } catch (error) {
    console.error("Error updating social account alias:", error);
    throw error;
  }
}

/**
 * Get social account statistics
 */
export async function getSocialAccountStats(userId: string) {
  const accounts = await prismaDb.social_accounts.findMany({
    where: {
      userId,
      isActive: true,
      provider: { not: "google" },
    },
    select: {
      provider: true,
      isDefault: true,
      metadata: true,
    },
  });

  const stats = accounts.reduce(
    (acc, account) => {
      acc.totalAccounts++;
      acc.byProvider[account.provider] =
        (acc.byProvider[account.provider] || 0) + 1;

      if (account.isDefault) {
        acc.defaultAccounts++;
      }

      return acc;
    },
    {
      totalAccounts: 0,
      defaultAccounts: 0,
      byProvider: {} as Record<string, number>,
    }
  );

  return stats;
}
