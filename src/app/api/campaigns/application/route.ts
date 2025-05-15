import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { campaignService } from "@/lib/services";

// GET /api/campaigns/[id]/applications - Get all applications for a campaign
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

    // Verify campaign exists and user owns it
    const campaign = await campaignService.getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    if (campaign.twitterId !== userData.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Get applications
    const applications =
      await campaignService.getCampaignApplications(campaignId);

    return NextResponse.json(applications);
  } catch (error: any) {
    console.error(
      `Error in GET /api/campaigns/${params.id}/applications:`,
      error
    );
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/campaigns/[id]/applications - Apply to a campaign
export async function POST(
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

    // Verify campaign exists and is active
    const campaign = await campaignService.getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    if (campaign.status !== "active") {
      return NextResponse.json(
        { error: "Campaign is not active" },
        { status: 400 }
      );
    }

    // Parse request body
    const body = await request.json();

    // Apply to campaign
    const applicationId = await campaignService.applyToCampaign({
      campaignId,
      creatorId: userData.userId,
      pitch: body.pitch,
      mediaLinks: body.mediaLinks,
      engagementStats: body.engagementStats,
    });

    return NextResponse.json({
      success: true,
      applicationId,
    });
  } catch (error: any) {
    console.error(
      `Error in POST /api/campaigns/${params.id}/applications:`,
      error
    );
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
