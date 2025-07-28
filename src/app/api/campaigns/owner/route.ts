import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { campaignService } from "@/lib/db/services";

// GET /api/campaigns/owner?teamId=...
export async function GET(request: NextRequest) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId");
    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }
    // Fetch campaigns for this team, only return id and name
    const result = await campaignService.getCampaigns(
      { ownerTeamId: teamId },
      { limit: 100 }
    );
    const campaigns = result.data.map((c: any) => ({ id: c.id, name: c.name }));
    return NextResponse.json(campaigns);
  } catch (error: any) {
    console.error("Error in GET /api/campaigns/owner:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
