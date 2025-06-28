// src/app/api/campaigns/[id]/applications/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { campaignService } from "@/lib/db/services";
import { PaginationOptions } from "@/lib/db/services/common";

// GET /api/campaigns/[id]/applications - List all applications for a campaign (team-based)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    const { id: campaignId } = await params;
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId");
    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }
    // Only campaign owner can list all applications
    const campaign = await campaignService.getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }
    if (campaign.ownerId !== teamId) {
      return NextResponse.json(
        {
          error:
            "Unauthorized: You can only view applications for your own team's campaigns",
        },
        { status: 403 }
      );
    }
    // Pagination
    const pagination: PaginationOptions = {};
    if (searchParams.get("page"))
      pagination.page = parseInt(searchParams.get("page")!);
    if (searchParams.get("limit"))
      pagination.limit = parseInt(searchParams.get("limit")!);
    if (searchParams.get("orderBy"))
      pagination.orderBy = searchParams.get("orderBy") as any;
    if (searchParams.get("orderDirection"))
      pagination.orderDirection = searchParams.get("orderDirection") as
        | "asc"
        | "desc";
    // Filters
    const filters: any = { campaignId };
    if (searchParams.get("status") && searchParams.get("status") !== "all") {
      filters.status = searchParams.get("status");
    }
    if (searchParams.get("searchTerm")) {
      filters.searchTerm = searchParams.get("searchTerm");
    }
    // Use unified listApplications method
    const applications = await campaignService.listApplications(
      filters,
      pagination
    );
    return NextResponse.json(applications);
  } catch (error: any) {
    console.error(`Error in GET /api/campaigns/[id]/applications:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/campaigns/[id]/applications - Apply to a campaign (team-based)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    const { id: campaignId } = await params;
    const body = await request.json();
    const teamId = body.teamId;
    const socialAccountId = body.socialAccountId;
    const provider = body.provider;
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
    if (!provider) {
      return NextResponse.json(
        { error: "provider is required" },
        { status: 400 }
      );
    }
    // Validate campaign exists and is accepting applications
    const campaign = await campaignService.getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }
    if (campaign.status !== "accepting_apps") {
      return NextResponse.json(
        { error: "Campaign is not accepting applications" },
        { status: 400 }
      );
    }
    if (new Date(campaign.endDate) < new Date()) {
      return NextResponse.json(
        { error: "Campaign has ended" },
        { status: 400 }
      );
    }
    if (campaign.ownerId === teamId) {
      return NextResponse.json(
        { error: "You cannot apply to your own campaign" },
        { status: 400 }
      );
    }
    // Approval campaign: validate pitch
    if (campaign.campaignType === "approval") {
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
      if (body.mediaLinks && Array.isArray(body.mediaLinks)) {
        if (body.mediaLinks.length > 10) {
          return NextResponse.json(
            { error: "Maximum 10 media links allowed" },
            { status: 400 }
          );
        }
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
    // Apply to campaign (unified method)
    const result = await campaignService.applyToCampaign({
      campaignId,
      teamId,
      pitch: body.pitch ? body.pitch.trim() : undefined,
      portfolioLinks: body.mediaLinks || [],
      engagementStats: body.engagementStats,
      socialAccountId,
      provider,
    });
    return NextResponse.json(result);
  } catch (error: any) {
    console.error(`Error in POST /api/campaigns/[id]/applications:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
