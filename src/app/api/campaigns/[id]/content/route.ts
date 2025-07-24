// src/app/api/campaigns/[id]/content/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { campaignService } from "@/lib/db/services";
import { PaginationOptions } from "@/lib/db/services/common";

// GET /api/campaigns/[id]/content - Get content for a campaign
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: campaignId } = await params;
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;
    const teamId = searchParams.get("teamId") || undefined;
    const type = searchParams.get("type") || undefined;
    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // Parse pagination parameters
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

    // Check campaign access
    const campaign = await campaignService.getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    let filters = { status, teamId, type };

    // If team is campaign owner, they can see all content
    if (campaign.ownerId === teamId) {
      // Campaign owner can see all content with any filters
      const content = await campaignService.getCampaignContent(
        campaignId,
        filters,
        pagination
      );
      return NextResponse.json(content);
    }

    // If not the owner, check if they're an approved team participant
    const participants =
      await campaignService.getCampaignParticipants(campaignId);
    const teamParticipant = participants.data.find(
      (participant) =>
        participant.teamId === teamId && participant.status === "active"
    );

    if (!teamParticipant) {
      return NextResponse.json(
        {
          error:
            "Unauthorized: You must be an approved team or campaign owner to view content",
        },
        { status: 403 }
      );
    }

    // Force teamId filter to current team for security
    filters.teamId = teamId;

    const filteredContent = await campaignService.getCampaignContent(
      campaignId,
      filters,
      pagination
    );

    return NextResponse.json(filteredContent);
  } catch (error: any) {
    console.error(`Error in GET /api/campaigns/${campaignId}/content:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/campaigns/[id]/content - Submit content for a campaign
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: campaignId } = await params;
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const teamId = body.teamId;
    const socialAccountId = body.socialAccountId;
    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }
    if (!socialAccountId) {
      return NextResponse.json(
        { error: "socialAccountId is required" },
        { status: 400 }
      );
    }

    // Verify campaign exists and is active
    const campaign = await campaignService.getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Check if campaign is still active
    if (campaign.status !== "active") {
      return NextResponse.json(
        { error: "Campaign is not active" },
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

    // Verify team is an approved participant for this campaign
    const participants =
      await campaignService.getCampaignParticipants(campaignId);
    const teamParticipant = participants.data.find(
      (participant) =>
        participant.teamId === teamId && participant.status === "active"
    );

    if (!teamParticipant) {
      return NextResponse.json(
        { error: "You must be an approved team to submit content" },
        { status: 403 }
      );
    }

    // Parse request body

    // Validate required fields
    if (!body.type || typeof body.type !== "string") {
      return NextResponse.json(
        { error: "Content type is required and must be a string" },
        { status: 400 }
      );
    }

    // Validate content type against campaign restrictions
    if (campaign.restrictContentTypes && campaign.allowedContentTypes) {
      if (!campaign.allowedContentTypes.includes(body.type)) {
        return NextResponse.json(
          {
            error: `Content type '${body.type}' is not allowed for this campaign. Allowed types: ${campaign.allowedContentTypes.join(", ")}`,
          },
          { status: 400 }
        );
      }
    }

    // Validate content exists
    if (!body.content) {
      return NextResponse.json(
        { error: "Content is required" },
        { status: 400 }
      );
    }

    // Basic content validation based on type
    if (body.type === "text" || body.type === "tweet") {
      if (typeof body.content !== "string") {
        return NextResponse.json(
          { error: "Text content must be a string" },
          { status: 400 }
        );
      }
      if (body.content.trim().length === 0) {
        return NextResponse.json(
          { error: "Content cannot be empty" },
          { status: 400 }
        );
      }
      if (body.content.length > 280) {
        return NextResponse.json(
          { error: "Tweet content must be 280 characters or less" },
          { status: 400 }
        );
      }
    }

    // Validate media metadata if provided
    if (body.mediaMetadata) {
      if (typeof body.mediaMetadata !== "object") {
        return NextResponse.json(
          { error: "Media metadata must be an object" },
          { status: 400 }
        );
      }
    }

    try {
      // Submit content

      // TODO: Implement content submission
      const contentId = "123";
      // const contentId = await campaignService.submitContent({
      //   campaignId,
      //   teamId,
      //   socialAccountId,
      //   type: body.type.toLowerCase().trim(),
      //   content: body.content,
      //   mediaMetadata: body.mediaMetadata || null,
      // });

      return NextResponse.json({
        success: true,
        contentId,
        message: "Content submitted successfully",
      });
    } catch (serviceError: any) {
      // Handle specific service errors
      if (serviceError.message.includes("Team not approved")) {
        return NextResponse.json(
          { error: "You are not approved for this campaign" },
          { status: 403 }
        );
      }
      if (serviceError.message.includes("Campaign not found")) {
        return NextResponse.json(
          { error: "Campaign not found" },
          { status: 404 }
        );
      }

      throw serviceError; // Re-throw other errors
    }
  } catch (error: any) {
    console.error(`Error in POST /api/campaigns/${campaignId}/content:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
