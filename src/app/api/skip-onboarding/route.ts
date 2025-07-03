import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { cookies } from "next/headers";

export async function POST() {
  try {
    const session = await getCurrentUser();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const userId = session.user.id;

    // Update user to mark onboarding as complete
    await prismaDb.users.update({
      where: { id: userId },
      data: { onboardingCompleted: true },
    });

    // Set onboarding completion cookie
    const cookieStore = await cookies();
    cookieStore.set("onboarding_complete", "true", {
      path: "/",
      httpOnly: false,
      sameSite: "lax",
      expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    });

    return NextResponse.json({
      success: true,
      message: "Onboarding skipped successfully",
    });
  } catch (error) {
    console.error("Error skipping onboarding:", error);
    return NextResponse.json(
      { error: "Failed to skip onboarding" },
      { status: 500 }
    );
  }
}
