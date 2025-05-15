// src/app/api/campaigns/[id]

import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { campaignService } from "@/lib/services";

// GET /api/campaigns/[id] - Get a specific campaign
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

    const campaignId = params.id;

    // Get campaign details
    const campaign = await campaignService.getCampaignById(campaignId);

    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(campaign);
  } catch (error: any) {
    console.error(`Error in GET /api/campaigns/${params.id}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE /api/campaigns/[id] - Cancel/delete a campaign
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const campaignId = params.id;

    // Mark campaign as cancelled
    await campaignService.updateCampaignStatus(campaignId, "cancelled");

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(`Error in DELETE /api/campaigns/${params.id}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
