// src/app/api/campaigns/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { campaignService } from "@/lib/db/services";
import type { CampaignStatus } from "@prisma/client";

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

// PATCH /api/campaigns/[id] - Update campaign details, blockchain ID, or status
export async function PATCH(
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
    const body = await request.json();

    // Validate campaign exists and user has permission
    const existingCampaign = await campaignService.getCampaignById(campaignId);
    if (!existingCampaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Check ownership for most operations (except admin operations)
    if (existingCampaign.ownerId !== userData.userId) {
      return NextResponse.json(
        { error: "Unauthorized: You can only update your own campaigns" },
        { status: 403 }
      );
    }

    // Handle different types of updates
    if (body.blockchainCampaignId) {
      // Update blockchain ID
      await campaignService.updateBlockchainId(
        campaignId,
        body.blockchainCampaignId
      );
    } else if (body.status) {
      // Update status
      const validStatuses: CampaignStatus[] = [
        "accepting_apps",
        "active",
        "paused",
        "cancelled",
        "ended",
      ];
      if (!validStatuses.includes(body.status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      await campaignService.updateCampaignStatus(campaignId, body.status);
    } else if (
      body.applicationStartDate !== undefined ||
      body.applicationEndDate !== undefined
    ) {
      // Update application period
      await campaignService.updateApplicationPeriod(
        campaignId,
        userData.userId,
        {
          ...(body.applicationStartDate !== undefined
            ? { applicationStartDate: body.applicationStartDate }
            : {}),
          ...(body.applicationEndDate !== undefined
            ? { applicationEndDate: body.applicationEndDate }
            : {}),
        }
      );
    } else {
      // Update campaign details using the updateCampaign method
      const allowedUpdates = {
        name: body.name,
        description: body.description,
        contentGuidelines: body.contentGuidelines,
        endDate: body.endDate,
        tags: body.tags,
        maxCreators: body.maxCreators,
        baseFee: body.baseFee,
        enablePerformanceBonus: body.enablePerformanceBonus,
        engagementMetrics: body.engagementMetrics,
        audienceType: body.audienceType,
        preferredTimezone: body.preferredTimezone,
        creatorCategories: body.creatorCategories,
        exclusivityDays: body.exclusivityDays,
        maxRevisions: body.maxRevisions,
        allowedContentTypes: body.allowedContentTypes,
      };

      // Filter out undefined values
      const updates = Object.fromEntries(
        Object.entries(allowedUpdates).filter(
          ([_, value]) => value !== undefined
        )
      );

      if (Object.keys(updates).length === 0) {
        return NextResponse.json(
          { error: "No valid updates provided" },
          { status: 400 }
        );
      }

      await campaignService.updateCampaign(
        campaignId,
        userData.userId,
        updates
      );
    }

    // Return the updated campaign
    const updatedCampaign = await campaignService.getCampaignById(campaignId);
    return NextResponse.json(updatedCampaign);
  } catch (error: any) {
    console.error(`Error in PATCH /api/campaigns/${params.id}:`, error);

    // Handle specific error types
    if (error.message.includes("Unauthorized")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error.message.includes("not found")) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (
      error.message.includes("Cannot update") ||
      error.message.includes("Cannot shorten")
    ) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE /api/campaigns/[id] - Cancel or delete a campaign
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
    const { searchParams } = new URL(request.url);
    const forceDelete = searchParams.get("force") === "true";

    // Validate campaign exists and user has permission
    const existingCampaign = await campaignService.getCampaignById(campaignId);
    if (!existingCampaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Check ownership
    if (existingCampaign.ownerId !== userData.userId) {
      return NextResponse.json(
        { error: "Unauthorized: You can only delete your own campaigns" },
        { status: 403 }
      );
    }

    if (forceDelete) {
      // Attempt to completely delete the campaign (only if no applications)
      try {
        await campaignService.deleteCampaign(campaignId, userData.userId);
        return NextResponse.json({ success: true, deleted: true });
      } catch (error: any) {
        if (
          error.message.includes(
            "Cannot delete campaign with existing applications"
          )
        ) {
          // Fall back to cancelling if deletion fails
          await campaignService.updateCampaignStatus(campaignId, "cancelled");
          return NextResponse.json({
            success: true,
            deleted: false,
            cancelled: true,
            message:
              "Campaign cancelled instead of deleted due to existing applications",
          });
        }
        throw error;
      }
    } else {
      // Just cancel the campaign
      await campaignService.updateCampaignStatus(campaignId, "cancelled");
      return NextResponse.json({ success: true, cancelled: true });
    }
  } catch (error: any) {
    console.error(`Error in DELETE /api/campaigns/${params.id}:`, error);

    // Handle specific error types
    if (error.message.includes("Unauthorized")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error.message.includes("not found")) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
