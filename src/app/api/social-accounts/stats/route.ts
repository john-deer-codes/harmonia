import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { getSocialAccountStats } from "@/lib/social-accounts";

export async function GET() {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const stats = await getSocialAccountStats(session.user.id);

    return NextResponse.json({ stats });
  } catch (error: any) {
    console.error("Error fetching social account stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 }
    );
  }
}
