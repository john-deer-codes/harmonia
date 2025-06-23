// app/api/users/profile/route.ts
import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  getCurrentUserWithSocialAccounts,
} from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import {
  getTwitterMetadata,
  getGoogleMetadata,
  getUserContentPreferences,
  TwitterMetadata,
  GoogleMetadata,
  UserContentPreferences,
} from "@/types/social-accounts";

export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;

    // Check if force refresh is requested
    const forceRefresh =
      req.nextUrl.searchParams.get("forceRefresh") === "true";

    // Get user profile with team memberships and social account data from the new users table
    const userProfileData = await prismaDb.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        profileImageUrl: true,
        emailVerified: true,
        walletAddress: true,

        onboardingCompleted: true,
        createdAt: true,
        updatedAt: true,
        socialAccounts: {
          where: { isActive: true, provider: { not: "google" } },
          select: {
            id: true,
            provider: true,
            username: true,
            displayName: true,
            profileImageUrl: true,
            isDefault: true,
            alias: true,
            metadata: true,
            contentPreferences: true,
            timezone: true,
          },
          orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
        },
        teamMemberships: {
          where: {
            // Get memberships for social accounts belonging to this user
            socialAccount: {
              userId: userId,
              isActive: true,
            },
            // Filter out personal teams where teamId equals userId
            teamId: {
              not: userId,
            },
          },
          select: {
            role: true,
            joinedAt: true,
            teamId: true,
            // Include social account details for context
            socialAccount: {
              select: {
                id: true,
                provider: true,
                username: true,
                displayName: true,
                alias: true,
                isDefault: true,
              },
            },
          },
        },
        engagement_aggregations: {
          orderBy: { periodStart: "desc" },
          take: 1, // Get most recent
          select: {
            avgEngagementRate: true,
            engagementScore: true,
            overallAttentionScore: true,
          },
        },
      },
    });

    console.dir(userProfileData, { depth: null });

    if (!userProfileData) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Get detailed team information with ownership data in a separate query
    let teamsWithDetails: any[] = [];
    if (userProfileData.teamMemberships.length > 0) {
      const teamIds = userProfileData.teamMemberships.map(
        (membership) => membership.teamId
      );

      teamsWithDetails = await prismaDb.teams.findMany({
        where: {
          id: { in: teamIds },
        },
        select: {
          id: true,
          name: true,
          createdAt: true,
          updatedAt: true,
          // Team owner information (social account-based) - exclude Google accounts
          ownerSocialAccount: {
            where: { provider: { not: "google" } },
            select: {
              id: true,
              provider: true,
              username: true,
              displayName: true,
              profileImageUrl: true,
              metadata: true,
              alias: true,
              user: {
                select: {
                  email: true,
                  name: true,
                },
              },
            },
          },
        },
      });
    }

    // console.log("team details");
    // console.dir(teamsWithDetails, { depth: null });

    // Handle teams where owner is a Google account (invalid for team ownership)
    // Find alternative content account owners for such teams
    const teamsWithGoogleOwners = teamsWithDetails.filter(
      (team) => team.ownerSocialAccountId && !team.ownerSocialAccount
    );

    if (teamsWithGoogleOwners.length > 0) {
      console.log(
        "Found teams with Google owners, finding alternative content account owners..."
      );

      // Get the Google owner accounts to find their users
      const googleOwnerAccountIds = teamsWithGoogleOwners.map(
        (team) => team.ownerSocialAccountId
      );

      const googleOwnerAccounts = await prismaDb.social_accounts.findMany({
        where: {
          id: { in: googleOwnerAccountIds },
          provider: "google",
        },
        select: {
          id: true,
          userId: true,
        },
      });

      // For each Google owner, find their default content account
      for (const team of teamsWithGoogleOwners) {
        const googleOwner = googleOwnerAccounts.find(
          (acc) => acc.id === team.ownerSocialAccountId
        );
        if (googleOwner) {
          // Find the user's default content account (non-Google)
          const contentAccount = await prismaDb.social_accounts.findFirst({
            where: {
              userId: googleOwner.userId,
              provider: { not: "google" },
              isActive: true,
              isDefault: true,
            },
            select: {
              id: true,
              provider: true,
              username: true,
              displayName: true,
              profileImageUrl: true,
              metadata: true,
              alias: true,
              user: {
                select: {
                  email: true,
                  name: true,
                },
              },
            },
          });

          if (contentAccount) {
            // Update the team data with the content account as owner
            team.ownerSocialAccount = contentAccount;
            console.log(
              `Assigned ${contentAccount.provider} account as team owner for team ${team.id}`
            );
          } else {
            console.warn(
              `No content account found for team ${team.id} with Google owner`
            );
          }
        }
      }
    }

    // Get primary social accounts for backward compatibility
    const primaryTwitter = userProfileData.socialAccounts.find(
      (account) => account.provider === "twitter" && account.isDefault
    );
    const primaryGoogle = userProfileData.socialAccounts.find(
      (account) => account.provider === "google" && account.isDefault
    );

    // Get typed metadata
    const twitterMeta = primaryTwitter
      ? getTwitterMetadata(primaryTwitter.metadata)
      : null;
    const googleMeta = primaryGoogle
      ? getGoogleMetadata(primaryGoogle.metadata)
      : null;
    // Get content preferences from the primary social account (not from user anymore)
    const primarySocialAccount =
      userProfileData.socialAccounts.find((account) => account.isDefault) ||
      userProfileData.socialAccounts[0]; // Fallback to first account

    const contentPrefs = primarySocialAccount
      ? getUserContentPreferences(primarySocialAccount.contentPreferences)
      : null;

    // Merge team membership data with detailed team information
    const enrichedTeamMemberships = userProfileData.teamMemberships.map(
      (membership) => {
        const teamDetails = teamsWithDetails.find(
          (team) => team.id === membership.teamId
        );
        return {
          ...membership,
          team: teamDetails || {
            id: membership.teamId,
            name: "Unknown Team",
            createdAt: "",
            updatedAt: "",
            ownerSocialAccount: null,
            members: [],
          },
          // Include member social account info for context
          memberSocialAccount: membership.socialAccount,
        };
      }
    );

    // Build social account team contexts properly
    const socialAccountTeamMemberships = userProfileData.socialAccounts.map(
      (socialAccount) => {
        // Find all team memberships for this specific social account
        const socialAccountTeams = enrichedTeamMemberships
          .filter(
            (membership) => membership.socialAccount?.id === socialAccount.id
          )
          .map((membership) => ({
            id: membership.team.id,
            name: membership.team.name,
            role: membership.role,
            joinedAt: membership.joinedAt,
            ownerSocialAccount: membership.team.ownerSocialAccount,
          }));

        return {
          socialAccount: {
            ...socialAccount,
            // Ensure all required fields are present
            profileImageUrl: socialAccount.profileImageUrl,
            displayName: socialAccount.displayName,
            username: socialAccount.username,
            metadata: socialAccount.metadata || {},
          },
          teams: socialAccountTeams,
        };
      }
    );

    // console.log(
    //   "📊 socialAccountTeamMemberships built:",
    //   JSON.stringify(socialAccountTeamMemberships, null, 2)
    // );

    // Destructure and create clean userProfile
    const {
      engagement_aggregations,
      socialAccounts,
      teamMemberships,
      ...userProfileDestructured
    } = userProfileData;
    const currentEngagementRate =
      engagement_aggregations?.[0]?.avgEngagementRate || 0;
    const engagementScore = engagement_aggregations?.[0]?.engagementScore || 0;

    // Final userProfile object with backward compatibility fields
    const userProfile = {
      ...userProfileDestructured,
      // Legacy fields for backward compatibility
      userId: userProfileData.id,
      username:
        primaryTwitter?.username ||
        primaryGoogle?.username ||
        userProfileData.email.split("@")[0],
      verified: twitterMeta?.verified || false,
      verifiedType: twitterMeta?.verified_type || null,
      subscriptionType: twitterMeta?.subscription_type || "None",
      followerCount: twitterMeta?.followers_count || 0,
      followingCount: twitterMeta?.following_count || 0,
      // New fields
      socialAccounts,
      teamMemberships: enrichedTeamMemberships,
      socialAccountTeamMemberships, // Add the properly structured data
      currentEngagementRate,
      engagementScore,
      // Additional metadata
      timezone: contentPrefs?.timezone || "UTC",
    };

    console.log(
      "🔄 Final API response includes socialAccountTeamMemberships:",
      !!userProfile.socialAccountTeamMemberships
    );

    // If force refresh is requested, clear cache by adding a dynamic timestamp
    const response = NextResponse.json(userProfile);
    if (forceRefresh) {
      response.headers.set("Cache-Control", "no-store, max-age=0");
      response.headers.set("Expires", "0");
      response.headers.set("Pragma", "no-cache");
    }

    return response;
  } catch (error) {
    console.error("Error fetching user profile:", error);
    return NextResponse.json(
      { error: "Failed to fetch user profile" },
      { status: 500 }
    );
  }
}

