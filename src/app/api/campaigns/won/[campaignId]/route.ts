// OR /app/api/campaigns/won/[campaignId]/route.ts
import { campaignService } from "@/lib/services";
import { getUserData } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    if (!params.campaignId) {
      return NextResponse.json(
        { message: "Campaign ID is required" },
        { status: 400 }
      );
    }

    const result = await campaignService.getWonCampaignBidWithUser(
      params.campaignId,
      userData.userId
    );

    if (!result) {
      return NextResponse.json(
        { message: "Won campaign bid not found for this campaign and creator" },
        { status: 404 }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("API Error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}
