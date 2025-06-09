// src/app/api/campaigns/[id]/applications/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { campaignService, userTokensService } from "@/lib/db/services";
import { PaginationOptions } from "@/lib/db/services/campaign_service";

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

    if (campaign.ownerId !== userData.userId) {
      return NextResponse.json(
        {
          error:
            "Unauthorized: You can only view applications for your own campaigns",
        },
        { status: 403 }
      );
    }

    // Parse pagination parameters
    const { searchParams } = new URL(request.url);
    const pagination: PaginationOptions = {};

    if (searchParams.get("page")) {
      pagination.page = parseInt(searchParams.get("page")!);
    }
    if (searchParams.get("limit")) {
      pagination.limit = parseInt(searchParams.get("limit")!);
    }
    if (searchParams.get("orderBy")) {
      pagination.orderBy = searchParams.get("orderBy") as any;
    }
    if (searchParams.get("orderDirection")) {
      pagination.orderDirection = searchParams.get("orderDirection") as
        | "asc"
        | "desc";
    }

    // Get applications with pagination
    const applications = await campaignService.getCampaignApplications(
      campaignId,
      pagination
    );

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

    // Check if campaign is accepting applications
    if (campaign.status !== "accepting_apps") {
      return NextResponse.json(
        { error: "Campaign is not accepting applications" },
        { status: 400 }
      );
    }

    // Check if campaign has ended
    if (new Date(campaign.endDate) < new Date()) {
      return NextResponse.json(
        { error: "Campaign has ended" },
        { status: 400 }
      );
    }

    // Check if user is trying to apply to their own campaign
    if (campaign.ownerId === userData.userId) {
      return NextResponse.json(
        { error: "You cannot apply to your own campaign" },
        { status: 400 }
      );
    }

    // Parse request body
    const body = await request.json();

    console.dir(body, { depth: null });

    const userFullDetails = await userTokensService.getUserDetailsById(
      userData.userId
    );
    if (!userFullDetails) {
      return NextResponse.json(
        { error: "Something went wrong, sign in again" },
        { status: 400 }
      );
    }

    // Start with user input but override critical fields
    let engagementStats = {
      ...body.engagementStats, // user provided data

      // Override with DB data (these can't be faked)
      followerCount: userFullDetails?.followerCount || 0,
      averageEngagement:
        userFullDetails?.engagement_aggregations?.[0]?.avgEngagementRate || 0,
      audienceDemo: userFullDetails?.audienceDemography,
    };

    body.engagementStats = engagementStats;

    // console.dir(body, { depth: null });
    // return;

    if (campaign.campaignType != "approval") {
    } else {
      // Basic validation
      if (!body.pitch || body.pitch.trim().length === 0) {
        return NextResponse.json(
          { error: "Pitch is required" },
          { status: 400 }
        );
      }

      if (body.pitch.length > 1000) {
        return NextResponse.json(
          { error: "Pitch must be 1000 characters or less" },
          { status: 400 }
        );
      }

      // Validate media links if provided
      if (body.mediaLinks && Array.isArray(body.mediaLinks)) {
        if (body.mediaLinks.length > 10) {
          return NextResponse.json(
            { error: "Maximum 10 media links allowed" },
            { status: 400 }
          );
        }

        // Basic URL validation
        const urlRegex = /^https?:\/\/.+/;
        for (const link of body.mediaLinks) {
          if (typeof link !== "string" || !urlRegex.test(link)) {
            return NextResponse.json(
              { error: "All media links must be valid URLs" },
              { status: 400 }
            );
          }
        }
      }
    }

    try {
      // Apply to campaign
      const applicationId = await campaignService.applyToCampaign({
        campaignId,
        creatorId: userData.userId,
        pitch: body.pitch.trim(),
        mediaLinks: body.mediaLinks || [],
        engagementStats: body.engagementStats || null,
      });

      let draftId;

      if (campaign.campaignType != "approval") {
        //

        // TODO: some calculations or not?
        // but placeholder now
        // Review application
        const reviewStatus = "approved";
        draftId = await campaignService.reviewApplication({
          applicationId,
          status: reviewStatus,
          reviewedBy: campaign.ownerId,
          rejectionReason: undefined,
          agreedBaseFee: undefined,
        });

        if (!draftId) {
          return NextResponse.json(
            { error: "Failed to generate unique draft" },
            { status: 400 }
          );
        }
      }

      return NextResponse.json({
        success: true,
        applicationId,
        message: "Application submitted successfully",
        draftId: draftId,
      });
    } catch (serviceError: any) {
      // Handle specific service errors
      if (serviceError.message.includes("already applied")) {
        return NextResponse.json(
          { error: "You have already applied to this campaign" },
          { status: 409 }
        );
      }
      if (serviceError.message.includes("maximum number of creators")) {
        return NextResponse.json(
          { error: "Campaign has reached the maximum number of creators" },
          { status: 409 }
        );
      }
      if (serviceError.message.includes("Campaign has ended")) {
        return NextResponse.json(
          { error: "Campaign has ended" },
          { status: 400 }
        );
      }

      throw serviceError; // Re-throw other errors
    }
  } catch (error: any) {
    console.error(
      `Error in POST /api/campaigns/${params.id}/applications:`,
      error
    );
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