// Update user profile
export async function PATCH(req: NextRequest) {
  try {
    const session = await getCurrentUser();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();
    const {
      name,
      timezone,
      contentPreferences,
      onboardingCompleted,
      socialAccountId,
    } = body;

    // Update user-level fields
    const updatedProfile = await prismaDb.users.update({
      where: { id: userId },
      data: {
        ...(name && { name }),
        ...(typeof onboardingCompleted === "boolean" && {
          onboardingCompleted,
        }),
      },
      select: {
        id: true,
        email: true,
        name: true,
        profileImageUrl: true,
        emailVerified: true,
        onboardingCompleted: true,
        walletAddress: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Update social account-level preferences if provided
    let updatedSocialAccount = null;
    if ((contentPreferences || timezone) && socialAccountId) {
      // Update contentPreferences to include timezone if provided
      let updatedContentPreferences = contentPreferences;
      if (timezone && !contentPreferences?.timezone) {
        updatedContentPreferences = {
          ...contentPreferences,
          timezone,
        };
      }

      updatedSocialAccount = await prismaDb.social_accounts.update({
        where: {
          id: socialAccountId,
          userId: userId, // Ensure the social account belongs to the user
        },
        data: {
          ...(updatedContentPreferences && {
            contentPreferences: updatedContentPreferences,
          }),
          ...(timezone && { timezone }),
        },
        select: {
          id: true,
          provider: true,
          contentPreferences: true,
          timezone: true,
        },
      });
    }

    // Get the primary social account for timezone info
    const primarySocialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        userId: userId,
        isActive: true,
        isDefault: true,
      },
      select: {
        contentPreferences: true,
        timezone: true,
      },
    });

    // Return profile with legacy field mapping for backward compatibility
    const updatedContentPrefs = primarySocialAccount
      ? getUserContentPreferences(primarySocialAccount.contentPreferences)
      : null;

    const profileResponse = {
      ...updatedProfile,
      userId: updatedProfile.id,
      timezone:
        primarySocialAccount?.timezone ||
        updatedContentPrefs?.timezone ||
        "UTC",
      updatedSocialAccount,
    };

    return NextResponse.json(profileResponse);
  } catch (error) {
    console.error("Error updating user profile:", error);
    return NextResponse.json(
      { error: "Failed to update user profile" },
      { status: 500 }
    );
  }
}
