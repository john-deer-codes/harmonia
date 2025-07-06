import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { updateSocialAccountAlias } from "@/lib/social-accounts";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise< { accountId: string } >}
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { accountId } = await params;
    const { alias } = await request.json();

    if (!alias || typeof alias !== "string") {
      return NextResponse.json(
        { error: "Alias is required and must be a string" },
        { status: 400 }
      );
    }

    await updateSocialAccountAlias(session.user.id, accountId, alias);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error updating social account alias:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update alias" },
      { status: 500 }
    );
  }
}
