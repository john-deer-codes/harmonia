import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { setDefaultSocialAccount } from "@/lib/social-accounts";

export async function POST(
  request: NextRequest,
  { params }: { params: { accountId: string } }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { accountId } = params;
    await setDefaultSocialAccount(session.user.id, accountId);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error setting default social account:", error);
    return NextResponse.json(
      { error: error.message || "Failed to set as default" },
      { status: 500 }
    );
  }
}
