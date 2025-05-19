// app/api/auctions/won/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { slotService } from "@/lib/services";
export const dynamic = "force-dynamic";

// GET /api/auctions/won/[id] - Get this auction won by the authenticated user
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Get query parameters
    const searchParams = request.nextUrl.searchParams;
    const includeExpired = searchParams.get("includeExpired") === "true";

    // Get auctions won by the user with the includeExpired parameter
    const wonAuctions = await slotService.getWonSlotsByUser(
      userData.userId,
      includeExpired
    );

    // return NextResponse.json(wonAuctions);
    // TODO
    return NextResponse.json([...wonAuctions]);
  } catch (error: any) {
    console.error("Error in GET /api/auctions/won:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
