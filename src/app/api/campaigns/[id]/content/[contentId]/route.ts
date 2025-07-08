// src/app/api/campaigns/[id]/content/[contentId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { campaignService, contentService } from "@/lib/db/services";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";

// PATCH /api/campaigns/[id]/content/[contentId] - Update content status
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; contentId: string }> }
) {
  const { id: campaignId, contentId } = await params;

  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Parse request body to get teamId
    const body = await request.json();
    const { teamId } = body;

    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // Verify campaign exists
    const campaign = await campaignService.getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Get campaign content to find the specific content item
    const campaignContent =
      await campaignService.getCampaignContent(campaignId);
    const content = campaignContent.data.find((item) => item.id === contentId);

    if (!content) {
      return NextResponse.json({ error: "Content not found" }, { status: 404 });
    }

    // Validate status
    const validStatuses = [
      "approved",
      "rejected",
      "published",
      "pending_approval",
    ];
    if (!body.status || !validStatuses.includes(body.status)) {
      return NextResponse.json(
        {
          error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
        },
        { status: 400 }
      );
    }

    // Check permissions and business logic based on action
    if (body.status === "approved" || body.status === "rejected") {
      // Only campaign owner team can approve/reject content
      if (campaign.ownerId !== teamId) {
        return NextResponse.json(
          {
            error:
              "Unauthorized: Only campaign owner teams can approve or reject content",
          },
          { status: 403 }
        );
      }

      // Check if user has admin+ permissions for this team
      const hasAdminPermission =
        await SocialAccountTeamService.userHasTeamPermission(
          session.user.id,
          teamId,
          TeamRole.admin
        );

      if (!hasAdminPermission) {
        return NextResponse.json(
          {
            error:
              "Unauthorized: You need admin permissions to approve/reject content",
          },
          { status: 403 }
        );
      }

      // Validate rejection reason if rejecting
      if (
        body.status === "rejected" &&
        (!body.rejectionReason || body.rejectionReason.trim().length === 0)
      ) {
        return NextResponse.json(
          {
            error: "Rejection reason is required when rejecting content",
          },
          { status: 400 }
        );
      }

      // Validate rejection reason length
      if (body.rejectionReason && body.rejectionReason.length > 500) {
        return NextResponse.json(
          {
            error: "Rejection reason must be 500 characters or less",
          },
          { status: 400 }
        );
      }
    } else if (body.status === "published") {
      // Check if team is the content creator or campaign owner
      if (content.teamId !== teamId && campaign.ownerId !== teamId) {
        return NextResponse.json(
          {
            error:
              "Unauthorized: Only content creators or campaign owner teams can publish content",
          },
          { status: 403 }
        );
      }

      // Verify content is approved before publishing (if campaign requires approval)
      if (campaign.contentApproval && content.status !== "approved") {
        return NextResponse.json(
          {
            error: "Content must be approved before publishing",
          },
          { status: 400 }
        );
      }

      // Validate tweet IDs are provided
      if (
        !body.metadata?.tweetIds ||
        !Array.isArray(body.metadata.tweetIds) ||
        body.metadata.tweetIds.length === 0
      ) {
        return NextResponse.json(
          {
            error: "Tweet IDs are required for publishing",
          },
          { status: 400 }
        );
      }

      // Validate tweet ID format (basic validation)
      const tweetIdRegex = /^\d+$/;
      for (const tweetId of body.metadata.tweetIds) {
        if (typeof tweetId !== "string" || !tweetIdRegex.test(tweetId)) {
          return NextResponse.json(
            {
              error:
                "Invalid tweet ID format. Tweet IDs must be numeric strings",
            },
            { status: 400 }
          );
        }
      }
    } else if (body.status === "pending_approval") {
      // Only content creator team can submit for approval
      if (content.teamId !== teamId) {
        return NextResponse.json(
          {
            error:
              "Unauthorized: Only content creator teams can submit content for approval",
          },
          { status: 403 }
        );
      }

      // Can only submit if currently in draft status
      if (!["draft", "rejected"].includes(content.status)) {
        return NextResponse.json(
          {
            error:
              "Only draft or rejected content can be submitted for approval",
          },
          { status: 400 }
        );
      }
    }

    // Validate metadata if provided
    if (body.metadata) {
      if (typeof body.metadata !== "object") {
        return NextResponse.json(
          {
            error: "Metadata must be an object",
          },
          { status: 400 }
        );
      }

      // Validate engagement metrics if provided
      if (
        body.metadata.engagementMetrics &&
        typeof body.metadata.engagementMetrics !== "object"
      ) {
        return NextResponse.json(
          {
            error: "Engagement metrics must be an object",
          },
          { status: 400 }
        );
      }

      // Validate payment amount if provided
      if (body.metadata.paymentAmount !== undefined) {
        if (
          typeof body.metadata.paymentAmount !== "number" ||
          body.metadata.paymentAmount < 0
        ) {
          return NextResponse.json(
            {
              error: "Payment amount must be a positive number",
            },
            { status: 400 }
          );
        }
      }
    }

    try {
      // Update content status with rejection reason if applicable
      await contentService.updateContentStatus(
        contentId,
        body.status,
        session.user.id,
        body.rejectionReason?.trim()
      );

      return NextResponse.json({
        success: true,
        message: `Content status updated to ${body.status}`,
      });
    } catch (serviceError: any) {
      // Handle specific service errors
      if (serviceError.message.includes("Content not found")) {
        return NextResponse.json(
          { error: "Content not found" },
          { status: 404 }
        );
      }

      throw serviceError; // Re-throw other errors
    }
  } catch (error: any) {
    console.error(
      `Error in PATCH /api/campaigns/${campaignId}/content/${contentId}:`,
      error
    );
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// GET /api/campaigns/[id]/content/[contentId] - Get single content item
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; contentId: string }> }
) {
  const { id: campaignId, contentId } = await params;

  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId");

    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // Verify campaign exists
    const campaign = await campaignService.getCampaignById(campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    // Get campaign content to find the specific content item
    const campaignContent =
      await campaignService.getCampaignContent(campaignId);
    const content = campaignContent.data.find((item) => item.id === contentId);

    if (!content) {
      return NextResponse.json({ error: "Content not found" }, { status: 404 });
    }

    // Check permissions - campaign owner team or content creator team can view
    if (campaign.ownerId !== teamId && content.teamId !== teamId) {
      return NextResponse.json(
        {
          error:
            "Unauthorized: You can only view your own team's content or content from your team's campaigns",
        },
        { status: 403 }
      );
    }

    // Content is already transformed by the service, so return it directly
    return NextResponse.json(content);
  } catch (error: any) {
    console.error(
      `Error in GET /api/campaigns/${campaignId}/content/${contentId}:`,
      error
    );
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
