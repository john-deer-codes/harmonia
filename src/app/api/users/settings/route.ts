// app/api/users/settings/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { ContentType } from "@/types/onboarding";

interface SettingsUpdate {
  emailNotifications?: boolean;
  contentTypes?: ContentType[];
  timezone?: string;
  theme?: "light" | "dark" | "system";
}

export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentUser();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;

    const userSettings = await prismaDb.users.findUnique({
      where: { id: userId },
      select: {
        email: true,
        emailVerified: true,
        walletAddress: true,
        socialAccounts: {
          where: { isActive: true },
          select: {
            timezone: true,
            isDefault: true,
          },
        },
      },
    });

    if (!userSettings) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Get content preferences from primary social account
    const primarySocialAccount =
      userSettings.socialAccounts.find((account) => account.isDefault) ||
      userSettings.socialAccounts[0];

    // TODO: Implement content preferences don't delete
    // Parse content preferences
    // const contentPreferences = primarySocialAccount?. as {
    //   emailNotifications?: boolean;
    //   contentTypes?: ContentType[];
    //   theme?: "light" | "dark" | "system";
    //   timezone?: string;
    // } | null;

    return NextResponse.json({
      email: userSettings.email,
      emailVerified: userSettings.emailVerified,
      walletAddress: userSettings.walletAddress,
      // timezone:
      //   primarySocialAccount?.timezone || contentPreferences?.timezone || "UTC",
      // emailNotifications: contentPreferences?.emailNotifications ?? true,
      // contentTypes: contentPreferences?.contentTypes ?? [
      //   "tweets",
      //   "threads",
      //   "scheduled",
      // ],
      // theme: contentPreferences?.theme ?? "system",
    });
  } catch (error) {
    console.error("Error fetching user settings:", error);
    return NextResponse.json(
      { error: "Failed to fetch user settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getCurrentUser();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();
    const updates: SettingsUpdate = body;

    // Get current social account settings
    const primarySocialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        userId: userId,
        isActive: true,
        isDefault: true,
      },
      select: {
        id: true,
        timezone: true,
        metadata: true,
      },
    });

    if (!primarySocialAccount) {
      return NextResponse.json(
        { error: "No active social account found" },
        { status: 404 }
      );
    }

    // const currentPreferences =
    //   (primarySocialAccount.contentPreferences as any) || {};

    // // Update content preferences
    // const updatedPreferences = {
    //   ...currentPreferences,
    //   ...(updates.timezone && { timezone: updates.timezone }),
    //   ...(updates.emailNotifications !== undefined && {
    //     emailNotifications: updates.emailNotifications,
    //   }),
    //   ...(updates.contentTypes && { contentTypes: updates.contentTypes }),
    //   ...(updates.theme && { theme: updates.theme }),
    // };

    // Update social account settings
    const updatedSocialAccount = await prismaDb.social_accounts.update({
      where: { id: primarySocialAccount.id },
      data: {
        // contentPreferences: updatedPreferences,
        ...(updates.timezone && { timezone: updates.timezone }),
      },
      select: {
        // contentPreferences: true,
        timezone: true,
      },
    });

    // Also get user info for response
    const userInfo = await prismaDb.users.findUnique({
      where: { id: userId },
      select: {
        email: true,
        emailVerified: true,
        walletAddress: true,
      },
    });

    // const responsePreferences = updatedSocialAccount.contentPreferences as any;

    return NextResponse.json({
      ...userInfo,
      // timezone:
      //   updatedSocialAccount.timezone || responsePreferences?.timezone || "UTC",
      // emailNotifications: responsePreferences?.emailNotifications,
      // contentTypes: responsePreferences?.contentTypes,
      // theme: responsePreferences?.theme,
    });
  } catch (error) {
    console.error("Error updating user settings:", error);
    return NextResponse.json(
      { error: "Failed to update user settings" },
      { status: 500 }
    );
  }
}
