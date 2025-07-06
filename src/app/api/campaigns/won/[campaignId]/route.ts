// OR /app/api/campaigns/won/[campaignId]/route.ts
import { prismaDb } from "@/lib/db/prisma_service";
import { ScheduledThread, ScheduledTweet } from "@/lib/db/schema";
import {
  campaignService,
  /* notificationService, */
  /* scheduledThreadsService, */
} from "@/lib/db/services";
import { getCurrentUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> }
) {
  try {
    // Get user data from session
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const campaignId = (await params).campaignId;
    if (!campaignId) {
      return NextResponse.json(
        { message: "Campaign ID is required" },
        { status: 400 }
      );
    }

    // Require teamId from query string
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId");
    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // TODO: Update getWonCampaignBidWithUser to be team-based if needed
    const result = await campaignService.getWonCampaignBidWithTeam(
      campaignId,
      teamId
    );

    if (!result) {
      return NextResponse.json(
        { message: "Won campaign bid not found for this campaign and team" },
        { status: 404 }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("API Error:", error);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}

// PATCH /api/campaigns/won/[campaignId] - Submit for review, send back for revisions, or approve content
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> }
) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const {
      isSubmitted,
      sendBackForRevisions,
      rejectionReason,
      approve,
      teamId,
    } = body;

    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // Get the won campaign participant with all necessary details
    const wonCampaignParticipant =
      await prismaDb.campaign_participants.findFirst({
        where: {
          campaignId: (await params).campaignId,
          teamId: teamId,
        },
        include: {
          campaign: {
            select: {
              name: true,
              endDate: true,
              ownerTeamId: true,
              maxRevisions: true,
            },
          },
          teams: {
            select: {
              id: true,
              name: true,
            },
          },
          sharedDraft: true,
        },
      });

    if (!wonCampaignParticipant) {
      return NextResponse.json(
        { error: "Campaign participant not found or not authorized" },
        { status: 404 }
      );
    }

    // Check specific authorization based on action
    const isCreatorTeam = wonCampaignParticipant.teamId === teamId;
    const isCampaignOwnerTeam =
      wonCampaignParticipant.campaign.ownerTeamId === teamId;

    if (!isCreatorTeam && !isCampaignOwnerTeam) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    // Only creators can submit content
    if (isSubmitted && !isCreatorTeam) {
      return NextResponse.json(
        { error: "Only participating team can submit content" },
        { status: 403 }
      );
    }

    // Only campaign owners can send back for revisions or approve
    if ((sendBackForRevisions || approve) && !isCampaignOwnerTeam) {
      return NextResponse.json(
        { error: "Only campaign owner team can review content" },
        { status: 403 }
      );
    }

    let updateData: any = {
      updatedAt: new Date().toISOString(),
    };

    let incrementRevision = false;
    let shouldSchedule = false;

    // Handle different actions
    if (isSubmitted !== undefined) {
      updateData.isSubmitted = isSubmitted;
      if (isSubmitted) {
        updateData.status = "pending_approval";
      }
    }

    // If campaign owner is sending back for revisions
    if (sendBackForRevisions && isCampaignOwnerTeam) {
      // Check if creator has remaining revisions
      if (
        wonCampaignParticipant.revisionsUsed >=
        wonCampaignParticipant.campaign.maxRevisions
      ) {
        return NextResponse.json(
          { error: "Maximum number of revisions reached" },
          { status: 400 }
        );
      }

      updateData.isSubmitted = false;
      updateData.status = "draft";
      incrementRevision = true;
    }

    // Handle approval and scheduling
    if (approve && isCampaignOwnerTeam) {
      updateData.status = "approved";
    }

    // Update revision count if needed
    if (incrementRevision) {
      updateData.revisionsUsed = wonCampaignParticipant.revisionsUsed + 1;
    }

    // Update the campaign participant
    const updatedCampaignParticipant =
      await prismaDb.campaign_participants.update({
        where: { id: wonCampaignParticipant.id },
        data: updateData,
      });

    return NextResponse.json({
      success: true,
      data: updatedCampaignParticipant,
      message: isSubmitted
        ? "Content submitted for review"
        : sendBackForRevisions
          ? "Content sent back for revisions"
          : approve
            ? "Content approved"
            : "Status updated successfully",
    });
  } catch (error: any) {
    console.error("Error in PATCH /api/campaigns/won:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
