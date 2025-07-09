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

    // console.dir(result, { depth: null });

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
      teamId, // The team making the request (could be owner or participant)
      participantTeamId, // The participant team (required for owner actions)
    } = body;

    if (!teamId) {
      return NextResponse.json(
        { error: "teamId is required" },
        { status: 400 }
      );
    }

    // Always look up the participant record by campaignId and participantTeamId
    // If the request is from the owner, require participantTeamId
    // If the request is from the participant, use teamId as participantTeamId
    let actualParticipantTeamId = participantTeamId;
    if (!actualParticipantTeamId) {
      // If not provided, assume the request is from the participant team
      actualParticipantTeamId = teamId;
    }

    const wonCampaignParticipant =
      await prismaDb.campaign_participants.findFirst({
        where: {
          campaignId: (await params).campaignId,
          teamId: actualParticipantTeamId,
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
          contentApproval: true,
        },
      });

    if (!wonCampaignParticipant) {
      return NextResponse.json(
        { error: "Campaign participant not found or not authorized" },
        { status: 404 }
      );
    }

    // Fetch shared draft if needed
    let sharedDraft = null;
    if (wonCampaignParticipant.contentApproval?.sharedDraftId) {
      sharedDraft = await prismaDb.shared_drafts.findUnique({
        where: { id: wonCampaignParticipant.contentApproval.sharedDraftId },
      });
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

    let contentApprovalUpdate: any = {
      updatedAt: new Date().toISOString(),
    };
    let sharedDraftUpdate: any = {};
    let draftUpdate: any = {};
    let incrementRevision = false;
    let shouldSchedule = false;

    // Handle different actions
    if (isSubmitted !== undefined) {
      contentApprovalUpdate.isSubmitted = isSubmitted;
      if (isSubmitted) {
        contentApprovalUpdate.status = "pending_approval";
        sharedDraftUpdate.status = "active";
        draftUpdate.status = "pending_approval";
      }
    }

    // If campaign owner is sending back for revisions
    if (sendBackForRevisions && isCampaignOwnerTeam) {
      // Check if creator has remaining revisions
      if (
        (wonCampaignParticipant.contentApproval?.revisionsUsed || 0) >=
        wonCampaignParticipant.campaign.maxRevisions
      ) {
        return NextResponse.json(
          { error: "Maximum number of revisions reached" },
          { status: 400 }
        );
      }

      contentApprovalUpdate.isSubmitted = false;
      contentApprovalUpdate.status = "draft";
      incrementRevision = true;

      // Handle rejection reason
      if (rejectionReason) {
        const prevRejections = Array.isArray(
          wonCampaignParticipant.contentApproval?.rejections
        )
          ? wonCampaignParticipant.contentApproval.rejections
          : [];
        contentApprovalUpdate.rejections = [
          ...prevRejections,
          {
            rejectedAt: new Date().toISOString(),
            rejectionReason,
            rejectedBy: session.user.id,
          },
        ];
      }

      sharedDraftUpdate.status = "revoked";
      draftUpdate.status = "draft";
    }

    // Handle approval and scheduling
    if (approve && isCampaignOwnerTeam) {
      contentApprovalUpdate.status = "scheduled";
      shouldSchedule = true;
      sharedDraftUpdate.status = "active";
      draftUpdate.status = "scheduled";
      // TODO: Add scheduling logic based on campaign dates if needed
    }

    // Update revision count if needed
    if (incrementRevision) {
      contentApprovalUpdate.revisionsUsed =
        (wonCampaignParticipant.contentApproval?.revisionsUsed || 0) + 1;
    }

    // Log update payloads
    console.log(
      `[PATCH /api/campaigns/won/${(await params).campaignId}] Update payloads:`,
      {
        content_approvals: contentApprovalUpdate,
        shared_drafts: sharedDraftUpdate,
        drafts: draftUpdate,
      }
    );

    // Update the content_approvals record
    if (wonCampaignParticipant.contentApproval?.id) {
      await prismaDb.content_approvals.update({
        where: { id: wonCampaignParticipant.contentApproval.id },
        data: contentApprovalUpdate,
      });
    }

    // Update shared_drafts if needed
    if (sharedDraft?.id && Object.keys(sharedDraftUpdate).length > 0) {
      await prismaDb.shared_drafts.update({
        where: { id: sharedDraft.id },
        data: sharedDraftUpdate,
      });
    }

    // Update drafts if needed
    if (sharedDraft?.draftId && Object.keys(draftUpdate).length > 0) {
      await prismaDb.drafts.update({
        where: { id: sharedDraft.draftId },
        data: draftUpdate,
      });
    }

    return NextResponse.json({
      success: true,
      data: wonCampaignParticipant,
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
