import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { campaignService } from "@/lib/services";

// GET /api/campaigns - Get all campaigns for the current user
export async function GET(request: NextRequest) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Check if we're filtering for available campaigns
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get("type");

    if (type === "available") {
      // Get available campaigns with optional filters
      const minPayment = searchParams.get("minPayment")
        ? Number(searchParams.get("minPayment"))
        : undefined;
      const categories = searchParams.get("categories")
        ? searchParams.get("categories")!.split(",")
        : undefined;
      const contentTypes = searchParams.get("contentTypes")
        ? searchParams.get("contentTypes")!.split(",")
        : undefined;
      const audienceType = searchParams.get("audienceType") || undefined;

      // Assume we have follower count in user data or need to get from database
      // TODO: please fix followers_count
      // const minFollowers = userData.userData?.followers_count || 0;
      const minFollowers = 0;

      const campaigns = await campaignService.getAvailableCampaigns({
        minPayment,
        categories,
        contentTypes,
        audienceType,
        minFollowers,
      });

      return NextResponse.json(campaigns);
    } else {
      // Get user's own campaigns
      const campaigns = await campaignService.getUserCampaigns(userData.userId);
      return NextResponse.json(campaigns);
    }
  } catch (error: any) {
    console.error("Error in GET /api/campaigns:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/campaigns - Create a new campaign
export async function POST(request: NextRequest) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Parse request body
    const { campaignData } = await request.json();

    // console.dir(campaignData, { depth: null });

    // Create campaign
    const campaignId = await campaignService.createCampaign({
      twitterId: userData.userId,
      campaignId: campaignData.campaignId,
      name: campaignData.name,
      description: campaignData.description,
      contentGuidelines: campaignData.contentGuidelines,
      budget: campaignData.budget,
      startDate: campaignData.startDate,
      endDate: campaignData.endDate,
      tags: campaignData.tags,
      campaignType: campaignData.campaignType,
      maxCreators: campaignData.maxCreators,
      baseFee: campaignData.baseFee,
      enablePerformanceBonus: campaignData.enablePerformanceBonus,
      engagementMetrics: campaignData.engagementMetrics,
      minFollowers: campaignData.minFollowers,
      audienceType: campaignData.audienceType,
      preferredTimezone: campaignData.preferredTimezone,
      creatorCategories: campaignData.creatorCategories,
      verifiedOnly: campaignData.verifiedOnly,
      exclusivity: campaignData.exclusivity,
      exclusivityDays: campaignData.exclusivityDays,
      contentApproval: campaignData.contentApproval,
      maxRevisions: campaignData.maxRevisions,
      requireProof: campaignData.requireProof,
      restrictContentTypes: campaignData.restrictContentTypes,
      allowedContentTypes: campaignData.allowedContentTypes,
      configHash: campaignData.configHash,
      blockchainCampaignId: campaignData.blockchainCampaignId,
      teamId: campaignData.teamId,
    });

    // Return the created campaign
    const campaign = await campaignService.getCampaignById(campaignId);
    return NextResponse.json(campaign);
  } catch (error: any) {
    console.error("Error in POST /api/campaigns:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH /api/campaigns - Update blockchain campaign ID or status
export async function PATCH(request: NextRequest) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Parse request body
    const body = await request.json();

    if (!body.campaignId) {
      return NextResponse.json(
        { error: "Campaign ID is required" },
        { status: 400 }
      );
    }

    // Check if updating blockchain ID
    if (body.blockchainCampaignId) {
      await campaignService.updateBlockchainId(
        body.campaignId,
        body.blockchainCampaignId
      );
    }

    // Check if updating status
    if (body.status) {
      await campaignService.updateCampaignStatus(body.campaignId, body.status);
    }

    // Return the updated campaign
    const campaign = await campaignService.getCampaignById(body.campaignId);
    return NextResponse.json(campaign);
  } catch (error: any) {
    console.error("Error in PATCH /api/campaigns:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
