// src/app/api/campaigns/[id]/applications/[applicationId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { campaignService } from "@/lib/db/services";

// PATCH /api/campaigns/[id]/applications/[applicationId] - Review an application
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string; applicationId: string } }
) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id: campaignId, applicationId } = params;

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
            "Unauthorized: You can only review applications for your own campaigns",
        },
        { status: 403 }
      );
    }

    // Parse request body
    const body = await request.json();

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

    // Validate agreed base fee if approving
    if (body.status === "approved" && body.agreedBaseFee !== undefined) {
      if (typeof body.agreedBaseFee !== "number" || body.agreedBaseFee < 0) {
        return NextResponse.json(
          {
            error: "Agreed base fee must be a positive number",
          },
          { status: 400 }
        );
      }
    }

    try {
      // Review application
      await campaignService.reviewApplication({
        applicationId,
        status: body.status,
        reviewedBy: userData.userId,
        rejectionReason:
          body.status === "rejected" ? body.rejectionReason?.trim() : undefined,
        agreedBaseFee:
          body.status === "approved" ? body.agreedBaseFee : undefined,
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
      `Error in PATCH /api/campaigns/${params.id}/applications/${params.applicationId}:`,
      error
    );
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// GET /api/campaigns/[id]/applications/[applicationId] - Get specific application details
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string; applicationId: string } }
) {
  try {
    // Get user data from session
    const userData = await getUserData(request);
    if (!userData) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id: campaignId, applicationId } = params;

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

    // Get all applications for the campaign and find the specific one
    const applications =
      await campaignService.getCampaignApplications(campaignId);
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
      `Error in GET /api/campaigns/${params.id}/applications/${params.applicationId}:`,
      error
    );
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
