// src/app/api/campaigns/[id]/applications/[applicationId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { campaignService } from "@/lib/db/services";
import { SocialAccountTeamService } from "@/lib/db/services/social-team-service";
import { TeamRole } from "@prisma/client";
import { prismaDb } from "@/lib/db/prisma_service";

// PATCH /api/campaigns/[id]/applications/[applicationId] - Review an application
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; applicationId: string }> }
) {
  const { id: campaignId, applicationId } = await params;

  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Parse request body to get teamId and reviewedBy
    const body = await request.json();
    const { teamId, reviewedBy } = body;

    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }
    if (!reviewedBy) {
      return NextResponse.json(
        { error: "reviewedBy (socialAccountId) is required" },
        { status: 400 }
      );
    }

    // Verify campaign exists and team owns it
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
            "Unauthorized: You can only review applications for your own team's campaigns",
        },
        { status: 403 }
      );
    }

    // Check that reviewedBy social account belongs to the user
    const socialAccount = await prismaDb.social_accounts.findFirst({
      where: {
        id: reviewedBy,
        userId: session.user.id,
        isActive: true,
        provider: { not: "google" },
      },
    });
    if (!socialAccount) {
      return NextResponse.json(
        {
          error:
            "reviewedBy social account does not belong to user or is not active",
        },
        { status: 403 }
      );
    }

    // Check if reviewedBy has admin+ permissions for this team
    const hasAdminPermission =
      await SocialAccountTeamService.checkSocialAccountTeamPermission(
        reviewedBy,
        teamId,
        TeamRole.admin
      );
    if (!hasAdminPermission) {
      return NextResponse.json(
        {
          error:
            "Unauthorized: reviewedBy social account needs admin permissions to review applications",
        },
        { status: 403 }
      );
    }

    // Validate status
    if (!body.status || !["approved", "rejected"].includes(body.status)) {
      return NextResponse.json(
        {
          error: "Invalid status. Must be 'approved' or 'rejected'",
        },
        { status: 400 }
      );
    }

    // Validate rejection reason if rejecting
    if (
      body.status === "rejected" &&
      (!body.rejectionReason || body.rejectionReason.trim().length === 0)
    ) {
      return NextResponse.json(
        {
          error: "Rejection reason is required when rejecting an application",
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

    try {
      // Review application
      await campaignService.reviewApplication({
        applicationId,
        status: body.status,
        reviewedBy,
        rejectionReason:
          body.status === "rejected" ? body.rejectionReason?.trim() : undefined,
      });

      return NextResponse.json({
        success: true,
        message: `Application ${body.status} successfully`,
      });
    } catch (serviceError: any) {
      // Handle specific service errors
      if (serviceError.message.includes("Application not found")) {
        return NextResponse.json(
          { error: "Application not found" },
          { status: 404 }
        );
      }
      if (serviceError.message.includes("Campaign not found")) {
        return NextResponse.json(
          { error: "Campaign not found" },
          { status: 404 }
        );
      }
      if (
        serviceError.message.includes("already reviewed") ||
        serviceError.message.includes("already approved")
      ) {
        return NextResponse.json(
          { error: "Application has already been reviewed" },
          { status: 409 }
        );
      }

      throw serviceError; // Re-throw other errors
    }
  } catch (error: any) {
    console.error(
      `Error in PATCH /api/campaigns/${campaignId}/applications/${applicationId}:`,
      error
    );
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// GET /api/campaigns/[id]/applications/[applicationId] - Get specific application details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; applicationId: string }> }
) {
  const { id: campaignId, applicationId } = await params;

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

    // Verify campaign exists and team owns it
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

    // Get all applications for the campaign and find the specific one
    const applications = await campaignService.listApplications({
      campaignId,
    });
    const application = applications.data.find(
      (app) => app.id === applicationId
    );

    if (!application) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(application);
  } catch (error: any) {
    console.error(
      `Error in GET /api/campaigns/${campaignId}/applications/${applicationId}:`,
      error
    );
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
