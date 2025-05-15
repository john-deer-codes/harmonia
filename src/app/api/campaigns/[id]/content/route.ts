import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { campaignService } from "@/lib/services";

// GET /api/campaigns/[id]/content - Get content for a campaign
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

    // Get filters from query params
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status") || undefined;
    const creatorId = searchParams.get("creatorId") || undefined;

    // Check campaign access
    const campaign = await campaignService.getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // If user is campaign owner, they can see all content
    // If user is a creator, they can only see their own content
    if (campaign.twitterId !== userData.userId) {
      // Check if user is an approved creator for this campaign
      const creators = await campaignService.getCampaignCreators(campaignId);
      const isCreator = creators.some(
        (creator) => creator.creatorId === userData.userId
      );

      if (!isCreator) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }

      // Force creatorId filter to current user for security
      const filteredContent = await campaignService.getCampaignContent(
        campaignId,
        {
          status,
          creatorId: userData.userId,
        }
      );

      return NextResponse.json(filteredContent);
    }

    // Get campaign content with filters
    const content = await campaignService.getCampaignContent(campaignId, {
      status,
      creatorId,
    });

    return NextResponse.json(content);
  } catch (error: any) {
    console.error(`Error in GET /api/campaigns/${params.id}/content:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/campaigns/[id]/content - Submit content for a campaign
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

    // Verify campaign exists
    const campaign = await campaignService.getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Parse request body
    const body = await request.json();

    if (!body.type) {
      return NextResponse.json(
        { error: "Content type is required" },
        { status: 400 }
      );
    }

    // Check content type restrictions
    if (campaign.restrictContentTypes && campaign.allowedContentTypes) {
      if (!campaign.allowedContentTypes.includes(body.type)) {
        return NextResponse.json(
          {
            error: `Content type '${body.type}' is not allowed for this campaign`,
          },
          { status: 400 }
        );
      }
    }

    // Submit content
    const contentId = await campaignService.submitContent({
      campaignId,
      creatorId: userData.userId,
      type: body.type,
      content: body.content,
      mediaMetadata: body.mediaMetadata,
    });

    return NextResponse.json({ success: true, contentId });
  } catch (error: any) {
    console.error(`Error in POST /api/campaigns/${params.id}/content:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
