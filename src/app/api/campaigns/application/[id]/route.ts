import { NextRequest, NextResponse } from "next/server";
import { getUserData } from "@/lib/session";
import { prismaDb } from "@/lib/db/prisma_service";
import { campaignService } from "@/lib/services";

// PATCH /api/campaigns/applications/[id] - Review an application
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

    const applicationId = params.id;

    // Get application
    const application = await prismaDb.campaign_applications.findUnique({
      where: { id: applicationId },
    });

    if (!application) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    // Verify campaign exists and user owns it
    const campaign = await campaignService.getCampaignById(
      application.campaignId
    );
    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found" },
        { status: 404 }
      );
    }

    if (campaign.twitterId !== userData.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Parse request body
    const body = await request.json();

    if (!body.status || !["approved", "rejected"].includes(body.status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    // Review application
    await campaignService.reviewApplication({
      applicationId,
      status: body.status,
      reviewedBy: userData.userId,
      agreedBaseFee: body.agreedBaseFee,
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(
      `Error in PATCH /api/campaigns/applications/${params.id}:`,
      error
    );
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
