// src/app/api/campaigns/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { campaignService } from "@/lib/db/services";
import type { CampaignStatus } from "@prisma/client";

// GET /api/campaigns/[id] - Get a specific campaign
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    // Get user data from session
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Always await params (Next.js 14+)
    const { id: campaignId } = await context.params;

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
    // Use campaignId if available for error logging
    let campaignId = "unknown";
    try {
      campaignId = (await context.params).id;
    } catch {}
    console.error(`Error in GET /api/campaigns/${campaignId}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PATCH /api/campaigns/[id] - Update campaign details, status, blockchain ID, or application period
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Always await params (Next.js 14+)
    const { id: campaignId } = await context.params;
    const body = await request.json();

    // Require teamId from client
    const teamId = body.teamId;
    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // Validate campaign exists and team has permission
    const existingCampaign = await campaignService.getCampaignById(campaignId);
    if (!existingCampaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Check ownership for most operations (except admin operations)
    if (existingCampaign.ownerId !== teamId) {
      return NextResponse.json(
        {
          error: "Unauthorized: You can only update your own team's campaigns",
        },
        { status: 403 }
      );
    }

    // Build updates object for unified updateCampaign
    const updates = {
      // Details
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
      // Status
      status: body.status,
      // Blockchain
      blockchainCampaignId: body.blockchainCampaignId,
      // Application period
      applicationStartDate: body.applicationStartDate,
      applicationEndDate: body.applicationEndDate,
    };
    // Remove undefined fields
    Object.keys(updates).forEach(
      (key) =>
        updates[key as keyof typeof updates] === undefined &&
        delete updates[key as keyof typeof updates]
    );
    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No valid updates provided" },
        { status: 400 }
      );
    }
    // Call the unified updateCampaign method
    await campaignService.updateCampaign(campaignId, teamId, updates);
    // Return the updated campaign
    const updatedCampaign = await campaignService.getCampaignById(campaignId);
    return NextResponse.json(updatedCampaign);
  } catch (error: any) {
    let campaignId = "unknown";
    try {
      campaignId = (await context.params).id;
    } catch {}
    console.error(`Error in PATCH /api/campaigns/${campaignId}:`, error);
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
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Always await params (Next.js 14+)
    const { id: campaignId } = await context.params;
    const { searchParams } = new URL(request.url);
    const forceDelete = searchParams.get("force") === "true";
    const teamId = searchParams.get("teamId");
    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // Validate campaign exists and team has permission
    const existingCampaign = await campaignService.getCampaignById(campaignId);
    if (!existingCampaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Check ownership
    if (existingCampaign.ownerId !== teamId) {
      return NextResponse.json(
        {
          error: "Unauthorized: You can only delete your own team's campaigns",
        },
        { status: 403 }
      );
    }

    if (forceDelete) {
      // Attempt to completely delete the campaign (only if no applications)
      try {
        await campaignService.deleteCampaign(campaignId, teamId);
        return NextResponse.json({ success: true, deleted: true });
      } catch (error: any) {
        if (
          error.message.includes(
            "Cannot delete campaign with existing applications"
          )
        ) {
          // Fall back to cancelling if deletion fails
          await campaignService.updateCampaign(campaignId, teamId, {
            status: "cancelled",
          });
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
      await campaignService.updateCampaign(campaignId, teamId, {
        status: "cancelled",
      });
      return NextResponse.json({ success: true, cancelled: true });
    }
  } catch (error: any) {
    let campaignId = "unknown";
    try {
      campaignId = (await context.params).id;
    } catch {}
    console.error(`Error in DELETE /api/campaigns/${campaignId}:`, error);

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
