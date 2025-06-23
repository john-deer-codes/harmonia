// src/app/api/users/onboarding/route.ts
import { NextResponse, NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { cookies } from "next/headers";

// Get current onboarding state
export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;

    const user = await prismaDb.users.findUnique({
      where: { id: userId },
      select: {
        email: true,
        emailVerified: true,
        walletAddress: true,
        onboardingCompleted: true,
        socialAccounts: {
          where: { isActive: true },
          select: {
            provider: true,
            isDefault: true,
            metadata: true,
            contentPreferences: true,
            timezone: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Get content preferences from primary social account
    const primarySocialAccount =
      user.socialAccounts.find((account) => account.isDefault) ||
      user.socialAccounts[0];

    // Add backward compatibility fields
    const response = {
      ...user,
      timezone: primarySocialAccount?.timezone || "UTC",
      contentPreferences: primarySocialAccount?.contentPreferences,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error fetching onboarding state:", error);
    return NextResponse.json(
      { error: "Failed to fetch onboarding state" },
      { status: 500 }
    );
  }
}

// Update onboarding data
export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentUser();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();
    const {
      email,
      walletAddress,
      timezone,
      contentPreferences,
      completeOnboarding = false,
    } = body;

    // Validate email if provided
    if (email && !email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }

    // Validate wallet address if provided
    if (
      walletAddress &&
      !walletAddress.match(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
    ) {
      return NextResponse.json(
        { error: "Invalid wallet address" },
        { status: 400 }
      );
    }

    // Update user data (user-level fields only)
    const updatedUser = await prismaDb.users.update({
      where: { id: userId },
      data: {
        ...(email && { email }),
        ...(walletAddress && { walletAddress }),
        ...(completeOnboarding && { onboardingCompleted: true }),
      },
      select: {
        id: true,
        email: true,
        name: true,
        profileImageUrl: true,
        emailVerified: true,
        walletAddress: true,
        onboardingCompleted: true,
      },
    });

    // Update content preferences on the primary social account
    let updatedSocialAccount = null;
    if (contentPreferences || timezone) {
      const primarySocialAccount = await prismaDb.social_accounts.findFirst({
        where: {
          userId: userId,
          isActive: true,
          isDefault: true,
        },
      });

      if (primarySocialAccount) {
        // Prepare content preferences update
        let updatedContentPreferences = contentPreferences;
        if (timezone && !contentPreferences?.timezone) {
          updatedContentPreferences = {
            ...contentPreferences,
            timezone,
          };
        }

        updatedSocialAccount = await prismaDb.social_accounts.update({
          where: { id: primarySocialAccount.id },
          data: {
            ...(updatedContentPreferences && {
              contentPreferences: updatedContentPreferences,
            }),
            ...(timezone && { timezone }),
          },
          select: {
            contentPreferences: true,
            timezone: true,
          },
        });
      }
    }

    // Set onboarding completion cookie if requested
    if (completeOnboarding) {
      const cookieStore = cookies();
      cookieStore.set("onboarding_complete", "true", {
        path: "/",
        httpOnly: false,
        sameSite: "lax",
      });
    }

    // Add backward compatibility fields
    const response = {
      ...updatedUser,
      userId: updatedUser.id, // Legacy field
      timezone: updatedSocialAccount?.timezone || "UTC",
      contentPreferences: updatedSocialAccount?.contentPreferences,
    };

    return NextResponse.json({
      success: true,
      user: response,
    });
  } catch (error) {
    console.error("Error updating onboarding data:", error);
    return NextResponse.json(
      { error: "Failed to update onboarding data" },
      { status: 500 }
    );
  }
}

// Handle email verification
export async function PATCH(req: NextRequest) {
  try {
    const session = await getCurrentUser();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();
    const { verifyEmail } = body;

    if (verifyEmail) {
      const user = await prismaDb.users.update({
        where: { id: userId },
        data: {
          emailVerified: true,
        },
        select: {
          id: true,
          email: true,
          name: true,
          emailVerified: true,
          onboardingCompleted: true,
        },
      });

      // Add backward compatibility fields
      const response = {
        ...user,
        userId: user.id, // Legacy field
      };

      return NextResponse.json({
        success: true,
        user: response,
      });
    }

    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  } catch (error) {
    console.error("Error verifying email:", error);
    return NextResponse.json(
      { error: "Failed to verify email" },
      { status: 500 }
    );
  }
}
