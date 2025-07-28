import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { getUserSocialAccounts } from "@/lib/social-accounts";

export async function GET() {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const accounts = await getUserSocialAccounts(session.user.id);

    return NextResponse.json({
      accounts: accounts.map((account) => ({
        id: account.id,
        provider: account.provider,
        providerUserId: account.providerUserId,
        username: account.username,
        displayName: account.displayName,
        profileImageUrl: account.profileImageUrl,
        isDefault: account.isDefault,
        isActive: account.isActive,
        alias: account.alias,
        metadata: account.metadata,
        createdAt: account.createdAt.toISOString(),
      })),
    });
  } catch (error: any) {
    console.error("Error fetching social accounts:", error);
    return NextResponse.json(
      { error: "Failed to fetch social accounts" },
      { status: 500 }
    );
  }
}
