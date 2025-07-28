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

    // Get user profile with social accounts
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
            preferences: true,
            timezone: true,
            team_memberships: {
              where: {
                // Filter out personal teams where teamId equals userId
                teamId: {
                  not: userId,
                },
              },
              select: {
                role: true,
                joinedAt: true,
                teamId: true,
              },
            },
          },
          orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
        },
      },
    });

    // console.dir(userProfileData, { depth: null });

    if (!userProfileData) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Flatten team memberships from all social accounts
    const allTeamMemberships = userProfileData.socialAccounts.flatMap(
      (account) =>
        account.team_memberships.map((membership) => ({
          ...membership,
          socialAccount: {
            id: account.id,
            provider: account.provider,
            username: account.username,
            displayName: account.displayName,
            alias: account.alias,
            isDefault: account.isDefault,
          },
        }))
    );

    // Get detailed team information if there are memberships
    let teamsWithDetails: any[] = [];
    if (allTeamMemberships.length > 0) {
      const teamIds = [...new Set(allTeamMemberships.map((m) => m.teamId))];

      teamsWithDetails = await prismaDb.teams.findMany({
        where: { id: { in: teamIds } },
        select: {
          id: true,
          name: true,
          slotConfig: true,
          ownerSocialAccountId: true,
          owner: {
            select: {
              id: true,
              provider: true,
              username: true,
              displayName: true,
              profileImageUrl: true,
              metadata: true,
            },
          },
        },
      });
    }

    // console.dir(teamsWithDetails, { depth: null });

    // Get engagement data
    const engagementData = await prismaDb.engagement_aggregations.findFirst({
      where: {
        socialAccountId: {
          in: userProfileData.socialAccounts.map((acc) => acc.id),
        },
      },
      orderBy: { periodStart: "desc" },
      select: {
        avgEngagementRate: true,
        engagementScore: true,
      },
    });

    // Get primary social accounts for backward compatibility
    const primaryTwitter = userProfileData.socialAccounts.find(
      (account) => account.provider === "twitter" && account.isDefault
    );

    // Get typed metadata
    const twitterMeta = primaryTwitter
      ? getTwitterMetadata(primaryTwitter.metadata)
      : null;

    // Get content preferences from the primary social account
    const primarySocialAccount =
      userProfileData.socialAccounts.find((account) => account.isDefault) ||
      userProfileData.socialAccounts[0];

    const contentPrefs = primarySocialAccount
      ? getUserContentPreferences(primarySocialAccount.preferences)
      : null;

    // // Build enriched team memberships
    // console.log(
    //   `🔍 Processing ${allTeamMemberships.length} allTeamMemberships:`,
    //   allTeamMemberships
    // );
    // console.log(
    //   `🔍 Found ${teamsWithDetails.length} teamsWithDetails:`,
    //   teamsWithDetails
    // );

    const enrichedTeamMemberships = allTeamMemberships.map((membership) => {
      const teamDetails = teamsWithDetails.find(
        (team) => team.id === membership.teamId
      );
      // console.log(
      //   `🔍 Processing membership for team ${membership.teamId}, found details:`,
      //   teamDetails
      // );
      return {
        ...membership,
        team: teamDetails || {
          id: membership.teamId,
          name: "Unknown Team",
          createdAt: "",
          updatedAt: "",
          owner: null,
          members: [],
        },
        memberSocialAccount: membership.socialAccount,
      };
    });

    // console.log(`🏢 Final enrichedTeamMemberships:`, enrichedTeamMemberships);

    // Build social account team contexts
    const socialAccountTeamMemberships = userProfileData.socialAccounts.map(
      (socialAccount) => {
        const socialAccountTeams = enrichedTeamMemberships
          .filter(
            (membership) => membership.socialAccount?.id === socialAccount.id
          )
          .map((membership) => ({
            id: membership.team.id,
            name: membership.team.name,
            role: membership.role,
            joinedAt: membership.joinedAt,
            slotConfig: membership.team.slotConfig,
            ownerSocialAccount: membership.team.owner,
          }));

        // console.log(
        //   `🔍 Social account ${socialAccount.id} (${socialAccount.provider}) has ${socialAccountTeams.length} teams:`,
        //   socialAccountTeams
        // );

        return {
          socialAccount: {
            ...socialAccount,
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
    //   `🏢 Final socialAccountTeamMemberships:`,
    //   JSON.stringify(socialAccountTeamMemberships, null, 2)
    // );

    // Build the response
    const currentEngagementRate = engagementData?.avgEngagementRate || 0;
    const engagementScore = engagementData?.engagementScore || 0;

    const userProfile = {
      ...userProfileData,
      // Legacy fields for backward compatibility
      userId: userProfileData.id,
      username: primaryTwitter?.username || "",
      verified: twitterMeta?.verified || false,
      verifiedType: twitterMeta?.verified_type || null,
      subscriptionType: twitterMeta?.subscription_type || "None",
      followerCount: twitterMeta?.followers_count || 0,
      followingCount: twitterMeta?.following_count || 0,
      // New fields
      socialAccounts: userProfileData.socialAccounts,
      teamMemberships: enrichedTeamMemberships,
      socialAccountTeamMemberships,
      currentEngagementRate,
      engagementScore,
      // Additional metadata
      timezone:
        contentPrefs?.timezone || primarySocialAccount?.timezone || "UTC",
      contentPreferences: contentPrefs,
    };

    // Handle caching headers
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
            preferences: updatedContentPreferences,
          }),
          ...(timezone && { timezone }),
        },
        select: {
          id: true,
          provider: true,
          preferences: true,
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
        preferences: true,
        timezone: true,
      },
    });

    // Return profile with legacy field mapping for backward compatibility
    const updatedContentPrefs = primarySocialAccount
      ? getUserContentPreferences(primarySocialAccount.preferences)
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
