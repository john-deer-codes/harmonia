import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { campaignService } from "@/lib/services";

// PATCH /api/campaigns/content/[id] - Update content status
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

    const contentId = params.id;

    // Get content
    const content = await prismaDb.campaign_content.findUnique({
      where: { id: contentId },
    });

    if (!content) {
      return NextResponse.json({ error: "Content not found" }, { status: 404 });
    }

    // Get campaign
    const campaign = await campaignService.getCampaignById(content.campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Parse request body
    const body = await request.json();

    if (
      !body.status ||
      !["approved", "rejected", "published", "draft"].includes(body.status)
    ) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    // Check permissions based on action
    if (body.status === "approved" || body.status === "rejected") {
      // Only campaign owner can approve/reject content
      if (campaign.twitterId !== userData.userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
    } else if (body.status === "published") {
      // Check if user is the creator or campaign owner
      if (
        content.creatorId !== userData.userId &&
        campaign.twitterId !== userData.userId
      ) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }

      // Verify content is approved before publishing
      if (content.status !== "approved") {
        return NextResponse.json(
          {
            error: "Content must be approved before publishing",
          },
          { status: 400 }
        );
      }

      // Make sure tweet IDs are provided
      if (
        !body.tweetIds ||
        !Array.isArray(body.tweetIds) ||
        body.tweetIds.length === 0
      ) {
        return NextResponse.json(
          {
            error: "Tweet IDs are required for publishing",
          },
          { status: 400 }
        );
      }
    } else if (body.status === "draft") {
      // Only content creator can revert to draft
      if (content.creatorId !== userData.userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }

      // Can only revert to draft if pending approval
      if (content.status !== "pending_approval") {
        return NextResponse.json(
          {
            error: "Only content pending approval can be reverted to draft",
          },
          { status: 400 }
        );
      }
    }

    // Update content status with additional metadata
    await campaignService.updateContentStatus(contentId, body.status, {
      tweetIds: body.tweetIds,
      transactionHash: body.transactionHash,
      engagementMetrics: body.engagementMetrics,
      paymentAmount: body.paymentAmount,
      paymentTxHash: body.paymentTxHash,
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(`Error in PATCH /api/campaigns/content/${params.id}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// GET /api/campaigns/content/[id] - Get single content item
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

    const contentId = params.id;

    // Get content
    const content = await prismaDb.campaign_content.findUnique({
      where: { id: contentId },
    });

    if (!content) {
      return NextResponse.json({ error: "Content not found" }, { status: 404 });
    }

    // Get campaign
    const campaign = await campaignService.getCampaignById(content.campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Check permissions
    if (
      campaign.twitterId !== userData.userId &&
      content.creatorId !== userData.userId
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Transform content data
    const transformedContent = {
      ...content,
      content: content.content ? JSON.parse(content.content) : null,
      mediaMetadata: content.mediaMetadata
        ? JSON.parse(content.mediaMetadata)
        : null,
      tweetIds: content.tweetIds ? JSON.parse(content.tweetIds) : [],
      engagementMetrics: content.engagementMetrics
        ? JSON.parse(content.engagementMetrics)
        : null,
    };

    return NextResponse.json(transformedContent);
  } catch (error: any) {
    console.error(`Error in GET /api/campaigns/content/${params.id}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
